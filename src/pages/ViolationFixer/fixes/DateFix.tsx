/**
 * The date field on a violation fixer card. For a date that differs from the scanned receipt it also offers the
 * scanned date in one tap.
 */
import DatePicker from '@components/DatePicker';
import ExpenseFieldContainer from '@components/MoneyRequestConfirmationList/sections/ExpenseFieldContainer';

import useLocalize from '@hooks/useLocalize';

import DateUtils from '@libs/DateUtils';
import {getFormattedCreated} from '@libs/TransactionUtils';

import {VIOLATION_FIX_TYPE} from '@pages/ViolationFixer/getViolationFixes';

import CONST from '@src/CONST';

import React from 'react';

import type ViolationFixProps from './types';

import UseScannedValueButton from './UseScannedValueButton';
import useViolationMessages from './useViolationMessages';

const DATE_INPUT_ID = 'violationFixerDate';

function DateFix({fix, data, draft, onDraftChange}: ViolationFixProps) {
    const {translate, dateFnsLocale} = useLocalize();
    const messages = useViolationMessages(fix.violations, data);
    const date = draft.created ?? getFormattedCreated(data.transaction);
    // The receipt's date stays in `created`, while the user's edit is in `modifiedCreated`. `created` can carry a time.
    const scannedDate = fix.type === VIOLATION_FIX_TYPE.SCANNED_DATE && data.transaction?.created ? DateUtils.formatMachineDateWithUTCTimeZone(data.transaction.created) : undefined;

    return (
        <ExpenseFieldContainer>
            <DatePicker
                inputID={DATE_INPUT_ID}
                value={date}
                label={translate('common.date')}
                maxDate={CONST.CALENDAR_PICKER.MAX_DATE}
                onInputChange={(created) => onDraftChange({created})}
                errorText={draft.created === undefined ? messages.join('\n') : undefined}
                errorSize={CONST.FORM_HELP_MESSAGE_SIZE.COMPACT}
                shouldDeferShowUntilPositioned
                sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.DATE_FIELD}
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
