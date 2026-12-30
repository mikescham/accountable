import json
import re
import sys


def patch_edits_env(patch):
    path_pattern = re.compile(r"^\*\*\* (?:Update|Add|Delete) File: (.+)$")
    move_pattern = re.compile(r"^\*\*\* Move to: (.+)$")
    current_path = None
    for line in patch.splitlines():
        match = path_pattern.match(line) or move_pattern.match(line)
        if match:
            current_path = match.group(1).strip()
            if current_path == ".env" or current_path.endswith("/.env"):
                return True
    return False


def main():
    event = json.load(sys.stdin)
    tool_name = event.get("tool_name", "")
    tool_input = event.get("tool_input", {})
    if tool_name == "apply_patch":
        command = tool_input.get("command", "") if isinstance(tool_input, dict) else ""
        blocked = patch_edits_env(command)
    else:
        command = tool_input.get("command", "") if isinstance(tool_input, dict) else ""
        # Stop direct shell writes and file-operation commands aimed at the exact .env path.
        blocked = bool(
            re.search(
                r"(?<![\w])(?:[A-Za-z]:)?(?:[\w./\\-]+/)?\.env(?=$|[\s\"'`;<>|&])",
                command,
            )
        ) and bool(
            re.search(
                r"(?:>|tee\b|cp\b|mv\b|install\b|touch\b|truncate\b|sed\s+-i|python\b|perl\b|node\b|ruby\b|printf\b|cat\b)",
                command,
            )
        )

    if blocked:
        print("Editing .env is blocked by the Accountable Codex hook.", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
