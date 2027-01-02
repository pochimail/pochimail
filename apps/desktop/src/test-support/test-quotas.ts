/** Wider bursts than the providers': paced as they ask, a few hundred messages take a real minute. */
export const TEST_QUOTAS = {
  gmail: { capacity: 6_000, refillPerMinute: 6_000 },
  graph: { capacity: 1_000, refillPerMinute: 1_000, atOnce: 4 },
};
