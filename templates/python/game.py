# A small duel that works. Change it into your game step by step, and run "check" after every step.
# The pieces and the settings are in game.json.
# Can your game already play itself, for example with its own AI? Then remove "learns" from game.json, and make play()
# run the whole match and return {"winner": 0, 1 or None for a draw} without calling ask().
import json
import random
import sys


def play(data, loadouts, rng, ask):
    """One match. loadouts[0] and loadouts[1] are the ids each side brings.
    The rules must read their numbers from data, or a balance patch has no effect."""
    sides = [{"id": ids[0], "hp": data[ids[0]]["hp"], "ready": False, "potions": 2} for ids in loadouts]
    turn = rng.randrange(2)
    for round in range(200):  # every match must end
        me, foe = sides[turn], sides[1 - turn]
        stats = data[me["id"]]
        actions = ["hit", "smash" if me["ready"] else "wind up"] + (["heal"] if me["potions"] else [])
        # What this player can see, in any shape. Leave out what is hidden, or the player will use it.
        action = ask(turn, {"round": round, "me": me, "foe": foe}, actions)
        luck = 0.5 + rng.random()
        if action == "hit":
            foe["hp"] -= stats["hit"] * luck
        elif action == "wind up":
            me["ready"] = True
        elif action == "smash":
            foe["hp"] -= stats["smash"] * luck
            me["ready"] = False
        elif action == "heal":
            me["hp"] = min(stats["hp"], me["hp"] + stats["heal"])
            me["potions"] -= 1
        if foe["hp"] <= 0:
            return {"winner": turn, "reason": "knockout"}
        turn = 1 - turn
    return {"winner": None, "reason": "time"}


# You should not need to change anything below. Use print(..., file=sys.stderr) for your own messages.
def tell(message):
    print(json.dumps(message), flush=True)


def ask(turn, see, actions):
    tell({"turn": turn, "see": see, "actions": actions})
    return actions[json.loads(sys.stdin.readline())["pick"]]


data = None
for line in sys.stdin:
    match = json.loads(line)
    data = match.get("data", data)  # comes with the first match, and again when a number changed
    tell(play(data, match["loadouts"], random.Random(match["seed"]), ask))
