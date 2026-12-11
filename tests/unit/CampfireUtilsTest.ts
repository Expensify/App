import {
    getCampfireSettlementStreamAccountOptions,
    hasCampfireUSExpensifyCardProgram,
    isCampfireSettlementStreamAccountSetting,
    isCampfireSettlementStreamAvailable,
    isCampfireSettlementStreamCurrency,
} from '@libs/CampfireUtils';

import CONST from '@src/CONST';
import type {ExpensifyCardSettings} from '@src/types/onyx';
import type {CampfireAccount, CampfireConnectionData, CampfireConnectionsConfig} from '@src/types/onyx/Policy';

import createMock from '../utils/createMock';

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
            settlementStreams: {[CONST.CAMPFIRE_SETTLEMENT_STREAM.GBP]: stream},
        },
    };
}

function getOptionIDs(...args: Parameters<typeof getCampfireSettlementStreamAccountOptions>) {
    return getCampfireSettlementStreamAccountOptions(...args).map((account) => account.id);
}

describe('CampfireUtils', () => {
    describe('getCampfireSettlementStreamAccountOptions', () => {
        it('offers only active bank accounts in the stream currency as the settlement account', () => {
            // Given a USD subsidiary with bank accounts in several currencies, and accounts of other subtypes

            // When the options for the GBP settlement bank account are built
            const optionIDs = getOptionIDs(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), buildData(CONST.CURRENCY.USD));

            // Then only the active GBP bank accounts are offered, because the backend rejects any other account
            // and a settlement posted to it would be booked in the wrong currency
            expect(optionIDs).toEqual(['gbpBank', 'gbpBank2']);
        });

        it('offers a credit card account without an explicit currency as the card account only when the subsidiary uses the stream currency', () => {
            // Given Campfire credit card accounts without an explicit currency inherit the subsidiary's currency

            // When the card account options are built for a GBP subsidiary and for a USD subsidiary
            const gbpSubsidiaryOptionIDs = getOptionIDs(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), buildData(CONST.CURRENCY.GBP));
            const usdSubsidiaryOptionIDs = getOptionIDs(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), buildData(CONST.CURRENCY.USD));

            // Then the credit card account is only offered in the GBP subsidiary, where it holds GBP.
            // A bank account that reports no currency is never offered, because its currency is unknown.
            expect(gbpSubsidiaryOptionIDs).toEqual(['gbpBank', 'gbpBank2', 'creditCard']);
            expect(usdSubsidiaryOptionIDs).toEqual(['gbpBank', 'gbpBank2']);
        });

        it('leaves out the account already used for the other side of the stream', () => {
            // Given a GBP stream that already pays from gbpBank
            const config = buildConfig({bankAccountID: 'gbpBank'});

            // When the card account options are built
            const optionIDs = getOptionIDs(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, CONST.CURRENCY.GBP, config, buildData(CONST.CURRENCY.USD));

            // Then gbpBank is not offered, because a settlement journal entry must post between two different accounts
            expect(optionIDs).toEqual(['gbpBank2']);
        });
    });

    describe('getCampfireSettlementStreamAccountOptions with accounts in another letter case', () => {
        it('matches account subtypes and currencies the way the backend does', () => {
            // Given Campfire returns an account subtype and a currency in a different letter case
            const data = buildData(CONST.CURRENCY.USD);
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Campfire may return mixed-case account subtypes at runtime that CampfireAccountSubType cannot represent.
            data.accounts = [buildAccount('mixedCaseBank', 'Bank' as CampfireAccount['accountSubtype'], 'gbp')];

            // When the options for the GBP settlement bank account are built
            const optionIDs = getOptionIDs(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, CONST.CURRENCY.GBP, buildConfig(), data);

            // Then the account is offered, because the backend accepts it and hiding it would leave the admin unable to pick a valid account
            expect(optionIDs).toEqual(['mixedCaseBank']);
        });
    });

    describe('hasCampfireUSExpensifyCardProgram', () => {
        function buildCardSettings(settings: Partial<ExpensifyCardSettings>) {
            return {feed: createMock<ExpensifyCardSettings>(settings)};
        }

        it('returns false when only a UK/EU or Travel program is configured', () => {
            // Given feeds with only a UK/EU program or only a Travel program
            const gbOnlyCardSettings = buildCardSettings({[CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP}});
            const travelOnlyCardSettings = buildCardSettings({[CONST.TRAVEL.PROGRAM_TRAVEL_US]: {paymentBankAccountID: 456}});

            // When checking whether a US Expensify Card program is set up
            // Then neither triggers the US settlement section, so UK/EU-only workspaces only see their own GBP/EUR section
            expect(hasCampfireUSExpensifyCardProgram(true, gbOnlyCardSettings)).toBe(false);
            expect(hasCampfireUSExpensifyCardProgram(true, travelOnlyCardSettings)).toBe(false);
        });

        it('returns true for US, CURRENT, and legacy root card programs when Expensify Cards are enabled', () => {
            // Given feeds configured under US, CURRENT, or legacy flat root settings, including alongside a GB program
            const usAndGbCardSettings = buildCardSettings({
                [CONST.COUNTRY.US]: {paymentBankAccountID: 111},
                [CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP},
            });
            const currentCardSettings = buildCardSettings({[CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT]: {paymentBankAccountID: 222}});
            const legacyRootCardSettings = buildCardSettings({paymentBankAccountID: 333});

            // When checking US program availability while cards are enabled versus disabled
            // Then all three US layouts return true only while Expensify Cards are enabled
            expect(hasCampfireUSExpensifyCardProgram(true, usAndGbCardSettings)).toBe(true);
            expect(hasCampfireUSExpensifyCardProgram(true, currentCardSettings)).toBe(true);
            expect(hasCampfireUSExpensifyCardProgram(true, legacyRootCardSettings)).toBe(true);
            expect(hasCampfireUSExpensifyCardProgram(false, usAndGbCardSettings)).toBe(false);
        });
    });

    describe('isCampfireSettlementStreamAvailable', () => {
        function buildCardSettings(settings: Partial<ExpensifyCardSettings>) {
            return {feed: createMock<ExpensifyCardSettings>(settings)};
        }

        it('offers only the stream of the currency the UK/EU card program settles in', () => {
            // Given a UK/EU card program that settles in GBP
            const cardSettings = buildCardSettings({[CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP}});

            // When each stream is checked
            // Then only GBP is available, because the program never produces EUR settlements
            expect(isCampfireSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.GBP)).toBe(true);
            expect(isCampfireSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.EUR)).toBe(false);
        });

        it('offers both streams when an older UK/EU feed has no currency saved', () => {
            // Given a UK/EU card program set up before the currency was saved on the feed
            const cardSettings = buildCardSettings({[CONST.COUNTRY.GB]: {paymentBankAccountID: 123}});

            // When each stream is checked
            // Then both are available, otherwise these workspaces could never set up settlement sync
            expect(isCampfireSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.GBP)).toBe(true);
            expect(isCampfireSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.EUR)).toBe(true);
        });

        it('ignores a settlement account that belongs to the US program', () => {
            // Given a feed whose settlement account sits at the root, where the US program keeps it, and a UK/EU block without one
            const cardSettings = buildCardSettings({paymentBankAccountID: 111, [CONST.COUNTRY.GB]: {currency: CONST.CURRENCY.GBP}});

            // When the GBP stream is checked
            // Then it is not available, because the UK/EU program has no settlement account and produces no settlements
            expect(isCampfireSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.GBP)).toBe(false);
        });

        it('offers a configured UK/EU stream even when an incomplete US program block is also present', () => {
            // Given a feed with an incomplete US block alongside a configured UK/EU block
            const cardSettings = buildCardSettings({
                [CONST.COUNTRY.US]: {},
                [CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP},
            });

            // When the GBP stream is checked
            // Then it is available, because the UK/EU block is checked independently of the US block
            expect(isCampfireSettlementStreamAvailable(true, cardSettings, undefined, CONST.CURRENCY.GBP)).toBe(true);
        });

        it('keeps a stream that is on available even when Expensify Cards are disabled or missing a UK/EU program', () => {
            // Given a workspace with Expensify Cards disabled and stale UK/EU settings
            const cardSettings = buildCardSettings({[CONST.COUNTRY.GB]: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP}});

            // When the GBP stream is checked while on versus off
            // Then it stays available while on so the admin can turn it off, and is hidden while off
            expect(isCampfireSettlementStreamAvailable(false, {}, {enabled: true}, CONST.CURRENCY.GBP)).toBe(true);
            expect(isCampfireSettlementStreamAvailable(false, cardSettings, {enabled: false}, CONST.CURRENCY.GBP)).toBe(false);
            expect(isCampfireSettlementStreamAvailable(true, {}, {enabled: false}, CONST.CURRENCY.GBP)).toBe(false);
        });
    });

    describe('route parameter guards', () => {
        it('accepts only the UK/EU stream currencies and the two account settings', () => {
            // Given the currency and the setting come from the URL of the account picker

            // When they are checked
            // Then only GBP and EUR, and only the two account settings, are accepted, so an edited link shows the not found page
            expect(isCampfireSettlementStreamCurrency(CONST.CURRENCY.GBP)).toBe(true);
            expect(isCampfireSettlementStreamCurrency(CONST.CURRENCY.EUR)).toBe(true);
            expect(isCampfireSettlementStreamCurrency(CONST.CURRENCY.USD)).toBe(false);
            expect(isCampfireSettlementStreamCurrency(undefined)).toBe(false);

            // Names every object inherits must not pass as a currency
            expect(isCampfireSettlementStreamCurrency('toString')).toBe(false);
            expect(isCampfireSettlementStreamCurrency('constructor')).toBe(false);
            expect(isCampfireSettlementStreamAccountSetting(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID)).toBe(true);
            expect(isCampfireSettlementStreamAccountSetting(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID)).toBe(true);
            expect(isCampfireSettlementStreamAccountSetting(CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.ENABLED)).toBe(false);
        });
    });
});
