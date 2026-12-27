// Runs a list of jobs on every core. A job file exports default job => result.
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
export const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
export const margin = a => { const m = mean(a); return 1.96 * Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1) / a.length); };
export function pool(file, jobs) {
  const out = Array(jobs.length); let next = 0;
  return Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, () => new Promise((ok, no) => {
    const w = new Worker(new URL('worker.mjs', import.meta.url), { workerData: file }); let at;
    const go = () => { if (next >= jobs.length) { w.terminate(); return ok(); } at = next++; w.postMessage(jobs[at]); };
    w.on('message', r => { out[at] = r; go(); }); w.on('error', no); go();
  }))).then(() => out);
}
