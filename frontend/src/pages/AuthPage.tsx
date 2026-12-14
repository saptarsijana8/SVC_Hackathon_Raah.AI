import { useState } from "react";
import { Icon, Logo } from "../components/Icon";
import { go } from "../components/navigation";
import { auth } from "../services/api";

export function AuthPage({ mode }: { mode: "register" | "login" | "forgot" | "reset" }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState(sessionStorage.getItem("raah.email") ?? "");
  const [resetToken, setResetToken] = useState(new URLSearchParams(location.hash.split("?")[1] ?? "").get("token") ?? "");
  const content = {
    register: ["Create your Raah.AI account", "Your future, one thoughtful step at a time.", "Start free"],
    login: ["Welcome back", "Your path is right where you left it.", "Log in"],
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
          <form onSubmit={async (e) => { e.preventDefault(); setError(""); setBusy(true); const form = new FormData(e.currentTarget); try { if(mode === "register"){const address=String(form.get("email"));sessionStorage.setItem("raah.email",address);await auth.register({name:String(form.get("name")),email:address,password:String(form.get("password")),acceptTerms:true});go("/onboarding");} else if(mode === "login"){const r=await auth.login(String(form.get("email")),String(form.get("password")));go(r.user.role==="ADMIN"?"/admin":r.user.role==="TEACHER"?"/teacher":"/dashboard");} else if(mode === "forgot"){await auth.forgot(String(form.get("email")));setNotice("If an account exists for that email, a reset link has been sent.");} else {const pw=String(form.get("password"));if(pw!==String(form.get("confirmPassword")))throw new Error("Passwords do not match");await auth.reset(resetToken,pw);go("/login");} } catch(err){setError(err instanceof Error?err.message:"Request failed");} finally{setBusy(false);} }}>
            {mode === "register" && <label>Full name<input name="name" className="field" required /></label>}
            {mode !== "reset" && <label>Email address<input name="email" className="field" type="email" value={email} onChange={e=>setEmail(e.target.value)} required /></label>}
            {!["forgot"].includes(mode) && <label>{mode === "reset" ? "New password" : "Password"}<input name="password" className="field" type="password" minLength={8} required /></label>}
            {mode === "reset" && <><label>Confirm password<input name="confirmPassword" className="field" type="password" minLength={8} required /></label><label>Reset token<input className="field" value={resetToken} onChange={e=>setResetToken(e.target.value)} required /></label></>}
            {mode === "register" && <label className="check-label"><input type="checkbox" required /> I agree to the Terms and Privacy Policy</label>}
            {mode === "login" && <div className="form-between"><label className="check-label"><input type="checkbox" /> Remember me</label><button type="button" className="text-button" onClick={() => go("/forgot")}>Forgot password?</button></div>}
            {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
            <button className="button primary auth-submit" disabled={busy} type="submit">{busy ? "Please wait…" : content[2]} <Icon name="arrow" size={18} /></button>
          </form>
          {mode === "register" && <p className="auth-switch">Already have an account? <button onClick={() => go("/login")}>Log in</button></p>}
          {mode === "login" && <p className="auth-switch">New to Raah.AI? <button onClick={() => go("/register")}>Create account</button></p>}
        </div>
      </section>
    </main>
  );
}
