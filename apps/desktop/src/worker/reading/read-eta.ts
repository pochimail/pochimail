/** Shorter than this, the pace is the noise of one page. */
const SHORTEST_MS = 30_000;

interface Sample {
  readonly at: number;
  readonly processed: number;
}

interface Run {
  readonly jobId: string;
  readonly expected: number;
  since?: Sample | undefined;
}

/** What is left of a read whose size was counted, from the pace it is going at. */
export class ReadEta {
  private readonly runs = new Map<string, Run>();

  expect(accountId: string, jobId: string, expected: number | null): void {
    if (expected === null) this.runs.delete(accountId);
    else this.runs.set(accountId, { jobId, expected });
  }

  /** Null whenever it cannot be measured: another job, a pause, or too little seen yet. */
  minutesLeft(
    accountId: string,
    job:
      | { readonly jobId: string; readonly status: string; readonly processed: number }
      | undefined,
    now: number,
  ): number | null {
    const run = this.runs.get(accountId);
    if (run === undefined) return null;
    if (job?.jobId !== run.jobId || job.status !== "running") {
      run.since = undefined;
      return null;
    }
    run.since ??= { at: now, processed: job.processed };
    const elapsed = now - run.since.at;
    const read = job.processed - run.since.processed;
    const left = run.expected - job.processed;
    if (elapsed < SHORTEST_MS || read <= 0 || left <= 0) return null;
    return Math.ceil((left * elapsed) / read / 60_000);
  }
}
