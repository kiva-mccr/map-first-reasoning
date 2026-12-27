import { parentPort, workerData } from 'node:worker_threads';
const run = (await import(workerData)).default;
parentPort.on('message', async job => parentPort.postMessage(await run(job)));
