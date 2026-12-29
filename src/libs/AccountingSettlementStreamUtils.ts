/**
 * Shared helpers for Expensify Card settlement streams across accounting integrations.
 */
import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';
import type {
    CampfireAccount,
    CampfireConnectionData,
    CampfireConnectionsConfig,
    DualEntryAccount,
    DualEntryConnectionData,
    DualEntryConnectionsConfig,
    SettlementStream,
    SettlementStreamAccountSetting,
    SettlementStreamCurrency,
    SettlementStreamKey,
    SettlementStreamOfflineFeedbackKey,
} from '@src/types/onyx/Policy';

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

    return Object.values(allCardSettings ?? {}).some((cardSettings) => hasUKEUExpensifyCardProgram(cardSettings, currency));
}

function isSettlementStreamCurrency(currency: string | undefined): currency is SettlementStreamCurrency {
    return currency === CONST.CURRENCY.GBP || currency === CONST.CURRENCY.EUR;
}

function isSettlementStreamAccountSetting(setting: string | undefined): setting is SettlementStreamAccountSetting {
    return setting === CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID || setting === CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID;
}

function getSettlementStreamKey(currency: SettlementStreamCurrency): SettlementStreamKey {
    return CONST.ACCOUNTING_SETTLEMENT_STREAM[currency];
}

/**
 * Returns the key that one setting of a settlement stream uses in the connection's pendingFields and errorFields.
 */
function getSettlementStreamFeedbackKey(streamKey: SettlementStreamKey, settingName: keyof SettlementStream): SettlementStreamOfflineFeedbackKey {
    return `${CONST.ACCOUNTING_SETTLEMENT_STREAM_PREFIX}${streamKey}_${settingName}`;
}

/**
 * Settlements post between distinct active accounts in the same currency. Campfire categorizes accounts
 * by subtype and DualEntry by type. Only credit cards can inherit the connected entity's currency.
 */
function getSettlementStreamAccountOptions(
    setting: SettlementStreamAccountSetting,
    currency: SettlementStreamCurrency,
    config: CampfireConnectionsConfig | DualEntryConnectionsConfig | undefined,
    data: CampfireConnectionData | DualEntryConnectionData | undefined,
): Array<CampfireAccount | DualEntryAccount> {
    const stream = config?.sync?.settlementStreams?.[getSettlementStreamKey(currency)];
    const isBankAccountSetting = setting === CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID;
    const otherAccountID = isBankAccountSetting ? stream?.cardAccountID : stream?.bankAccountID;
    const subsidiaries = data && 'subsidiaries' in data ? data.subsidiaries : undefined;
    const companies = data && 'companies' in data ? data.companies : undefined;
    const entityCurrency = (subsidiaries ?? companies)?.find((entity) => entity.id === config?.subsidiaryID)?.currency;

    return (data?.accounts ?? []).filter((account) => {
        if (!account.isActive || account.id === otherAccountID) {
            return false;
        }

        const isCampfire = 'accountSubtype' in account;
        const accountType = isCampfire ? account.accountSubtype.toUpperCase() : account.accountType.toLowerCase();
        const types = isCampfire ? CONST.CAMPFIRE_ACCOUNT_SUBTYPE : CONST.DUALENTRY_ACCOUNT_TYPE;
        const isBankAccount = accountType === types.BANK;
        const isCreditCardAccount = accountType === types.CREDIT_CARD;
        if (!isBankAccount && (isBankAccountSetting || !isCreditCardAccount)) {
            return false;
        }

        const accountCurrency = account.currency || (isCreditCardAccount ? entityCurrency : undefined);
        return accountCurrency?.toUpperCase() === currency;
    });
}

export {
    getSettlementStreamAccountOptions,
    getSettlementStreamFeedbackKey,
    getSettlementStreamKey,
    hasUKEUExpensifyCardProgram,
    hasUSExpensifyCardProgram,
    isSettlementStreamAccountSetting,
    isSettlementStreamCurrency,
    isUKEUExpensifyCardSettlementStreamAvailable,
};
