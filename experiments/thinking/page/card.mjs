/* What to do when Windows takes the graphics card away for a moment. It does that when one piece of work takes too long or the
   card's memory is full. The browser then often can't open the card again until the page is loaded afresh. */
const gone = new Set();
if (globalThis.GPUAdapter) {
  const open = GPUAdapter.prototype.requestDevice;
  GPUAdapter.prototype.requestDevice = async function (...what) {
    const device = await open.apply(this, what);
    device.lost.then(i => i.reason !== 'destroyed' && gone.forEach(tell => tell(new Error(`The graphics card was reset while it worked. ${i.message}`))));
    return device;
  };
}
/* Does the work, and gives up as soon as the card is lost: the libraries may otherwise wait for ever. */
export function watched(work) {
  let tell;
  const lost = new Promise((_, no) => gone.add((tell = no)));
  return Promise.race([work(), lost]).finally(() => gone.delete(tell));
}
export const wasReset = e => /graphics card was reset|device (was |is )?lost|DeviceLost|DEVICE_REMOVED|DEVICE_HUNG|DEVICE_RESET/i.test(String(e?.message ?? e));
/* The card itself can't be opened, so no LLM is to blame. */
export const noCard = e => /requestDevice|requestAdapter|no graphics chip/i.test(String(e?.message ?? e));
