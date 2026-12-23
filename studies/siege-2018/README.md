# Rainbow Six Siege, February 2018

Footage: the grand final of the Six Invitational 2018, PENTA against Evil Geniuses, five maps ([video](https://www.youtube.com/watch?v=lIz3xQStjcI)). An agent looked at one picture a minute and wrote down the ten operators and the winner of all 43 rounds (`rounds.csv`). The round wins add up to the real map scores.

## Fixed before any patch notes were opened

- The guesses are those of `studies/guess.js` in `guess.txt`.
- They are compared with the operator changes Ubisoft announced after 19 February 2018, up to and including the start of Year 3 Season 2 (June 2018).
- A guess is right if that operator was changed in the guessed direction. A new release or a pure bug fix is not a change.
- Compared with chance: how many would be right if the same number of operators were drawn at random.
- **This is not a blind test.** The agent knew parts of Siege's history from its training, so it added no guesses of its own; only the rule counts. The rule itself was also written by that agent.

## Result: no better than chance

`node studies/guess.js studies/siege-2018 score`: **2 of 13 guesses right, 1.8 expected by chance.** Ela was weakened and Kapkan strengthened, as guessed. What Ubisoft changed is in `changes.csv`.

| Operator | In the final | Guess | What Ubisoft did |
|---|---|---|---|
| Ela | 77% of rounds | nerf | nerf |
| Kapkan | never | buff | buff |
| Hibana | 84%, won less than average | none | nerf: picked too often |
| Ying | 12% | none | nerf: lost her smoke grenades, too strong in organised groups |
| Blitz | 7% | none | buff in March, nerf in May |
| Jäger | 44% | nerf | buff |
| Smoke, Ash, Buck, Thermite | 44% to 79% | nerf | nothing of their own |
| Dokkaebi, Doc, Fuze, Tachanka, Frost, Caveira | 0% to 2% | buff | nothing sure |

Judgement calls:

- Vigil's cloak became shorter but refills faster. It counts as a nerf because Ubisoft called him one of the strongest roamers.
- Doc, Frost and Caveira could bring a new bulletproof camera from June. Ubisoft listed that as a general change, so it does not count. If it did: 5 of 13 right, 2.8 by chance, which is still not clear.
- All fast operators became slightly slower, all slow ones slightly faster, and light machine guns got stronger. These are not changes to one operator and do not count.
- Things listed as fixed bugs do not count.

## What it teaches

- **Popular is not the same as too strong.** Smoke, Ash, Buck and Thermite were in about half the rounds or more, and Ubisoft left them alone.
- **The win filter was a mistake here.** Hibana was the most picked attacker, but her rounds were won slightly less often, so the rule passed her over. With 43 rounds that difference is luck. Dropping the filter gives 3 of 17, which is also no better than chance, and that was only tried afterwards.
- **What was said helped more than the counting.** The commentators called Ying's smoke and flash combination extremely strong; Ubisoft took her smokes away because she was too strong in highly organised groups. This was in the notes before the patch was read, but it was not a locked guess, so it does not count.
- **One professional match is the wrong sample.** Ubisoft decides with win and pick rates of all ranked players plus professional ones. The final has 43 rounds, two teams, and line-ups that repeat.
- Ela's nerf was announced the day after the video came out, so it was decided before this match.

Sources: [Operation Chimera](https://liquipedia.net/rainbowsix/3.1.0_Patch), [patch 1.2](https://www.ubisoft.com/en-gb/game/rainbow-six/siege/news-updates/2xnVeIL4RABFg1XWcvCgtH/12-patch-notes) and its [designer's notes](https://www.ubisoft.com/en-us/game/rainbow-six/siege/news-updates/29aA2e0kirHH0zIWTEMkdY/designers-notes-midseason), [Operation Para Bellum](https://liquipedia.net/rainbowsix/3.2.0_Patch) and its [addendum](https://www.ubisoft.com/en-us/game/rainbow-six/siege/news-updates/6pEtYtyWisZf14LdqAcVfa/patch-notes-addendum).
