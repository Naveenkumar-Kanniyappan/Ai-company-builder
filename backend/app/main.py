import json
import hmac
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.config import settings
from app.database import Base, engine, get_db
from app.models import Task, Employee, AgentRun, Approval, AuditLog
from app.schemas import TaskCreate, TaskStatusUpdate, WorkItemStatusUpdate, EmployeeCreate, EmployeeUpdate, ExecuteTaskRequest, ApprovalCreate, ApprovalDecision
from app.agents.ceo import CEOAgent
from app.agents.runtime import AgentRuntime
from app.notifications import notify_founder

DEPARTMENTS = [
    {"name": "Research", "manager": "Research Manager", "purpose": "Research, requirements and analysis"},
    {"name": "Development", "manager": "Development Manager", "purpose": "Application and software development"},
    {"name": "QA", "manager": "QA Manager", "purpose": "Testing, quality and acceptance checks"},
    {"name": "DevOps", "manager": "DevOps Manager", "purpose": "Build, infrastructure and deployment planning"},
    {"name": "Marketing", "manager": "Marketing Manager", "purpose": "Positioning, content and growth"},
    {"name": "Operations", "manager": "Operations Manager", "purpose": "Business operations and coordination"},
]

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(title=settings.app_name, version="0.3.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=[o.strip() for o in settings.cors_origins.split(",")],
                   allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
ceo = CEOAgent()
runtime = AgentRuntime()
@app.middleware("http")
async def require_api_key(request: Request, call_next):
    if request.url.path.startswith("/api/") and settings.api_access_key:
        supplied = request.headers.get("X-API-Key", "")
        if not hmac.compare_digest(supplied, settings.api_access_key):
            return JSONResponse(status_code=401, content={"detail": "Invalid or missing API key"})
    return await call_next(request)


def serialize_task(task: Task) -> dict:
    return {"id": task.id, "title": task.title, "goal": task.goal, "status": task.status,
            "plan": json.loads(task.plan_json), "created_at": task.created_at}

def serialize_employee(employee: Employee) -> dict:
    return {"id": employee.id, "name": employee.name, "role": employee.role,
            "department": employee.department, "model": employee.model,
            "monthly_budget_usd": employee.monthly_budget_usd,
            "permissions": json.loads(employee.permissions), "active": employee.active,
            "created_at": employee.created_at}

def log_action(db: Session, actor: str, action: str, resource_type: str, resource_id: str = "", details: dict | None = None):
    db.add(AuditLog(actor=actor, action=action, resource_type=resource_type, resource_id=resource_id,
                    details=json.dumps(details or {})))

@app.get("/health")
def health():
    return {"status": "ok", "service": "naveen-tech-ai-company-builder", "version": "0.3.0"}

@app.get("/api/config")
def get_config():
    configured = settings.llm_provider.lower() == "openai" and bool(settings.openai_api_key)
    return {"provider": settings.llm_provider.lower(), "model": settings.openai_model if settings.llm_provider.lower() == "openai" else settings.ollama_model,
            "configured": configured, "execution_mode": "supervised_agent_execution" if configured else "planning_only",
            "max_task_budget_usd": settings.max_task_budget_usd}

@app.get("/api/departments")
def list_departments(db: Session = Depends(get_db)):
    result = []
    for dept in DEPARTMENTS:
        members = db.query(Employee).filter(Employee.department == dept["name"]).all()
        result.append({**dept, "employee_count": len(members), "active_count": sum(1 for m in members if m.active)})
    return result

@app.get("/api/employees")
def list_employees(department: str | None = None, db: Session = Depends(get_db)):
    query = db.query(Employee)
    if department:
        query = query.filter(Employee.department == department)
    return [serialize_employee(e) for e in query.order_by(Employee.created_at.desc()).all()]

@app.post("/api/employees", status_code=201)
def create_employee(payload: EmployeeCreate, db: Session = Depends(get_db)):
    employee = Employee(name=payload.name, role=payload.role, department=payload.department,
                        model=payload.model, monthly_budget_usd=payload.monthly_budget_usd,
                        permissions=json.dumps(payload.permissions))
    db.add(employee); db.flush()
    log_action(db, "founder", "create_employee", "employee", str(employee.id), {"department": employee.department})
    db.commit(); db.refresh(employee)
    return serialize_employee(employee)

@app.patch("/api/employees/{employee_id}")
def update_employee(employee_id: int, payload: EmployeeUpdate, db: Session = Depends(get_db)):
    employee = db.get(Employee, employee_id)
    if employee is None: raise HTTPException(status_code=404, detail="Employee not found")
    if payload.active is not None: employee.active = payload.active
    if payload.monthly_budget_usd is not None: employee.monthly_budget_usd = payload.monthly_budget_usd
    log_action(db, "founder", "update_employee", "employee", str(employee.id), payload.model_dump(exclude_none=True))
    db.commit(); db.refresh(employee)
    return serialize_employee(employee)

@app.delete("/api/employees/{employee_id}", status_code=204)
def delete_employee(employee_id: int, db: Session = Depends(get_db)):
    employee = db.get(Employee, employee_id)
    if employee is None: raise HTTPException(status_code=404, detail="Employee not found")
    log_action(db, "founder", "delete_employee", "employee", str(employee.id))
    db.delete(employee); db.commit()

@app.post("/api/tasks", status_code=201)
async def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    try:
        plan = await ceo.create_plan(payload.goal)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"CEO planning failed: {type(exc).__name__}")
    task = Task(title=plan["title"], goal=payload.goal, status="planned", plan_json=json.dumps(plan["items"]))
    db.add(task); db.flush()
    log_action(db, "ceo", "plan_created", "task", str(task.id), {"work_items": len(plan["items"])})
    db.commit(); db.refresh(task)
    return serialize_task(task)

