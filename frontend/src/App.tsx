import type React from "react";
import { useEffect, useState } from "react";
import { AppShell } from "./components/AppShell";
import { Logo } from "./components/Icon";
import { go, type ViewState } from "./components/navigation";
import { Academics } from "./pages/AcademicsPage";
import { Admin } from "./pages/AdminPage";
import { Admission } from "./pages/AdmissionPage";
import { AuthPage } from "./pages/AuthPage";
import { Careers } from "./pages/CareersPage";
import { Dashboard } from "./pages/DashboardPage";
import { Interview } from "./pages/InterviewPage";
import { LandingPage } from "./pages/LandingPage";
import { LearningPath } from "./pages/LearningPathPage";
import { OnboardingPage } from "./pages/OnboardingPage";
import { Profile } from "./pages/ProfilePage";
import { Resume } from "./pages/ResumePage";
import { SystemPage } from "./pages/SystemPage";
import { Teacher } from "./pages/TeacherPage";
import { auth, type SessionUser } from "./services/api";

function ProductPage({ path, user }: { path: string; user: SessionUser }) {
  const [state,setState]=useState<ViewState>("ready");
  const config: Record<string,{title:string; ai?:boolean; role?:"student"|"teacher"|"admin"; content:React.ReactNode}> = {
    "/dashboard": { title:"Home", ai:true, content:<Dashboard/> },
    "/admission": { title:"Admission Assistant", ai:true, content:<Admission/> },
    "/resume": { title:"Resume Analyzer", ai:true, content:<Resume/> },
    "/careers": { title:"Career Recommendations", ai:true, content:<Careers/> },
    "/learning": { title:"Learning Path", ai:true, content:<LearningPath/> },
    "/interview": { title:"Interview Prep", ai:true, content:<Interview/> },
    "/academics": { title:"My Academics", ai:true, content:<Academics/> },
    "/profile": { title:"Profile & Settings", content:<Profile/> },
    "/teacher": { title:"Class 12-A Dashboard", role:"teacher", content:<Teacher/> },
    "/admin": { title:"Platform Operations", role:"admin", content:<Admin/> },
  };
  const page=config[path]||config["/dashboard"];
  return <AppShell path={path} title={page.title} role={user.role.toLowerCase() as "student"|"teacher"|"admin"} state={state} setState={setState} ai={page.ai} user={user}>{page.content}</AppShell>;
}

function App() {
  const [path,setPath]=useState(()=>window.location.hash.replace("#","").split("?")[0]||"/");
  const [session,setSession]=useState<SessionUser|null>(null);
  const [sessionReady,setSessionReady]=useState(false);
  useEffect(()=>{auth.me().then(setSession).catch(()=>setSession(null)).finally(()=>setSessionReady(true));},[path]);
  useEffect(()=>{const handler=()=>setPath(window.location.hash.replace("#","").split("?")[0]||"/");window.addEventListener("hashchange",handler);return()=>window.removeEventListener("hashchange",handler)},[]);
  if(path==="/" || !path.startsWith("/")) return <LandingPage/>;
  if(["/register","/login","/forgot","/reset"].includes(path)) return <AuthPage mode={path.slice(1) as "register"|"login"|"forgot"|"reset"}/>;
  if(path==="/onboarding" && sessionReady && session?.role==="STUDENT") return <OnboardingPage/>;
  if(path==="/404"||path==="/403"||path==="/offline"||path==="/ai-unavailable") return <SystemPage type={path==="/ai-unavailable"?"ai":path.slice(1) as "404"|"403"|"offline"}/>;
  if(!sessionReady) return <main className="system-page"><Logo/><p>Loading your secure workspace…</p></main>;
  if(!session) { go("/login"); return <AuthPage mode="login"/>; }
  if(path==="/teacher" && session.role!=="TEACHER") return <SystemPage type="403"/>;
  if(path==="/admin" && session.role!=="ADMIN") return <SystemPage type="403"/>;
  if((path==="/dashboard" || path==="/admission" || path==="/resume" || path==="/careers" || path==="/learning" || path==="/interview" || path==="/academics" || path==="/profile" || path==="/onboarding") && session.role!=="STUDENT") { go(session.role==="ADMIN"?"/admin":"/teacher"); return null; }
  return <ProductPage path={path} user={session}/>;
}

export default App;
