// Starts the real Python AI service so integration tests exercise Node -> FastAPI end to end.
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

let proc: ChildProcess | undefined;
const PORT = 8765;

export async function setup() {
  // Unit-only runs can opt out of launching FastAPI when selecting tests that do not call it.
  if (process.env.SKIP_AI_TEST_SERVICE === "true") return;
  const dir = path.resolve(__dirname, "../../ai-service");
  const candidates = process.platform === "win32"
    ? [path.join(dir, ".venv", "Scripts", "python.exe"), path.join(dir, ".venv", "bin", "python")]
    : [path.join(dir, ".venv", "bin", "python")];
  const py = process.env.PYTHON ?? candidates.find((candidate) => fs.existsSync(candidate)) ?? (process.platform === "win32" ? "python" : "python3");
  proc = spawn(py, ["-m", "uvicorn", "app.main:app", "--port", String(PORT), "--log-level", "warning"], {
    cwd: dir, stdio: "inherit", env: { ...process.env, AI_INTERNAL_TOKEN: "test-internal-token-123456", LLM_PROVIDER: "" },
  });
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("AI service did not start. Run `pip install -r requirements.txt` inside ai-service/.");
}
export async function teardown() { proc?.kill("SIGTERM"); }
