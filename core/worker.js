const { parentPort, workerData } = require('worker_threads');
const { closeAll } = require('./program');
try { parentPort.postMessage(require('./jobs')[workerData.job](workerData)); } finally { closeAll(); }
