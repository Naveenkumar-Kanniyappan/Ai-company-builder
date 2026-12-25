import { FormEvent, ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowUpRight, Bot, CheckCircle2, CircleDot, Command, Cpu, GitBranch, Layers3, Plus, RefreshCw, Send, Sparkles, Users2, Workflow, Pause, Play, Trash2, Building2, ShieldCheck } from "lucide-react";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
const API_KEY = import.meta.env.VITE_API_KEY ?? "";
type WorkItem = { department: string; title: string; description: string; status: string; result?: string; error?: string; employee_id?: number; cost_usd?: number };
type Task = { id: number; title: string; goal: string; status: string; plan: WorkItem[]; created_at: string };
type Department = { name: string; manager: string; purpose: string; employee_count: number; active_count: number };
type Employee = { id: number; name: string; role: string; department: string; model: string; monthly_budget_usd: number; permissions: string[]; active: boolean };
type Config = { provider: string; model: string; configured: boolean; execution_mode: string };
type Approval = { id: number; task_id: number | null; action: string; description: string; status: string; created_at: string };
type Budget = { spent_usd: number; task_budget_cap_usd: number };
type Tab = "overview" | "missions" | "departments" | "employees" | "approvals";

const departments = ["Research", "Development", "QA", "DevOps", "Marketing", "Operations"];
const statusOptions = ["queued", "in_progress", "review", "completed", "blocked"];
const meta: Record<string, { color: string; icon: string }> = {
  Research: { color: "violet", icon: "◈" }, Development: { color: "blue", icon: "⌘" },
  QA: { color: "green", icon: "✓" }, DevOps: { color: "orange", icon: "⌁" },
  Marketing: { color: "pink", icon: "✳" }, Operations: { color: "slate", icon: "◎" },
};
const pretty = (value: string) => value.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase());

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [teams, setTeams] = useState<Department[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [budget, setBudget] = useState<Budget | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [goal, setGoal] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [departmentFilter, setDepartmentFilter] = useState("All");
  const [loading, setLoading] = useState(false);
  const [savingEmployee, setSavingEmployee] = useState(false);
  const [error, setError] = useState("");
  const [apiOnline, setApiOnline] = useState(false);
  const [executingTask, setExecutingTask] = useState<number | null>(null);
  const [executionMessage, setExecutionMessage] = useState("");
  const [employeeForm, setEmployeeForm] = useState({ name: "", role: "", department: "Development", model: "gpt-4o-mini", monthly_budget_usd: "5", permissions: ["read", "plan"] });

  const request = async (path: string, init?: RequestInit) => {
    const response = await fetch(`${API}${path}`, { ...init, headers: { "Content-Type": "application/json", ...(API_KEY ? { "X-API-Key": API_KEY } : {}), ...(init?.headers ?? {}) } });
    if (!response.ok) { const body = await response.json().catch(() => ({})); throw new Error(body.detail ?? `Request failed (${response.status})`); }
    return response.status === 204 ? null : response.json();
  };
  const refresh = useCallback(async () => {
    try {
      const [t, e, d, c, a, b] = await Promise.all([
        fetch(`${API}/api/tasks`, { headers: API_KEY ? { "X-API-Key": API_KEY } : {} }).then(r => { if (!r.ok) throw new Error(); return r.json(); }),
        fetch(`${API}/api/employees`, { headers: API_KEY ? { "X-API-Key": API_KEY } : {} }).then(r => { if (!r.ok) throw new Error(); return r.json(); }),
        fetch(`${API}/api/departments`, { headers: API_KEY ? { "X-API-Key": API_KEY } : {} }).then(r => { if (!r.ok) throw new Error(); return r.json(); }),
        fetch(`${API}/api/config`, { headers: API_KEY ? { "X-API-Key": API_KEY } : {} }).then(r => r.ok ? r.json() : null),
        fetch(`${API}/api/approvals?status=pending`, { headers: API_KEY ? { "X-API-Key": API_KEY } : {} }).then(r => r.ok ? r.json() : []),
        fetch(`${API}/api/budget`, { headers: API_KEY ? { "X-API-Key": API_KEY } : {} }).then(r => r.ok ? r.json() : null),
      ]);
      setTasks(t); setEmployees(e); setTeams(d); setConfig(c); setApprovals(a); setBudget(b); setError(""); setApiOnline(true);
    } catch { setApiOnline(false); setError("Backend connection failed. Check that the API is running at localhost:8000."); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const activeTask = tasks.find(task => task.id === selected) ?? tasks[0] ?? null;
  const workCount = tasks.reduce((sum, task) => sum + task.plan.length, 0);
  const completedCount = tasks.filter(task => task.status === "completed").length;
  const filteredEmployees = useMemo(() => employees.filter(e => departmentFilter === "All" || e.department === departmentFilter), [employees, departmentFilter]);

  async function submitGoal(event: FormEvent) {
    event.preventDefault(); if (goal.trim().length < 8 || loading) return;
    setLoading(true); setError("");
    try { const data = await request("/api/tasks", { method: "POST", body: JSON.stringify({ goal: goal.trim() }) }); setGoal(""); setSelected(data.id); setTab("missions"); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Mission creation failed"); }
    finally { setLoading(false); }
  }
  async function executeTask(taskId: number) {
    if (executingTask !== null) return;
    setExecutingTask(taskId); setError(""); setExecutionMessage("");
    try { const result = await request(`/api/tasks/${taskId}/execute`, { method: "POST", body: JSON.stringify({}) });
      await refresh(); if (result.message) setExecutionMessage(result.message);
    } catch (err) { setError(err instanceof Error ? err.message : "Agent execution failed"); }
    finally { setExecutingTask(null); }
  }
  async function updateWork(taskId: number, index: number, status: string) {
    try { await request(`/api/tasks/${taskId}/work-items/${index}/status`, { method: "PATCH", body: JSON.stringify({ status }) }); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not update work item"); }
  }
  async function createEmployee(event: FormEvent) {
    event.preventDefault(); setSavingEmployee(true); setError("");
    try {
      await request("/api/employees", { method: "POST", body: JSON.stringify({ ...employeeForm, monthly_budget_usd: Number(employeeForm.monthly_budget_usd) }) });
      setEmployeeForm({ name: "", role: "", department: "Development", model: "gpt-4o-mini", monthly_budget_usd: "5", permissions: ["read", "plan"] });
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not hire employee"); }
    finally { setSavingEmployee(false); }
  }
  async function decideApproval(id: number, status: "approved" | "rejected") {
    try { await request(`/api/approvals/${id}`, { method: "PATCH", body: JSON.stringify({ status, decision_note: status === "approved" ? "Approved by founder in dashboard." : "Rejected by founder in dashboard." }) }); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not update approval"); }
  }
  async function toggleEmployee(employee: Employee) {
    try { await request(`/api/employees/${employee.id}`, { method: "PATCH", body: JSON.stringify({ active: !employee.active }) }); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not update employee"); }
  }
  async function removeEmployee(id: number) {
    if (!window.confirm("Remove this AI employee?")) return;
    try { await request(`/api/employees/${id}`, { method: "DELETE" }); await refresh(); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not remove employee"); }
  }

  const nav = (value: Tab, label: string, icon: ReactNode) => <button className={`nav-item ${tab === value ? "active" : ""}`} onClick={() => setTab(value)}>{icon}{label}{tab === value && <span className="nav-dot"/>}</button>;
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Sparkles size={19}/></div><div><strong>Naveen<span>Tech</span></strong><small>OPERATING SYSTEM</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      {nav("overview", "Command center", <Layers3 size={17}/>)}{nav("missions", "All missions", <Workflow size={17}/>)}
      <div className="sidebar-divider"/><div className="workspace-label">YOUR COMPANY</div>
      <button className="nav-item" onClick={() => setTab("overview")}><Bot size={17}/> CEO Office</button>
      {nav("departments", "Departments", <Building2 size={17}/>)}{nav("employees", "AI Employees", <Users2 size={17}/>)}{nav("approvals", "Approvals", <ShieldCheck size={17}/>)}
      <div className="sidebar-bottom"><div className="user-avatar">N</div><div><strong>Founder workspace</strong><small>Local environment</small></div><span className="online-dot"/></div>
    </aside>

    <section className="main-panel">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{({overview:"Command center",missions:"All missions",departments:"Departments",employees:"AI employees",approvals:"Approval center"})[tab]}</strong></div><div className="top-actions"><span className={`system-status ${apiOnline ? "is-online" : "is-offline"}`}><i/> {apiOnline ? "API connected" : "API disconnected"}</span><button className="icon-button" onClick={() => void refresh()} aria-label="Refresh"><RefreshCw size={16}/></button><div className="user-avatar small">N</div></div></header>
      <div className="content">
        {tab === "overview" && <>
          <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={13}/> AUTONOMOUS COMPANY</div><h1>Make it happen<span>.</span></h1><p>Give your CEO a goal. Your departments will take it from there.</p></div><div className="date-chip"><Activity size={14}/> LIVE WORKSPACE</div></div>
          <form className="mission-box" onSubmit={submitGoal}><div className="mission-top"><div className="ceo-icon"><Bot size={19}/></div><div><strong>Talk to your CEO</strong><small>Describe an outcome, not a checklist.</small></div><span className="model-tag">CEO AGENT <i/></span></div>
            <textarea value={goal} onChange={e => setGoal(e.target.value)} placeholder="Example: Build a customer support portal with ticket tracking, email notifications and an admin dashboard..." rows={3}/>
            <div className="mission-bottom"><span><span className="sparkle">✧</span> CEO will plan and delegate this mission</span><button className="submit-button" disabled={loading || goal.trim().length < 8}>{loading ? "Planning..." : "Launch mission"} <Send size={15}/></button></div>
          </form>
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-icon purple"><Layers3 size={17}/></div><span>MISSIONS CREATED</span><strong>{String(tasks.length).padStart(2,"0")}</strong><small>Across your workspace</small></div>
            <div className="stat-card"><div className="stat-icon blue"><Users2 size={17}/></div><span>DELEGATED WORK ITEMS</span><strong>{String(workCount).padStart(2,"0")}</strong><small>Assigned by department managers</small></div>
            <div className="stat-card"><div className="stat-icon green"><CheckCircle2 size={17}/></div><span>COMPLETED</span><strong>{String(completedCount).padStart(2,"0")}</strong><small>Work items marked completed</small></div>
            <div className="stat-card"><div className="stat-icon orange"><Cpu size={17}/></div><span>AI PROVIDER</span><strong className="provider-value">{(config?.provider ?? "loading").toUpperCase()}</strong><small>{config?.configured ? config.model : "Provider key not configured"}</small></div>
          </div>
          <div className="section-heading"><div><h2>Mission control</h2><p>Your CEO's plans and department assignments.</p></div><button className="text-action" onClick={() => setTab("missions")}>View all missions <ArrowUpRight size={14}/></button></div>
          <MissionPanel tasks={tasks.slice(0,3)} activeTask={activeTask} onSelect={id => {setSelected(id);setTab("missions");}} onUpdate={updateWork} onExecute={executeTask} executingTask={executingTask}/>
          <div className="section-heading section-spaced"><div><h2>Company departments</h2><p>Managers and their current AI workforce.</p></div><button className="text-action" onClick={() => setTab("departments")}>Manage departments <ArrowUpRight size={14}/></button></div>
          <DepartmentGrid teams={teams}/>
        </>}
        {tab === "missions" && <><PageHeading eyebrow="WORKSPACE / MISSIONS" title="Mission control" subtitle="Track every CEO plan and update the status of delegated work."/><MissionPanel tasks={tasks} activeTask={activeTask} onSelect={setSelected} onUpdate={updateWork} onExecute={executeTask} executingTask={executingTask}/></>}
        {tab === "departments" && <><PageHeading eyebrow="YOUR COMPANY" title="Department managers" subtitle="Each department owns a specialist team. Add AI employees from the workforce page."/><DepartmentGrid teams={teams}/></>}
        {tab === "approvals" && <><PageHeading eyebrow="FOUNDER CONTROL / APPROVALS" title="Approval center" subtitle="Review QA sign-offs and other requests before work is accepted or sensitive actions proceed."/><div className="approval-list">{approvals.length===0?<div className="empty-state"><div className="empty-icon"><ShieldCheck size={22}/></div><strong>No pending approvals</strong><p>New QA sign-offs and founder requests will appear here.</p></div>:approvals.map(item=><div className="approval-card" key={item.id}><div className="approval-card-top"><strong>{pretty(item.action)}</strong><span className="status-pill">PENDING</span></div><p>{item.description}</p><small>{item.task_id?`Mission #${item.task_id}`:"Company-level request"} · {new Date(item.created_at).toLocaleString()}</small><div className="approval-actions"><button className="approve-button" onClick={()=>void decideApproval(item.id,"approved")}>Approve</button><button className="reject-button" onClick={()=>void decideApproval(item.id,"rejected")}>Reject</button></div></div>)}</div></>}
        {tab === "employees" && <><PageHeading eyebrow="YOUR COMPANY / WORKFORCE" title="AI employees" subtitle="Create specialist agents and control their model, budget and allowed tools."/>
          <div className="employee-layout"><form className="employee-form" onSubmit={createEmployee}><div className="form-title"><div className="ceo-icon"><Plus size={18}/></div><div><strong>Hire an AI employee</strong><small>Register a specialist profile with its model, budget and permissions.</small></div></div>
            <label>Employee name<input required minLength={2} value={employeeForm.name} onChange={e=>setEmployeeForm({...employeeForm,name:e.target.value})} placeholder="e.g. API Integration Specialist"/></label>
            <label>Role / specialty<input required value={employeeForm.role} onChange={e=>setEmployeeForm({...employeeForm,role:e.target.value})} placeholder="e.g. REST API developer"/></label>
            <label>Department<select value={employeeForm.department} onChange={e=>setEmployeeForm({...employeeForm,department:e.target.value})}>{departments.map(d=><option key={d}>{d}</option>)}</select></label>
            <label>AI model<select value={employeeForm.model} onChange={e=>setEmployeeForm({...employeeForm,model:e.target.value})}><option>gpt-4o-mini</option><option>gpt-4.1-mini</option><option>gpt-4o</option></select></label>
            <label>Monthly budget (USD)<input type="number" min="0" max="500" step="0.5" value={employeeForm.monthly_budget_usd} onChange={e=>setEmployeeForm({...employeeForm,monthly_budget_usd:e.target.value})}/></label>
            <div className="permission-title">ALLOWED PERMISSIONS</div><div className="permission-list">{["read","plan","code","test","github_read"].map(p=><label className="check-label" key={p}><input type="checkbox" checked={employeeForm.permissions.includes(p)} onChange={e=>setEmployeeForm({...employeeForm,permissions:e.target.checked?[...employeeForm.permissions,p]:employeeForm.permissions.filter(x=>x!==p)})}/>{pretty(p)}</label>)}</div>
            <button className="submit-button full-button" disabled={savingEmployee}>{savingEmployee?"Creating profile...":"Create AI employee"} <Plus size={15}/></button>
          </form>
          <div className="employee-list"><div className="section-heading"><div><h2>Current workforce</h2><p>{employees.length} registered AI employees</p></div><select className="filter-select" value={departmentFilter} onChange={e=>setDepartmentFilter(e.target.value)}><option>All</option>{departments.map(d=><option key={d}>{d}</option>)}</select></div>
            {filteredEmployees.length===0?<div className="empty-state"><div className="empty-icon"><Users2 size={22}/></div><strong>No employees yet</strong><p>Create your first AI employee using the form.</p></div>:filteredEmployees.map(emp=><div className="employee-card" key={emp.id}><div className={`work-icon ${meta[emp.department]?.color??"slate"}`}>{meta[emp.department]?.icon??"◎"}</div><div className="employee-info"><strong>{emp.name}</strong><small>{emp.role} · {emp.department}</small><p>{emp.model} · ${emp.monthly_budget_usd.toFixed(2)}/month</p><div className="permission-chips">{emp.permissions.map(p=><span key={p}>{p}</span>)}</div></div><div className="employee-actions"><span className={emp.active?"active-label":"paused-label"}>{emp.active?"ACTIVE":"PAUSED"}</span><button className="icon-button" title={emp.active?"Pause employee":"Activate employee"} onClick={()=>void toggleEmployee(emp)}>{emp.active?<Pause size={14}/>:<Play size={14}/>}</button><button className="icon-button danger-icon" title="Remove employee" onClick={()=>void removeEmployee(emp.id)}><Trash2 size={14}/></button></div></div>)}
          </div></div></>}
        {executionMessage && <div className="success-banner">{executionMessage}<button onClick={() => setExecutionMessage("")}>Dismiss</button></div>}
        {error && <div className="error-banner">{error}</div>}
        {tab === "overview" && budget && <div className="budget-strip"><div><strong>Monthly AI spend</strong><small>Estimated usage cost · current month</small></div><b>${budget.spent_usd.toFixed(4)} <small>/ ${budget.task_budget_cap_usd.toFixed(2)} per mission cap</small></b></div>}
        <footer>NAVEEN TECH <span>·</span> SUPERVISED AI WORKSPACE <span>·</span> FOUNDER CONTROLLED</footer>
      </div>
    </section>
  </main>;
}

function PageHeading({eyebrow,title,subtitle}:{eyebrow:string;title:string;subtitle:string}) { return <div className="page-heading"><div className="eyebrow"><Sparkles size={13}/>{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>; }

function MissionPanel({tasks,activeTask,onSelect,onUpdate,onExecute,executingTask}:{tasks:Task[];activeTask:Task|null;onSelect:(id:number)=>void;onUpdate:(taskId:number,index:number,status:string)=>void;onExecute:(taskId:number)=>void;executingTask:number|null}) {
  return <div className="mission-layout"><div className="mission-list">{tasks.length===0?<div className="empty-state"><div className="empty-icon"><GitBranch size={22}/></div><strong>Your first mission starts here</strong><p>Submit a goal from Command Center. Your CEO will create a department plan.</p></div>:tasks.map(task=><button key={task.id} className={`mission-row ${activeTask?.id===task.id?"selected":""}`} onClick={()=>onSelect(task.id)}><div className="mission-row-icon"><Workflow size={17}/></div><div className="mission-row-copy"><strong>{task.title}</strong><small>{task.plan.length} work items · {new Date(task.created_at).toLocaleDateString()}</small></div><span className={`task-status status-${task.status}`}>{pretty(task.status)}</span></button>)}</div>
  <div className="detail-panel">{activeTask?<><div className="detail-header"><div><span className="eyebrow">CEO EXECUTION PLAN</span><h3>{activeTask.title}</h3></div><div className="detail-actions"><span className="status-pill"><CircleDot size={12}/>{pretty(activeTask.status).toUpperCase()}</span><button className="submit-button" disabled={executingTask!==null||activeTask.status==="in_progress"} onClick={()=>onExecute(activeTask.id)}>{executingTask===activeTask.id?"Executing...":"Run AI team"}<Send size={13}/></button></div></div><p className="goal-text">{activeTask.goal}</p><div className="timeline-label">DEPARTMENT DELEGATION <span>{activeTask.plan.length} ITEMS</span></div><div className="timeline">{activeTask.plan.map((item,index)=>{const m=meta[item.department]??meta.Operations;return <div className="work-item" key={index}><div className={`work-icon ${m.color}`}>{m.icon}</div><div className="work-copy"><strong>{item.title}</strong><small>{item.department} Manager</small><p>{item.description}</p>{item.result&&<div className="agent-result"><strong>Agent deliverable</strong><pre>{item.result}</pre></div>}{item.error&&<div className="error-banner">{item.error}</div>}<select className="work-status-select" value={item.status} onChange={e=>onUpdate(activeTask.id,index,e.target.value)}>{statusOptions.map(s=><option key={s} value={s}>{pretty(s)}</option>)}</select></div></div>})}</div></>:<div className="detail-empty"><Bot size={25}/><strong>Select a mission</strong><span>Execution plans will appear here.</span></div>}</div></div>;
}

function DepartmentGrid({teams}:{teams:Department[]}) {
  return <div className="department-grid">{teams.map(team=>{const m=meta[team.name]??meta.Operations;return <div className="department-card" key={team.name}><div className={`work-icon ${m.color}`}>{m.icon}</div><strong>{team.name}</strong><small>{team.manager}</small><p>{team.purpose}</p><div className="department-foot"><span>{team.employee_count} employees</span><span>{team.active_count} active</span></div></div>})}</div>;
}
