import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const PYTHON = path.join(ROOT, "backend/.venv/bin/python");
const SCRIPT = path.join(ROOT, "backend/scripts/e2e_cleanup.py");

/** The suite leaves a teacher and a support case behind and the API cannot delete them. */
export default function globalTeardown() {
  if (!existsSync(PYTHON)) return;
  try {
    execFileSync(PYTHON, [SCRIPT], { cwd: path.join(ROOT, "backend"), stdio: "inherit" });
  } catch (error) {
    // Housekeeping: a failure here must not turn a green suite red.
    console.warn("e2e cleanup: no se pudo limpiar la base", error);
  }
}
