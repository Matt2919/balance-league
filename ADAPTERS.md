# Adding a game

```
node cli.js new ../my-game/league/my-game          a small game that works, in JavaScript
node cli.js new ../my-game/league/my-game python   the same for a game in another language
node cli.js check ../my-game/league/my-game        what is wrong, and how to mend it
node cli.js auto ../my-game/league/my-game         learn, measure, patch and judge, in one go
```

Change the small game into yours step by step and run `check` after every step. `auto` ends with a short summary.

The folder may be anywhere and its name is the game's name. Nothing in `core/` or `cli.js` should need to change. JavaScript projects with `"type": "module"` name the file `index.cjs`, or use `export default` on Node 22 or newer.

## What the league needs to know

**1. The pieces.** `data` is `{ id: { ...numbers } }`: heroes, cards, weapons. It may also be the name of a JSON file (`"units.json"`, or `"units.json#heroes"` for one part of it) or a CSV file (first column is the id, a heading such as `light.damage` makes a group). The rules must read these numbers from `data` every time, or a patch has no effect.

**2. The team size.** `size` is how many different pieces a side brings, 1 if left out.

**3. The matches.** There are two ways:

| | Your game | What to write |
|---|---|---|
| **A** | can play itself, for example with its own AI | `play({ loadouts, seed, rng, scene, skill })`, which returns `{ winner: 0, 1 or null }` |
| **B** | needs players | the rules below; the league teaches itself to play |

`loadouts` holds the ids each side brings. Take all luck from `rng()` or `seed`. `scene` counts up; use it to rotate maps. `play` may also return `reason`, `length` and `pieces` (two lists of numbers per piece, to average), `first` (0 or 1, who started) and `tags` (`{ weather: 'rain' }`, anything `detail` should compare).

For B, one decision at a time:

| Function | Meaning |
|---|---|
| `start({ loadouts, rng, scene })` | A new state |
| `turn(state)` | Whose decision it is, 0 or 1 |
| `actions(state)` | The legal actions, never empty |
| `act(state, action)` | Changes the state |
| `result(state)` | `null` while it goes on, then `{ winner, reason }` |
| `observe(state, who)` | What that player can see |

`observe` and the actions may have any shape: objects, words, numbers, lists. The league turns them into input for the player by itself: it scales numbers, and where it sees the id of a piece it adds that piece's current numbers. In the card game this played as well as numbers chosen by hand.

- Never put hidden information in `observe`. The player would use it.
- An action should say what it does, not only a position in a list. If yours are positions, add `describe(state, action, who)`, which returns the things involved: `{ type: 'hit', by: myUnit, at: itsTarget }`.
- For simultaneous choices, ask for one after the other and do not show the second player the first choice.
- In a game of bluff, set `heat` (about 0.25) so the player does not always do the same thing.
- Every match must end. After 2,000 decisions it counts as a draw (`maxDecisions` changes that).

## A game in another language

Put a `game.json` in the folder. The league starts `run` in that folder and swaps one line of JSON at a time with it over stdin and stdout. It starts one copy per CPU core and keeps it running for many matches.

```json
{ "title": "My game", "run": ["python3", "game.py"], "learns": true, "size": 1, "data": "units.json" }
```

| | The league sends | The program answers |
|---|---|---|
| New match | `{"loadouts": [["knight"], ["rogue"]], "seed": 7, "scene": 0, "data": {...}}` | A: `{"winner": 0}`, 1 or null. B: a decision |
| B: a decision | `{"pick": 1}`, the number of the chosen action, from 0 | `{"turn": 0, "see": {...}, "actions": ["hit", "heal"]}`, or `{"winner": 0}` at the end |

- `"learns": true` means B. Leave it out for A.
- `data` comes with the first match and whenever a number changed. Use these numbers, not your own copy.
- Flush the output after every line, and print your own messages to stderr.
- For a game engine, `run` starts a build without graphics. If it is heavy, limit the number of copies with `"copies": 2`. If it is slow, set `"wait"`, the seconds before the league gives up (60).
- The program runs with your rights, so only connect games you trust.

## Optional

| Field | Meaning |
|---|---|
| `title` | One line for reports |
| `editable` | The value paths a patch may change, as a list or a RegExp. Default: every number |
| `nudge` | Paths the `tune` rule may use: `"hp"` makes a piece stronger when it goes up, `"-cooldown"` weaker. Without it, `levers` finds them by testing every number |
| `limits` | Overrides `{ pieces: 16, perPiece: 4, change: 0.2, step }`. `step(path)` returns 1 for numbers that move by 1 instead of 20%. Without it, that is whole numbers below 5 |
| `info(id)` | `{ name, group }` plus anything worth a column. Pieces with the same `group` get their own table |

If a side is more than a plain list of ids, for example two kinds of characters with their own slots, also export these from an `index.js`:

| Function | Meaning |
|---|---|
| `draft(rng)` | A random legal loadout |
| `ids(loadout)` | The ids in it, always in the same order. `pieces` from `play` uses that order too |
| `put(loadout, id, k)` | Puts a piece into the loadout, in a slot chosen by `k` |
| `loadout(team)` | A team from `teams/*.json` as a loadout. Throws an error if it breaks the rules |

## Account for more of the game

`coverage` lists what the league takes into account for your game and what it doesn't. These fields close the gaps:

| Field | Meaning |
|---|---|
| An action's `hard`, or `hard(state, action, who)` | How hard it is to carry out, 0 to 1. A player with skill 0.25 fails a 0.6 action 45% of the time, and does something else instead. The best player never fails |
| `skill: true` | For way A: `play` uses `skill`, two numbers from 0 to 1, one per side. At 1 it must play exactly as without it. Make weak play look like weak people: late, badly aimed, wasteful |
| `scenes` | The names of the maps, in the order in which `scene` counts through them |
| `rules` | `{ time: 60, energy: 4 }`: numbers of the game itself. Read them from this object every time, then `rules` can test them |
| `missing` | A list of what the adapter leaves out. Be honest: it appears in every report |

A program in another language gets `"skill": [1, 0.25]` with a match when it isn't 1, and `"rules"` when they change. It may answer with `"hard"` inside an action. The names `skill`, `scenes`, `rules` and `missing` go into `game.json`.

## Is it right?

1. `check` must say `ok`. A `Note` is worth a look: often a number the rules do not read from `data`.
2. In the exam after learning, the player should be well above 50% against random play **and** against itself after round 1. If not, `observe` or the actions probably miss something that matters.
3. Read the strongest and weakest pieces. If they make no sense, look for a bug before you balance anything.
4. `auto` teaches four players and says how far a win rate may be off because of who plays. If that is more than a few points, teach more with `learn --players 8` before you balance anything.

## Then

Write what you want in `targets.json`, run `targets` and `accept`, and run `targets` again after every update: [TARGETS.md](TARGETS.md).
