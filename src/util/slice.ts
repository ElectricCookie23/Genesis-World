/** Carry on with a long job (a generator that yields between its parts) for about `ms`, so that it never holds up a frame. True when it is finished. */
export function carryOn(job: Iterator<unknown>, ms: number): boolean {
  const end = performance.now() + ms;
  while (!job.next().done) if (performance.now() >= end) return false;
  return true;
}
