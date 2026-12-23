# CS:GO, September 2019

Footage: the grand final of the StarLadder Major Berlin 2019, Astralis against AVANGAR, 8 September 2019: [Inferno](https://www.youtube.com/watch?v=c2uQV59-tbI) and [Dust2](https://www.youtube.com/watch?v=hkVQXKCVSFQ). An agent read the weapon icons next to the ten players early in each of the 43 rounds (`rounds.csv`). The round wins add up to the real map scores, 16-6 and 16-5.

- A side counts a weapon once per round, however many players hold it.
- Guns taken from the enemy (Astralis defended with an AK-47 in many rounds) are left out: a side only counts what it can buy.
- One attacker's weapon in Dust2 round 12 was never visible.

## Fixed before any patch notes were opened

- The guesses are those of `studies/guess.js` in `guess.txt`.
- They are compared with Valve's weapon changes (price, damage, accuracy, speed, ammunition, reward) from 9 September 2019 to 30 April 2020. A pure bug fix does not count.
- **This is not a blind test.** The agent remembered that the SG 553 was made more expensive and later less accurate, and that the AUG's price changed. It added no guesses of its own; the rule is the one written for the Siege study.

## Result: a little better than chance, not clearly

`node studies/guess.js studies/csgo-2019 score`: **5 of 22 guesses right, 3.6 expected by chance** (a random draw does as well 21% of the time). What Valve changed is in `changes.csv`: 7 of 34 weapons.

| Weapon | In the final | Guess | What Valve did |
|---|---|---|---|
| SG 553 | 58% of attacking rounds, won more than average | nerf | nerf twice: price, then rate of fire and accuracy |
| Galil, Tec-9, M4A1-S, Bizon | 0% to 5% | buff | buff |
| M4A4 | 74% of defending rounds | nerf | nothing |
| AK-47, AWP | 74%, 51% | none, won less than average | nothing (AWP: a small movement fix) |
| FAMAS, Desert Eagle | 9%, 14% | none | buff |
| 16 other rare weapons | 0% to 5% | buff | nothing |

Judgement calls: the AUG became more accurate unscoped and less accurate scoped, and the AWP lost a burst of speed while crouching. Both are marked `maybe`. If they count: 5 of 22 right, 4.2 by chance.

## What it teaches

- **The one real problem was visible.** Of the three rifles used most, the rule named the SG 553 and M4A4 and passed over the AK-47. The SG 553 was the newcomer that pushed out the standard rifle; the M4A4 is simply what defenders buy. The rule cannot tell those apart. The agent knew about the SG 553 beforehand, but the rule did not use that.
- **Rare does not mean "will be helped".** Valve leaves most rare guns alone, because a gun can be a cheap or special choice on purpose. 16 of 20 buff guesses were wrong.
- Money matters: in rounds with an AWP or an SG 553 the team was also richer, so round wins do not show the strength of the weapon alone.

Sources: patch notes of [18 November 2019](https://counterstrike.fandom.com/wiki/Counter-Strike:_Global_Offensive_patches/November_18,_2019), [24 February 2020](https://counterstrike.fandom.com/wiki/Counter-Strike:_Global_Offensive_patches/February_24,_2020) and [10 April 2020](https://counterstrike.fandom.com/wiki/Counter-Strike:_Global_Offensive_patches/April_10,_2020). All 37 patches in the period were searched for weapon changes.
