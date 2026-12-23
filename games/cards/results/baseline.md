# Card duel (turn-based, hidden hands, random draws): baseline

20000 random matches from seed 1000000, 5549.4 per second, learned player. Left side won 49.3%. Ends: {"finished":20000}.

Spread of win rates around 50% (standard deviation, sampling noise removed): all 4.9%, units 5.0%, spells 4.7%. 7 of 18 pieces are outside 45% to 55%.

## Win rates (units)

| Piece | Games | Win rate | 95% interval | cost |
|---|---|---|---|---|
| Warden | 13319 | 58.8% | 57.9% to 59.6% | 3 |
| Paladin | 13145 | 57.4% | 56.6% to 58.3% | 4 |
| Raider | 13557 | 56.0% | 55.2% to 56.9% | 2 |
| Wolf | 13365 | 54.0% | 53.2% to 54.9% | 3 |
| Wall | 13439 | 54.0% | 53.2% to 54.9% | 2 |
| Scout | 13307 | 53.4% | 52.6% to 54.3% | 1 |
| Champion | 13299 | 51.8% | 50.9% to 52.6% | 5 |
| Squire | 13245 | 49.3% | 48.5% to 50.2% | 2 |
| Knight | 13351 | 47.3% | 46.4% to 48.1% | 3 |
| Archer | 13281 | 46.4% | 45.5% to 47.2% | 3 |
| Ogre | 13523 | 46.3% | 45.5% to 47.1% | 4 |
| Drake | 13254 | 44.0% | 43.2% to 44.9% | 5 |
| Giant | 13341 | 43.6% | 42.8% to 44.5% | 6 |

## Win rates (spells)

| Piece | Games | Win rate | 95% interval | cost |
|---|---|---|---|---|
| Fireball | 13192 | 53.7% | 52.8% to 54.5% | 3 |
| Bolt | 13403 | 49.3% | 48.4% to 50.1% | 1 |
| Storm | 13416 | 48.2% | 47.4% to 49.1% | 4 |
| Mend | 13277 | 44.0% | 43.1% to 44.8% | 2 |
| Insight | 13286 | 42.4% | 41.6% to 43.3% | 2 |
