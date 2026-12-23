# Balance league

Measures how balanced a competitive game is by playing thousands of matches in plain code, then tests balance patches on matches nobody has seen. It works for any game, in any language, that has an adapter: a small file that explains the game to the league. Matches cost no tokens; AI agents are used only to make decisions, and are optional.

| Game | Type | Who plays |
|---|---|---|
| `cards` | Turn-based card duel with hidden hands | A player that taught itself |
| `fighters` | One-on-one fighting game with simultaneous choices | A player that taught itself |

Both are small examples in `games/`. The league was first built for Halcyon Tactics, a real-time squad battle with 275 characters that plays itself. Its adapter lives in that game's own private repository. What we found in all three is in [RESULTS.md](RESULTS.md).

## Connect your game

```
node cli.js new ../my-game/league/my-game          makes a small game that works; add "python" for another language
node cli.js check ../my-game/league/my-game        says what is wrong and how to mend it
node cli.js auto ../my-game/league/my-game         learns, measures, patches and judges in one go
```

Give it your pieces (code, JSON or CSV) and either a function that plays a match or the rules one decision at a time. The league works out the rest: how to read the game, which numbers matter and how to play. The guide is [ADAPTERS.md](ADAPTERS.md).

## Commands

Run from this folder. Node 20 or newer is enough; there is nothing to install. Heavy commands use all CPU cores but one.

```
node cli.js                      help
node cli.js check cards          is the adapter sound and fair to both sides?
node cli.js learn cards          teach a player by self-play
node cli.js measure cards        win rate of every piece
node cli.js levers cards         which numbers make a piece stronger?
node cli.js tune cards 5         let a simple rule write a patch, keeping the best of 5 rounds
node cli.js measure cards 20000 30000000 ref-before
node cli.js measure cards 20000 30000000 ref-rule --patch rule
node cli.js referee cards ref-before ref-rule
```

For a game the league learned, check the result with a second player before you trust it. In the fighting game the two disagreed about the same patch:

```
node cli.js learn cards 25 400 2 --brain games/cards/work/second.json
node cli.js measure cards 20000 30000000 ref-second --brain games/cards/work/second.json
```

A game in another project is named by the path of its adapter folder:

```
node cli.js check ../my-game/league/my-game
```

Everything about a game is in its adapter folder: `patches/`, `teams/`, `results/` and `brain.json` (the learned player). The same arguments always give the same results.

## How it works

1. **Learn.** A small neural net guesses the chance of winning from what a player can see plus one possible action. It plays itself, sees who won and corrects its guesses. It gets no strategy tips, only the numbers the adapter shows it. Games that can play themselves skip this step.
2. **Measure.** Random loadouts fight. Each piece (a character, card or fighter) gets a win rate with a 95% interval. "Spread" is how far win rates lie from 50% on average, with sampling noise removed. Lower is better balanced.
3. **Patch.** A person, an agent or the `tune` rule writes a list of small changes. The limits are strict: by default 16 pieces, 4 values each, 20% per value. Patches change the data in memory only, never the game's files.
4. **Referee.** Before and after are played on the same unseen matches. A change is kept only if the piece moves toward 50% by more than the sampling error. The patch passes if the spread falls, nothing patched got worse and nothing else broke.

## Seeds

Each job has its own range, so nobody can tune to the referee's matches: baseline 1,000,000; league 5,000,000; check 7,000,000; probe 8,000,000; exam 9,000,000; tune 11,000,000 and up; levers 20,000,000; referee 30,000,000; learning 95,000,000 and up (what the game looks like: 97,000,000).

## More

- [ADAPTERS.md](ADAPTERS.md): add your own game.
- [AGENT_ROUND.md](AGENT_ROUND.md): run a round with AI agents.
- [AGENTS.md](AGENTS.md): checks and rules for agents that work on this repository.
