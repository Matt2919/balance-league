# Balance league

Keeps a team or roster game balanced: hero squads, card decks, fighters, units. It plays thousands of matches with your game's own code, in any language, and tells you:

- which characters are too strong or too weak, for beginners and for strong players
- whether the game meets the targets you set, such as "every hero wins 45% to 55%"
- what an update broke, before your players find out
- which small changes would help, tested on matches nobody has seen

An adapter, a small file, explains the game to the league. If your rules can run without graphics, you don't write them a second time. Matches cost no tokens; AI agents are optional and only make decisions.

| Game | Type | Who plays |
|---|---|---|
| `cards` | Turn-based card duel with hidden hands | Players that taught themselves |
| `fighters` | One-on-one fighting game with simultaneous choices | Players that taught themselves |

Both are small examples in `games/`. The league was built for Halcyon Tactics, a real-time squad battle with 275 characters that plays itself; its adapter lives in that game's own private repository.

## This was an experiment

The question was whether simulated matches and AI can balance a competitive game. It is not a finished product, and no real team has used it yet. What came out:

| Worked | Did not work |
|---|---|
| Finding the strongest and weakest pieces, with a margin of error | Settling a whole roster of 275: after 20,000 matches most verdicts are still "unsure" |
| Catching an update that breaks a target, in made-up updates | Fixing a deep design fault by changing numbers: one fighter stayed far too strong |
| Learning two small games by self-play, without tips | AI agents as designers: no better than a rule of a few lines, and far more expensive |
| Showing who is good for beginners and who only in strong hands | Guessing the patches of other studios with a fixed rule: little better than chance |

With a long patch history the guessing went better: 66% right in Dota 2, 22% by chance. All numbers, including the failures, are in [RESULTS.md](RESULTS.md).

## Use it for your own game

It fits best when a side picks a few pieces from many and the game can play itself or be played one decision at a time. It is not made for single-player difficulty, level design or economies.

Get it and try an example first. You need Node 20 or newer:

```
git clone https://github.com/Matt2919/balance-league.git
cd balance-league
node cli.js measure cards 2000 1000000 first-try
```

Then connect your game. The adapter can stay in your own project, next to this folder:

```
node cli.js new ../my-game/league/my-game          makes a small game that works; add "python" for another language
node cli.js check ../my-game/league/my-game        says what is wrong and how to mend it
node cli.js auto ../my-game/league/my-game         learns, measures, patches and judges in one go
```

Give it your pieces (code, JSON or CSV) and either a function that plays a match or the rules one decision at a time. The league works out the rest: how to read the game, which numbers matter and how to play. The guide is [ADAPTERS.md](ADAPTERS.md).

Next, say what balanced means for you in `targets.json`, and let `targets` watch over every update: [TARGETS.md](TARGETS.md).

You can also hand the work to a coding agent: open this folder with it and ask it to connect your game. Its instructions are in [AGENTS.md](AGENTS.md).

Take the results as advice. They hold for simulated players, so check them against real matches and your own judgement before you change the game.

## Commands

Run from this folder. Node 20 or newer is enough; there is nothing to install. Heavy commands use all CPU cores but one.

```
node cli.js                      help
node cli.js check cards          is the adapter sound and fair to both sides?
node cli.js learn cards          teach a group of players by self-play
node cli.js measure cards        win rate of every piece
node cli.js targets cards        are your targets met, and did the update break one?
node cli.js accept cards         compare later updates with this state
node cli.js levers cards         which numbers make a piece stronger?
node cli.js tune cards 5         let a simple rule write a patch, keeping the best of 5 rounds
node cli.js measure cards 20000 30000000 ref-before
node cli.js measure cards 20000 30000000 ref-rule --patch rule
node cli.js referee cards ref-before ref-rule
```

A win rate over all matches hides a lot. These commands look closer:

```
node cli.js skill fighters       who is good for beginners, and who only in strong hands?
node cli.js detail cards         maps, sides, who starts, match length, partners, opponents, actions
node cli.js rules cards          what the numbers of the game itself do, such as starting health
node cli.js coverage cards       what is taken into account for this game, and what is not
node cli.js watch my-game match.mp4    read gameplay videos into a match log
node cli.js real my-game         win and pick rates of real matches next to the simulated ones
node cli.js export cards         everything as CSV, JSON and a report for the browser
```

`--skill 0.25` measures or tunes with weaker players, `--meta` uses the teams people really bring, and `--real` tunes toward what real matches show. Videos and match logs are explained in [WATCHING.md](WATCHING.md).

A player that taught itself has its own style, and that style can make a fighter look strong. So `learn` teaches four players apart and lets them take turns, and `measure` says how far a win rate may still be off because of who plays. If that is too much, teach more: `--players 8`.

A game in another project is named by the path of its adapter folder:

```
node cli.js check ../my-game/league/my-game
```

Everything about a game is in its adapter folder: `patches/`, `teams/`, `results/`, `brain.json` (the learned players), `targets.json`, `accepted.json`, `observations/` (real matches) and `export/`. The same arguments always give the same results.

## How it works

1. **Learn.** A small neural net guesses the chance of winning from what a player can see plus one possible action. It plays itself, sees who won and corrects its guesses. It gets no strategy tips, only the numbers the adapter shows it. Four are taught apart, so that no single style decides the result. Games that can play themselves skip this step.
2. **Measure.** Random loadouts fight. Each piece (a character, card or fighter) gets a win rate with a 95% interval. "Spread" is how far win rates lie from 50% on average, with sampling noise removed. Lower is better balanced.
3. **Patch.** A person, an agent or the `tune` rule writes a list of small changes. The limits are strict: by default 16 pieces, 4 values each, 20% per value. Patches change the data in memory only, never the game's files.
4. **Referee.** Before and after are played on the same unseen matches. A change is kept only if the piece moves toward 50% by more than the sampling error. The patch passes if the spread falls, nothing patched got worse and nothing else broke.
5. **Look closer.** Players of five skill levels play the same game. A weaker player chooses worse, and fails more often at actions that are hard to carry out. Every other split (map, partner, opponent) is compared with what the win rates alone promise, and only differences too large for luck are reported.
6. **Compare with reality.** Real matches, from videos or a log, correct the simulated win rates. The more matches, the more they count.

## Seeds

Each job has its own range, so nobody can tune to the referee's matches: baseline 1,000,000; league 5,000,000; check 7,000,000; probe 8,000,000; exam 9,000,000; tune 11,000,000 and up; levers 20,000,000; referee 30,000,000; skill 40,000,000 and 45,000,000; detail 50,000,000; rules 60,000,000; targets 70,000,000; learning 95,000,000 and up (what the game looks like: 97,000,000).

## More

- [ADAPTERS.md](ADAPTERS.md): add your own game.
- [TARGETS.md](TARGETS.md): your own targets, and a warning when an update breaks one.
- [WATCHING.md](WATCHING.md): use gameplay videos and match logs.
- [studies](RESULTS.md#guessing-a-real-patch): guessing real patches of Dota 2, Rainbow Six Siege, CS:GO and Street Fighter 6.
- [AGENT_ROUND.md](AGENT_ROUND.md): run a round with AI agents.
- [AGENTS.md](AGENTS.md): checks and rules for agents that work on this repository.

## Licence

[MIT](LICENSE): use it, change it and sell what you make with it, as long as you keep the copyright notice. The commercial games in `studies/`, their names and their published figures belong to their owners.
