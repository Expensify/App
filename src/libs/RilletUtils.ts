/**
 * Helpers for the UK/EU Expensify Card settlement streams of the Rillet connection.
 */
import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';
import type {
    RilletBankAccount,
    RilletConnectionData,
    RilletSettlementStream,
    RilletSettlementStreamCurrency,
    RilletSettlementStreamKey,
    RilletSettlementStreamOfflineFeedbackKey,
} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import {hasUSExpensifyCardProgram, isUKEUExpensifyCardSettlementStreamAvailable} from './AccountingSettlementStreamUtils';

function isRilletSettlementStreamCurrency(currency: string | undefined): currency is RilletSettlementStreamCurrency {
    return currency === CONST.CURRENCY.GBP || currency === CONST.CURRENCY.EUR;
}

function getRilletSettlementStreamKey(currency: RilletSettlementStreamCurrency): RilletSettlementStreamKey {
    return CONST.RILLET_SETTLEMENT_STREAM[currency];
}

/**
 * Returns the key that one setting of a settlement stream uses in the connection's pendingFields and errorFields.
 */
function getRilletSettlementStreamFeedbackKey(streamKey: RilletSettlementStreamKey, settingName: keyof RilletSettlementStream): RilletSettlementStreamOfflineFeedbackKey {
    return `${CONST.RILLET_CONFIG.SETTLEMENT_STREAM_PREFIX}${streamKey}_${settingName}`;
}

/**
 * Returns whether the workspace has a US Expensify Card program set up for USD settlement syncing.
 * Checks only US, CURRENT, and legacy root settings so UK/EU-only workspaces do not see the US section.
 */
function hasRilletUSExpensifyCardProgram(areExpensifyCardsEnabled: boolean | undefined, allCardSettings: OnyxCollection<ExpensifyCardSettings>): boolean {
    return hasUSExpensifyCardProgram(areExpensifyCardsEnabled, allCardSettings);
}

/**
 * Returns whether a workspace can set up the settlement stream of a currency. A stream that is on is always available,
 * so an admin can still turn it off after Expensify Cards are disabled or the card program stops settling in its currency.
 */
function isRilletSettlementStreamAvailable(
    areExpensifyCardsEnabled: boolean | undefined,
    allCardSettings: OnyxCollection<ExpensifyCardSettings>,
    stream: RilletSettlementStream | undefined,
    currency: RilletSettlementStreamCurrency,
): boolean {
    return isUKEUExpensifyCardSettlementStreamAvailable(areExpensifyCardsEnabled, allCardSettings, stream?.enabled, currency);
}

/**
 * Formats a Rillet bank account for display, omitting the account code prefix when Rillet does not return one.
 */
function formatRilletBankAccountLabel(bankAccount: RilletBankAccount): string {
    return [bankAccount.accountCode, bankAccount.name].filter(Boolean).join(' ');
}

/**
 * Returns the active Rillet bank accounts kept in the stream's currency. The backend rejects any other account,
 * because a settlement is booked at face value in its own currency without conversion.
 */
function getRilletSettlementStreamBankAccountOptions(currency: RilletSettlementStreamCurrency, data: RilletConnectionData | undefined): RilletBankAccount[] {
    return (data?.bankAccounts ?? []).filter((bankAccount) => bankAccount.status.toUpperCase() === CONST.RILLET_ACCOUNT_STATUS.ACTIVE && bankAccount.currency?.toUpperCase() === currency);
}

export {
    formatRilletBankAccountLabel,
    getRilletSettlementStreamBankAccountOptions,
    getRilletSettlementStreamFeedbackKey,
    getRilletSettlementStreamKey,
    hasRilletUSExpensifyCardProgram,
    isRilletSettlementStreamAvailable,
    isRilletSettlementStreamCurrency,
};
