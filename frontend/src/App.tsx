import { useEffect, useState } from "react";
import { api, auth, studentApi, type SessionUser } from "./services/api";

type IconName =
  | "arrow"
  | "book"
  | "briefcase"
  | "check"
  | "chevron"
  | "compass"
  | "file"
  | "graduation"
  | "heart"
  | "menu"
  | "message"
  | "moon"
  | "route"
  | "shield"
  | "sparkles"
  | "sun"
  | "users"
  | "x";

function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, React.ReactNode> = {
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    book: <><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /></>,
    briefcase: <><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    compass: <><circle cx="12" cy="12" r="9" /><path d="m15.2 8.8-2 4.4-4.4 2 2-4.4 4.4-2Z" /></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></>,
    graduation: <><path d="m2 10 10-5 10 5-10 5Z" /><path d="M6 12v5c3 2 9 2 12 0v-5M22 10v6" /></>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
    menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>,
    message: <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />,
    moon: <path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" />,
    route: <><circle cx="6" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M6 17V9a4 4 0 0 1 4-4h6M8 19h5a5 5 0 0 0 5-5V7" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>,
    sparkles: <><path d="m12 3-1.3 3.7L7 8l3.7 1.3L12 13l1.3-3.7L17 8l-3.7-1.3Z" /><path d="m5 14-.8 2.2L2 17l2.2.8L5 20l.8-2.2L8 17l-2.2-.8Z" /><path d="m19 14-.8 2.2L16 17l2.2.8L19 20l.8-2.2L22 17l-2.2-.8Z" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
    x: <><path d="m6 6 12 12M18 6 6 18" /></>,
  };

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  );
}

const modules: { icon: IconName; title: string; text: string; tone: string }[] = [
  { icon: "graduation", title: "Admission Saathi", text: "Find colleges where your profile truly fits, with eligibility made simple.", tone: "saffron" },
  { icon: "file", title: "Resume Analyzer", text: "Turn your experiences into a resume that shows your real potential.", tone: "teal" },
  { icon: "compass", title: "Career Explorer", text: "Discover careers that match your interests, strengths and ambitions.", tone: "marigold" },
  { icon: "route", title: "Learning Path", text: "Get a practical, step-by-step plan to build the skills you need.", tone: "blue" },
  { icon: "message", title: "Interview Prep", text: "Practise confidently with thoughtful feedback that helps you grow.", tone: "rose" },
  { icon: "book", title: "Academic Insights", text: "Understand your progress with supportive, easy-to-read insights.", tone: "green" },
  { icon: "sparkles", title: "One connected journey", text: "Your goals, learning and progress stay together—so every next step feels clearer.", tone: "ink" },
];

const trustItems: { icon: IconName; title: string; text: string }[] = [
  { icon: "shield", title: "Privacy comes first", text: "Your data stays protected and in your control." },
  { icon: "check", title: "Verified sources", text: "Important answers cite official, current information." },
  { icon: "users", title: "Humans stay involved", text: "AI supports decisions—it never replaces your judgment." },
];

function Logo() {
  return (
    <a className="brand" href="#top" aria-label="Raah.AI home">
      <img src="/assets/raah-logo.png" alt="" />
      <span>Raah<span>.AI</span></span>
    </a>
  );
}

