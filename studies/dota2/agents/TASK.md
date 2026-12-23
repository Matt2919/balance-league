# Task: decide what the developers will nerf and buff

Each numbered .csv in your folder is the state of Dota 2 just before one balance patch: how often each hero was picked and banned in professional matches, how much it won, and what the last four patches did to it. The first lines explain the columns. The files are separate cases; do not carry anything from one to the next.

For each file, decide yourself which heroes the developers will nerf and which they will buff in the coming patch. "Nerf" means more of the hero's changes make it weaker than stronger; "buff" the other way round. A typical patch leaves many heroes unchanged.

- Judge like a balance designer: weigh everything in the row and the whole field together. Do not write or run a formula, script or model to pick for you.
- Name only heroes you are at least 50% sure about, as many or as few as that gives. Each wrong name counts against you.
- Read only this file and the files in your own folder. Do not open other folders, any repository or the web.

For each N.csv write N-answers.csv in the same folder, with this header and one line per hero you name:

hero,guess,sure,reason

guess is nerf or buff, sure is 0.50 to 0.99, reason is at most 12 words without commas.

When all files are written, reply with one short paragraph: what made you call a nerf, what made you call a buff, and what you were unsure about. Do not list the heroes.
