import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';

import {adjustRemainingSplitShares} from '@libs/actions/IOU/Split';

import type {TranslationPaths} from '@src/languages/types';
import type {Transaction} from '@src/types/onyx';
import type {SplitShares} from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect} from 'react';

type SplitBillControllerProps = {
    /** Transaction being confirmed */
    transaction: OnyxEntry<Transaction>;

    /** Whether the expense is a split */
    isTypeSplit: boolean;

    /** True on completed split details, where the transaction is the saved expense, so its shares must never be written to a draft */
    isReadOnly: boolean;

    /** Amount of the expense */
    iouAmount: number;

    /** Currency of the expense */
    iouCurrencyCode: string;

    /** Account ID of the current user, the split bill creator */
    currentUserAccountID: number;

    /** Whether the confirmation screen is focused */
    isFocused: boolean;

    /** Raises a form error */
    setFormError: (value: TranslationPaths | '') => void;
};

/**
 * Side-effect-only component that validates split share amounts
 * and adjusts remaining split shares when the transaction changes.
 *
 * Mounted only by the variants whose expense type can be split.
 */
function SplitBillController({transaction, isTypeSplit, isReadOnly, iouAmount, iouCurrencyCode, currentUserAccountID, isFocused, setFormError: onFormError}: SplitBillControllerProps) {
    const {translate} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();

    useEffect(() => {
        if (!isTypeSplit || !transaction?.splitShares || !isFocused) {
            return;
        }

        const splitSharesMap: SplitShares = transaction.splitShares;
        const shares: number[] = Object.values(splitSharesMap).map((splitShare) => splitShare?.amount ?? 0);
        const sumOfShares = shares?.reduce((prev, current): number => prev + current, 0);
        if (sumOfShares !== iouAmount) {
            onFormError('iou.error.invalidSplit');
            return;
        }

        const participantsWithAmount = Object.keys(transaction?.splitShares ?? {})
            .filter((accountID: string): boolean => (transaction?.splitShares?.[Number(accountID)]?.amount ?? 0) > 0)
            .map((accountID) => Number(accountID));

        // A split must have at least two participants with amounts bigger than 0
        if (participantsWithAmount.length === 1) {
            onFormError('iou.error.invalidSplitParticipants');
            return;
        }

        // Amounts should be bigger than 0 for the split bill creator (yourself)
        if (transaction?.splitShares[currentUserAccountID] && (transaction.splitShares[currentUserAccountID]?.amount ?? 0) === 0) {
            onFormError('iou.error.invalidSplitYourself');
            return;
        }

        onFormError('');
    }, [isFocused, transaction, isTypeSplit, transaction?.splitShares, currentUserAccountID, iouAmount, iouCurrencyCode, onFormError, translate]);

    useEffect(() => {
        if (isReadOnly || !isTypeSplit || !transaction?.splitShares) {
            return;
        }
        adjustRemainingSplitShares(transaction, getCurrencyDecimals);
    }, [isReadOnly, isTypeSplit, transaction, getCurrencyDecimals]);

    return null;
}

SplitBillController.displayName = 'SplitBillController';

export default SplitBillController;
export type {SplitBillControllerProps};
