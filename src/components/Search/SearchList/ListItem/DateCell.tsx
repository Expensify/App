import TextWithTooltip from '@components/TextWithTooltip';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';

import React from 'react';

type DateCellProps = {
    date: string;
    showTooltip: boolean;
    isLargeScreenWidth: boolean;
    suffixText?: string;

    /**
     * When true, `date` is a full UTC datetime representing a real instant (e.g. submitted/approved/exported) and is rendered
     * in the user's selected timezone, so the day shown matches report history. When false (default), `date` is treated as a
     * calendar value (e.g. transaction date/posted) and rendered with UTC formatting so the displayed day never shifts.
     */
    shouldUseLocalTimeZone?: boolean;
};

function DateCell({date, showTooltip, isLargeScreenWidth, suffixText, shouldUseLocalTimeZone = false}: DateCellProps) {
    const styles = useThemeStyles();
    const {getLocalDateFromDatetime, dateFnsLocale} = useLocalize();

    let formattedDate: string;
    if (shouldUseLocalTimeZone && date) {
        formattedDate = DateUtils.formatLocalDateToMonthDayWithOptionalYear(getLocalDateFromDatetime(date), getLocalDateFromDatetime().getFullYear(), dateFnsLocale);
    } else {
        formattedDate = DateUtils.formatToMonthDayWithOptionalYearInUTC(date, dateFnsLocale);
    }
    const displayText = suffixText ? `${formattedDate} • ${suffixText}` : formattedDate;

    return (
        <TextWithTooltip
            text={displayText}
            shouldShowTooltip={showTooltip}
            style={[styles.lineHeightLarge, styles.pre, styles.justifyContentCenter, isLargeScreenWidth ? undefined : styles.mutedNormalTextLabel, !!suffixText && styles.flexShrink1]}
            isSelectable
        />
    );
}

export default DateCell;
export type {DateCellProps};
