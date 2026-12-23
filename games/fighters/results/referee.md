# Referee report

Fighting game (one on one, simultaneous choices). The same 10000 random matches from seed 30000000, before and after each patch.

| Patch | Spread, all | Outside 45% to 55% | Highest win rate | Kept | Unproven | Rejected | Newly unbalanced | Verdict |
|---|---|---|---|---|---|---|---|---|
| none | 16.8% | 9 | 93.4% |  |  |  |  |  |
| ref-rule | 15.9% | 6 | 92.9% | 3 | 5 | 0 | Jett | fail |
| ref-rule-relearned | 10.4% | 6 | 74.1% | 5 | 2 | 1 | none | fail |

## ref-rule

| Piece | Before | After | Verdict |
|---|---|---|---|
| Elke | 93.4% | 92.9% | unproven |
| Hugo | 28.9% | 41.4% | kept |
| Bruno | 36.1% | 39.4% | kept |
| Finn | 41.3% | 42.1% | unproven |
| Cleo | 42.8% | 42.8% | unproven |
| Gara | 43.0% | 49.5% | kept |
| Dirk | 55.8% | 55.0% | unproven |
| Ash | 56.0% | 54.2% | unproven |

## ref-rule-relearned

| Piece | Before | After | Verdict |
|---|---|---|---|
| Elke | 93.4% | 74.1% | kept |
| Hugo | 28.9% | 45.3% | kept |
| Bruno | 36.1% | 44.9% | kept |
| Finn | 41.3% | 39.1% | unproven |
| Cleo | 42.8% | 40.0% | unproven |
| Gara | 43.0% | 49.9% | kept |
| Dirk | 55.8% | 64.4% | rejected |
| Ash | 56.0% | 48.5% | kept |
