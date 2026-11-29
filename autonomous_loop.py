import json, os, subprocess, time, urllib.request

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://host.docker.internal:11434/api/generate")
MODEL = os.environ.get("MODEL", "huihui_ai/deepseek-r1-abliterated:1.5b")
REPORT_FILE = "/workspace/AUTONOMOUS_24H_REPORT.md"

def ask_ollama(prompt):
    req = urllib.request.Request(
        OLLAMA_URL,
        data=json.dumps({"model": MODEL, "prompt": prompt, "stream": False}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=300) as resp:
        return json.loads(resp.read().decode()).get("response", "")

def run_cmd(cmd):
    p = subprocess.run(cmd, shell=True, cwd="/workspace", capture_output=True, text=True, timeout=120)
    return p.returncode, (p.stdout + "\n" + p.stderr)[-3000:]

iteration = 1
while True:
    ts = time.strftime("%Y-%m-%d %H:%M:%S")
    rc, test_out = run_cmd("git status -s && ls -la backend/apps/ 2>/dev/null || true")
    prompt = f"""You are an autonomous software engineer inside /workspace (Exam-kraft repo).
Iteration #{iteration} at {ts}.
Recent repo status/output:
{test_out}

Task:
1. Identify one concrete bug, security issue, or improvement in the repo.
2. Output a concise markdown report section.
3. Provide a single safe shell/python command if a fix should be tested, or state VERIFY_ONLY."""
    try:
        reply = ask_ollama(prompt)
    except Exception as e:
        reply = f"Ollama error: {e}"
    with open(REPORT_FILE, "a") as f:
        f.write(f"\n\n## Iteration {iteration} ({ts})\n{reply}\n")
    print(f"[{ts}] Completed iteration {iteration}", flush=True)
    iteration += 1
    time.sleep(15)
