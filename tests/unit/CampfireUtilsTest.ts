import {getSettlementStreamAccountOptions} from '@libs/AccountingSettlementStreamUtils';

import CONST from '@src/CONST';
import type {CampfireAccount, CampfireConnectionData, CampfireConnectionsConfig} from '@src/types/onyx/Policy';

function buildAccount(id: string, accountSubtype: CampfireAccount['accountSubtype'], currency?: string, isActive = true): CampfireAccount {
    return {id, number: id, name: id, accountType: CONST.CAMPFIRE_ACCOUNT_TYPE.ASSET, accountSubtype, currency, isActive};
}

function buildData(subsidiaryCurrency: string): CampfireConnectionData {
    return {
        subsidiaries: [{id: 'subsidiary', name: 'Subsidiary', currency: subsidiaryCurrency}],
        accounts: [
            buildAccount('gbpBank', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, CONST.CURRENCY.GBP),
            buildAccount('gbpBank2', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, CONST.CURRENCY.GBP),
            buildAccount('eurBank', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, CONST.CURRENCY.EUR),
            buildAccount('inactiveGbpBank', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK, CONST.CURRENCY.GBP, false),
            buildAccount('bankWithoutCurrency', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.BANK),
            buildAccount('creditCard', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.CREDIT_CARD),
            buildAccount('expense', CONST.CAMPFIRE_ACCOUNT_SUBTYPE.EXPENSE),
        ],
    };
}

function buildConfig(stream: {bankAccountID?: string; cardAccountID?: string} = {}): CampfireConnectionsConfig {
    return {
        subsidiaryID: 'subsidiary',
        isConfigured: true,
        enableNewCategories: false,
        sync: {
            syncReimbursedReports: true,
            billPaymentAccountID: '',
            syncExpensifyCardSettlements: false,
            settlementsBankAccountID: '',
            syncTravelInvoicingSettlements: false,
            travelInvoicingSettlementsBankAccountID: '',
            settlementStreams: {[CONST.ACCOUNTING_SETTLEMENT_STREAM.GBP]: stream},
        },
    };
}

function getOptionIDs(...args: Parameters<typeof getSettlementStreamAccountOptions>) {
    return getSettlementStreamAccountOptions(...args).map((account) => account.id);
}

describe('CampfireUtils', () => {
    describe('getSettlementStreamAccountOptions', () => {
        it('offers only active bank accounts in the stream currency as the settlement account', () => {
            // Given a USD subsidiary with bank accounts in several currencies, and accounts of other subtypes

            // When the options for the GBP settlement bank account are built
            const optionIDs = getOptionIDs(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), buildData(CONST.CURRENCY.USD));

            // Then only the active GBP bank accounts are offered, because the backend rejects any other account
            // and a settlement posted to it would be booked in the wrong currency
            expect(optionIDs).toEqual(['gbpBank', 'gbpBank2']);
        });

        it('offers a credit card account without an explicit currency as the card account only when the subsidiary uses the stream currency', () => {
            // Given Campfire credit card accounts without an explicit currency inherit the subsidiary's currency

            // When the card account options are built for a GBP subsidiary and for a USD subsidiary
            const gbpSubsidiaryOptionIDs = getOptionIDs(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), buildData(CONST.CURRENCY.GBP));
            const usdSubsidiaryOptionIDs = getOptionIDs(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), buildData(CONST.CURRENCY.USD));

            // Then the credit card account is only offered in the GBP subsidiary, where it holds GBP.
            // A bank account that reports no currency is never offered, because its currency is unknown.
            expect(gbpSubsidiaryOptionIDs).toEqual(['gbpBank', 'gbpBank2', 'creditCard']);
            expect(usdSubsidiaryOptionIDs).toEqual(['gbpBank', 'gbpBank2']);
        });

        it('leaves out the account already used for the other side of the stream', () => {
            // Given a GBP stream that already pays from gbpBank
            const config = buildConfig({bankAccountID: 'gbpBank'});

            // When the card account options are built
            const optionIDs = getOptionIDs(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, CONST.CURRENCY.GBP, config, buildData(CONST.CURRENCY.USD));

            // Then gbpBank is not offered, because a settlement journal entry must post between two different accounts
            expect(optionIDs).toEqual(['gbpBank2']);
        });
    });

    describe('getSettlementStreamAccountOptions with accounts in another letter case', () => {
        it('matches account subtypes and currencies the way the backend does', () => {
            // Given Campfire returns an account subtype and a currency in a different letter case
            const data = buildData(CONST.CURRENCY.USD);
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Campfire may return mixed-case account subtypes at runtime that CampfireAccountSubType cannot represent.
            data.accounts = [buildAccount('mixedCaseBank', 'Bank' as CampfireAccount['accountSubtype'], 'gbp')];

            // When the options for the GBP settlement bank account are built
            const optionIDs = getOptionIDs(CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), data);

            // Then the account is offered, because the backend accepts it and hiding it would leave the admin unable to pick a valid account
            expect(optionIDs).toEqual(['mixedCaseBank']);
        });
    });
});
