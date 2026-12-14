import { useEffect, useState } from "react";
import { Icon, Logo, type IconName } from "../components/Icon";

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

export function LandingPage() {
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
