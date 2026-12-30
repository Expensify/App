import {getCardsWithErrors, hasBankOrFundError, hasRelevantCardError} from '@libs/actions/PaymentMethods';

import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, CardList, FundList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

/**
 * Whether a bank account, fund or card in the wallet has an error the user should fix.
 * Card errors on a workspace card only count when the user is a member of that workspace.
 */
function useHasPaymentMethodError(bankAccountList: OnyxEntry<BankAccountList>, fundList: OnyxEntry<FundList>, cardList: OnyxEntry<CardList>, currentUserLogin: string | undefined): boolean {
    const cardsWithErrors = getCardsWithErrors(cardList);

    // The policies only decide whether a workspace card's error is the user's, so the selector reads them only while a card has an error.
    // It returns a boolean, so a write to a policy field the check doesn't read doesn't render the caller.
    const [hasCardError] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => cardsWithErrors.length > 0 && hasRelevantCardError(cardsWithErrors, policies, currentUserLogin),
    });

    return hasBankOrFundError(bankAccountList, fundList) || !!hasCardError;
}

export default useHasPaymentMethodError;
