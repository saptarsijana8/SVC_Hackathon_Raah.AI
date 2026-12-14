import { useState } from "react";
import { Icon, Logo } from "../components/Icon";
import { go } from "../components/navigation";
import { studentApi } from "../services/api";

const steps = [
  { title: "Where are you in your education?", subtitle: "This helps us keep suggestions relevant.", options: ["Class 11", "Class 12", "Undergraduate", "Postgraduate"], field: "Stream", values: ["Science (PCM)", "Science (PCB)", "Commerce", "Arts / Humanities"] },
  { title: "What sparks your curiosity?", subtitle: "Choose as many as you like—there are no wrong answers.", options: ["Technology", "Design", "Business", "Science", "Helping people", "Building things"], field: "A topic you enjoy", values: ["Problem solving", "Creative work", "Research", "Leadership"] },
  { title: "What are you already good at?", subtitle: "A starting point, not a scorecard.", options: ["Mathematics", "Communication", "Coding", "Teamwork", "Research", "Creativity"], field: "Experience level", values: ["Just exploring", "Beginner", "Comfortable", "Advanced"] },
  { title: "What would you like to work towards?", subtitle: "You can change this anytime.", options: ["Choose a college", "Build job-ready skills", "Improve my resume", "Explore careers", "Prepare for interviews"], field: "Timeline", values: ["This month", "Next 3 months", "This year", "Still deciding"] },
];

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState({ stage: "", stream: "", interests: [] as string[], topic: "", skills: [] as string[], experienceLevel: "", goals: [] as string[], timeline: "", consentCrossModule: false, consentPersonalise: false });
  const current = steps[step];
  const selected = step === 0 ? (answers.stage ? [answers.stage] : []) : step === 1 ? answers.interests : step === 2 ? answers.skills : answers.goals;
  const toggleChoice = (option: string) => setAnswers((a) => {
    if (step === 0) return { ...a, stage: option };
    const field = step === 1 ? "interests" : step === 2 ? "skills" : "goals";
    const values = a[field];
    return { ...a, [field]: values.includes(option) ? values.filter((v) => v !== option) : [...values, option] };
  });
  const fieldValue = step === 0 ? answers.stream : step === 1 ? answers.topic : step === 2 ? answers.experienceLevel : answers.timeline;
  const updateField = (value: string) => setAnswers((a) => step === 0 ? { ...a, stream: value } : step === 1 ? { ...a, topic: value } : step === 2 ? { ...a, experienceLevel: value } : { ...a, timeline: value });

  const finish = async () => {
    setSaving(true); setError("");
    try {
      await studentApi.saveProfile({ stage: answers.stage, stream: answers.stream, interests: [...answers.interests, ...(answers.topic ? [answers.topic] : [])], skills: answers.skills, experienceLevel: answers.experienceLevel, goals: answers.goals, timeline: answers.timeline, consentCrossModule: answers.consentCrossModule, consentPersonalise: answers.consentPersonalise, onboardingDone: true });
      const saved = await studentApi.profile();
      const expectedInterests = [...answers.interests, ...(answers.topic ? [answers.topic] : [])];
      const sameList = (actual: unknown, expected: string[]) => Array.isArray(actual) && actual.length === expected.length && actual.every((value, index) => value === expected[index]);
      if (!saved.onboardingDone || saved.stage !== answers.stage || saved.stream !== answers.stream || !sameList(saved.interests, expectedInterests) || !sameList(saved.skills, answers.skills) || !sameList(saved.goals, answers.goals) || saved.experienceLevel !== answers.experienceLevel || saved.timeline !== answers.timeline || saved.consentCrossModule !== answers.consentCrossModule || saved.consentPersonalise !== answers.consentPersonalise) throw new Error("We couldn't confirm that all your answers were saved. Please try again.");
      go("/dashboard");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not save your profile"); }
    finally { setSaving(false); }
  };
  const continueStep = () => {
    const hasChoice = step === 0 ? Boolean(answers.stage) : step === 1 ? answers.interests.length > 0 : step === 2 ? answers.skills.length > 0 : answers.goals.length > 0;
    if (!hasChoice || !fieldValue) { setError("Choose an option and complete the selection before continuing."); return; }
    setError("");
    if (step < 3) setStep(step + 1); else void finish();
  };

  return <main className="onboarding-page">
    <header><Logo /><button className="text-button" onClick={() => go("/dashboard")}>Skip for now</button></header>
    <div className="onboarding-progress"><span style={{ width: `${(step + 1) * 25}%` }} /></div>
    <section className="onboarding-card">
      {error && <p role="alert">{error}</p>}
      <div className="step-count">Step {step + 1} of 4</div><h1>{current.title}</h1><p>{current.subtitle}</p>
      <div className="option-grid">{current.options.map((option) => <button type="button" key={option} aria-pressed={selected.includes(option)} className={selected.includes(option) ? "selected" : ""} onClick={() => toggleChoice(option)}><span className={step === 0 ? "radio-mark" : ""}>{selected.includes(option) && <Icon name="check" size={15} />}</span>{option}</button>)}</div>
      <label>{current.field}<select className="field" value={fieldValue} onChange={(e) => updateField(e.target.value)}><option value="" disabled>Select one</option>{current.values.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      {step === 3 && <div className="consent-box">
        <label className="toggle-row"><span><b>Use my marks and skills across modules</b><small>This lets you reuse your data for admission, career and learning suggestions.</small></span><input type="checkbox" checked={answers.consentCrossModule} onChange={(e) => setAnswers((a) => ({ ...a, consentCrossModule: e.target.checked }))} /></label>
        <label className="toggle-row"><span><b>Personalise suggestions over time</b><small>You can change this later in Settings.</small></span><input type="checkbox" checked={answers.consentPersonalise} onChange={(e) => setAnswers((a) => ({ ...a, consentPersonalise: e.target.checked }))} /></label>
      </div>}
      <div className="wizard-actions"><button className="button ghost" disabled={step === 0 || saving} onClick={() => { setError(""); setStep(step - 1); }}>Back</button><button className="button primary" disabled={saving} onClick={continueStep}>{saving ? "Saving…" : step === 3 ? "Take me to my dashboard" : "Continue"} <Icon name="arrow" size={18} /></button></div>
    </section>
  </main>;
}
