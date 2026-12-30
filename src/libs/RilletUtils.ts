/**
 * Helpers for the UK/EU Expensify Card settlement streams of the Rillet connection.
 */
import CONST from '@src/CONST';
import type {
    RilletBankAccount,
    RilletConnectionData,
    RilletSettlementStream,
    RilletSettlementStreamCurrency,
    RilletSettlementStreamKey,
    RilletSettlementStreamOfflineFeedbackKey,
} from '@src/types/onyx/Policy';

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
    return (data?.bankAccounts ?? []).filter((bankAccount) => bankAccount.status.toUpperCase() === CONST.RILLET_ACCOUNT_STATUS.ACTIVE && bankAccount.currency.toUpperCase() === currency);
}

export {formatRilletBankAccountLabel, getRilletSettlementStreamBankAccountOptions, getRilletSettlementStreamFeedbackKey, getRilletSettlementStreamKey, isRilletSettlementStreamCurrency};
