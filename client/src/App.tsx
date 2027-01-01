import { useEffect, useState, createContext, useContext } from "react";
import {
  Routes,
  Route,
  Navigate,
  NavLink,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  Columns3,
  Users,
  LogOut,
  Sparkles,
  Plus,
  Bell,
  Search,
  Trash2,
  CalendarDays,
  CheckCircle2,
  ArrowUpRight,
  MoreHorizontal,
  Moon,
  Sun,
} from "lucide-react";
import { api } from "./api";
type U = { id: number; name: string; email: string; role: string };
type T = {
  id: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  due_date: string | null;
  project_id: number | null;
  project_name?: string;
  assignee_id: number | null;
  assignee_name?: string;
};
type P = {
  id: number;
  name: string;
  description: string;
  color: string;
  task_count: number;
  completed_count: number;
};
type M = {
  id: number;
  name: string;
  email: string;
  role: string;
  assigned_tasks: number;
  tasks?: { id: number; title: string; status: string }[];
};
type SearchResult = {
  id: string;
  title: string;
  subtitle: string;
  path: string;
};
const C = createContext<any>(null),
  useUser = () => useContext(C);
function Login() {
  const { setUser } = useUser(),
    [mode, S] = useState("login"),
    [name, N] = useState(""),
    [email, E] = useState(""),
    [password, W] = useState(""),
    [error, X] = useState(""),
    [pendingVerification, setPendingVerification] = useState(false),
    [verificationUrl, setVerificationUrl] = useState(""),
    [loginRole, setLoginRole] = useState<"owner" | "member">(
      () => {
        const storedRole = localStorage.getItem("tf_login_role");
        return storedRole === "member" ? "member" : "owner";
      },
    );
  async function go(e: React.FormEvent) {
    e.preventDefault();
    try {
      const r = await api.post("/auth/" + mode, {
        name,
        email,
        password,
        role: loginRole,
      });
      if (r.data.verificationRequired) {
        setPendingVerification(true);
        setVerificationUrl(r.data.verificationUrl || "");
        X("");
        return;
      }
      localStorage.setItem("tf_token", r.data.token);
      localStorage.removeItem("tf_login_role");
      setUser(r.data.user);
    } catch (e: any) {
      X(e.response?.data?.message || "Could not connect to API");
    }
  }
  async function resendVerification() {
    try {
      const response = await api.post("/auth/resend-verification", { email });
      setVerificationUrl(response.data.verificationUrl || "");
      X("");
    } catch (caught: any) {
      X(caught.response?.data?.message || "Could not resend verification.");
    }
  }
  return (
    <div className="login">
      <div className="login-art">
        <div className="brand">
          <Sparkles /> taskflow
        </div>
        <div>
          <small>YOUR WORKSPACE, IN FLOW</small>
          <h1>
            Big ideas.
            <br />
            <i>Clear progress.</i>
          </h1>
          <p>
            Bring your projects, people and priorities together in one focused
            space.
          </p>
          <div className="art-card">
            ✦ &nbsp; Weekly progress <b>82%</b>
          </div>
        </div>
      </div>
      <form onSubmit={go}>
        {pendingVerification ? (
          <div className="auth-success">
            <small>CHECK YOUR EMAIL</small>
            <h2>Verify your account</h2>
            <p>A verification link was sent to <b>{email}</b>.</p>
            {verificationUrl && (
              <div className="test-verification">
                <small>LOCAL TEST LINK</small>
                <a href={verificationUrl}>{verificationUrl}</a>
              </div>
            )}
            <button type="button" className="primary" onClick={resendVerification}>
              Resend verification
            </button>
            {error && <div className="error">{error}</div>}
          </div>
        ) : (
          <>
        <small>WELCOME TO TASKFLOW</small>
        <h2>
          {mode === "login"
            ? `Sign in as ${loginRole.charAt(0).toUpperCase() + loginRole.slice(1)}`
            : `Create ${loginRole.charAt(0).toUpperCase() + loginRole.slice(1)} account`}
        </h2>
        <p>
          {mode === "login"
            ? "Sign in to access your workspace."
            : "Create your workspace account."}
        </p>
        <div
          className="role-picker"
          aria-label={mode === "login" ? "Login role" : "Account role"}
        >
            {(mode === "register"
              ? (["owner", "member"] as const)
              : (["owner", "member"] as const)
            ).map((role) => (
              <button
                type="button"
                key={role}
                className={loginRole === role ? "active" : ""}
                onClick={() => {
                  setLoginRole(role);
                  localStorage.setItem("tf_login_role", role);
                  X("");
                }}
              >
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </button>
            ))}
        </div>
        {mode === "register" && (
          <label>
            Name
            <input value={name} onChange={(e) => N(e.target.value)} required />
          </label>
        )}
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => E(e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            minLength={8}
            value={password}
            onChange={(e) => W(e.target.value)}
            required
          />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="primary">
          {mode === "login" ? "Sign in" : "Create account"} →
        </button>
        {mode === "login" && (
          <NavLink className="forgot-link" to="/forgot-password">
            Forgot your password?
          </NavLink>
        )}
        <p className="switch">
          {mode === "login" ? "New to TaskFlow?" : "Already registered?"}{" "}
          <button
            type="button"
            onClick={() => {
              S(mode === "login" ? "register" : "login");
              X("");
            }}
          >
            {mode === "login" ? "Create account" : "Sign in"}
          </button>
        </p>
          </>
        )}
      </form>
    </div>
  );
}
function AuthPage({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="login">
      <div className="login-art">
        <div className="brand"><Sparkles /> taskflow</div>
        <div>
          <small>YOUR WORKSPACE, IN FLOW</small>
          <h1>Big ideas.<br /><i>Clear progress.</i></h1>
          <p>Bring your projects, people and priorities together in one focused space.</p>
        </div>
      </div>
      <div className="auth-card">
        <small>WELCOME TO TASKFLOW</small>
        <h2>{title}</h2>
        <p>{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const response = await api.post("/auth/forgot-password", { email });
      setMessage(response.data.message);
    } catch (caught: any) {
      setError(caught.response?.data?.message || "Could not request a reset.");
    }
  }

  return (
    <AuthPage title="Reset your password" subtitle="Enter your account email.">
      <form onSubmit={submit}>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        {message && <div className="auth-success">{message}</div>}
        {error && <div className="error">{error}</div>}
        <button className="primary">Send reset link</button>
        <NavLink className="forgot-link" to="/login">Back to sign in</NavLink>
      </form>
    </AuthPage>
  );
}

function VerifyEmail() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email...");

  useEffect(() => {
    const token = params.get("token");
    if (!token) {
      setStatus("error");
      setMessage("Verification link is missing.");
      return;
    }
    api.post("/auth/verify-email", { token })
      .then((response) => {
        setStatus("success");
        setMessage(response.data.message);
      })
      .catch((caught) => {
        setStatus("error");
        setMessage(caught.response?.data?.message || "Verification failed.");
      });
  }, [params]);

  return (
    <AuthPage title="Email verification" subtitle="TaskFlow account security">
      <div className={status === "error" ? "error" : "auth-success"}>{message}</div>
      <NavLink className="forgot-link" to="/login">Go to sign in</NavLink>
    </AuthPage>
  );
}

