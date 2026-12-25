import json
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.config import settings
from app.database import Base, engine, get_db
from app.models import Task
from app.schemas import TaskCreate
from app.agents.ceo import CEOAgent

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(title=settings.app_name, version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in settings.cors_origins.split(",")],
    allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)
ceo = CEOAgent()

def serialize(task: Task) -> dict:
    return {"id": task.id, "title": task.title, "goal": task.goal,
            "status": task.status, "plan": json.loads(task.plan_json),
            "created_at": task.created_at}

@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-company-builder", "version": "0.1.0"}

@app.post("/api/tasks", status_code=201)
async def create_task(payload: TaskCreate, db: Session = Depends(get_db)):
    try:
        plan = await ceo.create_plan(payload.goal)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"CEO planning failed: {type(exc).__name__}")
    task = Task(title=plan["title"], goal=payload.goal,
                status="planned", plan_json=json.dumps(plan["items"]))
    db.add(task)
    db.commit()
    db.refresh(task)
    return serialize(task)

@app.get("/api/tasks")
def list_tasks(db: Session = Depends(get_db)):
    return [serialize(task) for task in db.query(Task).order_by(Task.created_at.desc()).limit(100).all()]

@app.get("/api/tasks/{task_id}")
def get_task(task_id: int, db: Session = Depends(get_db)):
    task = db.get(Task, task_id)
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return serialize(task)
