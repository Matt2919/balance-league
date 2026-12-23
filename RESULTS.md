# Results

Round of 2026-12-22. "Spread" is how far win rates lie from 50% on average (standard deviation, sampling noise removed).

## In short

- **One core measures three kinds of game.** Neither side has an advantage in any of them, and the same seeds give the same results.
- **It taught itself two games it had no tips for.** It plays the card duel very well against random play (98% wins) and the fighting game reasonably (77%).
- **A learned player can mislead.** In the card duel two separately taught players agree on every card. In the fighting game they do not, and the same patch looked good with one and bad with the other.
- **AI agents did not beat a simple rule.** On Halcyon Tactics a team of seven agents, a single agent and a rule of a few lines all ended at a spread of 7.0%, from 7.3%.
- **Small patches fix pieces, not a whole roster.** The patched students moved about a third closer to 50%, but 16 of 275 students can hardly move the average.

## Halcyon Tactics

A private game with a real-time squad battle: 4 Strikers and 2 Specials a side, chosen from 275 students, played by the game's own auto battle. Its adapter, patches and raw results are in the game's repository.

Baseline, 20,000 matches: spread 7.5% (Strikers 6.8%, Specials 8.7%), 149 of 275 students outside 45% to 55%. Strongest: Ember 75.5%, Cinder 72.2%, Elspeth 68.6%. Weakest: Penny 35.1%, Delphine 35.9%, Blossom 36.6%.

Referee, 20,000 matches nobody had tuned to:

| Patch | Spread | Strikers | Specials | Outside 45% to 55% | Kept / unproven / rejected | Highest win rate | Tokens |
|---|---|---|---|---|---|---|---|
| None | 7.3% | 6.7% | 8.4% | 146 | | 75.6% | |
| Five drafters, analyst, balancer | 7.0% | 6.7% | 7.6% | 148 | 7 / 9 / 0 | 67.4% | about 504,500 |
| Single agent | 7.0% | 6.8% | 7.5% | 143 | 7 / 9 / 0 | 67.8% | 75,640 |
| Rule without agents (`tune`) | 7.0% | 6.6% | 7.8% | 148 | 7 / 9 / 0 | 70.5% | 0 |

Average distance from 50% of the patched students, in points. Each patch chose its own students, so the last column compares the 10 that all three chose:

| Patch | Before | After | The 10 shared students (17.0 before) |
|---|---|---|---|
| Agent team | 15.8 | 11.6 | 11.6 |
| Single agent | 14.7 | 10.3 | 11.4 |
| Rule | 15.4 | 11.4 | 12.9 |

The agents were a little better than the rule on the shared students and at bringing down the strongest one. That is one round with one patch each, so it is a hint, not proof.

Teams drafted by agents (40 teams, 4,680 matches) are less balanced than random ones: the spread between teams was 20.9% without a patch, 19.4% with the agent team's, 19.6% with the single agent's and 19.8% with the rule's. Tank teams won 68%, support teams 38%. The teams were not redrafted after the patches.

### What went wrong

- Both agent patches were changed after their last allowed test, so those changes reached the referee untested.
- Most buffs were too weak to prove with 20,000 matches.
- The agent team cost more than twice the estimate (230,000 tokens). Most of it was start-up, repeated for each agent.
- Single agent and team had the same patch limits and tests, not the same token budget.

## Games it learned by itself

`cards` (18 cards) and `fighters` (10 fighters) are small games made for this test. The learner gets the numbers in the adapter and nothing else. It plays 10,000 matches against itself and older versions, which takes under two minutes on a quiet computer and costs no tokens.

| 4,000 unseen matches | Against random play | Against itself after round 1 (400 matches) |
|---|---|---|
| Card duel | 97.8% | 62.0% |
| Fighting game | 77.0% | 62.6% |

A second player was taught from another seed to see whether the results depend on who plays. The table shows how well the win rates agree with the first player's (correlation, 1 is perfect):

| | Second learned player | Random play |
|---|---|---|
| Card duel | 1.00 | 0.49 |
| Fighting game | 0.87 | 0.65 |

Learning matters: random play wins 26.5% with the card Insight, a learned player 43.3%, because it only pays off when used well.

### Card duel: the rule helps

| 20,000 unseen matches | Spread before | Spread after `tune` |
|---|---|---|
| First player | 4.7% | 3.8% |
| Second player | 4.8% | 3.8% |
| Player that learned the patched game anew | | 3.7% |

The gain holds for a second player and after learning the new numbers. The referee still says "fail", because one card outside the patch became too strong (Champion, or Scout after relearning). Fixing one card moves others.

### Fighting game: not solved

