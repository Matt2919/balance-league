# CS:GO, September 2019

Footage: the grand final of the StarLadder Major Berlin 2019, Astralis against AVANGAR, 8 September 2019: [Inferno](https://www.youtube.com/watch?v=c2uQV59-tbI) and [Dust2](https://www.youtube.com/watch?v=hkVQXKCVSFQ). An agent read the weapon icons next to the ten players early in each of the 43 rounds (`rounds.csv`). The round wins add up to the real map scores, 16-6 and 16-5.

- A side counts a weapon once per round, however many players hold it.
- Guns taken from the enemy (Astralis defended with an AK-47 in many rounds) are left out: a side only counts what it can buy.
- One attacker's weapon in Dust2 round 12 was never visible.

## Fixed before any patch notes were opened

- The guesses are those of `studies/guess.js` in `guess.txt`.
- They are compared with Valve's weapon changes (price, damage, accuracy, speed, ammunition, reward) from 9 September 2019 to 30 April 2020. A pure bug fix does not count.
- **This is not a blind test.** The agent remembered that the SG 553 was made more expensive and later less accurate, and that the AUG's price changed. It added no guesses of its own; the rule is the one written for the Siege study.
