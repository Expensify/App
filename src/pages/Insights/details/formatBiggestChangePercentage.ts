/** Formats how much an item's spend in the period moved from its own average, as a percentage. */
import {format} from '@libs/NumberFormatUtils';

import CONST from '@src/CONST';
import type Locale from '@src/types/onyx/Locale';

/** From this size up, a change shows as a whole number. */
const WHOLE_NUMBER_MIN_PERCENT = 100;

/** Shown for a drop between -99.95% and -100%, which would otherwise round to -100% */
const LARGEST_PARTIAL_DROP_PERCENT = -99.9;

/** Shown for a drop between -100% and -100.5%, which would otherwise round to -100% */
const SMALLEST_DROP_BELOW_NO_SPEND_PERCENT = -101;

/** Moves a change that only rounds to -100% to the next value shown, since against a positive average -100% means the period has no spend */
function getShownPercent(percent: number, roundedPercent: number, total: number, average: number): number {
    if (roundedPercent !== -100 || average < 0 || total === 0) {
        return roundedPercent;
    }
    return percent > -100 ? LARGEST_PARTIAL_DROP_PERCENT : SMALLEST_DROP_BELOW_NO_SPEND_PERCENT;
}

/** Returns the change as a signed percentage, or nothing when it's too large to be useful, which includes every change from a $0 average. */
function formatBiggestChangePercentage(total: number, average: number, locale: Locale | undefined): string | undefined {
    if (average === 0) {
        return undefined;
    }
    const percent = ((total - average) / Math.abs(average)) * 100;
    const fractionDigits = Math.abs(percent) >= WHOLE_NUMBER_MIN_PERCENT ? 0 : 1;
    const roundedPercent = Number(percent.toFixed(fractionDigits));
    if (Math.abs(roundedPercent) >= CONST.INSIGHTS.BIGGEST_CHANGE_MAX_SHOWN_PERCENT) {
        return undefined;
    }
    const shownPercent = getShownPercent(percent, roundedPercent, total, average);
    return format(locale, shownPercent / 100, {style: 'percent', maximumFractionDigits: fractionDigits, signDisplay: 'exceptZero'});
}

export default formatBiggestChangePercentage;
