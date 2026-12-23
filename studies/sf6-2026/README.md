# Street Fighter 6: guess the patches

Written before any change list was read. Only the patch dates, the number of characters per patch and the category names were looked up.

- Data: Capcom's own monthly usage and win rates in ranked matches, for the last full month before each patch.
- Patches: the four since June 2025 with more than 100 adjustments. **2026-12-17 is the main test**: it came after everything the guesser knows. The June 2025 patch may be partly known, the two in between less so.
- Rule: see `../usage.js`. Win rate alone and usage alone are listed for comparison. `own.csv` is the guesser's own judgement from the same numbers, for the main test only.
- How a patch is read: each adjustment is a plus (better for the character), a minus or neutral; bug fixes do not count. More pluses than minuses is a buff, more minuses is a nerf, equal is neither.

## Result: no better than chance

`node studies/usage.js studies/sf6-2026 score`. In brackets: how often a random draw does as well.

| Patch | The rule | Win rate alone | Usage alone | Own judgement |
|---|---|---|---|---|
| 2026-03-17 | 8 of 14, 6.5 by chance (16%) | 7 of 14 | 8 of 14 | |
| 2026-08-03 | 8 of 16, 8.0 by chance (72%) | 8 of 16 | 8 of 16 | |
| **2026-12-17, main test** | **10 of 16, 7.8 by chance (13%)** | 8 of 16 | 9 of 16 | 6 of 12, 5.8 by chance (59%) |
| Together | 26 of 46, 22.3 by chance | 23 of 46 | 25 of 46 | |

In the main test the rule was right about nerfs to Mai, JP and Elena and wrong about Luke, C. Viper, Cammy, Dee Jay and Ken.

The June 2025 patch was guessed but not scored: the guesser may know it from training, so it would prove little. That was decided before reading it.

## What it teaches

- **Almost everyone gets better in every patch.** 24 of 28, 28 of 30 and 23 of 32 characters gained more than they lost. A buff guess is nearly always right, so only nerf guesses tell anything: 4 of 23 were right, 3.0 by chance.
- **The strongest are not simply weakened.** Win rate plus usage has no steady relation with what changed (correlation -0.28, +0.21 and +0.01 at Master rank; looked at afterwards).
- **The goal of a patch is not in the numbers.** Capcom explains its aim each time: more ways to attack in March, shaking the game up on purpose in August, lifting rarely seen characters and reining in the strongest in December. The rule did best in December, the patch whose aim it shares.
- **Which players you count matters.** `use` and `win` are the highest rank group on Capcom's site, `use_master` and `win_master` its Master group. The same rule on the Master numbers gets 21 of 46, below chance (tried afterwards).
- Its own judgement did not help the guesser either.

Weak point: counting pluses and minuses ignores their size. Luke counts as a buff in December (3 plus, 1 minus), although his main change made him weaker.

Source: Capcom's [battle change list](https://www.streetfighter.com/6/buckler/en/battle_change). The counts per character are in `changes.csv`.
