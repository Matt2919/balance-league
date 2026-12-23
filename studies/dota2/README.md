# Dota 2: learn from past patches, guess the next ones

The first three studies used one fixed rule on a few patches. This one learns from years of patches: 89 up to November 2024, then a test on the 20 from February 2025 to November 2026.

**Data.** Picks, bans and wins per hero and day in professional matches ([OpenDota](https://docs.opendota.com/)), and the [official patch notes](https://www.dota2.com/patches). `notes.js` turns each note into a buff or nerf line; a hero counts as nerfed if it got more nerf lines than buff lines. In a sample of 40 lines about 37 looked right.

**Rule.** Before each patch, `studies/learn.js` fits a logistic regression on all earlier patches: how often a hero is picked and banned, how much it wins, how that changed, and its last changes. It then names every hero that is at least 50% likely to be nerfed or buffed.

## Result

| | Right | By chance | Old rule, as many guesses |
|---|---|---|---|
| **Version 1, locked before the notes were read** | **131 of 199 (66%)** | 22% | 59% |
| nerfs | 108 of 155 (70%) | 22% | 61% |
| buffs | 23 of 44 (52%) | 25% | 52% |
| Version 2, changed after the test | 124 of 168 (74%) | 24% | 64% |
| nerfs | 101 of 133 (76%) | 22% | 65% |
| buffs | 23 of 35 (66%) | 28% | 63% |

Version 2 does not guess a patch that comes within 10 days of the last one. Those are quick repairs of the last patch (7.41a: 0 of 10). The idea came from the test, so its 74% is not a blind result. The patches before the test show the same: 6 of 24 right within 10 days, 182 of 222 otherwise.

`next.csv` holds the guesses for the patch after 7.42a, made on 23 December 2026. That one is blind.

## Agents instead of a rule

Five agents judged the same 16 patches as version 2 from the same kind of numbers, without a formula ([task](agents/TASK.md), answers in `agents/`, committed in c074738 before scoring). Hero names were hidden, because agents may remember old patches; that also hid what they know about the heroes.

| | Agents | Learned rule |
|---|---|---|
| Every name the agents gave, and as many from the rule | 322 of 594 (54%) | 347 of 594 (58%) |
| **As few names as the rule gives (the surest)** | **114 of 168 (68%)** | **124 of 168 (74%)** |
| nerfs | 98 of 133 (74%) | 101 of 133 (76%) |
| buffs | 16.5 of 35 (47%) | 23 of 35 (66%) |

By chance: 25%. Where agents were equally sure about several heroes, the average counts.

- **The rule is a little better.** On nerfs they are nearly even; on buffs the agents fall behind.
- **The agents know when they are sure.** They were right in 87% of the names they gave 80% or more, 69% at 70 to 79%, 60% at 60 to 69%, and 45% below that.
- **From now on only names at 70% sure or more count.** On these patches that is 71 of 93 (76%); the rule gets 72 of 93 with as many names. The limit was chosen after the test, so it still has to prove itself on a new patch. It leaves about 6 names per patch and no buffs at all: no buff reached 70%.
- Names that both gave were right 109 of 146 times (75%), no better than the rule alone.
- The run took 550,000 tokens for 8 agents; most of that is the cost of starting an agent. The rule takes seconds.

`next-agents.csv` holds the 10 nerfs that at least two of three agents name for the patch after 7.42a, at least 70% sure on average, with real hero names. All their names are in `agents/next-*.csv`. That one is blind, and the first fair test of what agents know about the heroes.

## What the rule learned

- Nerfs follow bans and rising popularity. A hero that was just nerfed is more likely to be nerfed again.
- It is right often because it guesses little: it finds about 1 in 5 of the nerfs and 1 in 25 of the buffs.
- Buffs are hard to foresee, and learning added nothing there. Professional matches may be the wrong place to look; OpenDota has ordinary matches only from November 2025.
- It says who will be changed and in which direction, not what or how much.

## Run it

The raw data (6 MB) is not in git.

```
node studies/dota2/fetch.js days <folder>            # 3 minutes, the site allows about 6 questions a minute
node studies/dota2/run.js <folder> 7.38 7.42a v1     # version 1
node studies/dota2/run.js <folder> 7.38 7.42a        # version 2
node studies/dota2/run.js <folder> next              # the coming patch
```

```
node studies/dota2/agents.js brief <folder> <out> 7.42      # what an agent may see; score compares its answers
node studies/dota2/agents.js vote <folder> studies/dota2/agents   # writes next-agents.csv
node studies/dota2/compare.js <folder> 7.38 7.38b ...       # agents against the rule
```

After a new patch: `node studies/dota2/fetch.js notes <folder> <patch> <patch>`, add the lines to `changes.csv`, and compare with `next.csv` and `next-agents.csv`.
