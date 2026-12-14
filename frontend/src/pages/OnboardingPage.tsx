import { useState } from "react";
import { Icon, Logo } from "../components/Icon";
import { go } from "../components/navigation";
import { Toggle } from "../components/ui";
import { studentApi } from "../services/api";

const onboardingSteps = [
  { title: "Where are you in your education?", subtitle: "This helps us keep suggestions relevant.", options: ["Class 11", "Class 12", "Undergraduate", "Postgraduate"], field: "Current stream", values: ["Science (PCM)", "Science (PCB)", "Commerce", "Arts / Humanities"] },
  { title: "What sparks your curiosity?", subtitle: "Choose as many as you like—there are no wrong answers.", options: ["Technology", "Design", "Business", "Science", "Helping people", "Building things"], field: "A topic you enjoy", values: ["Problem solving", "Creative work", "Research", "Leadership"] },
  { title: "What are you already good at?", subtitle: "A starting point, not a scorecard.", options: ["Mathematics", "Communication", "Coding", "Teamwork", "Research", "Creativity"], field: "Experience level", values: ["Just exploring", "Beginner", "Comfortable", "Advanced"] },
  { title: "What would you like to work towards?", subtitle: "You can change this anytime.", options: ["Choose a college", "Build job-ready skills", "Improve my resume", "Explore careers", "Prepare for interviews"], field: "Timeline", values: ["This month", "Next 3 months", "This year", "Still deciding"] },
];

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [selections, setSelections] = useState<Record<number, string[]>>({});
  const data = onboardingSteps[step];
  const selected = selections[step] || [];
  const chooseOption = (option: string) => {
    const next = step === 0
      ? [option]
      : selected.includes(option)
        ? selected.filter((item) => item !== option)
        : [...selected, option];
    setSelections({ ...selections, [step]: next });
  };
  return (
    <main className="onboarding-page">
      <header><Logo /><button className="text-button" onClick={() => go("/dashboard")}>Skip for now</button></header>
      <div className="onboarding-progress"><span style={{ width: `${(step + 1) * 25}%` }} /></div>
      <section className="onboarding-card">
        {error && <p role="alert">{error}</p>}
        <div className="step-count">Step {step + 1} of 4</div>
        <h1>{data.title}</h1><p>{data.subtitle}</p>
        <div className="option-grid">
          {data.options.map((option) => <button type="button" key={option} aria-pressed={selected.includes(option)} className={selected.includes(option) ? "selected" : ""} onClick={() => chooseOption(option)}><span className={step === 0 ? "radio-mark" : ""}>{selected.includes(option) && <Icon name="check" size={15} />}</span>{option}</button>)}
        </div>
        <label>{data.field}<select className="field">{data.values.map((v) => <option key={v}>{v}</option>)}</select></label>
        {step === 3 && <div className="consent-box"><Toggle label="Use my marks and skills across modules" detail="This makes admission, career and learning suggestions more useful." /><Toggle label="Personalise suggestions over time" detail="You can turn this off from Settings anytime." /></div>}
        <div className="wizard-actions"><button className="button ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button><button className="button primary" disabled={saving} onClick={async () => { if(step < 3){setStep(step+1);return;} setSaving(true);setError(""); try { const stage=selections[0]?.[0] ?? "Class 12"; const stream=document.querySelector<HTMLSelectElement>(".onboarding-card select")?.value ?? ""; await studentApi.saveProfile({stage,stream,interests:selections[1]??[],skills:selections[2]??[],goals:selections[3]??[],experienceLevel:"Beginner",timeline:"This year",consentCrossModule:true,consentPersonalise:true,onboardingDone:true});go("/dashboard"); } catch(err){setError(err instanceof Error?err.message:"Could not save your profile");} finally{setSaving(false);} }}>{saving?"Saving…":step === 3 ? "Take me to my dashboard" : "Continue"} <Icon name="arrow" size={18} /></button></div>
      </section>
    </main>
  );
}
