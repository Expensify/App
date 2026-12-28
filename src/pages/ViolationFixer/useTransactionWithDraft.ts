/**
 * The card's expense with a draft's edits applied, so the card shows the merchant, amount, date and category Next will
 * save.
 */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import usePersonalPolicy from '@hooks/usePersonalPolicy';

import {isExpenseReport} from '@libs/ReportUtils';
import {getUpdatedTransaction} from '@libs/TransactionUtils';

import type {Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {ViolationFixerDraft} from './useSaveViolationFixerDraft';
import type {ViolationFixerCardData} from './useViolationFixerCardData';

import {getTransactionChanges} from './useSaveViolationFixerDraft';

function useTransactionWithDraft({transaction, expenseReport, policy}: ViolationFixerCardData, draft: ViolationFixerDraft): OnyxEntry<Transaction> {
    const {translate} = useLocalize();
    const {getCurrencySymbol, getCurrencyDecimals} = useCurrencyListActions();
    const personalPolicy = usePersonalPolicy();
    if (!transaction) {
        return transaction;
    }

    const transactionChanges = getTransactionChanges(draft);
    if (Object.keys(transactionChanges).length === 0) {
        return transaction;
    }

    return getUpdatedTransaction({
        translate,
        transaction,
        transactionChanges,
        isFromExpenseReport: isExpenseReport(expenseReport),
        policy,
        personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
        getCurrencySymbol,
        getCurrencyDecimals,
    });
}

export default useTransactionWithDraft;
