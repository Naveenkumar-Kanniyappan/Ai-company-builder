import { FormEvent, useCallback, useEffect, useState } from "react";
import { Activity, ArrowUpRight, Bot, CheckCircle2, CircleDot, Command, Cpu, GitBranch, Layers3, Plus, RefreshCw, Send, Sparkles, Users2, Workflow } from "lucide-react";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";
type WorkItem = { department: string; title: string; description: string; status: string };
type Task = { id: number; title: string; goal: string; status: string; plan: WorkItem[]; created_at: string };

const departmentMeta: Record<string, { color: string; icon: string }> = {
  Research: { color: "violet", icon: "◈" }, Development: { color: "blue", icon: "⌘" },
  QA: { color: "green", icon: "✓" }, DevOps: { color: "orange", icon: "⌁" },
  Marketing: { color: "pink", icon: "✳" }, Operations: { color: "slate", icon: "◎" },
};

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goal, setGoal] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`${API}/api/tasks`);
      if (!response.ok) throw new Error("Could not load tasks");
      setTasks(await response.json());
      setError("");
    } catch { setError("Backend is not reachable. Start the API at localhost:8000."); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  const activeTask = tasks.find(task => task.id === selected) ?? tasks[0] ?? null;

  async function submitGoal(event: FormEvent) {
    event.preventDefault();
    if (goal.trim().length < 8 || loading) return;
    setLoading(true); setError("");
    try {
      const response = await fetch(`${API}/api/tasks`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal: goal.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail ?? "Could not create task");
      setGoal(""); setSelected(data.id); await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong"); }
    finally { setLoading(false); }
  }

  const workCount = tasks.reduce((sum, task) => sum + task.plan.length, 0);
  return <main className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Command size={19}/></div><div><strong>company<span>.ai</span></strong><small>OPERATING SYSTEM</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="nav-item active"><Layers3 size={17}/> Command center <span className="nav-dot"/></button>
      <button className="nav-item" onClick={() => void refresh()}><Workflow size={17}/> All missions</button>
      <div className="sidebar-divider"/>
      <div className="workspace-label">YOUR COMPANY</div>
      {["CEO Office", "Research", "Development", "Quality Assurance", "DevOps"].map((name, i) =>
        <div className="team-item" key={name}><span className={`team-avatar avatar-${i}`}>{["✦","R","D","Q","↗"][i]}</span>{name}<span className="team-status"/></div>)}
      <div className="sidebar-bottom"><div className="user-avatar">N</div><div><strong>Founder workspace</strong><small>Local environment</small></div><span className="online-dot"/></div>
    </aside>

    <section className="main-panel">
      <header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Command center</strong></div><div className="top-actions"><span className="system-status"><i/> Systems operational</span><button className="icon-button" onClick={() => void refresh()} aria-label="Refresh"><RefreshCw size={16}/></button><div className="user-avatar small">N</div></div></header>
      <div className="content">
        <div className="welcome-row"><div><div className="eyebrow"><Sparkles size={13}/> AUTONOMOUS COMPANY</div><h1>Make it happen<span>.</span></h1><p>Give your CEO a goal. Your departments will take it from there.</p></div><div className="date-chip"><Activity size={14}/> LIVE WORKSPACE</div></div>

        <form className="mission-box" onSubmit={submitGoal}>
          <div className="mission-top"><div className="ceo-icon"><Bot size={19}/></div><div><strong>Talk to your CEO</strong><small>Describe an outcome, not a checklist.</small></div><span className="model-tag">CEO AGENT <i/></span></div>
          <textarea value={goal} onChange={e => setGoal(e.target.value)} placeholder="Example: Build a customer support portal with ticket tracking, email notifications and an admin dashboard..." rows={3}/>
          <div className="mission-bottom"><span><span className="sparkle">✧</span> CEO will plan and delegate this mission</span><button className="submit-button" disabled={loading || goal.trim().length < 8}>{loading ? "Planning..." : "Launch mission"} <Send size={15}/></button></div>
        </form>
        {error && <div className="error-banner">{error}</div>}

        <div className="stats-grid">
          <div className="stat-card"><div className="stat-icon purple"><Layers3 size={17}/></div><span>MISSIONS CREATED</span><strong>{tasks.length.toString().padStart(2,"0")}</strong><small>Across your workspace</small></div>
          <div className="stat-card"><div className="stat-icon blue"><Users2 size={17}/></div><span>DELEGATED WORK ITEMS</span><strong>{workCount.toString().padStart(2,"0")}</strong><small>Assigned by department managers</small></div>
          <div className="stat-card"><div className="stat-icon green"><CheckCircle2 size={17}/></div><span>COMPLETED</span><strong>00</strong><small>Execution engine coming next</small></div>
          <div className="stat-card"><div className="stat-icon orange"><Cpu size={17}/></div><span>AI PROVIDER</span><strong className="provider-value">OLLAMA</strong><small>Configurable in backend .env</small></div>
        </div>

        <div className="section-heading"><div><h2>Mission control</h2><p>Your CEO's plans and department assignments.</p></div><span className="count-pill">{tasks.length} TOTAL</span></div>
        <div className="mission-layout">
          <div className="mission-list">
            {tasks.length === 0 ? <div className="empty-state"><div className="empty-icon"><GitBranch size={22}/></div><strong>Your first mission starts here</strong><p>Submit a goal above. The CEO will break it down and assign department managers.</p></div> :
              tasks.map(task => <button key={task.id} className={`mission-row ${activeTask?.id === task.id ? "selected" : ""}`} onClick={() => setSelected(task.id)}><div className="mission-row-icon"><Workflow size={17}/></div><div className="mission-row-copy"><strong>{task.title}</strong><small>{task.plan.length} department assignments · {new Date(task.created_at).toLocaleDateString()}</small></div><ArrowUpRight size={15}/></button>)}
          </div>
          <div className="detail-panel">
            {activeTask ? <><div className="detail-header"><div><span className="eyebrow">CEO EXECUTION PLAN</span><h3>{activeTask.title}</h3></div><span className="status-pill"><CircleDot size={12}/> PLANNED</span></div><p className="goal-text">{activeTask.goal}</p><div className="timeline-label">DEPARTMENT DELEGATION <span>{activeTask.plan.length} ITEMS</span></div><div className="timeline">{activeTask.plan.map((item, index) => { const meta = departmentMeta[item.department] ?? departmentMeta.Operations; return <div className="work-item" key={index}><div className={`work-icon ${meta.color}`}>{meta.icon}</div><div className="work-copy"><strong>{item.title}</strong><small>{item.department} Manager</small><p>{item.description}</p></div><span className="queued">QUEUED</span></div>; })}</div></> :
              <div className="detail-empty"><Bot size={25}/><strong>Select a mission</strong><span>Execution plans will appear here.</span></div>}
          </div>
        </div>
        <footer>AI COMPANY BUILDER <span>·</span> FOUNDATION V0.1.0 <span>·</span> BUILT FOR AUTONOMOUS WORK</footer>
      </div>
    </section>
  </main>;
}
