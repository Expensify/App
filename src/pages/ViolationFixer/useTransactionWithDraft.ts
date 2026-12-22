/**
 * The card's expense with a draft's edits applied, so the card shows the merchant, amount, date and category Next will
 * save. A picked distance rate goes first, since it sets the amount and currency the other edits start from.
 */
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import usePersonalPolicy from '@hooks/usePersonalPolicy';

import {getDistanceRateTransactionChanges} from '@libs/actions/IOU/UpdateMoneyRequest';
import {isExpenseReport} from '@libs/ReportUtils';
import {getUpdatedTransaction} from '@libs/TransactionUtils';

import type {Transaction} from '@src/types/onyx';
import type {TransactionChanges} from '@src/types/onyx/Transaction';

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

    const applyChanges = (base: Transaction, transactionChanges: TransactionChanges) =>
        getUpdatedTransaction({
            translate,
            transaction: base,
            transactionChanges,
            isFromExpenseReport: isExpenseReport(expenseReport),
            policy,
            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
            getCurrencySymbol,
            getCurrencyDecimals,
        });

    const transactionWithRate = draft.customUnitRateID ? applyChanges(transaction, getDistanceRateTransactionChanges({transaction, rateID: draft.customUnitRateID, policy})) : transaction;
    const fieldChanges = getTransactionChanges(draft, transactionWithRate);
    return Object.keys(fieldChanges).length > 0 ? applyChanges(transactionWithRate, fieldChanges) : transactionWithRate;
}

export default useTransactionWithDraft;
