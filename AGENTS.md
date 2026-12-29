## vy-spec protocol (mandatory)
For a new app or large feature, DO NOT write code before the spec passes the gate.
1. Read `../../../IDEs/skills/vy-spec/SKILL.md` and follow the flow (`/vy-spec new`: short interview -> YAML spec in `spec/` -> review -> plan).
2. Gate: `python ../../../IDEs/skills/vy-spec/scripts/check.py check` must finish with OK. Before coding: `check --plan`.
3. Changing an existing spec: `python ../../../IDEs/skills/vy-spec/scripts/check.py feature <name>`, update the domains, then `check`.
4. Implement (`/vy-spec implement`): `python ../../../IDEs/skills/vy-spec/scripts/check.py next --start`, code + tests citing the rule IDs (e.g. `ORD-R01`), `python ../../../IDEs/skills/vy-spec/scripts/check.py done T01`, repeat.
5. At the end: `python ../../../IDEs/skills/vy-spec/scripts/check.py finish` must print FINISHED. Behavior changed? Update the spec first.
6. If the project keeps a `LOGWORK.md`: append durable findings (deviations, spec fixes mid-loop) when a task group ends, and the final entry after `finish` — cite IDs only, do not repeat what `spec/` already records. Update `HANDOFF.md` if it exists.
7. Lost? `python ../../../IDEs/skills/vy-spec/scripts/check.py status` shows where the project is and the next step.
Small bugfixes and visual tweaks do not need a spec.

## Token usage logging (mandatory)
- Every assistant response must append one row to the SQLite DB `reports/token-usage.sqlite` (persistent, versioned, append-only), table `token_usage`.
- Required columns: `created_at_utc` (ISO-8601 UTC timestamp), `created_date` (YYYY-MM-DD UTC, for statistics), `session_id`, `agent` (e.g. `main`, or subagent name/id), `model` (provider/model), `prompt_tokens`, `completion_tokens`, `total_tokens`, `context`.
- Use harness-reported token counts when available. If the harness does not expose counts, record `unknown` for token fields and state the source in `context` (never skip the row).
- `context` should be a short label of the request (no secrets, no full prompt).
- Purpose: enable future comparison of token usage across sessions/models/tasks/agents.
- bump version after each session.