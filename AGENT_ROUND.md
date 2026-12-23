# A round with AI agents

Agents decide; code plays. An agent never simulates, never sees the referee's seeds and never edits a game file. The first round ran on Halcyon Tactics; see [RESULTS.md](RESULTS.md) for what it cost and whether it helped.

| Step | Who | Reads | Writes |
|---|---|---|---|
| 1. Draft | 5 drafters, one style each: rush, tank, burst, support, free | A compact roster **without** win rates | 8 teams each in `teams/<style>.json` |
| 2. League | Code: `league <game>` | `teams/` | `results/league.json` |
| 3. Analyse | 1 agent | Baseline outliers, their kits, the league result | `work/analysis.json`: outliers, evidence, likely cause |
| 4. Patch | 1 agent, at most 2 `probe` runs | The analysis and the kits | `patches/agents.json` |
| 5. Referee | Code: `measure` twice, then `referee` | The patch | `results/referee.md` |
| 6. Approve | The project owner | Patch and report | Yes or no |

A patch is a list of `{ "id", "path", "from", "to", "reason" }`. Run `validate <game> <patch>` before anything else.
A team is `{ "name", "picks": [ids] }`. A game with its own `loadout(team)` may use other fields.

## Keep it honest

- Always run the two cheap rivals from the same baseline: `tune <game>` (no agent) and one single agent with the same limits. If they do as well, say so.
- Do not change a patch after its last `probe`. The first round did, and those changes went to the referee untested.
- Report tokens per agent, including start-up.

## Keep it cheap

- About 65,000 to 80,000 tokens per agent was typical, much of it start-up. Fewer agents with small, ready-made packets cost less than many agents that read the repository.
- Write such packets with a small script next to the adapter: one line per piece for the drafters, and the kits and results of the 20 or so strongest and weakest for the analyst.
- Use a small, fast model for drafting. Run steps one after another; the league already uses every core.
