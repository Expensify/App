/**
 * Helpers for the UK/EU Expensify Card settlement streams of the Campfire connection.
 */
import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';
import type {
    CampfireAccount,
    CampfireConnectionData,
    CampfireConnectionsConfig,
    CampfireSettlementStream,
    CampfireSettlementStreamAccountSetting,
    CampfireSettlementStreamCurrency,
    CampfireSettlementStreamKey,
    CampfireSettlementStreamOfflineFeedbackKey,
} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';

import {hasUSExpensifyCardProgram, isUKEUExpensifyCardSettlementStreamAvailable} from './AccountingSettlementStreamUtils';

function isCampfireSettlementStreamCurrency(currency: string | undefined): currency is CampfireSettlementStreamCurrency {
    return currency === CONST.CURRENCY.GBP || currency === CONST.CURRENCY.EUR;
}

function isCampfireSettlementStreamAccountSetting(setting: string | undefined): setting is CampfireSettlementStreamAccountSetting {
    return setting === CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID || setting === CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID;
}

function getCampfireSettlementStreamKey(currency: CampfireSettlementStreamCurrency): CampfireSettlementStreamKey {
    return CONST.CAMPFIRE_SETTLEMENT_STREAM[currency];
}

/**
 * Returns the key that one setting of a settlement stream uses in the connection's pendingFields and errorFields.
 */
function getCampfireSettlementStreamFeedbackKey(streamKey: CampfireSettlementStreamKey, settingName: keyof CampfireSettlementStream): CampfireSettlementStreamOfflineFeedbackKey {
    return `${CONST.CAMPFIRE_CONFIG.SETTLEMENT_STREAM_PREFIX}${streamKey}_${settingName}`;
}

/**
 * Returns whether the workspace has a US Expensify Card program set up for USD settlement syncing.
 */
function hasCampfireUSExpensifyCardProgram(areExpensifyCardsEnabled: boolean | undefined, allCardSettings: OnyxCollection<ExpensifyCardSettings>): boolean {
    return hasUSExpensifyCardProgram(areExpensifyCardsEnabled, allCardSettings);
}

/**
 * Returns whether a workspace can set up the settlement stream of a currency.
 */
function isCampfireSettlementStreamAvailable(
    areExpensifyCardsEnabled: boolean | undefined,
    allCardSettings: OnyxCollection<ExpensifyCardSettings>,
    stream: CampfireSettlementStream | undefined,
    currency: CampfireSettlementStreamCurrency,
): boolean {
    return isUKEUExpensifyCardSettlementStreamAvailable(areExpensifyCardsEnabled, allCardSettings, stream?.enabled, currency);
}

/**
 * Returns the accounts an admin can pick for one side of a settlement stream. The backend rejects any other account, because
 * a settlement is posted as a balanced journal entry between two different accounts in the stream's currency.
 */
function getCampfireSettlementStreamAccountOptions(
    setting: CampfireSettlementStreamAccountSetting,
    currency: CampfireSettlementStreamCurrency,
    config: CampfireConnectionsConfig | undefined,
    data: CampfireConnectionData | undefined,
): CampfireAccount[] {
    const stream = config?.sync?.settlementStreams?.[getCampfireSettlementStreamKey(currency)];
    const isBankAccountSetting = setting === CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID;
    const otherAccountID = isBankAccountSetting ? stream?.cardAccountID : stream?.bankAccountID;
    const subsidiaryCurrency = data?.subsidiaries?.find((subsidiary) => subsidiary.id === config?.subsidiaryID)?.currency;

    return (data?.accounts ?? []).filter((account) => {
        if (!account.isActive || account.id === otherAccountID) {
            return false;
        }

        // The backend compares account subtypes and currencies without regard to case, so the picker does the same
        const accountSubtype = account.accountSubtype.toUpperCase();
        const isBankAccount = accountSubtype === CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK;
        const isCreditCardAccount = accountSubtype === CONST.CAMPFIRE_ACCOUNT_SUBTYPE.CREDIT_CARD;

        // The backend accepts only a bank account as the settlement account, and a bank or credit card account as the Expensify Card account
        const isAllowedAccountSubtype = isBankAccountSetting ? isBankAccount : isBankAccount || isCreditCardAccount;
        if (!isAllowedAccountSubtype) {
            return false;
        }

        // Bank accounts must declare their own currency. Credit card accounts without an explicit currency inherit the subsidiary's currency.
        const accountCurrency = account.currency || (isBankAccount ? undefined : subsidiaryCurrency);
        return accountCurrency?.toUpperCase() === currency;
    });
}

export {
    getCampfireSettlementStreamAccountOptions,
    getCampfireSettlementStreamFeedbackKey,
    getCampfireSettlementStreamKey,
    hasCampfireUSExpensifyCardProgram,
    isCampfireSettlementStreamAccountSetting,
    isCampfireSettlementStreamAvailable,
    isCampfireSettlementStreamCurrency,
};