function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3200);
  };

  const startFree = () => {
    window.location.hash = "#/register";
  };

  return (
    <div id="top" className="site-shell">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="nav-wrap">
        <nav className="nav container" aria-label="Main navigation">
          <Logo />
          <div className={`nav-links ${menuOpen ? "is-open" : ""}`}>
            <a href="#possibilities" onClick={() => setMenuOpen(false)}>What you can do</a>
            <a href="#how" onClick={() => setMenuOpen(false)}>How it works</a>
            <a href="#trust" onClick={() => setMenuOpen(false)}>Why Raah.AI</a>
            <div className="mobile-actions">
              <button className="button ghost" onClick={() => (window.location.hash = "#/login")}>Log in</button>
              <button className="button primary" onClick={startFree}>Start free <Icon name="arrow" size={18} /></button>
            </div>
          </div>
          <div className="nav-actions">
            <button className="icon-button" onClick={() => setDark(!dark)} aria-label={`Switch to ${dark ? "light" : "dark"} mode`}>
              <Icon name={dark ? "sun" : "moon"} />
            </button>
            <button className="button ghost login-button" onClick={() => (window.location.hash = "#/login")}>Log in</button>
            <button className="button primary desktop-cta" onClick={startFree}>Start free <Icon name="arrow" size={18} /></button>
            <button className="icon-button menu-button" aria-expanded={menuOpen} aria-controls="mobile-menu" onClick={() => setMenuOpen(!menuOpen)}>
              <Icon name={menuOpen ? "x" : "menu"} />
              <span className="sr-only">Toggle menu</span>
            </button>
          </div>
        </nav>
      </header>

      <main id="main">
        <section className="hero container">
          <div className="hero-copy">
            <div className="eyebrow"><Icon name="sparkles" size={16} /> AI-powered, human-hearted guidance</div>
            <h1>Your future has many paths. <em>Let’s find yours.</em></h1>
            <p className="tagline">Tumhari Padhai, Career aur Future ka Saathi.</p>
            <p className="hero-body">From choosing the right college to building a strong career, Raah.AI brings your whole journey into one calm, clear place.</p>
            <div className="hero-actions">
              <button className="button primary large" onClick={startFree}>Chalo shuru karein <Icon name="arrow" /></button>
              <a className="button secondary large" href="#how">See how it works</a>
            </div>
            <div className="hero-proof">
              <div className="avatar-stack" aria-hidden="true"><span>AS</span><span>MK</span><span>RP</span></div>
              <p><strong>Built with students, for students</strong><br />No pressure. No confusing jargon. Just your next step.</p>
            </div>
          </div>
          <div className="hero-visual">
            <div className="sunburst" aria-hidden="true"></div>
            <img src="/assets/raah-hero.png" alt="A student looking towards a winding path of education and career possibilities" />
            <div className="insight-card">
              <div className="insight-top"><span className="ai-badge"><Icon name="sparkles" size={13} /> Guidance</span></div>
              <strong>Your next step, made clearer</strong>
              <p>Recommendations use your profile and the verified data available for your choices.</p>
              <button className="why-button" onClick={() => notify("Recommendations always explain the factors behind them.")}>Why this? <Icon name="chevron" size={15} /></button>
              <span className="citation">Personalised guidance appears after you complete your profile.</span>
            </div>
          </div>
        </section>

        <section className="mini-trust" aria-label="Platform highlights">
          <div className="container mini-trust-inner">
            <span><Icon name="shield" size={18} /> Your data, always yours</span>
            <span><Icon name="check" size={18} /> Answers backed by sources</span>
            <span><Icon name="heart" size={18} /> Guidance without judgment</span>
          </div>
        </section>

        <section id="possibilities" className="section container">
          <div className="section-heading split-heading">
            <div>
              <span className="kicker">One saathi, every step</span>
              <h2>Everything you need to move forward</h2>
            </div>
            <p>Raah.AI connects your academics, skills and goals—so advice feels personal, not generic.</p>
          </div>
          <div className="module-grid">
            {modules.map((module, index) => (
              <article className={`module-card ${index === 6 ? "module-wide" : ""}`} key={module.title}>
                <div className={`module-icon ${module.tone}`}><Icon name={module.icon} size={24} /></div>
                <div>
                  <h3>{module.title}</h3>
                  <p>{module.text}</p>
                </div>
                <button className="circle-link" aria-label={`Explore ${module.title}`} onClick={() => notify(`${module.title} is part of your Raah.AI journey.`)}><Icon name="arrow" size={18} /></button>
              </article>
            ))}
          </div>
        </section>

        <section id="how" className="section how-section">
          <div className="container">
            <div className="section-heading centered">
              <span className="kicker">Simple by design</span>
              <h2>Clarity in three small steps</h2>
              <p>No complicated setup. Tell us a little about you, and we’ll help make the road ahead feel manageable.</p>
            </div>
            <div className="steps">
              {[
                ["01", "Tell us where you are", "Share your education, interests and goals at your own pace."],
                ["02", "Explore your possibilities", "Get thoughtful suggestions with sources and clear reasoning."],
                ["03", "Take the next step", "Turn advice into a practical plan you can adjust anytime."],
              ].map(([number, title, text], index) => (
                <article className="step-card" key={number}>
                  <div className="step-number">{number}</div>
                  <div className="step-illustration" aria-hidden="true">
                    <span className={`step-shape shape-${index + 1}`}></span>
                    <Icon name={index === 0 ? "users" : index === 1 ? "compass" : "route"} size={34} />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="trust" className="section container">
          <div className="trust-panel">
            <div className="trust-copy">
              <span className="kicker">AI you can understand</span>
              <h2>Smart guidance. Your decision.</h2>
              <p>Raah.AI is designed to support your thinking, not make choices for you. Every recommendation shows its reasoning and sources.</p>
              <a className="text-link" href="#final-cta">Read our AI promise <Icon name="arrow" size={17} /></a>
            </div>
            <div className="trust-list">
              {trustItems.map((item) => (
                <article key={item.title}>
                  <div className="trust-icon"><Icon name={item.icon} /></div>
                  <div><h3>{item.title}</h3><p>{item.text}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="final-cta" className="section container">
          <div className="cta-panel">
            <span className="doodle doodle-one" aria-hidden="true">✦</span>
            <span className="doodle doodle-two" aria-hidden="true">↗</span>
            <div>
              <span className="kicker">Your journey can start today</span>
              <h2>Confused is okay.<br /><em>Staying stuck isn’t necessary.</em></h2>
              <p>Take one small step. We’ll help with the rest.</p>
            </div>
            <div className="cta-actions">
              <button className="button primary large light-button" onClick={startFree}>Start your journey <Icon name="arrow" /></button>
              <small>Free to start · No credit card</small>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className="container footer-main">
          <div className="footer-brand"><Logo /><p>Thoughtful AI guidance for every student’s unique journey.</p></div>
          <div className="footer-links"><h3>Explore</h3><a href="#possibilities">What you can do</a><a href="#how">How it works</a><a href="#trust">Our AI promise</a></div>
          <div className="footer-links"><h3>For everyone</h3><a href="#/dashboard">Students</a><a href="#/teacher">Teachers</a><a href="#/admin">Institutions</a></div>
          <div className="footer-links"><h3>Support</h3><a href="#/offline">Offline help</a><a href="#/403">Permissions</a><a href="#/404">Page not found</a></div>
        </div>
        <div className="container footer-bottom"><span>© 2026 Raah.AI. Made with care in India.</span><span>AI can make mistakes. Important decisions are always yours.</span></div>
      </footer>

      <div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite">
        <span><Icon name="check" size={17} /></span>{toast}
      </div>
    </div>
  );
}

type ViewState = "ready" | "loading" | "empty" | "error" | "ai-off";

const go = (path: string) => {
  window.location.hash = `#${path}`;
  window.scrollTo({ top: 0, behavior: "smooth" });
};

function ProgressBar({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress-wrap" aria-label={`${label || "Progress"}: ${value}%`}>
      <div className="progress-label">{label && <span>{label}</span>}<b>{value}%</b></div>
      <div className="progress-line"><span style={{ width: `${value}%` }} /></div>
    </div>
  );
}

function Ring({ value, label, color = "var(--teal)" }: { value: number; label: string; color?: string }) {
  return (
    <div className="ring" style={{ background: `conic-gradient(${color} ${value * 3.6}deg, var(--border) 0deg)` }}>
      <div><strong>{value}%</strong><span>{label}</span></div>
    </div>
  );
}

function AiMeta({ source = "Official source 2026" }: { source?: string }) {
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

function Feedback() {
  const [choice, setChoice] = useState("");
  return (
    <div className="feedback">
      <span>Was this helpful?</span>
      <button className={choice === "yes" ? "selected" : ""} onClick={() => setChoice("yes")} aria-label="Helpful">↑</button>
      <button className={choice === "no" ? "selected" : ""} onClick={() => setChoice("no")} aria-label="Not helpful">↓</button>
    </div>
  );
}

function WhyThis({ children }: { children: React.ReactNode }) {
  return (
    <details className="why-this">
      <summary>Why this? <Icon name="chevron" size={15} /></summary>
      <p>{children}</p>
    </details>
  );
}

function StatePanel({ type, ai = false, onRetry }: { type: ViewState; ai?: boolean; onRetry: () => void }) {
  if (type === "loading") return <div className="state-card skeleton-state"><div className="skeleton hero-skel" /><div className="skeleton" /><div className="skeleton short" /><div className="skeleton card-skel" /></div>;
  if (type === "empty") return <div className="state-card"><div className="state-illustration"><Icon name="compass" size={46} /></div><h2>Nothing here yet</h2><p>Your first step will show up here when you’re ready.</p><button className="button primary" onClick={onRetry}>Chalo shuru karein</button></div>;
  if (type === "error") return <div className="state-card"><div className="state-illustration error-mark">!</div><h2>We couldn’t load this page</h2><p>Your connection may have paused. Your progress is safe.</p><button className="button secondary" onClick={onRetry}>Try again</button></div>;
  if (type === "ai-off") return <div className="state-card"><div className="state-illustration"><Icon name="sparkles" size={42} /></div><h2>Your AI saathi is taking a short break</h2><p>You can still browse saved information and continue manually. Please try AI features again shortly.</p><button className="button secondary" onClick={onRetry}>Check again</button></div>;
  return null;
}

function StateSwitcher({ value, onChange, ai }: { value: ViewState; onChange: (s: ViewState) => void; ai?: boolean }) {
  return (
    <div className="state-switcher" aria-label="Preview page states">
      {(["ready", "loading", "empty", "error"] as ViewState[]).map((state) => <button key={state} className={value === state ? "active" : ""} onClick={() => onChange(state)}>{state}</button>)}
      {ai && <button className={value === "ai-off" ? "active" : ""} onClick={() => onChange("ai-off")}>AI off</button>}
    </div>
  );
}

function Toggle({ label, detail, defaultOn = true }: { label: string; detail?: string; defaultOn?: boolean }) {
  const [on, setOn] = useState(defaultOn);
  return <label className="toggle-row"><span><b>{label}</b>{detail && <small>{detail}</small>}</span><input type="checkbox" checked={on} onChange={() => setOn(!on)} /><i /></label>;
}

function AuthPage({ mode }: { mode: "register" | "login" | "verify" | "forgot" | "reset" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState(sessionStorage.getItem("raah.email") ?? "");
  const [resetToken, setResetToken] = useState(new URLSearchParams(location.hash.split("?")[1] ?? "").get("token") ?? "");
  const [otp, setOtp] = useState("");
  const content = {
    register: ["Create your Raah.AI account", "Your future, one thoughtful step at a time.", "Start free"],
    login: ["Welcome back", "Your path is right where you left it.", "Log in"],
    verify: ["Check your inbox", email ? `We sent a 6-digit code to ${email}.` : "Enter the code sent to your email address.", "Verify email"],
    forgot: ["Let’s get you back in", "Enter your email and we’ll send a secure reset link.", "Send reset link"],
    reset: ["Choose a new password", "Use at least 8 characters with a number.", "Reset password"],
  }[mode];
  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <Logo />
        <div><span className="kicker">Your future, made clearer</span><h1>Har mod par,<br /><em>your saathi.</em></h1><p>Thoughtful guidance for college, skills and career—all in one warm, judgment-free space.</p></div>
        <small>Private by design · Verified sources · Always your decision</small>
      </section>
      <section className="auth-form-panel">
        <button className="back-link" onClick={() => go("/")}><Icon name="arrow" size={17} /> Back home</button>
        <div className="auth-card">
          <span className="mobile-auth-logo"><Logo /></span>
          <h2>{content[0]}</h2><p>{content[1]}</p>
          <form onSubmit={async (e) => { e.preventDefault(); setError(""); setBusy(true); const form = new FormData(e.currentTarget); try { if(mode === "register"){const address=String(form.get("email"));sessionStorage.setItem("raah.email",address);await auth.register({name:String(form.get("name")),email:address,password:String(form.get("password")),acceptTerms:true});go("/verify");} else if(mode === "login"){const r=await auth.login(String(form.get("email")),String(form.get("password")));go(r.user.role==="ADMIN"?"/admin":r.user.role==="TEACHER"?"/teacher":"/dashboard");} else if(mode === "verify"){await auth.verifyEmail(otp);go("/onboarding");} else if(mode === "forgot"){await auth.forgot(String(form.get("email")));setNotice("If an account exists for that email, a reset link has been sent.");} else {const pw=String(form.get("password"));if(pw!==String(form.get("confirmPassword")))throw new Error("Passwords do not match");await auth.reset(resetToken,pw);go("/login");} } catch(err){setError(err instanceof Error?err.message:"Request failed");} finally{setBusy(false);} }}>
            {mode === "verify" ? (
              <label>6-digit code<input className="field" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={e=>setOtp(e.target.value.replace(/\D/g, "").slice(0,6))} required /></label>
            ) : (
              <>
                {mode === "register" && <label>Full name<input name="name" className="field" required /></label>}
                {mode !== "reset" && <label>Email address<input name="email" className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label>}
                {!["forgot"].includes(mode) && <label>{mode === "reset" ? "New password" : "Password"}<input name="password" className="field" type="password" minLength={8} required /></label>}
                {mode === "reset" && <><label>Confirm password<input name="confirmPassword" className="field" type="password" minLength={8} required /></label><label>Reset token<input className="field" value={resetToken} onChange={e=>setResetToken(e.target.value)} required /></label></>}
              </>
            )}
            {mode === "register" && <label className="check-label"><input type="checkbox" required /> I agree to the Terms and Privacy Policy</label>}
            {mode === "login" && <div className="form-between"><label className="check-label"><input type="checkbox" /> Remember me</label><button type="button" className="text-button" onClick={() => go("/forgot")}>Forgot password?</button></div>}
            {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
            <button className="button primary auth-submit" disabled={busy} type="submit">{busy ? "Please wait…" : content[2]} <Icon name="arrow" size={18} /></button>
          </form>
          {mode === "verify" && <button type="button" className="text-button resend" onClick={async()=>{try{await auth.resendVerification();setNotice("A new code has been sent.")}catch(err){setError(err instanceof Error?err.message:"Could not resend code")}}}>Didn’t receive it? Resend code</button>}
          {mode === "register" && <p className="auth-switch">Already have an account? <button onClick={() => go("/login")}>Log in</button></p>}
          {mode === "login" && <p className="auth-switch">New to Raah.AI? <button onClick={() => go("/register")}>Create account</button></p>}
        </div>
      </section>
    </main>
  );
}

const onboardingSteps = [
  { title: "Where are you in your education?", subtitle: "This helps us keep suggestions relevant.", options: ["Class 11", "Class 12", "Undergraduate", "Postgraduate"], field: "Current stream", values: ["Science (PCM)", "Science (PCB)", "Commerce", "Arts / Humanities"] },
  { title: "What sparks your curiosity?", subtitle: "Choose as many as you like—there are no wrong answers.", options: ["Technology", "Design", "Business", "Science", "Helping people", "Building things"], field: "A topic you enjoy", values: ["Problem solving", "Creative work", "Research", "Leadership"] },
  { title: "What are you already good at?", subtitle: "A starting point, not a scorecard.", options: ["Mathematics", "Communication", "Coding", "Teamwork", "Research", "Creativity"], field: "Experience level", values: ["Just exploring", "Beginner", "Comfortable", "Advanced"] },
  { title: "What would you like to work towards?", subtitle: "You can change this anytime.", options: ["Choose a college", "Build job-ready skills", "Improve my resume", "Explore careers", "Prepare for interviews"], field: "Timeline", values: ["This month", "Next 3 months", "This year", "Still deciding"] },
];

function OnboardingPage() {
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

const studentNav: { label: string; path: string; icon: IconName }[] = [
  { label: "Home", path: "/dashboard", icon: "sparkles" },
  { label: "Admission Assistant", path: "/admission", icon: "graduation" },
  { label: "Resume Analyzer", path: "/resume", icon: "file" },
  { label: "Careers", path: "/careers", icon: "compass" },
  { label: "Learning Path", path: "/learning", icon: "route" },
  { label: "Interview Prep", path: "/interview", icon: "message" },
  { label: "My Academics", path: "/academics", icon: "book" },
  { label: "Profile", path: "/profile", icon: "users" },
];

function AppShell({ path, children, role = "student", title, state, setState, ai = false, user }: { path: string; children: React.ReactNode; role?: "student" | "teacher" | "admin"; title: string; state: ViewState; setState: (s: ViewState) => void; ai?: boolean; user: SessionUser }) {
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
        <header className="app-topbar"><div><span className="crumb">Raah.AI / {role}</span><h1>{title}</h1></div><div className="top-actions"><button className="button ghost" onClick={async()=>{await auth.logout().catch(()=>{});go("/login")}}>Log out</button><button className="avatar-button" aria-label={user.name}>{user.name.split(" ").map(x=>x[0]).join("").slice(0,2).toUpperCase()}</button></div></header>
        <main className="app-content">{state === "ready" ? children : <StatePanel type={state} ai={ai} onRetry={() => setState("ready")} />}</main>
      </div>
      {role === "student" && <nav className="bottom-nav">{studentNav.slice(0, 3).map((item) => <button key={item.label} className={path === item.path ? "active" : ""} onClick={() => go(item.path)}><Icon name={item.icon} /><span>{item.label === "Admission Assistant" ? "Explore" : item.label === "Resume Analyzer" ? "Tools" : item.label}</span></button>)}<button className={path === "/profile" ? "active" : ""} onClick={() => go("/profile")}><Icon name="users" /><span>Profile</span></button></nav>}
    </div>
  );
}

function Dashboard() {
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

function Admission() {
  const [tab, setTab] = useState<"discover" | "ask" | "detail">("discover");
  const [compare, setCompare] = useState<string[]>([]);
  const [colleges,setColleges]=useState<any[]>([]);
  const [selectedCollege,setSelectedCollege]=useState<any>(null);
  const [admissionNotice,setAdmissionNotice]=useState("Loading source-backed college references…");
  const [filters,setFilters]=useState({course:"",exam:"",score:"",state:"",budget:""});
  useEffect(()=>{api.post<any>("/admissions/recommend",{}).then(r=>{setColleges(r.matches??[]);setAdmissionNotice(r.notes?.join(" ")??"")}).catch(e=>setAdmissionNotice(e.message));},[]);
  const searchMatches=async()=>{setAdmissionNotice("Finding matches…");try{const r=await api.post<any>("/admissions/recommend",{course:filters.course||undefined,exam:filters.exam||undefined,score:filters.score?Number(filters.score):undefined,state:filters.state||undefined,budgetMaxInr:filters.budget?Number(filters.budget):undefined});setColleges(r.matches??[]);setAdmissionNotice(r.notes?.join(" ")||r.disclaimer)}catch(e){setAdmissionNotice(e instanceof Error?e.message:"Could not load matches")}};
  return (
    <>
      <div className="page-tabs"><button className={tab === "discover" ? "active" : ""} onClick={() => setTab("discover")}>Discover colleges</button><button className={tab === "ask" ? "active" : ""} onClick={() => setTab("ask")}>Ask Raah.AI</button><button className={tab === "detail" ? "active" : ""} onClick={() => setTab("detail")}>Saved details</button></div>
      {tab === "discover" && <div className="admission-layout">
        <aside className="filter-panel"><h3>Find your fit</h3><label>Course<input className="field" value={filters.course} onChange={e=>setFilters({...filters,course:e.target.value})} placeholder="e.g. B.Tech CSE"/></label><label>Exam<input className="field" value={filters.exam} onChange={e=>setFilters({...filters,exam:e.target.value})} placeholder="e.g. JEE Main"/></label><label>Expected score / percentile<input className="field" type="number" value={filters.score} onChange={e=>setFilters({...filters,score:e.target.value})}/></label><label>Preferred state<input className="field" value={filters.state} onChange={e=>setFilters({...filters,state:e.target.value})}/></label><label>Annual budget (INR)<input className="field" type="number" value={filters.budget} onChange={e=>setFilters({...filters,budget:e.target.value})}/></label><button className="button primary" onClick={searchMatches}>Update matches</button></aside>
        <section className="result-list"><div className="section-title"><div><h2>{colleges.length} references</h2><p>Eligibility is shown only when source data supports a comparison.</p></div></div>{admissionNotice&&<p role="status" className="reason">{admissionNotice}</p>}{colleges.map((college) => {const name=college.college_name; const tone=college.status==="ELIGIBLE"?"eligible":college.status==="POTENTIAL"?"borderline":"not-eligible";return <article className="college-card" key={college.reference_id}><div className="college-card-top"><div className="college-mark">{name.slice(0,2)}</div><div><h3>{name}</h3><p>{[college.city,college.state].filter(Boolean).join(", ")}</p></div><span className={`status ${tone}`}>{college.status_label}</span></div><div className="college-facts"><span><small>Course / exam</small><b>{college.course} · {college.exam}</b></span><span><small>Annual fee</small><b>{college.annual_fee_inr==null?"Not listed":new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(college.annual_fee_inr)}</b></span><span><small>Fit estimate</small>{college.fit_estimate==null?"Not established":<ProgressBar value={college.fit_estimate}/>}</span></div><p className="reason">{(college.reasons??[]).join(" ")}</p><a href={college.source?.url} target="_blank" rel="noreferrer">{college.source?.name ?? "Reference source"} · {college.source?.verified?"Verified":"Unverified"}</a><div className="card-actions"><button className="button secondary" onClick={() => {setSelectedCollege(college);setTab("detail")}}>View details</button><button className="button ghost" onClick={() => setCompare(compare.includes(name) ? compare.filter((x) => x !== name) : compare.length < 3 ? [...compare, name] : compare)}>{compare.includes(name) ? "✓ Added" : "Compare"}</button><button className="icon-button" aria-label={`Shortlist ${name}`} onClick={async()=>{try{const r:any=await api.post<any>(`/admissions/shortlist/${college.reference_id}`);setAdmissionNotice(r?.shortlisted===false?`${name} removed from your shortlist.`:`${name} saved to your shortlist.`)}catch(e){setAdmissionNotice(e instanceof Error?e.message:"Could not save college")}}}>♡</button></div></article>})}</section>
        {compare.length > 0 && <div className="compare-tray"><div><b>Compare colleges</b><span>{compare.length} of 3 selected</span></div><div>{compare.map((x) => <span key={x}>{x}<button onClick={() => setCompare(compare.filter((v) => v !== x))}>×</button></span>)}</div><button className="button primary">Compare now</button></div>}
      </div>}
      {tab === "ask" && <ChatPanel />}
      {tab === "detail" && (selectedCollege ? <CollegeDetail college={selectedCollege} onBack={() => setTab("discover")} /> : <p>Select a reference to view its details.</p>)}
    </>
  );
}

function ChatPanel() {
  const [messages, setMessages] = useState<{question:string;answer:string;sources:any[]}[]>([]);
  const [input, setInput] = useState("");
  const [conversationId,setConversationId]=useState<string>();
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  return <section className="chat-layout"><div className="chat-history"><h3>Recent conversations</h3><p>Saved conversations appear here after you ask a question.</p></div><div className="chat-panel"><div className="chat-welcome"><div className="ai-orb"><Icon name="sparkles" size={25} /></div><div><h2>Ask me about admissions</h2><p>Answers use the admission references available in your account.</p></div></div><div className="chat-messages">{!messages.length&&<p className="official-note">No messages yet. When reference data is missing, Raah.AI will say so rather than guess.</p>}{messages.map((m,i)=><div key={i}><div className="chat-bubble user">{m.question}</div><div className="chat-bubble ai"><span className="ai-avatar"><Icon name="sparkles" size={16} /></span><div><p>{m.answer}</p>{m.sources.map((s:any)=><p key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{s.title} · {s.source_name}{s.verified?" (verified)":""}</a></p>)}<p className="official-note">Confirm details with the official source before applying.</p></div></div></div>)}</div>{error&&<p role="alert">{error}</p>}<div className="chat-suggestions">{["Compare colleges in my preferred state","Show colleges under my budget","What sources are available?"].map(x=><button key={x} onClick={()=>setInput(x)}>{x}</button>)}</div><form className="chat-input" onSubmit={async(e)=>{e.preventDefault();if(!input.trim()||busy)return;const question=input.trim();setBusy(true);setError("");try{const r=await api.post<any>("/admissions/chat",{conversationId,message:question});setConversationId(r.conversationId);setMessages([...messages,{question,answer:r.answer,sources:r.sources??[]}]);setInput("")}catch(err){setError(err instanceof Error?err.message:"Could not send question")}finally{setBusy(false)}}}><input value={input} onChange={e=>setInput(e.target.value)} placeholder="Ask about colleges, courses, fees or cutoffs..." /><button className="button primary" aria-label="Send" disabled={busy}><Icon name="arrow" /></button></form></div></section>;
}

function CollegeDetail({ college, onBack }: { college:any; onBack: () => void }) {
  return <section className="detail-page"><button className="back-link" onClick={onBack}>← Back to results</button><div className="detail-hero"><div className="college-mark large">{college.college_name.slice(0,2)}</div><div><span className={`status ${college.status==="ELIGIBLE"?"eligible":college.status==="POTENTIAL"?"borderline":"not-eligible"}`}>{college.status_label}</span><h2>{college.college_name}</h2><p>{[college.city,college.state].filter(Boolean).join(", ")}</p></div><a className="button secondary" href={college.source?.url} target="_blank" rel="noreferrer">Official source</a></div><div className="detail-grid"><article className="dash-card"><h3>{college.course}</h3><div className="fact-list"><span><small>Exam</small><b>{college.exam}</b></span><span><small>Annual fee</small><b>{college.annual_fee_inr==null?"Not listed":new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(college.annual_fee_inr)}</b></span><span><small>Closing percentile</small><b>{college.closing_percentile??"Not established"}</b></span><span><small>Source year</small><b>{college.source?.retrieved_on??"Not recorded"}</b></span></div></article><article className="dash-card ai-answer"><h3>Eligibility information</h3><p>{(college.reasons??[]).join(" ")||"Eligibility not established."}</p><p>These are guidance signals based on available reference data, not admission predictions. Confirm on the official source.</p>{college.source?.url&&<a href={college.source.url} target="_blank" rel="noreferrer">{college.source.name}</a>}</article></div></section>;
}

function Resume() {
  const [file,setFile]=useState<File|null>(null);const [role,setRole]=useState("");const [job,setJob]=useState("");const [analysis,setAnalysis]=useState<any>(null);const [history,setHistory]=useState<any[]>([]);const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);const [showHistory,setShowHistory]=useState(false);
  const loadHistory=()=>api.get<any[]>("/resumes/history").then(setHistory).catch(e=>setNotice(e.message));
  useEffect(()=>{loadHistory()},[]);
  const submit=async(e:React.FormEvent)=>{e.preventDefault();if(!file){setNotice("Choose a PDF or DOCX file first.");return}setBusy(true);setNotice("");try{const form=new FormData();form.append("file",file);const uploaded=await api.upload<any>("/resumes/upload",form);const result=await api.post<any>(`/resumes/${uploaded.id}/analyze`,{targetRole:role||undefined,jobDescription:job||undefined});setAnalysis(result);loadHistory()}catch(err){setNotice(err instanceof Error?err.message:"Analysis failed")}finally{setBusy(false)}};
  return <><div className="page-tabs"><button className={!showHistory?"active":""} onClick={()=>setShowHistory(false)}>New analysis</button><button className={showHistory?"active":""} onClick={()=>setShowHistory(true)}>History</button></div>{notice&&<p role="status">{notice}</p>}{showHistory?<section className="table-card"><h2>Your resume history</h2><table><thead><tr><th>File</th><th>Target</th><th>Score</th><th>Date</th></tr></thead><tbody>{history.map(h=><tr key={h.analysisId}><td>{h.fileName}</td><td>{h.targetRole??"Not specified"}</td><td>{h.score??"—"}</td><td>{new Date(h.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{!history.length&&<p>No analyses saved yet.</p>}</section>:<section className="upload-flow"><div className="section-heading centered"><span className="kicker">Resume Analyzer</span><h2>Make your experience shine</h2><p>Your uploaded resume is analyzed and saved to your account.</p></div><form onSubmit={submit}><label>Resume PDF or DOCX<input className="field" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>setFile(e.target.files?.[0]??null)} required/></label><label>Target role<input className="field" value={role} onChange={e=>setRole(e.target.value)} placeholder="Optional"/></label><label>Job description<textarea className="field text-area" value={job} onChange={e=>setJob(e.target.value)} placeholder="Optional"/></label><button className="button primary" disabled={busy}>{busy?"Analyzing…":"Upload and analyze"}</button></form>{analysis&&<section className="dash-card"><span className="kicker">Saved analysis · {analysis.llm?.used?"AI-assisted":"Rule-based"}</span><h2>{analysis.fileName??file?.name}</h2><p>Overall score: {analysis.overall_score ?? "Not available"}</p><pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(analysis,null,2)}</pre></section>}</section>}</>;
}



function Careers() {
  const [questions,setQuestions]=useState<any[]>([]);const [answers,setAnswers]=useState<Record<string,string[]>>({});const [result,setResult]=useState<any>(null);const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
  useEffect(()=>{Promise.all([api.get<any[]>("/careers/assessment"),api.get<any>("/careers/recommendations")]).then(([q,r])=>{setQuestions(q);if(r.latest)setResult(r.latest)}).catch(e=>setNotice(e.message))},[]);
  const submit=async()=>{setBusy(true);setNotice("");try{const r=await api.post<any>("/careers/recommend",{answers});setResult(r)}catch(e){setNotice(e instanceof Error?e.message:"Could not create recommendations")}finally{setBusy(false)}};
  return <section><div className="section-title"><div><span className="kicker">Career explorer</span><h2>Explore paths that fit your interests</h2><p>Your results are suggestions from your answers, not predictions.</p></div></div>{notice&&<p role="status">{notice}</p>}{!result&&<div className="career-assessment"><div className="assessment-aside"><h2>Quick assessment</h2><p>Choose answers for any questions that feel useful. You can change these later.</p></div><div className="assessment-question">{questions.map(q=><fieldset key={q.id}><legend>{q.prompt}</legend>{q.options.map((o:any)=><label className="check-label" key={o.id}><input type="checkbox" checked={(answers[q.id]??[]).includes(o.id)} onChange={e=>setAnswers({...answers,[q.id]:e.target.checked?[...(answers[q.id]??[]),o.id]:(answers[q.id]??[]).filter(x=>x!==o.id)})}/>{o.label}</label>)}</fieldset>)}<button className="button primary" disabled={busy} onClick={submit}>{busy?"Finding paths…":"See career matches"}</button></div></div>}
  {result&&<><p>{result.method}</p>{result.message&&<p>{result.message}</p>}<div className="career-grid">{(result.recommendations??[]).map((c:any)=><article className="career-card" key={c.career_id}><div className="card-head"><span className="career-icon"><Icon name="compass"/></span>{c.match!=null&&<Ring value={c.match} label="alignment"/>}</div><h2>{c.name}</h2><p>{c.summary}</p><p>{c.confidence_note}</p><h3>Why it appeared</h3><ul>{(c.reasons??[]).map((x:string)=><li key={x}>{x}</li>)}</ul><div className="skill-block"><small>Skills to explore</small><p>{(c.skill_gaps??[]).join(" · ")||"No skill gaps returned"}</p></div><button className="button primary" onClick={()=>go("/learning")}>Build a learning path</button></article>)}</div><button className="button secondary" onClick={()=>{setResult(null);setAnswers({})}}>Retake assessment</button></>}
  </section>;
}



function LearningPath() {
  const [paths,setPaths]=useState<any[]>([]);const [goals,setGoals]=useState<any[]>([]);const [goal,setGoal]=useState("");const [hours,setHours]=useState(6);const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
  const load=()=>api.get<any[]>("/learning-paths").then(setPaths).catch(e=>setNotice(e.message));
  useEffect(()=>{load();api.get<any>("/learning-paths/goals").then(r=>setGoals(r.goals??[])).catch(()=>{})},[]);
  const generate=async(e:React.FormEvent)=>{e.preventDefault();setBusy(true);try{await api.post("/learning-paths/generate",{careerGoal:goal,weeklyHours:hours});await load();setNotice("Your learning path is ready.")}catch(err){setNotice(err instanceof Error?err.message:"Could not create a path")}finally{setBusy(false)}};
  return <section>{notice&&<p role="status">{notice}</p>}{!paths.length&&<form className="dash-card" onSubmit={generate}><span className="kicker">Build a plan around your goal</span><h2>Create a learning path</h2><label>Career goal<select className="field" value={goal} onChange={e=>setGoal(e.target.value)} required><option value="">Choose a goal</option>{goals.map((g:any)=><option key={g.id??g.goal_id??g} value={g.name??g.title??g}>{g.name??g.title??g}</option>)}</select></label><label>Weekly study hours<input className="field" type="number" min="1" max="40" value={hours} onChange={e=>setHours(Number(e.target.value))}/></label><button className="button primary" disabled={busy}>{busy?"Building…":"Generate path"}</button></form>}{paths.map(path=><article className="learning-layout" key={path.id}><aside className="path-summary"><Ring value={path.progress.percent} label="complete"/><h2>{path.title}</h2><p>{path.summary}</p><div className="path-facts"><span><small>Weekly pace</small><b>{path.weeklyHours} hours</b></span><span><small>Target date</small><b>{path.targetDate?new Date(path.targetDate).toLocaleDateString():"Flexible"}</b></span></div><button className="button secondary" onClick={async()=>{const n=Number(prompt("Weekly study hours",String(path.weeklyHours)));if(n>0){await api.patch(`/learning-paths/${path.id}`,{weeklyHours:n});load()}}}>Adjust plan</button></aside><section className="timeline"><div className="section-title"><h2>Your roadmap</h2><span>{path.progress.completed}/{path.progress.total} complete</span></div>{path.modules.map((m:any,i:number)=><article className={`timeline-step ${m.completed?"complete":""}`} key={m.id}><button className="timeline-check" onClick={async()=>{try{await api.patch(`/learning-paths/${path.id}/progress`,{moduleId:m.id,completed:!m.completed});load()}catch(e){setNotice(e instanceof Error?e.message:"Could not update progress")}}}>{m.completed?<Icon name="check"/>:i+1}</button><div><h3>{m.title}</h3><p>{m.level} · {m.estimatedHours} hours</p><p>{m.objectives?.join(" · ")}</p>{m.resources?.map((r:any)=><p key={r.url??r.title}>{r.url?<a href={r.url} target="_blank" rel="noreferrer">{r.title??r.name}</a>:r.title??r.name}</p>)}</div></article>)}</section></article>)}</section>;
}

function Interview() {
  const [history,setHistory]=useState<any[]>([]);const [stage,setStage]=useState<"setup"|"practice"|"feedback"|"summary"|"history">("setup");const [session,setSession]=useState<any>(null);const [evaluation,setEvaluation]=useState<any>(null);const [summary,setSummary]=useState<any>(null);const [answer,setAnswer]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);
  const load=()=>api.get<any>("/interviews/history").then(r=>setHistory(r.sessions??[])).catch(e=>setNotice(e.message));useEffect(()=>{load()},[]);
  const start=async(e:React.FormEvent)=>{e.preventDefault();const f=new FormData(e.currentTarget as HTMLFormElement);setBusy(true);try{const s=await api.post<any>("/interviews/start",{kind:String(f.get("kind")),targetRole:String(f.get("targetRole")),difficulty:String(f.get("difficulty")),questionCount:6});setSession(s);setStage("practice")}catch(err){setNotice(err instanceof Error?err.message:"Could not start practice")}finally{setBusy(false)}};
  const submitAnswer=async(skip=false)=>{if(!session?.currentQuestion)return;setBusy(true);try{const r=await api.post<any>(`/interviews/${session.id}/answer`,{questionId:session.currentQuestion.id,answer,skip});setEvaluation(r.evaluation);setSession({...session,currentQuestion:r.nextQuestion});setStage(r.evaluation?"feedback":r.nextQuestion?"practice":"summary");if(!r.nextQuestion&&!r.evaluation)await finish()}catch(err){setNotice(err instanceof Error?err.message:"Could not submit answer")}finally{setBusy(false)}};
  const finish=async()=>{try{const r=await api.post<any>(`/interviews/${session.id}/complete`,{});setSummary(r);setStage("summary");load()}catch(err){setNotice(err instanceof Error?err.message:"Could not complete session")}};
  return <section>{notice&&<p role="status">{notice}</p>}{stage==="setup"&&<div className="interview-setup"><div className="setup-copy"><span className="kicker">Practice without pressure</span><h2>Start a saved practice session</h2><p>Your questions and rubric feedback are stored in your account.</p></div><form className="dash-card" onSubmit={start}><label>Interview type<select className="field" name="kind"><option>Technical internship</option><option>College admission</option><option>Behavioural</option></select></label><label>Target role<input className="field" name="targetRole" required minLength={2} placeholder="e.g. Software engineering intern"/></label><label>Difficulty<select className="field" name="difficulty"><option>Warm-up</option><option>Standard</option><option>Challenge me</option></select></label><button className="button primary" disabled={busy}>{busy?"Preparing…":"Start practice"}</button><button type="button" className="text-button" onClick={()=>setStage("history")}>View practice history</button></form></div>}
  {stage==="practice"&&session?.currentQuestion&&<section className="question-layout"><div className="question-card"><div className="question-meta"><span>Question {session.currentQuestion.position} of {session.total}</span><span className="timer">{session.currentQuestion.focus??"Practice"}</span></div><h2>{session.currentQuestion.text}</h2><textarea className="field answer-box" value={answer} onChange={e=>setAnswer(e.target.value)} placeholder="Write your answer here…"/><div className="form-between"><button className="button ghost" disabled={busy} onClick={()=>submitAnswer(true)}>Skip</button><button className="button primary" disabled={busy||answer.trim().length<10} onClick={()=>submitAnswer()}>{busy?"Reviewing…":"Get feedback"}</button></div></div></section>}
  {stage==="feedback"&&evaluation&&<section className="feedback-panel"><div className="feedback-summary"><h2>{evaluation.summary??"Feedback for your answer"}</h2><p>{evaluation.feedback??evaluation.overall_feedback??""}</p><p>{evaluation.next_step??""}</p></div><div className="rubric-grid">{(evaluation.criteria??[]).map((c:any)=><article key={c.name}><ProgressBar value={c.score} label={c.name}/><p>{c.feedback}</p></article>)}</div><button className="button primary" onClick={()=>{setAnswer("");if(session.currentQuestion)setStage("practice");else finish()}}>Continue session</button></section>}
  {stage==="summary"&&<section className="session-summary">{summary&&<><Ring value={summary.overallScore??0} label="score"/><h2>Practice complete</h2><p>{summary.summary?.note}</p><div className="summary-stats"><span><b>{summary.summary?.answered??0}</b>answered</span><span><b>{summary.summary?.skipped??0}</b>skipped</span><span><b>{summary.overallScore??"—"}</b>score</span></div></>}<div className="hero-actions"><button className="button secondary" onClick={()=>setStage("history")}>View history</button><button className="button primary" onClick={()=>setStage("setup")}>Practise again</button></div></section>}
  {stage==="history"&&<section className="table-card"><h2>Practice history</h2><table><thead><tr><th>Session</th><th>Target role</th><th>Questions</th><th>Score</th><th>Date</th></tr></thead><tbody>{history.map(h=><tr key={h.id}><td>{h.kind}</td><td>{h.targetRole}</td><td>{h.questions}</td><td>{h.overallScore??"In progress"}</td><td>{new Date(h.startedAt).toLocaleDateString()}</td></tr>)}</tbody></table>{!history.length&&<p>No sessions saved yet.</p>}<button className="button secondary" onClick={()=>setStage("setup")}>Start practice</button></section>}
  </section>;
}

function Academics() {
  const [data,setData]=useState<any>(null);const [notice,setNotice]=useState("");
  useEffect(()=>{studentApi.academics().then(setData).catch(e=>setNotice(e.message))},[]);
  if(!data)return <section className="dash-card"><h2>My academics</h2><p>{notice||"Loading your academic records…"}</p></section>;
  return <div className="academics-grid"><section className="dash-card full"><div className="section-title"><div><span className="kicker">Saved academic records</span><h2>Your subjects</h2></div><p>Teachers assigned to you can add assessments and attendance.</p></div>{data.subjects.length?<div className="subject-grid">{data.subjects.map((s:any)=><article key={s.subject}><span>{s.subject}</span><b>{s.average}%</b><small>{s.change==null?"One recorded assessment":`${s.change>0?"+":""}${s.change}% change`}</small><ProgressBar value={s.average}/></article>)}</div>:<p>No marks have been recorded yet.</p>}</section><section className="dash-card attendance-card"><h2>Attendance</h2><p>{data.attendance.percent==null?"No attendance records yet":`${data.attendance.percent}% across ${data.attendance.total} recorded days`}</p><div className="heatmap">{data.attendance.days.slice(-84).map((d:any,i:number)=><span className={`level-${d.status==="PRESENT"?4:d.status==="LATE"?2:0}`} key={i} title={new Date(d.date).toLocaleDateString()+": "+d.status}/>)}</div></section><section className="table-card full"><h2>Assessment history</h2><table><thead><tr><th>Subject</th><th>Assessment</th><th>Marks</th><th>Date</th></tr></thead><tbody>{data.assessments.map((a:any)=><tr key={a.id}><td>{a.subject}</td><td>{a.title}</td><td>{a.marks}/{a.maxMarks}</td><td>{new Date(a.takenOn).toLocaleDateString()}</td></tr>)}</tbody></table>{!data.assessments.length&&<p>Assessment records added by your teacher will appear here.</p>}</section><section className="dash-card full"><h2>Teacher feedback</h2>{data.feedback.map((f:any)=><article key={f.id}><p>{f.body}</p><small>{f.teacherName} · {new Date(f.createdAt).toLocaleDateString()}</small></article>)}{!data.feedback.length&&<p>No feedback has been shared with you yet.</p>}</section></div>;
}

function Profile() {
  const [tab,setTab]=useState<"personal"|"skills"|"privacy"|"appearance"|"data">("personal");const [profile,setProfile]=useState<any>(null);const [notice,setNotice]=useState("");const [modal,setModal]=useState<""|"export"|"delete">("");const [dark,setDark]=useState(document.documentElement.dataset.theme==="dark");
  useEffect(()=>{studentApi.profile().then(setProfile).catch(e=>setNotice(e.message))},[]);
  const save=async(patch:any)=>{try{const updated=await studentApi.saveProfile(patch);setProfile(updated);setNotice("Your changes were saved.")}catch(e){setNotice(e instanceof Error?e.message:"Could not save changes")}};
  const field=(label:string,key:string)=> <label>{label}<input className="field" value={profile?.[key]??""} onChange={e=>setProfile({...profile,[key]:e.target.value})}/></label>;
  if(!profile)return <section className="dash-card"><h2>Profile & settings</h2><p>{notice||"Loading your profile…"}</p></section>;
  return <><div className="settings-layout"><nav aria-label="Profile settings">{(["personal","skills","privacy","appearance","data"] as const).map(x=><button key={x} className={tab===x?"active":""} onClick={()=>setTab(x)}>{({personal:"Personal information",skills:"Skills & interests",privacy:"Privacy & consent",appearance:"Appearance",data:"Data & account"})[x]}</button>)}</nav><div className="settings-content">{notice&&<p role="status">{notice}</p>}
  {tab==="personal"&&<section className="dash-card"><h2>Personal information</h2><div className="form-grid">{field("Full name","name")}{field("Current stage","stage")}{field("Stream","stream")}{field("Board","board")}{field("City","city")}{field("State","state")}<label>Email<input className="field" value={profile.user?.email??""} readOnly/></label></div><button className="button primary" onClick={()=>save({name:profile.name,stage:profile.stage,stream:profile.stream,board:profile.board,city:profile.city,state:profile.state})}>Save changes</button></section>}
  {tab==="skills"&&<section className="dash-card"><h2>Skills & interests</h2><p>Separate entries with commas.</p><label>Skills<input className="field" value={(profile.skills??[]).join(", ")} onChange={e=>setProfile({...profile,skills:e.target.value.split(",").map((x:string)=>x.trim()).filter(Boolean)})}/></label><label>Interests<input className="field" value={(profile.interests??[]).join(", ")} onChange={e=>setProfile({...profile,interests:e.target.value.split(",").map((x:string)=>x.trim()).filter(Boolean)})}/></label><label>Goals<input className="field" value={(profile.goals??[]).join(", ")} onChange={e=>setProfile({...profile,goals:e.target.value.split(",").map((x:string)=>x.trim()).filter(Boolean)})}/></label><button className="button primary" onClick={()=>save({skills:profile.skills,interests:profile.interests,goals:profile.goals})}>Save skills</button></section>}
  {tab==="privacy"&&<section className="dash-card"><h2>Privacy & consent</h2>{([["consentCrossModule","Use marks and skills across modules"],["consentPersonalise","Personalise suggestions over time"],["consentEmailUpdates","Product updates by email"]] as [string,string][]).map(([key,label])=><label className="toggle-row" key={key}><span><b>{label}</b></span><input type="checkbox" checked={Boolean(profile[key])} onChange={e=>setProfile({...profile,[key]:e.target.checked})}/></label>)}<button className="button primary" onClick={()=>save({consentCrossModule:profile.consentCrossModule,consentPersonalise:profile.consentPersonalise,consentEmailUpdates:profile.consentEmailUpdates})}>Save privacy choices</button></section>}
  {tab==="appearance"&&<section className="dash-card"><h2>Appearance</h2><div className="theme-choice"><button className={!dark?"active":""} onClick={()=>{setDark(false);document.documentElement.dataset.theme="light"}}><Icon name="sun"/><b>Light</b></button><button className={dark?"active":""} onClick={()=>{setDark(true);document.documentElement.dataset.theme="dark"}}><Icon name="moon"/><b>Dark</b></button></div></section>}
  {tab==="data"&&<section className="dash-card danger-zone"><h2>Your data & account</h2><div className="data-action"><div><b>Export my data</b><span>Download your profile, analyses and progress.</span></div><button className="button secondary" onClick={async()=>{try{const data=await studentApi.exportData();const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:"application/json"}));a.download="raah-ai-export.json";a.click();URL.revokeObjectURL(a.href);setNotice("Your export has been downloaded.")}catch(e){setNotice(e instanceof Error?e.message:"Export failed")}}}>Download export</button></div><div className="data-action"><div><b>Delete account</b><span>Permanently removes your account and saved work.</span></div><button className="button destructive" onClick={()=>setModal("delete")}>Delete account</button></div></section>}</div></div>{modal==="delete"&&<div className="modal-backdrop"><form className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-title" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);if(f.get("confirm")!=="DELETE")return;try{await studentApi.deleteAccount(String(f.get("password")));await auth.logout().catch(()=>{});go("/")}catch(err){setNotice(err instanceof Error?err.message:"Could not delete account")}finally{setModal("")}}}><h2 id="delete-title">Delete your account?</h2><p>This permanently deletes your profile and saved work. Enter your password and type DELETE to confirm.</p><input className="field" name="password" type="password" autoComplete="current-password" placeholder="Your password" required/><input className="field" name="confirm" placeholder="Type DELETE" required/><div className="modal-actions"><button type="button" className="button ghost" onClick={()=>setModal("")}>Cancel</button><button className="button destructive">Delete account</button></div></form></div>}</>;
}

function Teacher() {
  const [overview,setOverview]=useState<any>(null);const [selected,setSelected]=useState<any>(null);const [detail,setDetail]=useState<any>(null);const [notice,setNotice]=useState("");const [marking,setMarking]=useState(false);
  const load=()=>api.get<any>("/teachers/overview").then(setOverview).catch(e=>setNotice(e.message));
  useEffect(()=>{load()},[]);
  const open=async(s:any)=>{setSelected(s);try{setDetail(await api.get<any>(`/teachers/students/${s.studentId}`))}catch(e){setNotice(e instanceof Error?e.message:"Unable to load student")}};
  if(!overview)return <section className="dash-card"><h2>Class overview</h2><p>{notice||"Loading assigned students…"}</p><button className="button secondary" onClick={load}>Retry</button></section>;
  return <div className="teacher-grid"><section className="metric-cards full">{[[overview.totals.students,"Assigned students"],[overview.totals.averageAttendance==null?"—":overview.totals.averageAttendance+"%","Average attendance"],[overview.totals.classAverage==null?"—":overview.totals.classAverage+"%","Class average"],[overview.totals.needSupport,"Check-ins suggested"]].map(([v,l])=><article key={String(l)}><span>{l}</span><b>{v}</b><small>From your assigned roster</small></article>)}</section><section className="table-card full"><div className="section-title"><div><h2>Assigned students</h2><p>Only students assigned to your account are shown.</p></div><button className="button secondary" onClick={()=>setMarking(true)}>Add marks</button></div>{notice&&<p role="status">{notice}</p>}<table><thead><tr><th>Student</th><th>Attendance</th><th>Average</th><th>Support signal</th><th></th></tr></thead><tbody>{overview.students.map((s:any)=><tr key={s.studentId}><td>{s.name}</td><td>{s.attendance==null?"No data":s.attendance+"%"}</td><td>{s.average==null?"No marks":s.average+"%"}</td><td>{s.signal}</td><td><button className="text-button" onClick={()=>open(s)}>View</button></td></tr>)}</tbody></table>{!overview.students.length&&<p>No students are assigned yet. Ask an administrator to set up your roster.</p>}</section>{selected&&<div className="drawer-backdrop" onClick={()=>{setSelected(null);setDetail(null)}}><aside className="drawer" onClick={e=>e.stopPropagation()}><button className="drawer-close" onClick={()=>{setSelected(null);setDetail(null)}}>×</button><h2>{selected.name}</h2><p>{selected.email} · {selected.section??"No section"}</p>{detail&&<><div className="drawer-stats"><span><b>{detail.attendance.percent??"—"}%</b>Attendance</span><span><b>{detail.subjects.length}</b>Subjects</span></div><h3>Assessments</h3>{detail.assessments.map((a:any)=><p key={a.id}>{a.subject}: {a.marks}/{a.maxMarks} · {a.title}</p>)}<form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api.post(`/teachers/students/${selected.studentId}/feedback`,{body:String(f.get("body")),visibleToStudent:true});setNotice("Feedback saved.");await open(selected)}catch(err){setNotice(err instanceof Error?err.message:"Could not save feedback")}}}><label>Feedback visible to student<textarea className="field text-area" name="body" required maxLength={2000}/></label><button className="button primary">Save feedback</button></form></>}</aside></div>}{marking&&<div className="modal-backdrop"><form className="modal" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{await api.post(`/teachers/students/${String(f.get("studentId"))}/assessments`,{subject:String(f.get("subject")),title:String(f.get("title")),marks:Number(f.get("marks")),maxMarks:Number(f.get("maxMarks")),takenOn:String(f.get("takenOn")),type:"UNIT_TEST"});setMarking(false);setNotice("Marks saved.");load()}catch(err){setNotice(err instanceof Error?err.message:"Could not save marks")}}}><h2>Add assessment</h2><label>Assigned student<select className="field" name="studentId" required>{overview.students.map((s:any)=><option key={s.studentId} value={s.studentId}>{s.name}</option>)}</select></label><label>Subject<input className="field" name="subject" required/></label><label>Assessment title<input className="field" name="title" required/></label><div className="form-grid"><label>Marks<input className="field" name="marks" type="number" min="0" required/></label><label>Out of<input className="field" name="maxMarks" type="number" min="1" required/></label></div><label>Date<input className="field" name="takenOn" type="date" required/></label><div className="modal-actions"><button type="button" className="button ghost" onClick={()=>setMarking(false)}>Cancel</button><button className="button primary">Save marks</button></div></form></div>}</div>
}

function Admin() {
  const [tab,setTab]=useState<"overview"|"users"|"kb"|"audit">("overview");const [dashboard,setDashboard]=useState<any>(null);const [users,setUsers]=useState<any[]>([]);const [refs,setRefs]=useState<any[]>([]);const [logs,setLogs]=useState<any[]>([]);const [notice,setNotice]=useState("");
  const loadUsers=()=>api.get<any>("/admin/users?pageSize=100").then(r=>setUsers(r.users??[])).catch(e=>setNotice(e.message));
  useEffect(()=>{api.get<any>("/admin/dashboard").then(setDashboard).catch(e=>setNotice(e.message));},[]);
  useEffect(()=>{if(tab==="users")loadUsers();if(tab==="kb")api.get<any[]>("/admin/admission-references").then(setRefs).catch(e=>setNotice(e.message));if(tab==="audit")api.get<any>("/admin/audit-logs?pageSize=50").then(r=>setLogs(r.logs??[])).catch(e=>setNotice(e.message));},[tab]);
  return <><div className="page-tabs">{(["overview","users","kb","audit"] as const).map(x=><button className={tab===x?"active":""} key={x} onClick={()=>setTab(x)}>{x==="kb"?"Knowledge base":x[0].toUpperCase()+x.slice(1)}</button>)}</div>{notice&&<p role="status">{notice}</p>}
  {tab==="overview"&&<div className="admin-grid">{dashboard?<><section className="metric-cards full">{[[Object.values(dashboard.users.byRole).reduce((a:any,b:any)=>a+b,0),"Users"],[dashboard.usage.resumesUploaded,"Resumes"],[dashboard.usage.interviewSessions,"Interview sessions"],[dashboard.knowledge.verifiedReferences+"/"+dashboard.knowledge.totalReferences,"Verified references"]].map(([v,l])=><article key={String(l)}><span>{l}</span><b>{v}</b><small>Current database totals</small></article>)}</section><section className="dash-card"><h2>AI service</h2><p>{dashboard.aiService.status??"Status unavailable"}</p></section><section className="dash-card"><h2>Feedback</h2><p>{dashboard.feedback.helpfulRate==null?"No feedback recorded":dashboard.feedback.helpfulRate+"% helpful"} · {dashboard.feedback.total} responses</p></section></>:<p>Loading platform totals…</p>}</div>}
  {tab==="users"&&<section className="table-card"><div className="section-title"><div><h2>Users & roles</h2><p>Role and access changes are recorded in the audit log.</p></div><button className="button secondary" onClick={loadUsers}>Refresh</button></div><table><thead><tr><th>User</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th></tr></thead><tbody>{users.map(u=><tr key={u.id}><td>{u.name}</td><td>{u.email}</td><td><select className="table-select" value={u.role} onChange={async e=>{try{await api.put(`/admin/users/${u.id}/role`,{role:e.target.value});setNotice("Role updated.");loadUsers()}catch(err){setNotice(err instanceof Error?err.message:"Role change failed")}}}><option value="STUDENT">Student</option><option value="TEACHER">Teacher</option><option value="ADMIN">Admin</option></select></td><td><button className="text-button" onClick={async()=>{try{await api.patch(`/admin/users/${u.id}/status`,{status:u.status==="ACTIVE"?"DISABLED":"ACTIVE"});loadUsers()}catch(err){setNotice(err instanceof Error?err.message:"Status update failed")}}}>{u.status==="ACTIVE"?"Disable":"Reactivate"}</button></td><td>{new Date(u.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table>{!users.length&&<p>No users found.</p>}</section>}
  {tab==="kb"&&<section><div className="kb-upload"><div><h2>Admission references</h2><p>Only imported records with traceable sources are used in admission guidance.</p></div><span>{refs.length} records</span></div><section className="dash-card"><h3>Import official references (JSON)</h3><p>Each item needs collegeName, course, exam, sourceName and sourceUrl. Set verified true only after checking the source.</p><form onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);try{const rows=JSON.parse(String(f.get("rows")));const r=await api.post<any>("/admin/admission-references/import",{rows});setNotice(`Import complete: ${r.created} new, ${r.updated} updated.`);api.get<any[]>("/admin/admission-references").then(setRefs)}catch(err){setNotice(err instanceof Error?err.message:"Invalid JSON or import failed")}}}><label>Reference records<textarea className="field text-area" name="rows" placeholder='[{"collegeName":"...","course":"...","exam":"...","sourceName":"...","sourceUrl":"https://...","verified":false}]' required/></label><button className="button primary">Validate and import</button></form></section><section className="table-card"><h3>Loaded sources</h3><table><thead><tr><th>College</th><th>Course</th><th>Exam</th><th>Cutoff</th><th>Annual fee</th><th>Source</th><th>Verified</th></tr></thead><tbody>{refs.map(r=><tr key={r.id}><td>{r.collegeName}</td><td>{r.course}</td><td>{r.exam}</td><td>{r.closingPercentile??"Not loaded"}</td><td>{r.annualFeeInr??"Not listed"}</td><td><a href={r.sourceUrl} target="_blank" rel="noreferrer">{r.sourceName}</a></td><td>{r.verified?"Yes":"No"}</td></tr>)}</tbody></table></section></section>}
  {tab==="audit"&&<section className="table-card"><h2>Audit log</h2><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Resource</th></tr></thead><tbody>{logs.map(l=><tr key={l.id}><td>{new Date(l.time).toLocaleString()}</td><td>{l.actor}</td><td>{l.action}</td><td>{l.resource}</td></tr>)}</tbody></table>{!logs.length&&<p>No administrative actions recorded.</p>}</section>}</>;
}

function SystemPage({ type }: { type: "404" | "403" | "offline" | "ai" }) {
  const data = { "404": ["404","Looks like this path wandered off","The page you’re looking for may have moved or no longer exists.","Back to dashboard"], "403": ["403","This space isn’t available to you","Your account doesn’t have permission for this page. If that seems wrong, ask your administrator.","Go back safely"], offline: ["Offline","You’re taking the scenic route","We can’t reach the internet right now. Saved pages are still available.","Try again"], ai: ["AI paused","Your saathi needs a short break","AI features are temporarily unavailable. Your saved work and manual tools are still here.","Return to dashboard"] }[type];
  return <main className="system-page"><Logo/><div className="system-illustration"><Icon name={type==="403"?"shield":type==="ai"?"sparkles":"compass"} size={62}/><span>{data[0]}</span></div><h1>{data[1]}</h1><p>{data[2]}</p><button className="button primary" onClick={()=>go("/dashboard")}>{data[3]}</button><button className="text-button" onClick={()=>history.back()}>← Previous page</button></main>;
}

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
  if(["/register","/login","/verify","/forgot","/reset"].includes(path)) return <AuthPage mode={path.slice(1) as "register"|"login"|"verify"|"forgot"|"reset"}/>;
  // M-1: the API refuses student features until the email is verified, so send unverified students to the code screen.
  if(sessionReady && session?.role==="STUDENT" && !session.emailVerified && path!=="/404" && path!=="/403" && path!=="/offline") return <AuthPage mode="verify"/>;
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
