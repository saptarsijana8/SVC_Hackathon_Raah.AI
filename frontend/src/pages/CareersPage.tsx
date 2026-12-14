import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { go } from "../components/navigation";
import { Ring } from "../components/ui";
import { api } from "../services/api";

export function Careers() {
  const [questions,setQuestions]=useState<any[]>([]);const [answers,setAnswers]=useState<Record<string,string[]>>({});const [result,setResult]=useState<any>(null);const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
  useEffect(()=>{Promise.all([api.get<any[]>("/careers/assessment"),api.get<any>("/careers/recommendations")]).then(([q,r])=>{setQuestions(q);if(r.latest)setResult(r.latest)}).catch(e=>setNotice(e.message))},[]);
  const submit=async()=>{setBusy(true);setNotice("");try{const r=await api.post<any>("/careers/recommend",{answers});setResult(r)}catch(e){setNotice(errMsg(e,"Could not create recommendations"))}finally{setBusy(false)}};
  return <section><div className="section-title"><div><span className="kicker">Career explorer</span><h2>Explore paths that fit your interests</h2><p>Your results are suggestions from your answers, not predictions.</p></div></div>{notice&&<p role="status">{notice}</p>}{!result&&<div className="career-assessment"><div className="assessment-aside"><h2>Quick assessment</h2><p>Choose answers for any questions that feel useful. You can change these later.</p></div><div className="assessment-question">{questions.map(q=><fieldset key={q.id}><legend>{q.prompt}</legend>{q.options.map((o:any)=><label className="check-label" key={o.id}><input type="checkbox" checked={(answers[q.id]??[]).includes(o.id)} onChange={e=>setAnswers({...answers,[q.id]:e.target.checked?[...(answers[q.id]??[]),o.id]:(answers[q.id]??[]).filter(x=>x!==o.id)})}/>{o.label}</label>)}</fieldset>)}<button className="button primary" disabled={busy} onClick={submit}>{busy?"Finding paths…":"See career matches"}</button></div></div>}
  {result&&<><p>{result.method}</p>{result.message&&<p>{result.message}</p>}<div className="career-grid">{(result.recommendations??[]).map((c:any)=><article className="career-card" key={c.career_id}><div className="card-head"><span className="career-icon"><Icon name="compass"/></span>{c.match!=null&&<Ring value={c.match} label="alignment"/>}</div><h2>{c.name}</h2><p>{c.summary}</p><p>{c.confidence_note}</p><h3>Why it appeared</h3><ul>{(c.reasons??[]).map((x:string)=><li key={x}>{x}</li>)}</ul><div className="skill-block"><small>Skills to explore</small><p>{(c.skill_gaps??[]).join(" · ")||"No skill gaps returned"}</p></div><button className="button primary" onClick={()=>go("/learning")}>Build a learning path</button></article>)}</div><button className="button secondary" onClick={()=>{setResult(null);setAnswers({})}}>Retake assessment</button></>}
  </section>;
}

function errMsg(e: unknown, fallback: string) {
  return e instanceof Error ? e.message : fallback;
}
