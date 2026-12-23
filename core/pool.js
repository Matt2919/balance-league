// Spreads a job from jobs.js over the CPU cores, leaving one free. Each worker does share `part` of `of`.
const os = require('os');
const path = require('path');
const { Worker } = require('worker_threads');

function run(job, args) {
  const of = Math.max(1, Math.min(args.copies || Infinity, args.most || Infinity, os.cpus().length - 1));
  return Promise.all(Array.from({ length: of }, (_, part) => new Promise((resolve, reject) => {
    const w = new Worker(path.join(__dirname, 'worker.js'), { workerData: { job, part, of, args } });
    w.once('message', resolve);
    w.once('error', reject);
    w.once('exit', (code) => { if (code) reject(new Error(`worker ${part} exited with ${code}`)); });
  })));
}
module.exports = { run };