| 10,000 unseen matches | Spread before | Spread after `tune` | Elke before | Elke after |
|---|---|---|---|---|
| First player | 16.8% | 15.9% | 93.4% | 92.9% |
| Second player | 12.6% | 13.5% | 84.0% | 77.9% |
| Player that learned the patched game anew | | 10.4% | | 74.1% |

- Every learned player finds the same problem: Elke is far too strong. Her special reaches 8 while the arena is 6 long, so she can always hit.
- Weakening her numbers by 20% does not solve that. Reach was not in the list of values a patch may change. It needs a design change, which is a decision for a person.
- The 10.4% can't be credited to the patch. Players differ too much from one training run to the next in this game, and this one was only as good as its own first round (51.0%).

## Skill changes who is strong

Both sides play at the same level. Level 0.1 is close to random, 1 is the best player the league has.

| Game | Matches per level | Pieces that depend on skill | Better when played well | Better for beginners |
|---|---|---|---|---|
| Fighting game | 6,000 | 6 of 10 | Finn 20% to 42%, Elke 73% to 95%, Cleo 26% to 43% | Dirk 83% to 57%, Gara 65% to 42%, Ash 66% to 57% |
| Card duel | 4,000 | 5 of 18 | Insight 27% to 43%, Warden 53% to 59% | Ogre 51% to 45%, Giant 49% to 43%, Drake 50% to 45% |
| Halcyon Tactics | 6,000 | 2 of 275 | Wilhelmina (Dress) 51% to 69%, Nova (Armed) 45% to 62% | none |

- Dirk is the clearest case: the strongest fighter among weak players, only slightly above average among strong ones. One win rate for everybody would hide that.
- In Halcyon Tactics the students act by themselves and skill only decides when and where EX skills are used. Its top level is the game's own auto play, not an expert, and from 0.25 up the levels are close (each beats the one below 51% to 54%). A student who shines only in expert hands would not show up here.

## Other things a single win rate hides

- **Who starts.** In the card duel the first player wins 70.6%. That is a bigger problem than any card.
- **Counters.** In the fighting game 18 of 45 pairings differ clearly from what the win rates promise. Iris beats Jett 97.4% instead of 58.3%.
- **Rules.** In the fighting game a starting distance of 4 instead of 6 raises the spread from 16.6% to 21.1%, one of 8 lowers it to 14.7%. The player was not taught again for this.

## Watching videos

`test/watch.js` films six matches of the fighting game with plain letters and lets the league watch them. It read all six right, winners included, and found the one number that was changed on purpose. That shows the way works, not that it reads every game: the program itself has not been tried on a video of a commercial game.

## Guessing a real patch

**Learning from many past patches works far better than a fixed rule.** In [Dota 2](studies/dota2/README.md) a rule learned from 89 patches was right in 131 of 199 guesses (66%, by chance 22%) on 20 newer patches it had never seen: 70% for nerfs, 52% for buffs. Skipping quick repair patches gives 74%, but that was decided after the test. It names only the heroes it is sure about, about 1 in 5 of the nerfs. Agents who judged the same 16 patches without a formula did slightly worse: 68% against 74% with as many names, nearly even on nerfs and behind on buffs.

Before that, fixed rules guessed what the developers of three real games would change next. The guesses were committed before the patch notes were opened.

| Game | Data | Right | By chance |
|---|---|---|---|
| [Rainbow Six Siege, 2018](studies/siege-2018/README.md) | 43 rounds of one final, watched | 2 of 13 | 1.8 |
| [CS:GO, 2019](studies/csgo-2019/README.md) | 43 rounds of one final, watched | 5 of 22 | 3.6 |
| [Street Fighter 6, 2026](studies/sf6-2026/README.md) | official usage and win rates, 3 patches | 26 of 46 | 22.3 |
| Together | | 33 of 81 | 27.6 |

**With a fixed rule, usage and wins say little about what developers change.** No game alone is clearly better than chance; together they are about two standard deviations above it, which was only added up afterwards. Of the 31 nerf guesses 6 were right (3.9 by chance).

- Being used a lot is not a fault. Most popular things were left alone.
- Developers also have aims that no win rate shows: variety, fun, something new.
- Only the last Street Fighter 6 patch was a blind test. The agent knew parts of the history of the other two games.

So the league itself answers "what is too strong?". Foreseeing what the developers do needs a long record of their patches.

## Limits

- Win rates hold for the player that was used, not for people. The better the player, the more they mean.
- Random loadouts hide combinations that a person would build on purpose.
- The learner looks one action ahead with a small net. It suits games with short lists of actions and a state that fits in a list of numbers, not a game played from pixels or with thousands of actions.
- Only two small games have been learned so far.
