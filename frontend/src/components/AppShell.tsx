import type React from "react";
import { auth, type SessionUser } from "../services/api";
import { Icon, Logo, type IconName } from "./Icon";
import { go, studentNav, type ViewState } from "./navigation";
import { StatePanel, StateSwitcher } from "./ui";

export function AppShell({ path, children, role = "student", title, state, setState, ai = false, user }: { path: string; children: React.ReactNode; role?: "student" | "teacher" | "admin"; title: string; state: ViewState; setState: (s: ViewState) => void; ai?: boolean; user: SessionUser }) {
  const nav = role === "student" ? studentNav : role === "teacher"
    ? [{ label: "Class overview", path: "/teacher", icon: "users" as IconName }, { label: "Attendance", path: "/teacher", icon: "check" as IconName }, { label: "Student support", path: "/teacher", icon: "heart" as IconName }]
    : [{ label: "Overview", path: "/admin", icon: "sparkles" as IconName }, { label: "Users", path: "/admin", icon: "users" as IconName }, { label: "Knowledge base", path: "/admin", icon: "book" as IconName }, { label: "Audit log", path: "/admin", icon: "file" as IconName }];
  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        <Logo />
        <div className="workspace-label">{role === "student" ? "Student space" : `${role[0].toUpperCase() + role.slice(1)} workspace`}</div>
        <nav>{nav.map((item) => <button key={item.label} className={path === item.path ? "active" : ""} onClick={() => go(item.path)}><Icon name={item.icon} size={19} /><span>{item.label}</span></button>)}</nav>
        <div className="sidebar-profile"><div className="avatar">{user.name.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase()}</div><div><b>{user.name}</b><span>{user.email}</span></div></div>
      </aside>
      <div className="app-main">
        <div className="offline-banner">You’re offline. Saved pages are still available; changes will sync when you reconnect.</div>
        <header className="app-topbar"><div><span className="crumb">Raah.AI / {role}</span><h1>{title}</h1></div><div className="top-actions">{import.meta.env.DEV && <StateSwitcher value={state} onChange={setState} ai={ai} />}<button className="button ghost" onClick={async()=>{await auth.logout().catch(()=>{});go("/login")}}>Log out</button><button className="avatar-button" aria-label={user.name}>{user.name.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase()}</button></div></header>
        <main className="app-content">{state === "ready" ? children : <StatePanel type={state} ai={ai} onRetry={() => setState("ready")} />}</main>
      </div>
      {role === "student" && <nav className="bottom-nav">{studentNav.slice(0, 3).map((item) => <button key={item.label} className={path === item.path ? "active" : ""} onClick={() => go(item.path)}><Icon name={item.icon} /><span>{item.label === "Admission Assistant" ? "Explore" : item.label === "Resume Analyzer" ? "Tools" : item.label}</span></button>)}<button className={path === "/profile" ? "active" : ""} onClick={() => go("/profile")}><Icon name="users" /><span>Profile</span></button></nav>}
    </div>
  );
}
