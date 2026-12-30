import json
import os
import subprocess
import sys


def main():
    event = json.load(sys.stdin)
    root = subprocess.run(
        ["git", "-C", event.get("cwd", os.getcwd()), "rev-parse", "--show-toplevel"],
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        check=False,
    )
    if root.returncode == 0:
        os.chdir(root.stdout.strip())
    if event.get("stop_hook_active"):
        print(json.dumps({"continue": True}))
        return 0

    result = subprocess.run(
        ["npm", "run", "check:quick"],
        text=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        check=False,
    )
    if result.returncode == 0:
        print(json.dumps({"continue": True}))
        return 0

    output = result.stdout[-12000:]
    print(
        json.dumps(
            {
                "decision": "block",
                "reason": (
                    "npm run check:quick failed at turn end. Fix the reported failures and retry; "
                    "the hook will allow stopping after this one retry.\n\n" + output
                ),
            }
        )
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
