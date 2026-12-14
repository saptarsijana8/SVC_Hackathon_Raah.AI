import { Icon, Logo } from "../components/Icon";
import { go } from "../components/navigation";

export function SystemPage({ type }: { type: "404" | "403" | "offline" | "ai" }) {
  const data = {
    "404": ["404", "Looks like this path wandered off", "The page you’re looking for may have moved or no longer exists.", "Back to dashboard"],
    "403": ["403", "This space isn’t available to you", "Your account doesn’t have permission for this page. If that seems wrong, ask your administrator.", "Go back safely"],
    offline: ["Offline", "You’re taking the scenic route", "We can’t reach the internet right now. Saved pages are still available.", "Try again"],
    ai: ["AI paused", "Your saathi needs a short break", "AI features are temporarily unavailable. Your saved work and manual tools are still here.", "Return to dashboard"],
  }[type];
  return (
    <main className="system-page">
      <Logo />
      <div className="system-illustration"><Icon name={type === "403" ? "shield" : type === "ai" ? "sparkles" : "compass"} size={62} /><span>{data[0]}</span></div>
      <h1>{data[1]}</h1>
      <p>{data[2]}</p>
      <button className="button primary" onClick={() => go("/dashboard")}>{data[3]}</button>
      <button className="text-button" onClick={() => history.back()}>← Previous page</button>
    </main>
  );
}
