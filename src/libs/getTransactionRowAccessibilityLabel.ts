/**
 * Builds the screen reader name of an expense row in a report. Screen readers read the row as one element named by this
 * label instead of by its content, so it carries the values the narrow row shows, in the order and format it shows them.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {TransactionWithOptionalSearchFields} from '@components/TransactionItemRow/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {Card, Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {getCategoryForDisplay} from './CategoryUtils';
import DateUtils from './DateUtils';
import {getTransactionDisplayAmountText} from './ReportUtils';
import {getCreated, getExpenseTypeDisplayTranslationKey, getTransactionAccessibilityName, isScanning} from './TransactionUtils';

type TransactionRowAccessibilityLabelDeps = {
    translate: LocaleContextProps['translate'];
    dateFnsLocale: LocaleContextProps['dateFnsLocale'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

/** Joins the merchant or description, amount, date, category and expense type the narrow row shows, skipping the ones it doesn't show */
function getTransactionRowAccessibilityLabel(
    transaction: TransactionWithOptionalSearchFields,
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    card: OnyxEntry<Card>,
    {translate, dateFnsLocale, convertToDisplayString}: TransactionRowAccessibilityLabelDeps,
): string {
    // While a receipt scans the merchant says "Scanning...", so the narrow row hides the amount and type that would only repeat it
    const isTransactionScanning = isScanning(transaction);

    return [
        getTransactionAccessibilityName(transaction, translate),
        isTransactionScanning ? '' : getTransactionDisplayAmountText(transaction, report, policy, translate, convertToDisplayString),
        DateUtils.formatToMonthDayWithOptionalYearInUTC(getCreated(transaction), dateFnsLocale),
        getCategoryForDisplay(transaction.category),
        isTransactionScanning ? '' : translate(getExpenseTypeDisplayTranslationKey(transaction, card)),
    ]
        .filter(Boolean)
        .join(', ');
}

export default getTransactionRowAccessibilityLabel;
