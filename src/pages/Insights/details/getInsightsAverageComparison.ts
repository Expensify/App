/** Decides how the Summary's change chip compares the summarized period to the item's own average. */
import CONST from '@src/CONST';
import type {InsightsDetailsSummary} from '@src/types/onyx';

/** Complete periods of history the comparison needs before the summarized one */
const MIN_AVERAGE_PERIOD_COUNT = 3;

/** Keeps small, normal swings from reading as above or below average */
const IN_LINE_MAX_PERCENT = 5;

/** From this size up, a change shows as a whole number, like Biggest changes */
const WHOLE_NUMBER_MIN_PERCENT = 100;

const INSIGHTS_AVERAGE_COMPARISON = {
    NOT_ENOUGH_HISTORY: 'notEnoughHistory',
    ZERO_AVERAGE: 'zeroAverage',
    NEGATIVE_AVERAGE: 'negativeAverage',
    IN_LINE: 'inLine',
    ABOVE: 'above',
    FAR_ABOVE: 'farAbove',
    BELOW: 'below',
    FAR_BELOW: 'farBelow',
} as const;

type InsightsAverageComparison =
    | {
          type:
              | typeof INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY
              | typeof INSIGHTS_AVERAGE_COMPARISON.ZERO_AVERAGE
              | typeof INSIGHTS_AVERAGE_COMPARISON.NEGATIVE_AVERAGE
              | typeof INSIGHTS_AVERAGE_COMPARISON.IN_LINE
              | typeof INSIGHTS_AVERAGE_COMPARISON.FAR_ABOVE
              | typeof INSIGHTS_AVERAGE_COMPARISON.FAR_BELOW;
      }
    | {
          type: typeof INSIGHTS_AVERAGE_COMPARISON.ABOVE | typeof INSIGHTS_AVERAGE_COMPARISON.BELOW;

          /** Difference relative to the average, as a percentage without its sign, rounded as it's shown */
          percentage: number;
      };

/** Returns how the period compares to the average, once there are enough complete periods behind it. */
function getInsightsAverageComparison({total, average, averagePeriodCount}: InsightsDetailsSummary): InsightsAverageComparison {
    if (average === null || averagePeriodCount < MIN_AVERAGE_PERIOD_COUNT) {
        return {type: INSIGHTS_AVERAGE_COMPARISON.NOT_ENOUGH_HISTORY};
    }
    if (average === 0) {
        return {type: INSIGHTS_AVERAGE_COMPARISON.ZERO_AVERAGE};
    }
    // A change from a negative average is confusing, so it isn't compared
    if (average < 0) {
        return {type: INSIGHTS_AVERAGE_COMPARISON.NEGATIVE_AVERAGE};
    }

    const difference = total - average;
    const exactPercentage = (Math.abs(difference) / average) * 100;
    // Rounded before the cutoffs so the chip never shows a value its type contradicts, like 5% above average
    const percentage = Number(exactPercentage.toFixed(exactPercentage >= WHOLE_NUMBER_MIN_PERCENT ? 0 : 1));
    if (percentage <= IN_LINE_MAX_PERCENT) {
        return {type: INSIGHTS_AVERAGE_COMPARISON.IN_LINE};
    }
    const isAbove = difference > 0;
    if (percentage >= CONST.INSIGHTS.MAX_SHOWN_CHANGE_PERCENT) {
        return {type: isAbove ? INSIGHTS_AVERAGE_COMPARISON.FAR_ABOVE : INSIGHTS_AVERAGE_COMPARISON.FAR_BELOW};
    }
    return {type: isAbove ? INSIGHTS_AVERAGE_COMPARISON.ABOVE : INSIGHTS_AVERAGE_COMPARISON.BELOW, percentage};
}

export {INSIGHTS_AVERAGE_COMPARISON};
export type {InsightsAverageComparison};
export default getInsightsAverageComparison;
