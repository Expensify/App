/**
 * Shared helpers for Expensify Card settlement stream availability across accounting integrations.
 */
import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

/**
 * Returns whether the workspace has a US Expensify Card program set up for USD settlement syncing.
 * Checks only US, CURRENT, and legacy root settings so UK/EU-only workspaces do not see the US section.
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

/**
 * Returns whether a workspace can set up a UK/EU settlement stream for the given currency. A stream that is on is
 * always available so an admin can still turn it off after Expensify Cards are disabled or the program stops settling
 * in its currency.
 */
function isUKEUExpensifyCardSettlementStreamAvailable(
    areExpensifyCardsEnabled: boolean | undefined,
    allCardSettings: OnyxCollection<ExpensifyCardSettings>,
    isStreamEnabled: boolean | undefined,
    currency: string,
): boolean {
    if (isStreamEnabled) {
        return true;
    }

    if (!areExpensifyCardsEnabled) {
        return false;
    }

    return Object.values(allCardSettings ?? {}).some((cardSettings) => {
        // The UK/EU program is read on its own, because settings at the root of the feed belong to the US program
        const ukEuCardSettings = cardSettings?.[CONST.COUNTRY.GB];
        if (!ukEuCardSettings?.paymentBankAccountID) {
            return false;
        }

        // Older UK/EU feeds have no currency saved. Both streams are offered then, and the admin sets up the one that applies.
        return !ukEuCardSettings.currency || ukEuCardSettings.currency.toUpperCase() === currency;
    });
}

export {hasUSExpensifyCardProgram, isUKEUExpensifyCardSettlementStreamAvailable};
