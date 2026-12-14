import type { IconName } from "./Icon";

export type ViewState = "ready" | "loading" | "empty" | "error" | "ai-off";

export const go = (path: string) => {
  window.location.hash = `#${path}`;
  window.scrollTo({ top: 0, behavior: "smooth" });
};

export const studentNav: { label: string; path: string; icon: IconName }[] = [
  { label: "Home", path: "/dashboard", icon: "sparkles" },
  { label: "Admission Assistant", path: "/admission", icon: "graduation" },
  { label: "Resume Analyzer", path: "/resume", icon: "file" },
  { label: "Careers", path: "/careers", icon: "compass" },
  { label: "Learning Path", path: "/learning", icon: "route" },
  { label: "Interview Prep", path: "/interview", icon: "message" },
  { label: "My Academics", path: "/academics", icon: "book" },
  { label: "Profile", path: "/profile", icon: "users" },
];
