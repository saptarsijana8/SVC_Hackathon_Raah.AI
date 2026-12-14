import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { go } from "../components/navigation";
import { AiMeta, ProgressBar, Ring } from "../components/ui";
import { studentApi } from "../services/api";

export function Dashboard() {
  const [data,setData]=useState<any>(null);
  const [error,setError]=useState("");
  useEffect(()=>{studentApi.dashboard().then(setData).catch(e=>setError(e.message));},[]);
  if(error) return <section className="dash-card"><h2>Couldn’t load your dashboard</h2><p>{error}</p><button className="button secondary" onClick={()=>location.reload()}>Try again</button></section>;
  if(!data) return <section className="dash-card">Loading your dashboard…</section>;
  return (
    <div className="dashboard-grid">
      <section className="welcome-banner"><div><span className="kicker">Your Raah.AI dashboard</span><h2>Welcome, {data.greetingName}.</h2><p>{data.actions?.length ? "Here are a few useful next steps based on your saved profile." : "Your saved learning, admission and career activity appears here."}</p></div><Ring value={data.profileCompleteness ?? 0} label="profile" /></section>
      <section className="content-section full"><div className="section-title"><div><h2>Your next best actions</h2><p>Personalised from your goals and recent activity</p></div><AiMeta source="Your Raah.AI profile" /></div>
        <div className="action-grid">
          {(data.actions ?? []).length ? data.actions.map((action:any, i:number) => <article className="action-card" key={action.key}><span className="action-index">0{i+1}</span><h3>{action.title}</h3><p>{action.text}</p><button className="button secondary" onClick={() => go(`/${action.target}`)}>Start now <Icon name="arrow" size={16} /></button></article>) : <p className="dash-card">You’re all caught up. Add new goals or activity to get tailored next steps.</p>}
        </div>
      </section>
      <section className="dash-card learning-card"><div className="card-head"><div><span className="kicker">Learning path</span><h3>{data.learning?.title ?? "No active learning path yet"}</h3></div>{data.learning && <Ring value={data.learning.percent} label="complete" />}</div>{data.learning ? <><ProgressBar value={data.learning.percent} label={`${data.learning.completed} of ${data.learning.total} steps`} />{data.learning.next && <div className="next-step"><span><Icon name="route" /></span><div><small>Up next</small><b>{data.learning.next.title}</b><p>{data.learning.next.level} · {data.learning.next.estimatedHours} hours</p></div></div>}</> : <p>Create a path around a goal you choose.</p>}<button className="button primary" onClick={() => go("/learning")}>{data.learning?"Continue learning":"Explore learning paths"}</button></section>
      <section className="dash-card"><span className="kicker">Latest resume analysis</span>{data.latestResume ? <div className="metric-row"><Ring value={data.latestResume.overallScore ?? 0} label="score" color="var(--saffron)" /><div><h3>{data.latestResume.targetRole ?? "Resume reviewed"}</h3><p>Saved {new Date(data.latestResume.createdAt).toLocaleDateString()}</p><button className="text-button" onClick={() => go("/resume")}>View analysis →</button></div></div> : <><p>No resume analysis yet.</p><button className="text-button" onClick={() => go("/resume")}>Analyze a resume →</button></>}</section>
      <section className="dash-card full"><div className="card-head"><div><span className="kicker">Shortlisted colleges</span><h3>{data.shortlist?.length ?? 0} saved</h3></div><button className="text-button" onClick={() => go("/admission")}>Explore</button></div>{data.shortlist?.length ? <div className="college-mini-grid">{data.shortlist.map((college:any)=><article key={college.id}><div className="college-mark">{college.collegeName.slice(0,2)}</div><div><b>{college.collegeName}</b><p>{[college.city,college.state,college.course].filter(Boolean).join(" · ")}</p></div><span className="status borderline">Eligibility not established</span></article>)}</div> : <p>No colleges saved yet. Admission results require published source data.</p>}</section>
      <section className="dash-card full interview-teaser"><div><span className="kicker">Interview practice</span><h3>{data.lastInterview ? `${data.lastInterview.kind} · Latest session` : "Ready when you are"}</h3><p>{data.lastInterview ? `Last score: ${data.lastInterview.overallScore ?? "—"}` : "Practice sessions you complete will appear here."}</p></div><button className="button secondary" onClick={() => go("/interview")}>Open practice</button></section>
    </div>
  );
}
