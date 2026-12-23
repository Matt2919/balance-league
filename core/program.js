// Runs a game written in any language. The league and the program swap lines of JSON over stdin and stdout.
// The rest of the league expects an answer at once, so a helper thread (this same file) talks to the program
// while this one waits.
const path = require('path');
const { spawn } = require('child_process');
const { Worker, MessageChannel, receiveMessageOnPort, workerData } = require('worker_threads');
const running = new Set();

if (workerData && workerData.program) {
  const { command, dir, port, flags } = workerData.program;
  let errors = '', rest = '';
  const tell = (m) => { port.postMessage(m); Atomics.add(flags, 0, 1); Atomics.notify(flags, 0); };
  const child = spawn(command[0], command.slice(1), { cwd: dir, stdio: 'pipe' });
  Atomics.store(flags, 1, child.pid || 0);
  child.stdin.on('error', () => {});
  child.stderr.on('data', (d) => { errors = (errors + d).slice(-1500); });
  child.stdout.setEncoding('utf8').on('data', (d) => { const lines = (rest + d).split('\n'); rest = lines.pop(); lines.filter((l) => l.trim()).forEach((line) => tell({ line })); });
  child.on('error', (e) => tell({ error: `could not start: ${e.message}` }));
  child.on('close', (code) => { Atomics.store(flags, 1, 0); tell({ error: `stopped (exit code ${code}).\n${errors}` }); });
  port.on('message', (line) => child.stdin.write(line + '\n'));
}

function open(command, dir, wait = 60) {
  const { port1, port2 } = new MessageChannel(), flags = new Int32Array(new SharedArrayBuffer(8)), label = command.join(' ');
  const helper = new Worker(__filename, { workerData: { program: { command, dir, port: port2, flags } }, transferList: [port2] });
  helper.unref();
  running.add(flags);
  const ask = (message) => {
    port1.postMessage(JSON.stringify(message));
    const until = Date.now() + wait * 1000;
    let got;
    for (;;) {
      const seen = Atomics.load(flags, 0);
      if ((got = receiveMessageOnPort(port1))) break;
      if (Date.now() > until || Atomics.wait(flags, 0, seen, until - Date.now()) === 'timed-out') throw new Error(`"${label}" did not answer within ${wait} seconds. Does it flush its output after every line? If it is only slow, set "wait" in game.json.`);
    }
    const { line, error } = got.message;
    if (error) throw new Error(`"${label}" ${error}`);
    try { return JSON.parse(line); } catch { throw new Error(`"${label}" printed something that is not JSON: ${line.slice(0, 200)}\nPrint your own messages to stderr.`); }
  };
  ask.close = () => stop(flags);
  return ask;
}
function stop(flags) {
  const pid = Atomics.load(flags, 1);
  running.delete(flags);
  if (pid) try { process.kill(pid); } catch { /* already gone */ }
}
const closeAll = () => running.forEach(stop);

// game.json -> the same functions a JS adapter exports. The state is simply the program's last answer.
function connect(own, dir) {
  let ask, sent, busy = false;
  const show = (m) => JSON.stringify(m).slice(0, 200);
  const begin = ({ loadouts, seed, scene, skill }) => {
    if (busy) { ask.close(); ask = sent = undefined; } // the last match was left unfinished, so start the program again
    ask = ask || open(own.run, dir, own.wait);
    const now = JSON.stringify([own.data, own.rules]), changed = now !== sent;
    sent = now;
    return ask({ loadouts, seed, scene, ...(skill && { skill }), ...(changed && { data: own.data, rules: own.rules }) }); // first match, or after a patch
  };
  if (!own.learns) return {
    play(match) {
      const end = begin(match);
      if (!end || end.winner === undefined) throw new Error(`The program should play the whole match and answer {"winner": 0, 1 or null}, but it said ${show(end)}\nIf the league should make the decisions, put "learns": true in game.json.`);
      return { reason: 'finished', length: 0, ...end };
    },
  };
  const valid = (m) => {
    busy = !m || m.winner === undefined;
    if (!busy) return m;
    if (!m || ![0, 1].includes(m.turn) || !Array.isArray(m.actions) || !m.actions.length || m.see === undefined) throw new Error(`Expected {"turn": 0 or 1, "see": ..., "actions": [...]} or {"winner": 0, 1 or null}, but the program said ${show(m)}`);
    return m;
  };
  return {
    start: ({ loadouts, rng, scene }) => ({ now: valid(begin({ loadouts, seed: Math.floor(rng() * 2 ** 31), scene })) }),
    turn: (state) => state.now.turn,
    actions: (state) => state.now.actions.map((_, i) => i),
    act: (state, i) => { state.now = valid(ask({ pick: i })); },
    result: (state) => (state.now.winner === undefined ? null : state.now),
    observe: (state) => state.now.see,
    describe: (state, i) => state.now.actions[i],
    hard: (state, i) => state.now.actions[i].hard || 0,
  };
}
module.exports = { connect, closeAll };
