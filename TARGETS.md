# Targets and update warnings

You say what balanced means for your game. The league plays the matches, says which targets are met, and warns when an update breaks one.

```
node cli.js targets my-game          are the targets met?
node cli.js accept my-game           remember this state; later runs are compared with it
node cli.js targets my-game          after an update: what did it break?
```

## targets.json

Put it in the adapter folder. `new` makes one to start from. Every range is the lowest and highest value you accept.

```json
{
  "pieces": [0.45, 0.55],
  "groups": { "tank": [0.47, 0.53] },
  "only": { "ogre": [0.40, 0.50] },
  "first": [0.48, 0.52],
  "draws": [0, 0.05],
  "length": [8, 20],
  "skill": { "0.25": { "pieces": [0.40, 0.60] } }
}
```

| Target | Meaning |
|---|---|
| `pieces` | Win rate of every piece |
| `groups` | The same for one group; it goes before `pieces` |
| `only` | The same for one piece; it goes before both. Use it for a piece that is meant to be weak or strong |
| `spread` | How far win rates lie from 50% on average |
| `first`, `left` | How often the side that starts, or the left side, wins |
| `draws` | Share of matches without a winner |
| `length` | Average match length, in the game's own unit |
| `skill` | Targets for weaker players, from 0 to 1. See `skill` in [ADAPTERS.md](ADAPTERS.md) |

## What the words mean

- **Met** or **missed**: the matches are enough to be sure, also when many pieces are tested at once.
- **Unsure**: the true value may lie on either side of the limit. The report says how many matches would settle half of these.
- **Broken by the update**: missed now, further outside the range than before, and moved by more than luck explains. The smallest move that counts is 1 point, or 2% of the match length.

A piece that was already missed before the update is listed, but it does not raise the alarm again. After an update the league plays the very same matches again when it can, so it sees much smaller changes than two separate runs would.

With many pieces each one plays only a few of the matches. So a piece whose numbers you changed gets up to 3,000 extra games when its verdict is not clear yet. If it then misses its target, the same matches are played with the old numbers too, to see whether the update did it. This can make a run two to three times as long. This works for changed numbers, not for changed code.

If the league taught itself to play your game, the noise between the players counts too. Teach them again (`learn`) after a big update, because old players may not know what the new numbers are good for. After that the comparison is coarser, since other players play other matches.

## In a build

`targets` ends with exit code 1 when an update breaks a target, and 0 otherwise. Without an accepted state, every missed target counts. With `--strict` it is also 1 when any target is missed or unsure.

Keep `targets.json`, `accepted.json` and, for a learned game, `brain.json` in git. An example for GitHub Actions, with the league cloned next to the game:

```yaml
- run: node ../balance-league/cli.js targets league/my-game
- if: always()
  run: cat league/my-game/results/targets.md >> "$GITHUB_STEP_SUMMARY"
```

Run `accept` when you are happy with a change, so that the next update is compared with it.

## Before you change the game

`targets my-game --patch rule` tests a patch from `patches/` against the targets without touching the game.

`tune` and `referee` do not read `targets.json`. They pull every piece toward 50%, also one that you want elsewhere, so check their patches with `targets`.
