# Results

Round of 2026-12-22, the fighting game taught and measured again on 2026-12-23. "Spread" is how far win rates lie from 50% on average (standard deviation, sampling noise removed).

## In short

- **One core measures three kinds of game.** Neither side has an advantage in any of them, and the same seeds give the same results.
- **It taught itself two games it had no tips for.** It plays the card duel very well against random play (98% wins) and the fighting game reasonably (75%).
- **One learned player can mislead, a group much less.** Two single players of the fighting game differed by 7.0 points per fighter on average. Groups of four, taught apart, differ by 2.8.
- **An update that breaks a target is caught.** Weakening one card too far stops the build; the same game measured twice does not.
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

`cards` (18 cards) and `fighters` (10 fighters) are small games made for this test. The learner gets the numbers in the adapter and nothing else. Each player plays 10,000 matches against itself and older versions, which costs no tokens. The card duel has one player, the fighting game a group of four that take turns; teaching four takes one and a half to three minutes.

| 4,000 unseen matches | Against random play | Against itself after round 1 (400 matches) |
|---|---|---|
| Card duel | 97.8% | 62.0% |
| Fighting game | 74.7% | 63.7% |

Do the results depend on who plays? Players were taught again from other seeds and their win rates compared:

| | Agreement (correlation, 1 is perfect) | Average gap per piece | Largest gap |
|---|---|---|---|
| Card duel, 2 single players | 1.00 | under 1 point | |
| Fighting game, 2 single players | 0.87 | 7.0 points | 22.1 points |
| Fighting game, 4 groups of four | 0.93 to 0.99 | 2.8 points | 11.4 points (Dirk) |

`measure` now says how far a win rate may be off because of who plays. That estimate is slightly too low: it promised an average gap of about 2.2 points between groups, and 2.8 was found. Fighters near 50% can still land on either side, as Dirk does (46.8% to 58.1%).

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
| Group 1 (the patch was made with it) | 14.1% | 13.6% | 90.5% | 88.6% |
| Group 2 | 14.2% | 13.3% | 91.3% | 87.6% |
| Group 3 | 14.8% | 14.3% | 93.7% | 91.8% |
| Group 4 | 13.4% | 11.5% | 85.1% | 81.5% |
| Group that learned the patched game anew | | 16.7% | | 85.3% |

- All groups find the same problem: Elke is far too strong. Her special reaches 8 while the arena is 6 long, so she can always hit.
- The patch helps a little with all four groups, but weakening her numbers by 20% does not solve it. Reach is not in the list of values a patch may change. It needs a design change, which is a decision for a person.
- Players who learned the patched game from the start make it look worse, not better: Dirk rises to 72.5%. So the patch should not be used.
- Two thirds of the matches end in a draw on time. Part of that is the players: with single players it was 55% or 78%.

## Skill changes who is strong

Both sides play at the same level. Level 0.1 is close to random, 1 is the best player the league has.

| Game | Matches per level | Pieces that depend on skill | Better when played well | Better for beginners |
|---|---|---|---|---|
| Fighting game | 5,000 | 7 of 10 | Finn 20% to 44%, Elke 73% to 92%, Cleo 25% to 41%, Hugo 33% to 43% | Dirk 85% to 57%, Gara 64% to 43%, Ash 67% to 46% |
| Card duel | 4,000 | 5 of 18 | Insight 27% to 43%, Warden 53% to 59% | Ogre 51% to 45%, Giant 49% to 43%, Drake 50% to 45% |
| Halcyon Tactics | 6,000 | 2 of 275 | Wilhelmina (Dress) 51% to 69%, Nova (Armed) 45% to 62% | none |

- Dirk is the clearest case: the strongest fighter among weak players, only slightly above average among strong ones. One win rate for everybody would hide that.
- In Halcyon Tactics the students act by themselves and skill only decides when and where EX skills are used. Its top level is the game's own auto play, not an expert, and from 0.25 up the levels are close (each beats the one below 51% to 54%). A student who shines only in expert hands would not show up here.

## Other things a single win rate hides

- **Who starts.** In the card duel the first player wins 70.6%. That is a bigger problem than any card.
- **Counters.** In the fighting game 9 of 45 pairings differ clearly from what the win rates promise. Dirk beats Elke in 25.7% instead of 10.4%, more often than expected but still seldom.
- **Rules.** In the fighting game an arena of 4 instead of 6 raises the spread from 14.2% to 23.7% and more than halves the draws, one of 8 lowers it to 13.0%. The players were not taught again for this.

## Targets and the update warning

The designer writes down what the game should look like and `targets` compares ([TARGETS.md](TARGETS.md)). The card duel meets 28 of its targets, misses 7 and leaves 5 unsure after 20,000 matches; who starts is among the misses (70.9%, wanted 45% to 55%).

The warning was tried on a copy of the card duel, 10,000 matches each:

| Change | Build | Said |
|---|---|---|
| None | passes | Nothing moved |
| Weak card made stronger (Drake) | passes | No target broken |
| Card weakened too far (Ogre) | stops | Ogre 46.5% to 43.3%, Paladin made worse, 58.2% to 59.5% |
| Card added | passes | The card is new |
| Card removed | passes | The card is gone |

Twelve runs that changed only the luck gave no false alarm. In the first version the Ogre itself was missing: at 43.3% it was too close to the limit to be sure. Since then a changed piece gets extra games of its own.

Halcyon Tactics is the harder test, because each of its 275 students plays only about 870 of 20,000 matches. Trial updates on a copy, with students drawn by lot; a student may have 40% to 60%:

| Update | Build | Said |
|---|---|---|
| 2 students doubled, 2 halved, 2 raised by 5% | stops | Names the four: 53.6% to 70.7%, 48.8% to 68.5%, 42.6% to 37.3%, 50.6% to 38.0% |
| 4 raised by 40%, 4 cut by 35%, 4 changed by 5% | passes | All stay within about 2 points of the range; 5 of the 12 met, 7 unsure |
| 30 students with 1 health more | passes | Nobody moved |

Without the extra games the first update would have named only the two doubled students. Before any update the league calls 6 students too strong and 169 of the 279 targets unsure: with this many pieces, 20,000 matches settle only the clear cases.

These are made-up updates; no real team has used the warning yet.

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
