/**
 * Shared helpers for Expensify Card settlement stream availability across accounting integrations.
 */
import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

/**
 * Returns whether the workspace has a US Expensify Card program set up for USD settlement syncing.
 * Checks US, CURRENT, and legacy root settings only.
 */
function hasUSExpensifyCardProgram(areExpensifyCardsEnabled: boolean | undefined, allCardSettings: OnyxCollection<ExpensifyCardSettings>): boolean {
    if (!areExpensifyCardsEnabled) {
        return false;
    }

    return Object.values(allCardSettings ?? {}).some(
        (cardSettings) =>
            !!(
                cardSettings?.[CONST.COUNTRY.US]?.paymentBankAccountID ||
                cardSettings?.[CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT]?.paymentBankAccountID ||
                cardSettings?.paymentBankAccountID
            ),
    );
}

function hasUKEUExpensifyCardProgram(cardSettings: OnyxEntry<ExpensifyCardSettings>, currency: string): boolean {
    // The UK/EU program is read on its own, because settings at the root of the feed belong to the US program
    const ukEuCardSettings = cardSettings?.[CONST.COUNTRY.GB];
    if (!ukEuCardSettings?.paymentBankAccountID) {
        return false;
    }

    // Older UK/EU feeds have no currency saved. Both streams are offered then, and the admin sets up the one that applies.
    return !ukEuCardSettings.currency || ukEuCardSettings.currency.toUpperCase() === currency;
}

export {hasUSExpensifyCardProgram, hasUKEUExpensifyCardProgram};