@app.get("/api/tasks")
def list_tasks(db: Session = Depends(get_db)):
    return [serialize_task(t) for t in db.query(Task).order_by(Task.created_at.desc()).limit(100).all()]

@app.get("/api/tasks/{task_id}")
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    return serialize_task(task)

@app.patch("/api/tasks/{task_id}/status")
def update_task_status(task_id: int, payload: TaskStatusUpdate, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    task.status = payload.status
    log_action(db, "founder", "update_task_status", "task", str(task.id), {"status": payload.status})
    db.commit(); db.refresh(task)
    return serialize_task(task)

@app.patch("/api/tasks/{task_id}/work-items/{item_index}/status")
def update_work_item_status(task_id: int, item_index: int, payload: WorkItemStatusUpdate, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    items = json.loads(task.plan_json)
    if item_index < 0 or item_index >= len(items): raise HTTPException(status_code=404, detail="Work item not found")
    items[item_index]["status"] = payload.status
    task.plan_json = json.dumps(items)
    if items and all(item.get("status") == "completed" for item in items): task.status = "completed"
    elif any(item.get("status") == "in_progress" for item in items): task.status = "in_progress"
    elif any(item.get("status") == "review" for item in items): task.status = "review"
    elif any(item.get("status") == "blocked" for item in items): task.status = "blocked"
    else: task.status = "planned"
    log_action(db, "founder", "update_work_item_status", "task", str(task.id), {"index": item_index, "status": payload.status})
    db.commit(); db.refresh(task)
    return serialize_task(task)

@app.post("/api/tasks/{task_id}/execute")
async def execute_task(task_id: int, payload: ExecuteTaskRequest, db: Session = Depends(get_db)):
    if settings.llm_provider.lower() != "openai" or not settings.openai_api_key:
        raise HTTPException(status_code=503, detail="OpenAI is not configured. Add OPENAI_API_KEY to backend/.env.")
    task = db.get(Task, task_id)
    if task is None: raise HTTPException(status_code=404, detail="Task not found")
    items = json.loads(task.plan_json)
    if not items: raise HTTPException(status_code=409, detail="Task has no work items.")
    if any(item.get("status") == "in_progress" for item in items):
        raise HTTPException(status_code=409, detail="This task is already marked as executing.")
    max_budget = min(payload.max_budget_usd or settings.max_task_budget_usd, settings.max_task_budget_usd)
    if payload.dry_run:
        return {"task_id": task.id, "dry_run": True, "work_items": len(items), "max_budget_usd": max_budget,
                "departments": sorted({item.get("department") for item in items})}
    task.status = "in_progress"
    db.commit()
    total_cost = 0.0
    results = []
    for index, item in enumerate(items):
        if item.get("status") == "completed" and item.get("result"):
            results.append({"index": index, "status": "completed", "skipped": True})
            continue
        remaining = max_budget - total_cost
        if remaining <= 0:
            item["status"] = "blocked"; item["error"] = "Mission budget limit reached."
            results.append({"index": index, "status": "blocked", "error": item["error"]})
            continue
        item["status"] = "in_progress"
        task.plan_json = json.dumps(items); db.commit()
        outcome = await runtime.execute_item(db, task.id, task.goal, item, remaining)
        total_cost += float(outcome.get("cost_usd", 0))
        item.update({k: v for k, v in outcome.items() if k not in {"status"}})
        item["status"] = outcome["status"]
        results.append({"index": index, **outcome})
        task.plan_json = json.dumps(items)
        db.commit()
    if all(i.get("status") == "completed" for i in items): task.status = "review"
    elif any(i.get("status") == "failed" for i in items): task.status = "blocked"
    elif any(i.get("status") == "blocked" for i in items): task.status = "blocked"
    else: task.status = "review"
    if task.status == "review":
        approval = Approval(task_id=task.id, action="qa_signoff", description="Review generated department deliverables and confirm acceptance before marking this mission complete.")
        db.add(approval)
        db.flush()
        log_action(db, "system", "qa_signoff_requested", "approval", str(approval.id), {"task_id": task.id})
    log_action(db, "ceo", "mission_execution_finished", "task", str(task.id), {"total_cost_usd": round(total_cost, 8), "result_count": len(results)})
    db.commit(); db.refresh(task)
    await notify_founder(f"Mission execution finished: {task.title}", f"Status: {task.status}\nEstimated tracked cost: ${total_cost:.6f}\nOpen the Naveen Tech dashboard to review the generated work products.")
    return {"task": serialize_task(task), "total_cost_usd": round(total_cost, 8), "budget_usd": max_budget, "results": results,
            "message": "Agent work products generated. QA sign-off and any external code/deployment actions still require separate validation and approval."}

@app.get("/api/runs")
def list_runs(task_id: int | None = None, db: Session = Depends(get_db)):
    query = db.query(AgentRun)
    if task_id is not None: query = query.filter(AgentRun.task_id == task_id)
    return [{"id": r.id, "task_id": r.task_id, "employee_id": r.employee_id, "department": r.department,
             "status": r.status, "input_tokens": r.input_tokens, "output_tokens": r.output_tokens,
             "cost_usd": r.cost_usd, "result": r.result, "error": r.error, "created_at": r.created_at,
             "completed_at": r.completed_at} for r in query.order_by(AgentRun.created_at.desc()).limit(200).all()]

@app.get("/api/budget")
def budget_summary(db: Session = Depends(get_db)):
    now = datetime.now(timezone.utc)
    month_start = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
    runs = db.query(AgentRun).filter(AgentRun.created_at >= month_start).all()
    spend = sum(float(r.cost_usd or 0) for r in runs)
    by_employee = {}
    for run in runs: by_employee[run.employee_id] = by_employee.get(run.employee_id, 0.0) + float(run.cost_usd or 0)
    employees = db.query(Employee).filter(Employee.active.is_(True)).all()
    return {"month": now.strftime("%Y-%m"), "spent_usd": round(spend, 8),
            "task_budget_cap_usd": settings.max_task_budget_usd,
            "employees": [{"id": e.id, "name": e.name, "department": e.department, "spent_usd": round(by_employee.get(e.id, 0), 8),
                           "monthly_budget_usd": e.monthly_budget_usd, "remaining_usd": round(max(0, e.monthly_budget_usd-by_employee.get(e.id, 0)), 8)} for e in employees]}

@app.get("/api/approvals")
def list_approvals(status: str | None = None, db: Session = Depends(get_db)):
    query = db.query(Approval)
    if status: query = query.filter(Approval.status == status)
    return [{"id": a.id, "task_id": a.task_id, "action": a.action, "description": a.description,
             "status": a.status, "decision_note": a.decision_note, "created_at": a.created_at, "decided_at": a.decided_at}
            for a in query.order_by(Approval.created_at.desc()).limit(100).all()]

@app.post("/api/approvals", status_code=201)
async def create_approval(payload: ApprovalCreate, db: Session = Depends(get_db)):
    if payload.task_id is not None and db.get(Task, payload.task_id) is None:
        raise HTTPException(status_code=404, detail="Task not found")
    approval = Approval(task_id=payload.task_id, action=payload.action, description=payload.description)
    db.add(approval); db.flush()
    log_action(db, "system", "approval_requested", "approval", str(approval.id), {"action": payload.action})
    db.commit(); db.refresh(approval)
    await notify_founder(f"Founder approval required: {approval.action}", approval.description)
    return {"id": approval.id, "status": approval.status, "action": approval.action, "description": approval.description}

@app.patch("/api/approvals/{approval_id}")
def decide_approval(approval_id: int, payload: ApprovalDecision, db: Session = Depends(get_db)):
    approval = db.get(Approval, approval_id)
    if approval is None: raise HTTPException(status_code=404, detail="Approval not found")
    if approval.status != "pending": raise HTTPException(status_code=409, detail="Approval has already been decided")
    approval.status = payload.status
    approval.decision_note = payload.decision_note
    approval.decided_at = datetime.now(timezone.utc)
    if approval.action == "qa_signoff" and approval.task_id is not None:
        task = db.get(Task, approval.task_id)
        if task is not None:
            task.status = "completed" if payload.status == "approved" else "blocked"
    log_action(db, "founder", f"approval_{payload.status}", "approval", str(approval.id), {"note": payload.decision_note})
    db.commit(); db.refresh(approval)
    return {"id": approval.id, "status": approval.status, "decided_at": approval.decided_at}

@app.get("/api/audit")
def audit_logs(limit: int = 100, db: Session = Depends(get_db)):
    limit = max(1, min(limit, 500))
    rows = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).all()
    return [{"id": r.id, "actor": r.actor, "action": r.action, "resource_type": r.resource_type,
             "resource_id": r.resource_id, "details": json.loads(r.details), "created_at": r.created_at} for r in rows]
