/**
 * Glucose distribution helpers
 *
 * GlucoseDistribution holds numbers of readings, while every clinical threshold
 * is a share of readings: convert before comparing.
 */

import type { GlucoseDistribution } from '../types/api.js';

/** Recommended maximum share of readings below 70 mg/dL */
export const MAX_BELOW_RANGE_PERCENT = 4;

/**
 * Converts reading counts to percentages of all readings (all 0 without readings)
 */
export function toDistributionPercentages(distribution: GlucoseDistribution): GlucoseDistribution {
  const { hypo, low, normal, high, hyper } = distribution;
  const total = hypo + low + normal + high + hyper;
  const percent = (count: number): number => (total > 0 ? (count / total) * 100 : 0);

  return {
    hypo: percent(hypo),
    low: percent(low),
    normal: percent(normal),
    high: percent(high),
    hyper: percent(hyper)
  };
}
