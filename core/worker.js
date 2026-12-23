const { parentPort, workerData } = require('worker_threads');
parentPort.postMessage(require('./jobs')[workerData.job](workerData));
