import { useState } from "react";
import { Icon } from "./Icon";
import type { ViewState } from "./navigation";

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress-wrap" aria-label={`${label || "Progress"}: ${value}%`}>
      <div className="progress-label">{label && <span>{label}</span>}<b>{value}%</b></div>
      <div className="progress-line"><span style={{ width: `${value}%` }} /></div>
    </div>
  );
}

export function Ring({ value, label, color = "var(--teal)" }: { value: number; label: string; color?: string }) {
  return (
    <div className="ring" style={{ background: `conic-gradient(${color} ${value * 3.6}deg, var(--border) 0deg)` }}>
      <div><strong>{value}%</strong><span>{label}</span></div>
    </div>
  );
}

export function AiMeta({ source = "Official source 2026" }: { source?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="ai-meta">
      <button className="ai-badge tooltip-wrap" onClick={() => setOpen(!open)}>
        <Icon name="sparkles" size={13} /> AI-generated
        {open && <span className="tooltip">AI may miss context. Review the reasoning and confirm important details independently.</span>}
      </button>
      <button className="citation tooltip-wrap" onClick={() => setOpen(!open)}>
        [1] {source}
        {open && <span className="tooltip citation-pop"><b>{source}</b><br />Publisher: Official authority<br />Page 14 · Retrieved 12 Mar 2026<br /><u>Open source link</u></span>}
      </button>
    </div>
  );
}

export function StatePanel({ type, onRetry }: { type: ViewState; ai?: boolean; onRetry: () => void }) {
  if (type === "loading") return <div className="state-card skeleton-state"><div className="skeleton hero-skel" /><div className="skeleton" /><div className="skeleton short" /><div className="skeleton card-skel" /></div>;
  if (type === "empty") return <div className="state-card"><div className="state-illustration"><Icon name="compass" size={46} /></div><h2>Nothing here yet</h2><p>Your first step will show up here when you’re ready.</p><button className="button primary" onClick={onRetry}>Chalo shuru karein</button></div>;
  if (type === "error") return <div className="state-card"><div className="state-illustration error-mark">!</div><h2>We couldn’t load this page</h2><p>Your connection may have paused. Your progress is safe.</p><button className="button secondary" onClick={onRetry}>Try again</button></div>;
  if (type === "ai-off") return <div className="state-card"><div className="state-illustration"><Icon name="sparkles" size={42} /></div><h2>Your AI saathi is taking a short break</h2><p>You can still browse saved information and continue manually. Please try AI features again shortly.</p><button className="button secondary" onClick={onRetry}>Check again</button></div>;
  return null;
}

export function StateSwitcher({ value, onChange, ai }: { value: ViewState; onChange: (s: ViewState) => void; ai?: boolean }) {
  return (
    <div className="state-switcher" aria-label="Preview page states">
      {(["ready", "loading", "empty", "error"] as ViewState[]).map((state) => <button key={state} className={value === state ? "active" : ""} onClick={() => onChange(state)}>{state}</button>)}
      {ai && <button className={value === "ai-off" ? "active" : ""} onClick={() => onChange("ai-off")}>AI off</button>}
    </div>
  );
}

export function Toggle({ label, detail, defaultOn = true }: { label: string; detail?: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return <label className="toggle-row"><span><b>{label}</b>{detail && <small>{detail}</small>}</span><input type="checkbox" checked={on} onChange={() => setOn(!on)} /><i /></label>;
}