function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      const response = await api.post("/auth/reset-password", {
        token: params.get("token"),
        password,
      });
      setMessage(response.data.message);
    } catch (caught: any) {
      setError(caught.response?.data?.message || "Could not reset password.");
    }
  }

  return (
    <AuthPage title="Choose a new password" subtitle="Use at least 8 characters.">
      <form onSubmit={submit}>
        <label>New password<input type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <label>Confirm password<input type="password" minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required /></label>
        {message && <div className="auth-success">{message}</div>}
        {error && <div className="error">{error}</div>}
        <button className="primary">Update password</button>
        <NavLink className="forgot-link" to="/login">Back to sign in</NavLink>
      </form>
    </AuthPage>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = useUser(),
    [theme, setTheme] = useState<"light" | "dark">(() =>
      localStorage.getItem("tf_theme") === "dark" ? "dark" : "light",
    ),
    [notificationsOpen, setNotificationsOpen] = useState(false),
    [confirmLogout, setConfirmLogout] = useState(false),
    [query, setQuery] = useState(""),
    [searchResults, setSearchResults] = useState<SearchResult[]>([]),
    [searchLoading, setSearchLoading] = useState(false),
    [searchError, setSearchError] = useState(""),
    nav = useNavigate();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("tf_theme", theme);
  }, [theme]);
  useEffect(() => {
    const term = query.trim().toLowerCase();
    if (term.length < 2) {
      setSearchResults([]);
      setSearchError("");
      setSearchLoading(false);
      return;
    }
    let active = true;
    setSearchLoading(true);
    setSearchError("");
    Promise.allSettled([
      api.get("/tasks"),
      api.get("/projects"),
      api.get("/team"),
    ])
      .then((responses) => {
        if (!active) return;
        const tasks: T[] =
          responses[0].status === "fulfilled"
            ? responses[0].value.data.tasks
            : [];
        const projects: P[] =
          responses[1].status === "fulfilled"
            ? responses[1].value.data.projects
            : [];
        const members: M[] =
          responses[2].status === "fulfilled"
            ? responses[2].value.data.members
            : [];
        if (responses.every((response) => response.status === "rejected")) {
          setSearchResults([]);
          setSearchError("Search is unavailable right now.");
          return;
        }
        const results: SearchResult[] = [
          ...tasks
            .filter((task) =>
              `${task.title} ${task.description} ${task.project_name || ""}`
                .toLowerCase()
                .includes(term),
            )
            .map((task) => ({
              id: `task-${task.id}`,
              title: task.title,
              subtitle: `Task · ${task.status.replace("_", " ")}`,
              path: "/board",
            })),
          ...projects
            .filter((project) =>
              `${project.name} ${project.description}`
                .toLowerCase()
                .includes(term),
            )
            .map((project) => ({
              id: `project-${project.id}`,
              title: project.name,
              subtitle: "Project",
              path: "/projects",
            })),
          ...members
            .filter((member) =>
              `${member.name} ${member.role} ${member.email || ""}`
                .toLowerCase()
                .includes(term),
            )
            .map((member) => ({
              id: `member-${member.id}`,
              title: member.name,
              subtitle: `Team · ${member.role}`,
              path: "/team",
            })),
        ];
        setSearchResults(results.slice(0, 10));
      })
      .finally(() => {
        if (active) setSearchLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);
  function signOutCurrentRole() {
    localStorage.setItem("tf_login_role", user?.role || "member");
    logout();
  }
  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span>
            <Sparkles />
          </span>{" "}
          taskflow
        </div>
        <div className="workspace">
          <b>W</b>
          <span>
            <strong>Workspace</strong>
            <small>Personal workspace</small>
          </span>
          ⌄
        </div>
        <small className="navtitle">WORKSPACE</small>
        <nav>
          <NavLink to="/" end>
            <LayoutDashboard />
            Overview
          </NavLink>
          <NavLink to="/projects">
            <FolderKanban />
            Projects
          </NavLink>
          <NavLink to="/board">
            <Columns3 />
            My tasks
          </NavLink>
          <NavLink to="/team">
            <Users />
            Team
          </NavLink>
        </nav>
        <div className="sidebottom">
          <div className="tip">
            <Sparkles />
            <b>Make work flow</b>
            <p>Keep your projects moving with a clear plan.</p>
          </div>
          <div className="profile">
            <b>
              {user?.name
                ?.split(" ")
                .map((x: string) => x[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </b>
            <span>
              <strong>{user?.name}</strong>
              <small>{user?.role}</small>
            </span>
            <button onClick={logout} aria-label="Log out">
              <LogOut />
            </button>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <span>
            Workspace　/　<strong>Overview</strong>
          </span>
          <div className="header-actions">
            <div className="search-wrap">
              <label>
              <Search />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search tasks, projects, team"
                  aria-label="Search tasks, projects, and team"
                />
              </label>
              {query.trim().length >= 2 && (
                <div className="search-results">
                  {searchLoading && <p>Searching...</p>}
                  {!searchLoading && searchError && (
                    <p className="search-error">{searchError}</p>
                  )}
                  {!searchLoading &&
                    !searchError &&
                    searchResults.length === 0 && (
                      <p>No matching tasks, projects, or team members.</p>
                    )}
                  {!searchLoading &&
                    searchResults.map((result) => (
                      <button
                        key={result.id}
                        onClick={() => {
                          nav(result.path);
                          setQuery("");
                        }}
                      >
                        <b>{result.title}</b>
                        <small>{result.subtitle}</small>
                      </button>
                    ))}
                </div>
              )}
            </div>
            <button
              className="icon-button"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
              title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}
            >
              {theme === "light" ? <Moon /> : <Sun />}
            </button>
            <div className="notification-wrap">
              <button
                className="icon-button"
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                aria-label="Notifications"
                aria-expanded={notificationsOpen}
              >
                <Bell />
              </button>
              {notificationsOpen && (
                <div className="notification-panel">
                  <div>
                    <b>Notifications</b>
                    <button
                      onClick={() => setNotificationsOpen(false)}
                      aria-label="Close notifications"
                    >
                      ×
                    </button>
                  </div>
                  <p>You're all caught up.</p>
                  <small>No new notifications right now.</small>
                </div>
              )}
            </div>
            <button
              className="profile-avatar"
              onClick={() => setConfirmLogout(true)}
              aria-label={`Sign out as ${user?.role || "member"}`}
              title={`Sign out as ${user?.role || "member"}`}
            >
              {user?.name?.[0]}
            </button>
          </div>
        </header>
        <section className="content">{children}</section>
      </main>
      {confirmLogout && (
        <Modal
          title="Sign out?"
          close={() => setConfirmLogout(false)}
        >
          <p className="confirm-copy">
            Are you sure you want to sign out as {user?.role || "member"}?
          </p>
          <div className="confirm-actions">
            <button
              className="secondary"
              onClick={() => setConfirmLogout(false)}
            >
              No
            </button>
            <button className="primary" onClick={signOutCurrentRole}>
              Yes, sign out
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
function Dashboard() {
  const { user } = useUser(),
    [d, D] = useState<any>(null),
    [show, S] = useState(false),
    [title, T] = useState("");
  const load = () => api.get("/dashboard").then((r) => D(r.data));
  useEffect(() => {
    load();
  }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    await api.post("/tasks", { title });
    S(false);
    T("");
    load();
  }
  const pct = d?.tasks.total
    ? Math.round((d.tasks.done / d.tasks.total) * 100)
    : 0;
  return (
    <>
      <div className="heading">
        <div>
          <small>YOUR WORKSPACE</small>
          <h1>Good to see you, {user?.name?.split(" ")[0]} ✦</h1>
          <p>Here's what's happening across your projects today.</p>
        </div>
        <button className="primary" onClick={() => S(true)}>
          <Plus /> New task
        </button>
      </div>
      <div className="hero">
        <small>YOUR WEEK AT A GLANCE</small>
        <h2>
          Make space for
          <br />
          your best work.
        </h2>
        <p>Small steps add up. Keep your focus on what matters most.</p>
        <NavLink to="/board">View my tasks ↗</NavLink>
        <div className="hero-widget">
          <small>WEEKLY PROGRESS</small>
          <b>{pct}%</b>
          <div className="track">
            <i style={{ width: pct + "%" }} />
          </div>
          <small>Keep it moving ✨</small>
        </div>
      </div>
      <div className="sectiontitle">
        <div>
          <h2>Workspace overview</h2>
          <p>A snapshot of your team's progress.</p>
        </div>
      </div>
      <div className="stats">
        {[
          [
            "Total projects",
            d?.projects.total ?? "—",
            "Across your workspace",
            "violet",
          ],
          [
            "Total tasks",
            d?.tasks.total ?? "—",
            `${d?.tasks.todo ?? 0} waiting to start`,
            "blue",
          ],
          [
            "In progress",
            d?.tasks.in_progress ?? "—",
            "Tasks being worked on",
            "orange",
          ],
          [
            "Completed",
            d?.tasks.done ?? "—",
            `${pct}% completion rate`,
            "green",
          ],
        ].map((x) => (
          <article key={x[0]}>
            <span className={"staticon " + x[3]}>
              <FolderKanban />
            </span>
            <small>{x[0]}</small>
            <b>{x[1]}</b>
            <em>{x[2]}</em>
          </article>
        ))}
      </div>
      <div className="lower">
        <article className="panel">
          <div className="panelhead">
            <div>
              <h3>Recent tasks</h3>
              <p>The latest activity in your workspace.</p>
            </div>
            <NavLink to="/board">View all ↗</NavLink>
          </div>
          {d?.recent?.length ? (
            d.recent.map((t: T) => (
              <div className="taskrow" key={t.id}>
                <span className="check">{t.status === "done" ? "✓" : ""}</span>
                <span>
                  <b>{t.title}</b>
                  <small>
                    {t.project_name || "No project"} ·{" "}
                    {t.assignee_name || "Unassigned"}
                  </small>
                </span>
                <em className={"priority " + t.priority}>{t.priority}</em>
                <i className={"pill " + t.status}>
                  {t.status.replace("_", " ")}
                </i>
              </div>
            ))
          ) : (
            <div className="empty">No tasks yet. Create your first task.</div>
          )}
        </article>
        <article className="panel">
          <div className="panelhead">
            <div>
              <h3>Task progress</h3>
              <p>Workspace completion.</p>
            </div>
          </div>
          <div
            className="ring"
            style={{
              background: `conic-gradient(#8171e5 ${pct * 3.6}deg,#eeedf5 0)`,
            }}
          >
            <div>
              <b>{pct}%</b>
              <small>Completed</small>
            </div>
          </div>
          <div className="legend">
            <span>
              ● To do <b>{d?.tasks.todo ?? 0}</b>
            </span>
            <span>
              ● In progress <b>{d?.tasks.in_progress ?? 0}</b>
            </span>
            <span>
              ● Done <b>{d?.tasks.done ?? 0}</b>
            </span>
          </div>
        </article>
      </div>
      {show && (
        <Modal title="Create task" close={() => S(false)}>
          <form onSubmit={add}>
            <label>
              Task title
              <input
                value={title}
                onChange={(e) => T(e.target.value)}
                required
              />
            </label>
            <button className="primary">Create task</button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal">
        <div>
          <h2>{title}</h2>
          <button onClick={close}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}
function Projects() {
  const { user } = useUser(),
    [items, I] = useState<P[]>([]),
    [show, S] = useState(false),
    [name, N] = useState(""),
    [desc, Q] = useState(""),
    [err, E] = useState("");
  const load = () => api.get("/projects").then((r) => I(r.data.projects));
  useEffect(() => {
    load();
  }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api.post("/projects", { name, description: desc });
      S(false);
      N("");
      Q("");
      load();
    } catch (e: any) {
      E(e.response?.data?.message || "Unable to save");
    }
  }
  async function del(id: number) {
    if (confirm("Delete this project?")) {
      await api.delete("/projects/" + id);
      load();
    }
  }
  return (
    <>
      <div className="heading">
        <div>
          <small>PLAN AND ORGANIZE</small>
          <h1>Projects</h1>
          <p>Keep your work organized and moving forward.</p>
        </div>
        {user?.role !== "member" && (
          <button className="primary" onClick={() => S(true)}>
            <Plus /> New project
          </button>
        )}
      </div>
      <div className="projectgrid">
        {items.map((p) => {
          let pct = p.task_count
            ? Math.round((p.completed_count / p.task_count) * 100)
            : 0;
          return (
            <article className="projectcard" key={p.id}>
              <div className="projectsymbol">
                ▦{" "}
                <button onClick={() => del(p.id)}>
                  <Trash2 />
                </button>
              </div>
              <h3>{p.name}</h3>
              <p>{p.description || "No description yet."}</p>
              <div className="metarow">
                <span>{p.task_count} tasks</span>
                <b>{pct}%</b>
              </div>
              <div className="track">
                <i style={{ width: pct + "%", background: p.color }} />
              </div>
            </article>
          );
        })}
        {user?.role !== "member" && (
          <button className="newproject" onClick={() => S(true)}>
            ＋<b>Create a new project</b>
            <small>Start organizing an initiative</small>
          </button>
        )}
      </div>
      {!items.length && (
        <div className="empty">No projects yet. Create your first project.</div>
      )}
      {show && (
        <Modal title="Create project" close={() => S(false)}>
          <form onSubmit={save}>
            <label>
              Project name
              <input
                value={name}
                onChange={(e) => N(e.target.value)}
                required
              />
            </label>
            <label>
              Description
              <textarea value={desc} onChange={(e) => Q(e.target.value)} />
            </label>
            {err && <p className="error">{err}</p>}
            <button className="primary">Save project</button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Board() {
  const [ts, T] = useState<T[]>([]),
    [ps, P] = useState<P[]>([]),
    [ms, M] = useState<M[]>([]),
    [show, S] = useState(false),
    [title, A] = useState(""),
    [desc, B] = useState(""),
    [status, C] = useState("todo"),
    [priority, D] = useState("medium"),
    [project, E] = useState(""),
    [assignee, F] = useState(""),
    [due, G] = useState("");
  const load = () =>
    Promise.all([
      api.get("/tasks"),
      api.get("/projects"),
      api.get("/team"),
    ]).then(([t, p, m]) => {
      T(t.data.tasks);
      P(p.data.projects);
      M(m.data.members);
    });
  useEffect(() => {
    load();
  }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    await api.post("/tasks", {
      title,
      description: desc,
      status,
      priority,
      project_id: project || null,
      assignee_id: assignee || null,
      due_date: due || null,
    });
    S(false);
    A("");
    B("");
    load();
  }
  async function move(id: number, s: string) {
    await api.patch("/tasks/" + id, { status: s });
    load();
  }
  async function del(id: number) {
    if (confirm("Delete task?")) {
      await api.delete("/tasks/" + id);
      load();
    }
  }
  return (
    <>
      <div className="heading">
        <div>
          <small>YOUR WORK IN MOTION</small>
          <h1>My tasks</h1>
          <p>A clear view of what's next, moving and done.</p>
        </div>
        <button className="primary" onClick={() => S(true)}>
          <Plus /> Add task
        </button>
      </div>
      <div className="kanban">
        {[
          ["todo", "To do"],
          ["in_progress", "In progress"],
          ["done", "Completed"],
        ].map(([s, label]) => (
          <section className="column" key={s}>
            <h3>
              <i className={s} />
              {label} <small>{ts.filter((t) => t.status === s).length}</small>
            </h3>
            {ts
              .filter((t) => t.status === s)
              .map((t) => (
                <article className="taskcard" key={t.id}>
                  <div className="tasktop">
                    <em className={"priority " + t.priority}>{t.priority}</em>
                    <button onClick={() => del(t.id)}>
                      <Trash2 />
                    </button>
                  </div>
                  <b>{t.title}</b>
                  {t.description && <p>{t.description}</p>}
                  <small className="projecttag">
                    {t.project_name || "Personal task"}
                  </small>
                  <div className="taskfoot">
                    <span>{t.assignee_name || "Unassigned"}</span>
                    <span>
                      {t.due_date
                        ? new Date(t.due_date).toLocaleDateString()
                        : "No deadline"}
                    </span>
                  </div>
                  <select
                    value={t.status}
                    onChange={(e) => move(t.id, e.target.value)}
                  >
                    <option value="todo">Move to To do</option>
                    <option value="in_progress">Move to In progress</option>
                    <option value="done">Move to Completed</option>
                  </select>
                </article>
              ))}
          </section>
        ))}
      </div>
      {show && (
        <Modal title="Add a task" close={() => S(false)}>
          <form onSubmit={add}>
            <label>
              Task title
              <input
                value={title}
                onChange={(e) => A(e.target.value)}
                required
              />
            </label>
            <label>
              Description
              <textarea value={desc} onChange={(e) => B(e.target.value)} />
            </label>
            <label>
              Status
              <select value={status} onChange={(e) => C(e.target.value)}>
                <option value="todo">To do</option>
                <option value="in_progress">In progress</option>
                <option value="done">Completed</option>
              </select>
            </label>
            <label>
              Priority
              <select value={priority} onChange={(e) => D(e.target.value)}>
                <option>low</option>
                <option>medium</option>
                <option>high</option>
              </select>
            </label>
            <label>
              Project
              <select value={project} onChange={(e) => E(e.target.value)}>
                <option value="">None</option>
                {ps.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Assign to
              <select value={assignee} onChange={(e) => F(e.target.value)}>
                <option value="">Unassigned</option>
                {ms.map((m) => (
                  <option value={m.id} key={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Due date
              <input
                type="date"
                value={due}
                onChange={(e) => G(e.target.value)}
              />
            </label>
            <button className="primary">Create task</button>
          </form>
        </Modal>
      )}
    </>
  );
}
function Team() {
  const { user } = useUser(),
    [ms, M] = useState<M[]>([]),
    [summary, S] = useState({
      total_members: 0,
      scope: "member",
    });
  const load = () =>
    api.get("/team").then((r) => {
      M(r.data.members);
      S({
        total_members: r.data.total_members,
        scope: r.data.scope,
      });
    });
  useEffect(() => {
    load();
  }, []);
  async function role(id: number, v: string) {
    await api.patch("/team/" + id + "/role", { role: v });
    load();
  }
  return (
    <>
      <div className="heading">
        <div>
          <small>PEOPLE MAKE PROGRESS</small>
          <h1>Team</h1>
          <p>Meet the people in your workspace.</p>
        </div>
      </div>
      <div className="team-summary">
        {summary.scope === "owner" ? (
          <>
            <article>
              <small>PEOPLE IN WORKSPACE</small>
              <b>{summary.total_members}</b>
              <p>Total members</p>
            </article>
            <article>
              <small>OWNER ACCOUNT</small>
              <b>{user?.name}</b>
              <p>{user?.email}</p>
            </article>
          </>
        ) : (
          <article>
            <small>MY PROFILE</small>
            <b>{user?.name}</b>
            <p>Your details only</p>
          </article>
        )}
      </div>
      <div className="teamgrid">
        {ms.map((m, i) => (
          <article className="member" key={m.id}>
            <div className="membericon">
              {m.name
                .split(" ")
                .map((x) => x[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </div>
            <h3>{m.name}</h3>
            <small>{m.email}</small>
            <p>{m.assigned_tasks} assigned tasks</p>
            <span>{m.role}</span>
            {m.tasks?.length ? (
              <div className="member-work">
                <small>ASSIGNED WORK</small>
                {m.tasks.map((task) => (
                  <p key={task.id}>
                    {task.title} <em>{task.status.replace("_", " ")}</em>
                  </p>
                ))}
              </div>
            ) : (
              <div className="member-work empty-work">No assigned work</div>
            )}
            {user?.role === "owner" && m.id !== user.id && (
              <select
                value={m.role}
                onChange={(e) => role(m.id, e.target.value)}
              >
                <option value="member">Member</option>
                <option value="owner">Owner</option>
              </select>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
export default function App() {
  const [user, U] = useState<U | null>(null),
    [checking, K] = useState(true),
    nav = useNavigate();
  useEffect(() => {
    if (localStorage.getItem("tf_token"))
      api
        .get("/auth/me")
        .then((r) => U(r.data.user))
        .catch(() => localStorage.removeItem("tf_token"))
        .finally(() => K(false));
    else K(false);
  }, []);
  function logout() {
    localStorage.removeItem("tf_token");
    U(null);
    nav("/login");
  }
  if (checking) return <div className="loading">Loading TaskFlow…</div>;
  return (
    <C.Provider value={{ user, setUser: U, logout }}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/" /> : <Login />} />
        <Route
          path="/forgot-password"
          element={user ? <Navigate to="/" /> : <ForgotPassword />}
        />
        <Route
          path="/verify-email"
          element={user ? <Navigate to="/" /> : <VerifyEmail />}
        />
        <Route
          path="/reset-password"
          element={user ? <Navigate to="/" /> : <ResetPassword />}
        />
        <Route
          path="/*"
          element={
            user ? (
              <Shell>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/projects" element={<Projects />} />
                  <Route path="/board" element={<Board />} />
                  <Route path="/team" element={<Team />} />
                </Routes>
              </Shell>
            ) : (
              <Navigate to="/login" />
            )
          }
        />
      </Routes>
    </C.Provider>
  );
}
