/**
 * Names an expense row for screen readers from the values the narrow row shows: merchant or description, amount, date, category,
 * expense type and the red error text. The wide row uses the same name, so a row reads the same at every width.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {TransactionWithOptionalSearchFields} from '@components/TransactionItemRow/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {Card, Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {getCategoryForDisplay} from './CategoryUtils';
import DateUtils from './DateUtils';
import Parser from './Parser';
import {getTransactionDisplayAmountText} from './ReportUtils';
import {getCreated, getExpenseTypeDisplayTranslationKey, getTransactionAccessibilityName, isScanning} from './TransactionUtils';

type TransactionRowAccessibilityLabelDeps = {
    translate: LocaleContextProps['translate'];
    dateFnsLocale: LocaleContextProps['dateFnsLocale'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];

    /** The red error and violation text the row shows under it, as HTML */
    errorHTML?: string;
};

function getTransactionRowAccessibilityLabel(
    transaction: TransactionWithOptionalSearchFields,
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    card: OnyxEntry<Card>,
    {translate, dateFnsLocale, convertToDisplayString, errorHTML}: TransactionRowAccessibilityLabelDeps,
): string {
    // While a receipt scans the merchant says "Scanning...", so the narrow row hides the amount and type that would only repeat it
    const isTransactionScanning = isScanning(transaction);
    // The row's name replaces what screen readers would read inside it, so the error and violation text under the row has to be part of it
    const errorText = errorHTML ? Parser.htmlToText(errorHTML) : '';

    return [
        getTransactionAccessibilityName(transaction, translate),
        isTransactionScanning ? '' : getTransactionDisplayAmountText(transaction, report, policy, translate, convertToDisplayString),
        DateUtils.formatToMonthDayWithOptionalYearInUTC(getCreated(transaction), dateFnsLocale),
        getCategoryForDisplay(transaction.category),
        isTransactionScanning ? '' : translate(getExpenseTypeDisplayTranslationKey(transaction, card)),
        errorText,
    ]
        .filter(Boolean)
        .join(', ');
}

export default getTransactionRowAccessibilityLabel;
