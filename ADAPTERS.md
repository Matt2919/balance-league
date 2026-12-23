# Adding a game

Make a folder with an `index.js` that exports the fields below. Put it in `games/<name>/`, or in the game's own project and pass its path instead of a name. The folder's name is the game's name. Nothing in `core/` or `cli.js` should need to change. `games/fighters/index.js` is the shortest example.

## Every game

| Field | Meaning |
|---|---|
| `title` | One line for reports |
| `data` | `{ id: { ...numbers } }`, the pieces to balance. The game must read its values from here, so that a patch takes effect |
| `size` | How many different pieces a side brings |
| `editable` | A RegExp of the value paths a patch may change, such as `/^(hp\|light\.damage)$/` |
| `nudge` | Paths that make a piece stronger when they go up. The `tune` rule uses them |
| `limits` | Optional. Overrides `{ pieces: 16, perPiece: 4, change: 0.2, step }`. `step(path)` returns 1 for small whole numbers such as a cost, which then move by at most 1 instead of 20% |
| `info(id)` | Optional. `{ name, group }` plus anything worth a column. Pieces with the same `group` get their own table |

If a side is more than a plain list of ids, for example two kinds of characters with their own slots, also export these:

| Function | Meaning |
|---|---|
| `draft(rng)` | A random legal loadout |
| `ids(loadout)` | The ids in it, always in the same order. `pieces` from `play` uses that order too |
| `put(loadout, id, k)` | Puts a piece into the loadout, in a slot chosen by `k` |
| `loadout(team)` | A team from `teams/*.json` as a loadout. Throws an error if it breaks the rules |

## Then one of these

**A. The game can already play itself.** Export `play({ loadouts, seed, scene })`. It returns `{ winner: 0 | 1 | null, reason, length }` and optionally `pieces`, two lists of numbers per piece to average. `scene` counts up; use it to rotate maps.

**B. The league should learn to play it.** Export the rules one decision at a time:

| Function | Meaning |
|---|---|
| `start({ loadouts, rng, scene })` | A new state. Take all luck from `rng` |
| `turn(state)` | Whose decision it is, 0 or 1 |
| `actions(state)` | The legal actions, never empty |
| `act(state, action)` | Changes the state |
| `result(state)` | `null` while it goes on, then `{ winner, reason }` |
| `observe(state, who)` | What that player can see, as a list of numbers near 0 to 1 |
| `describe(state, action, who)` | One action, as a list of numbers near 0 to 1 |

- For simultaneous choices, ask for one after the other and do not show the second player the first choice.
- Never put hidden information in `observe`. The learner would use it.
- `describe` should show the piece's current numbers from `data`, so the player notices a patch.
- In a game of bluff, set `heat` (about 0.25) so the player does not always do the same thing.
- Every match must end. After 2,000 decisions it counts as a draw (`maxDecisions` changes that).

## Is it right?

1. `check <game>` must say `ok`. It tests that seeds repeat and that neither side has an advantage.
2. `learn <game>`: the exam should be well above 50% against random play **and** against itself after round 1. If not, the numbers in `observe` or `describe` probably miss something that matters.
3. `measure <game>`, then read the strongest and weakest pieces. If they make no sense, look for a bug before you balance anything.
4. Teach a second player with another seed (see [README.md](README.md)) and measure again. If the two disagree about which pieces are strong, the results depend on the player, so don't balance on them yet.
