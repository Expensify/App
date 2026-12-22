/**
 * The date field on a violation fixer card. For a date that differs from the scanned receipt it also offers the
 * scanned date in one tap.
 */
import DatePicker from '@components/DatePicker';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import DateUtils from '@libs/DateUtils';
import {getCreated, getFormattedCreated} from '@libs/TransactionUtils';

import CONST from '@src/CONST';

import React from 'react';

import type ViolationFixProps from './types';

import UseScannedValueButton from './UseScannedValueButton';
import useViolationMessages from './useViolationMessages';

const DATE_INPUT_ID = 'violationFixerDate';

function DateFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate, dateFnsLocale} = useLocalize();
    const {isInNarrowPaneModal} = useResponsiveLayout();
    const messages = useViolationMessages(fix.violations, data);
    const date = draft.created ?? getFormattedCreated(data.transaction);
    // One field serves both a date the policy refuses and one that differs from the scan, so the scanned date shows for
    // its own violation. The receipt's date stays in `created`, while the user's edit is in `modifiedCreated`. `created`
    // can carry a time.
    const hasScannedDate = fix.violations.some((violation) => violation.name === CONST.VIOLATIONS.MODIFIED_DATE);
    const scannedDate = hasScannedDate && data.transaction?.created ? DateUtils.formatMachineDateWithUTCTimeZone(data.transaction.created) : undefined;

    return (
        <ExpenseFieldContainer>
            <DatePicker
                inputID={DATE_INPUT_ID}
                value={date}
                label={translate('common.date')}
                maxDate={CONST.CALENDAR_PICKER.MAX_DATE}
                // As on the expense's date field, the date already stored leaves nothing to save. A SmartScan date can
                // carry a time, so picking the day shown still saves the date without it.
                onInputChange={(created) => onDraftChange({created: !created || created === getCreated(data.transaction) ? undefined : created})}
                errorText={draft.created === undefined ? messages.join('\n') : undefined}
                errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                shouldDeferShowUntilPositioned
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.DATE_FIELD}
                // An expense always has a date, so there is nothing to clear.
                shouldHideClearButton
                shouldEnableMonthYearBackdropInNarrowPane={isInNarrowPaneModal}
            />
            {!!scannedDate && draft.created !== scannedDate && (
                <UseScannedValueButton
                    value={DateUtils.formatWithUTCTimeZone(scannedDate, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, dateFnsLocale)}
                    onPress={() => onDraftChange({created: scannedDate})}
                />
            )}
        </ExpenseFieldContainer>
    );
}

export default DateFix;
