import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {TransactionWithOptionalSearchFields} from '@components/TransactionItemRow/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {Card, Policy, PolicyTagLists, Report, TransactionViolation} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {getCategoryForDisplay} from './CategoryUtils';
import DateUtils from './DateUtils';
import Parser from './Parser';
import {getTransactionDisplayAmountText, isSettled} from './ReportUtils';
import {getCreated, getExpenseTypeDisplayTranslationKey, getTransactionAccessibilityName, isScanning} from './TransactionUtils';
import ViolationsUtils from './Violations/ViolationsUtils';

type TransactionRowAccessibilityLabelDeps = {
    translate: LocaleContextProps['translate'];
    dateFnsLocale: LocaleContextProps['dateFnsLocale'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    violations?: TransactionViolation[];
    policyTagLists?: PolicyTagLists;
};

/** Joins the merchant or description, amount, date, category, expense type and red error text the narrow row shows, skipping the ones it doesn't show */
function getTransactionRowAccessibilityLabel(
    transaction: TransactionWithOptionalSearchFields,
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    card: OnyxEntry<Card>,
    {translate, dateFnsLocale, convertToDisplayString, violations, policyTagLists}: TransactionRowAccessibilityLabelDeps,
): string {
    // While a receipt scans the merchant says "Scanning...", so the narrow row hides the amount and type that would only repeat it
    const isTransactionScanning = isScanning(transaction);
    // The row's name replaces what screen readers would read inside it, so the error and violation text under the row has to be part of it.
    // Same messages as the row's own error text, which shows no violations once the report is paid.
    const errorText = Parser.htmlToText(
        ViolationsUtils.getRBRMessages({
            transaction,
            transactionViolations: isSettled(report) ? [] : (violations ?? []),
            translate,
            dateFnsLocale,
            convertToDisplayString,
            tags: policyTagLists,
        }),
    );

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
