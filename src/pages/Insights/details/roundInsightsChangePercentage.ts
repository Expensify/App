/** From this size up, a change shows as a whole number. */
const WHOLE_NUMBER_MIN_PERCENT = 100;

/** Rounds a change from an average as it's shown: to one decimal, or to a whole number from 100% up. */
function roundInsightsChangePercentage(percentage: number): number {
    return Number(percentage.toFixed(Math.abs(percentage) >= WHOLE_NUMBER_MIN_PERCENT ? 0 : 1));
}

export default roundInsightsChangePercentage;
