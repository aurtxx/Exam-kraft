import glob, json, os, re, subprocess, time, urllib.request

OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://host.docker.internal:11434/api/generate")
MODEL = os.environ.get("MODEL", "huihui_ai/deepseek-r1-abliterated:1.5b")
REPORT_FILE = "/workspace/AUTONOMOUS_24H_REPORT.md"

def ask_ollama(prompt):
    req = urllib.request.Request(
        OLLAMA_URL,
        data=json.dumps({"model": MODEL, "prompt": prompt, "stream": False, "options": {"num_ctx": 8192}}).encode(),
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=600) as resp:
        return json.loads(resp.read().decode()).get("response", "")

def run_cmd(cmd):
    p = subprocess.run(cmd, shell=True, cwd="/workspace", capture_output=True, text=True, timeout=180)
    return p.returncode, (p.stdout + "\n" + p.stderr)[-3000:]

targets = sorted(
    glob.glob("/workspace/backend/apps/**/*.py", recursive=True)
    + glob.glob("/workspace/frontend/src/**/*.ts", recursive=True)
    + glob.glob("/workspace/frontend/src/**/*.tsx", recursive=True)
)
iteration = 1

while True:
    ts = time.strftime("%Y-%m-%d %H:%M:%S")
    target = targets[(iteration - 1) % len(targets)] if targets else "/workspace/README.md"
    try:
        with open(target, "r", errors="ignore") as f:
            code_snippet = f.read(3500)
    except Exception:
        code_snippet = ""

    # Step 1: Deep Thinking
    p1 = f"Deeply analyze {target} (backend/frontend) for bugs, security flaws, UX issues, or performance bottlenecks:\n\n{code_snippet}"
    thought = ask_ollama(p1)

    # Step 2: Rethink & Propose Executable Action
    p2 = f"""Rethink your analysis of {target}. Challenge your assumptions and decide on ONE safe improvement or test command to run in /workspace.
If you want to run a shell/test command, include a ```bash block with the exact command.
Previous analysis:
{thought[-2500:]}"""
    plan = ask_ollama(p2)

    cmd_out = ""
    m = re.search(r"```bash\n(.*?)```", plan, re.S)
    if m:
        cmd = m.group(1).strip()
        rc, out = run_cmd(cmd)
        cmd_out = f"\n### Executed Command (rc={rc})\n```bash\n{cmd}\n```\n```\n{out}\n```\n"

    with open(REPORT_FILE, "a") as f:
        f.write(f"\n\n## Iteration {iteration} — {target} ({ts})\n### Deep Thinking\n{thought}\n\n### Rethink & Action Plan\n{plan}\n{cmd_out}\n")

    print(f"[{ts}] Completed full-access iteration {iteration} on {target}", flush=True)
    iteration += 1
    time.sleep(15)
