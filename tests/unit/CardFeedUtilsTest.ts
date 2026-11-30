import {
    buildCardsData,
    getAssignedCardFeedAccess,
    getCardFeedsForDisplay,
    getCardFeedsForDisplayPerPolicy,
    getExpensifyCardFeedsForDisplay,
    getCombinedCardFeedsFromAllFeeds,
    getFeedInfo,
    getPolicyIDsNamedByCardFeeds,
    getVisibleCompanyCardFeedsForSelector,
} from '@libs/CardFeedUtils';
import type {CompanyCardFeedIcons} from '@libs/CardUtils';

import type IllustrationsType from '@styles/theme/illustrations/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardFeeds, CardList, CompanyCardFeed, Domain, PersonalDetailsList, Policy} from '@src/types/onyx';
import type {CardFeedWithNumber, CustomCardFeedData, FeedReimbursable} from '@src/types/onyx/CardFeeds';

/* eslint-disable @typescript-eslint/naming-convention */
import type {OnyxCollection} from 'react-native-onyx';

import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function createTestCard(overrides: Partial<Card> & Pick<Card, 'cardID' | 'bank'>): Card {
    return {
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        domainName: 'test.com',
        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
        lastUpdated: '',
        lastScrape: '',
        ...overrides,
    };
}

function createCardNameValuePairs(nameValuePairs: Partial<NonNullable<Card['nameValuePairs']>>): NonNullable<Card['nameValuePairs']> {
    return createMock<NonNullable<Card['nameValuePairs']>>(nameValuePairs);
}

function createTestDomain(overrides: Partial<Domain> & Pick<Domain, 'accountID' | 'email'>): Domain {
    return {
        validated: true,
        domain_defaultSecurityGroupID: '',
        ...overrides,
    };
}

function createTestPolicy(overrides: Partial<Policy> & Pick<Policy, 'id'>): Policy {
    return {
        name: 'Test Workspace',
        role: CONST.POLICY.ROLE.ADMIN,
        type: CONST.POLICY.TYPE.TEAM,
        owner: 'admin@test.com',
        outputCurrency: 'USD',
        ...overrides,
    };
}

function createCompanyCardFeedsWithRawKeys(feedNames: string[]): Record<string, CustomCardFeedData> {
    const companyCards: Record<string, CustomCardFeedData> = {};
    for (const feedName of feedNames) {
        companyCards[feedName] = createMock<CustomCardFeedData>({});
    }
    return companyCards;
}

const cardFeedAmericaExpressMock: CardFeedWithNumber = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT} 1001`;
const cardFeedVisaMock: CompanyCardFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const cardFeedCitiBankMock: CompanyCardFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK;
const cardFeedStripeMock: CompanyCardFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE;

const cardListMock: CardList = {
    '11223344': createTestCard({cardID: 11223344, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, fundID: '5555', state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
    '10203040': createTestCard({cardID: 10203040, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555', state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
};

const cardFeedsMock: OnyxCollection<CardFeeds> = {
    sharedNVP_private_domain_member_1234: {
        settings: {
            companyCardNicknames: {
                [cardFeedVisaMock]: 'Custom feed name',
            },
            companyCards: {
                [cardFeedAmericaExpressMock]: {},
                [cardFeedVisaMock]: {preferredPolicy: 'AA1BB2CC3'},
                [cardFeedCitiBankMock]: {preferredPolicy: 'AA1BB2CC3'},
                [cardFeedStripeMock]: {preferredPolicy: 'XX1YY2ZZ3'},
            },
            oAuthAccountDetails: {
                [cardFeedAmericaExpressMock]: {accountList: ['CREDIT CARD...1234'], credentials: 'xxxxx', expiration: 1730998958},
                [cardFeedCitiBankMock]: {accountList: ['CREDIT CARD...5678'], credentials: 'xxxxx', expiration: 1730998958},
            },
        },
    },
};

describe('Card Feed Utils', () => {
    beforeAll(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return waitForBatchedUpdates();
    });

    it('returns card feeds for display with custom names', () => {
        const cardFeedsForDisplay = getCardFeedsForDisplay(cardFeedsMock, cardListMock, translateLocal);
        expect(cardFeedsForDisplay).toEqual({
            '5555_Expensify Card': {id: '5555_Expensify Card', fundID: '5555', feed: 'Expensify Card', name: 'Expensify Card', subtitle: 'test.com'},
            '1234_oauth.americanexpressfdx.com 1001': {id: '1234_oauth.americanexpressfdx.com 1001', fundID: '1234', feed: 'oauth.americanexpressfdx.com 1001', name: 'American Express'},
            '1234_vcf': {id: '1234_vcf', fundID: '1234', feed: 'vcf', name: 'Custom feed name'},
            '1234_oauth.citibank.com': {id: '1234_oauth.citibank.com', fundID: '1234', feed: 'oauth.citibank.com', name: 'Citibank'},
            '1234_stripe': {id: '1234_stripe', fundID: '1234', feed: 'stripe', name: 'Stripe'},
        });
    });

    it('returns card feeds for display without Expensify Card', () => {
        const cardFeedsForDisplay = getCardFeedsForDisplay(cardFeedsMock, {}, translateLocal);
        expect(cardFeedsForDisplay).toEqual({
            '1234_oauth.americanexpressfdx.com 1001': {id: '1234_oauth.americanexpressfdx.com 1001', fundID: '1234', feed: 'oauth.americanexpressfdx.com 1001', name: 'American Express'},
            '1234_vcf': {id: '1234_vcf', fundID: '1234', feed: 'vcf', name: 'Custom feed name'},
            '1234_oauth.citibank.com': {id: '1234_oauth.citibank.com', fundID: '1234', feed: 'oauth.citibank.com', name: 'Citibank'},
            '1234_stripe': {id: '1234_stripe', fundID: '1234', feed: 'stripe', name: 'Stripe'},
        });
    });

    it('uses the fund origin for Spend subtitles instead of preferred workspaces', () => {
        // Given feeds sharing a fund but naming different preferred workspaces
        const policies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}AA1BB2CC3`]: createTestPolicy({id: 'AA1BB2CC3', name: 'Marketing', policyAccountID: 1234, role: CONST.POLICY.ROLE.USER}),
            [`${ONYXKEYS.COLLECTION.POLICY}XX1YY2ZZ3`]: createTestPolicy({id: 'XX1YY2ZZ3', name: 'Engineering'}),
        };

        // When Spend builds the feed filter entries
        const result = getCardFeedsForDisplay(cardFeedsMock, {}, translateLocal, undefined, policies);

        // Then all feeds show their fund's workspace, including Stripe whose preferred workspace differs
        expect(result['1234_vcf']?.subtitle).toBe('Marketing');
        expect(result['1234_oauth.citibank.com']?.subtitle).toBe('Marketing');
        expect(result['1234_stripe']?.subtitle).toBe('Marketing');
    });

    it('uses the domain origin for Spend subtitles even when a preferred workspace is loaded', () => {
        // Given a domain fund whose feeds also name a loaded preferred workspace
        const policies: OnyxCollection<Policy> = {policy_AA1BB2CC3: createTestPolicy({id: 'AA1BB2CC3', name: 'Not the origin'})};
        const domains: OnyxCollection<Domain> = {
            [`${ONYXKEYS.COLLECTION.DOMAIN}1234`]: createTestDomain({accountID: 1234, email: 'admin@acme.com'}),
        };

        // When Spend resolves the fund's subtitle
        const result = getCardFeedsForDisplay(cardFeedsMock, {}, translateLocal, undefined, policies, domains);

        // Then domain ownership takes precedence over preferred-workspace metadata
        expect(result['1234_oauth.americanexpressfdx.com 1001']?.subtitle).toBe('acme.com');
        expect(result['1234_vcf']?.subtitle).toBe('acme.com');
    });

    it('does not substitute a preferred workspace when the fund origin is unavailable', () => {
        // Given loaded preferred workspace records that do not back the feed's fund
        const policies: OnyxCollection<Policy> = {policy_AA1BB2CC3: createTestPolicy({id: 'AA1BB2CC3', name: 'Not the origin', policyAccountID: 9999})};

        // When Spend cannot resolve the actual origin
        const result = getCardFeedsForDisplay(cardFeedsMock, {}, translateLocal, undefined, policies);

        // Then a preferred workspace is not mislabeled as the origin
        expect(result['1234_vcf']?.subtitle).toBeUndefined();
    });

    it('returns numbered commercial card feed names for search display', () => {
        // Given generic and special commercial feeds without nicknames
        const companyCards = createCompanyCardFeedsWithRawKeys([`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2`, 'vcfanzfav1', 'cdfbmo', 'vcfcitibank2']);
        const cardFeedsWithNumberedCommercialFeeds: OnyxCollection<CardFeeds> = {
            sharedNVP_private_domain_member_1234: {
                settings: {
                    companyCardNicknames: {},
                    companyCards,
                },
            },
        };

        // When the Spend filter builds its feed options
        const cardFeedsForDisplay = getCardFeedsForDisplay(cardFeedsWithNumberedCommercialFeeds, {}, translateLocal);
        // Then special provider names and slot numbers are preserved without changing feed identities
        expect(cardFeedsForDisplay).toEqual({
            '1234_vcf2': {id: '1234_vcf2', fundID: '1234', feed: 'vcf2', name: 'Visa 2'},
            '1234_vcfanzfav1': {id: '1234_vcfanzfav1', fundID: '1234', feed: 'vcfanzfav1', name: 'ANZ NZ 1'},
            '1234_cdfbmo': {id: '1234_cdfbmo', fundID: '1234', feed: 'cdfbmo', name: 'BMO'},
            '1234_vcfcitibank2': {id: '1234_vcfcitibank2', fundID: '1234', feed: 'vcfcitibank2', name: 'Citi Visa 2'},
        });
    });

    it('returns card feeds grouped per policy', () => {
        const cardFeedsForDisplayPerPolicy = getCardFeedsForDisplayPerPolicy(cardFeedsMock, translateLocal, undefined, undefined);
        expect(cardFeedsForDisplayPerPolicy).toEqual({
            '': [
                {id: '1234_oauth.americanexpressfdx.com 1001', fundID: '1234', feed: 'oauth.americanexpressfdx.com 1001', name: 'American Express', linkedPolicyIDs: undefined, country: ''},
            ],
            AA1BB2CC3: [
                {id: '1234_vcf', fundID: '1234', feed: 'vcf', name: 'Custom feed name', linkedPolicyIDs: undefined, country: ''},
                {id: '1234_oauth.citibank.com', fundID: '1234', feed: 'oauth.citibank.com', name: 'Citibank', linkedPolicyIDs: undefined, country: ''},
            ],
            XX1YY2ZZ3: [{id: '1234_stripe', fundID: '1234', feed: 'stripe', name: 'Stripe', linkedPolicyIDs: undefined, country: ''}],
        });
    });

    it('returns card feeds with country when feed has country in company cards settings', () => {
        const cardFeedsWithCountry: OnyxCollection<CardFeeds> = {
            sharedNVP_private_domain_member_1234: {
                settings: {
                    companyCardNicknames: {},
                    companyCards: {
                        [cardFeedVisaMock]: {preferredPolicy: 'POL1', country: 'US'},
                    },
                },
            },
        };
        const result = getCardFeedsForDisplayPerPolicy(cardFeedsWithCountry, translateLocal, undefined, undefined);
        expect(result.POL1).toHaveLength(1);
        expect(result.POL1?.at(0)?.country).toBe('US');
        expect(result.POL1?.at(0)?.id).toBe('1234_vcf');
    });

    it('returns card feeds with linkedPolicyIDs when feed has linkedPolicyIDs in company cards settings', () => {
        const linkedPolicyIDs = ['POLICY_A', 'POLICY_B'];
        const cardFeedsWithLinkedPolicies: OnyxCollection<CardFeeds> = {
            sharedNVP_private_domain_member_1234: {
                settings: {
                    companyCardNicknames: {},
                    companyCards: {
                        [cardFeedStripeMock]: {preferredPolicy: 'POL2', linkedPolicyIDs},
                    },
                },
            },
        };
        const result = getCardFeedsForDisplayPerPolicy(cardFeedsWithLinkedPolicies, translateLocal, undefined, undefined);
        expect(result.POLICY_A).toHaveLength(1);
        expect(result.POLICY_A?.at(0)?.linkedPolicyIDs).toEqual(linkedPolicyIDs);
        expect(result.POLICY_A?.at(0)?.id).toBe('1234_stripe');
        expect(result.POLICY_B).toHaveLength(1);
        expect(result.POLICY_B?.at(0)?.linkedPolicyIDs).toEqual(linkedPolicyIDs);
        expect(result.POLICY_B?.at(0)?.id).toBe('1234_stripe');
    });

    it('groups an orphan feed (no linkedPolicyIDs and no preferredPolicy) under a policy whose policyAccountID matches the fundID', () => {
        const orphanCardFeeds: OnyxCollection<CardFeeds> = {
            sharedNVP_private_domain_member_1234: {
                settings: {
                    companyCardNicknames: {},
                    companyCards: {
                        [cardFeedAmericaExpressMock]: {},
                    },
                },
            },
        };
        const policies: OnyxCollection<Policy> = {
            policy_ORPHAN: createTestPolicy({id: 'ORPHAN_WORKSPACE', policyAccountID: 1234}),
        };
        const result = getCardFeedsForDisplayPerPolicy(orphanCardFeeds, translateLocal, undefined, policies);
        expect(result.ORPHAN_WORKSPACE).toHaveLength(1);
        expect(result.ORPHAN_WORKSPACE?.at(0)?.id).toBe('1234_oauth.americanexpressfdx.com 1001');
        expect(result['']).toBeUndefined();
    });

    it('stores an orphan feed under the empty-string key when no policy matches the fundID', () => {
        const orphanCardFeeds: OnyxCollection<CardFeeds> = {
            sharedNVP_private_domain_member_1234: {
                settings: {
                    companyCardNicknames: {},
                    companyCards: {
                        [cardFeedAmericaExpressMock]: {},
                    },
                },
            },
        };
        const policies: OnyxCollection<Policy> = {
            policy_OTHER: createTestPolicy({id: 'OTHER_WORKSPACE', policyAccountID: 9999}),
        };
        const result = getCardFeedsForDisplayPerPolicy(orphanCardFeeds, translateLocal, undefined, policies);
        expect(result['']).toHaveLength(1);
        expect(result['']?.at(0)?.id).toBe('1234_oauth.americanexpressfdx.com 1001');
        expect(result.OTHER_WORKSPACE).toBeUndefined();
    });
});

describe('getFeedInfo', () => {
    const cardFeedsByPolicy = getCardFeedsForDisplayPerPolicy(cardFeedsMock, translateLocal, undefined, undefined);

    it('returns undefined when feedId is empty', () => {
        expect(getFeedInfo('', cardFeedsByPolicy)).toBeUndefined();
    });

    it('returns undefined when cardFeedsByPolicy is undefined', () => {
        expect(getFeedInfo('1234_vcf', undefined)).toBeUndefined();
    });

    it('returns undefined when cardFeedsByPolicy is empty', () => {
        expect(getFeedInfo('1234_vcf', {})).toBeUndefined();
    });

    it('returns undefined when feedId does not match any feed', () => {
        expect(getFeedInfo('9999_nonexistent', cardFeedsByPolicy)).toBeUndefined();
    });

    it('returns the feed when found in first policy', () => {
        const result = getFeedInfo('1234_oauth.americanexpressfdx.com 1001', cardFeedsByPolicy);
        expect(result).toEqual({
            id: '1234_oauth.americanexpressfdx.com 1001',
            fundID: '1234',
            feed: 'oauth.americanexpressfdx.com 1001',
            name: 'American Express',
            linkedPolicyIDs: undefined,
            country: '',
        });
    });

    it('returns the feed when found in another policy', () => {
        const result = getFeedInfo('1234_vcf', cardFeedsByPolicy);
        expect(result).toEqual({
            id: '1234_vcf',
            fundID: '1234',
            feed: 'vcf',
            name: 'Custom feed name',
            linkedPolicyIDs: undefined,
            country: '',
        });
    });

    it('returns the feed when id matches in policy with multiple feeds', () => {
        const result = getFeedInfo('1234_stripe', cardFeedsByPolicy);
        expect(result).toEqual({
            id: '1234_stripe',
            fundID: '1234',
            feed: 'stripe',
            name: 'Stripe',
            linkedPolicyIDs: undefined,
            country: '',
        });
    });
});

describe('getExpensifyCardFeedsForDisplay', () => {
    it('returns empty object when allCards is undefined', () => {
        expect(getExpensifyCardFeedsForDisplay(undefined, undefined)).toEqual({});
    });

    it('returns empty object when allCards is empty', () => {
        expect(getExpensifyCardFeedsForDisplay({}, undefined)).toEqual({});
    });

    it('returns empty object when no cards have Expensify Card bank', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, fundID: '5555'}),
            '2': createTestCard({cardID: 2, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE, fundID: '6666'}),
        };

        expect(getExpensifyCardFeedsForDisplay(allCards, undefined)).toEqual({});
    });

    it('returns empty object when Expensify Cards have no fundID', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: undefined}),
            '2': createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: ''}),
        };

        expect(getExpensifyCardFeedsForDisplay(allCards, undefined)).toEqual({});
    });

    it('returns a single feed entry for one Expensify Card with fundID', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555'}),
        };

        expect(getExpensifyCardFeedsForDisplay(allCards, undefined)).toEqual({
            '5555_Expensify Card': {id: '5555_Expensify Card', fundID: '5555', feed: CONST.EXPENSIFY_CARD.BANK, name: CONST.EXPENSIFY_CARD.BANK, subtitle: 'test.com'},
        });
    });

    it('deduplicates cards with the same fundID', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555'}),
            '2': createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555'}),
            '3': createTestCard({cardID: 3, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555'}),
        };

        const result = getExpensifyCardFeedsForDisplay(allCards, undefined);
        expect(Object.keys(result)).toHaveLength(1);
        expect(result['5555_Expensify Card']).toEqual({id: '5555_Expensify Card', fundID: '5555', feed: CONST.EXPENSIFY_CARD.BANK, name: CONST.EXPENSIFY_CARD.BANK, subtitle: 'test.com'});
    });

    it('returns separate entries for different fundIDs', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555'}),
            '2': createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '6666'}),
        };

        const result = getExpensifyCardFeedsForDisplay(allCards, undefined);
        expect(Object.keys(result)).toHaveLength(2);
        expect(result['5555_Expensify Card']).toEqual({id: '5555_Expensify Card', fundID: '5555', feed: CONST.EXPENSIFY_CARD.BANK, name: CONST.EXPENSIFY_CARD.BANK, subtitle: 'test.com'});
        expect(result['6666_Expensify Card']).toEqual({id: '6666_Expensify Card', fundID: '6666', feed: CONST.EXPENSIFY_CARD.BANK, name: CONST.EXPENSIFY_CARD.BANK, subtitle: 'test.com'});
    });

    it('filters out non-Expensify cards from mixed card list', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, fundID: '5555'}),
            '2': createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '6666'}),
            '3': createTestCard({cardID: 3, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE, fundID: '7777'}),
        };

        const result = getExpensifyCardFeedsForDisplay(allCards, undefined);
        expect(Object.keys(result)).toHaveLength(1);
        expect(result['6666_Expensify Card']).toBeDefined();
    });

    it('skips Expensify Cards without fundID while keeping those with fundID', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: undefined}),
            '2': createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: ''}),
            '3': createTestCard({cardID: 3, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '8888'}),
        };

        const result = getExpensifyCardFeedsForDisplay(allCards, undefined);
        expect(Object.keys(result)).toHaveLength(1);
        expect(result['8888_Expensify Card']).toBeDefined();
    });

    it('produces the same Expensify Card entries as getCardFeedsForDisplay', () => {
        const result = getExpensifyCardFeedsForDisplay(cardListMock, undefined);
        const fullResult = getCardFeedsForDisplay({}, cardListMock, translateLocal);

        expect(result).toEqual(fullResult);
    });

    it('appends country segment to the token for US-program Expensify Cards', () => {
        const allCards: CardList = {
            '1': createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555', nameValuePairs: createCardNameValuePairs({feedCountry: CONST.COUNTRY.US})}),
            '2': createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555', nameValuePairs: createCardNameValuePairs({feedCountry: CONST.COUNTRY.GB})}),
            '3': createTestCard({
                cardID: 3,
                bank: CONST.EXPENSIFY_CARD.BANK,
                fundID: '5555',
                nameValuePairs: createCardNameValuePairs({feedCountry: CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT}),
            }),
        };

        const result = getExpensifyCardFeedsForDisplay(allCards, translateLocal);
        expect(Object.keys(result)).toEqual(['5555_Expensify Card']);
        expect(result['5555_Expensify Card'].country).toBeUndefined();
        expect(result['5555_Expensify Card'].name).toBe(CONST.EXPENSIFY_CARD.BANK);
    });

    it('emits a separate Travel Invoicing entry when a travel card is present', () => {
        const allCards: CardList = {
            regular: createTestCard({cardID: 1, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555', nameValuePairs: createCardNameValuePairs({feedCountry: CONST.COUNTRY.US})}),
            travel: createTestCard({cardID: 2, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '5555', nameValuePairs: createCardNameValuePairs({feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US})}),
        };

        const result = getExpensifyCardFeedsForDisplay(allCards, translateLocal);
        expect(Object.keys(result).sort()).toEqual(['5555_Expensify Card', '5555_Expensify Card_TRAVEL_US']);
        expect(result['5555_Expensify Card_TRAVEL_US'].country).toBe(CONST.TRAVEL.PROGRAM_TRAVEL_US);
    });
});

describe('getVisibleCompanyCardFeedsForSelector', () => {
    const fundID = 1234;
    const currentUserAccountID = 777;

    function createCompanyCardFeeds(companyCards: NonNullable<NonNullable<CardFeeds['settings']>['companyCards']>): OnyxCollection<CardFeeds> {
        return {
            [`sharedNVP_private_domain_member_${fundID}`]: {
                settings: {
                    companyCardNicknames: {},
                    companyCards,
                },
            },
        };
    }

    function createAdminDomain(accountID: number, adminAccountID: number): Domain {
        const domain: Domain = {
            validated: true,
            accountID,
            email: '+@company.com',
            domain_defaultSecurityGroupID: '0',
        };
        // Set the prefixed admin-access key separately so the object literal isn't widened to a string index
        // signature (which would force an unsafe `as unknown as Domain` assertion).
        domain[`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0`] = adminAccountID;
        return domain;
    }

    it('enumerates a feed once when the user is an admin of a policy backed by the fund (no linkedPolicyIDs)', () => {
        const cardFeeds = createCompanyCardFeeds({[cardFeedAmericaExpressMock]: {}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', policyAccountID: fundID})};

        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, {}, currentUserAccountID);

        expect(result).toHaveLength(1);
        expect(result.at(0)?.id).toBe('1234_oauth.americanexpressfdx.com 1001');
    });

    it('enumerates a feed once when the user is a domain admin for the fund', () => {
        const cardFeeds = createCompanyCardFeeds({[cardFeedAmericaExpressMock]: {}});
        const domains: OnyxCollection<Domain> = {[`domain_${fundID}`]: createAdminDomain(fundID, currentUserAccountID)};

        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, {}, domains, currentUserAccountID);

        expect(result).toHaveLength(1);
        expect(result.at(0)?.id).toBe('1234_oauth.americanexpressfdx.com 1001');
    });

    it('excludes feeds when the user is neither a domain admin nor a workspace admin for the fund', () => {
        const cardFeeds = createCompanyCardFeeds({[cardFeedAmericaExpressMock]: {}});
        const policies: OnyxCollection<Policy> = {policy_OTHER: createTestPolicy({id: 'OTHER', policyAccountID: 9999})};

        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, {}, currentUserAccountID);

        expect(result).toHaveLength(0);
    });

    it('enumerates a feed with multiple linkedPolicyIDs exactly once (no per-policy duplication)', () => {
        const cardFeeds = createCompanyCardFeeds({[cardFeedAmericaExpressMock]: {linkedPolicyIDs: ['WS', 'WS2', 'WS3']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', policyAccountID: fundID})};

        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, {}, currentUserAccountID);

        expect(result).toHaveLength(1);
        expect(result.at(0)?.linkedPolicyIDs).toEqual(['WS', 'WS2', 'WS3']);
    });

    it('distinguishes Mastercard feeds by their origin workspaces despite conflicting preferred workspaces', () => {
        // Given two funds with the same network but preferred workspaces pointing at the other origin
        const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD;
        const cardFeeds: OnyxCollection<CardFeeds> = {
            ...createCompanyCardFeeds({[feed]: {preferredPolicy: 'ws2'}}),
            sharedNVP_private_domain_member_5678: {settings: {companyCards: {[feed]: {preferredPolicy: 'WS'}}}},
        };
        const policies: OnyxCollection<Policy> = {
            policy_WS: createTestPolicy({id: 'WS', name: 'Woo', policyAccountID: fundID}),
            policy_WS2: createTestPolicy({id: 'WS2', name: 'Expenses', policyAccountID: 5678}),
        };

        // When the selector builds its visible feeds
        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, {}, currentUserAccountID);

        // Then the titles match, but the workspace subtitles and selection identifiers distinguish the feeds
        expect(result).toHaveLength(2);
        expect(result.map(({name}) => name)).toEqual(['Mastercard', 'Mastercard']);
        expect(result.map(({subtitle}) => subtitle)).toEqual(['Woo', 'Expenses']);
        expect(result.map(({id}) => id)).toEqual(['1234_cdf', '5678_cdf']);
    });

    it('uses feed nicknames before numbered slot titles in the selector', () => {
        // Given numbered feeds, including an explicitly named feed and an empty nickname
        const cardFeeds: OnyxCollection<CardFeeds> = {
            sharedNVP_private_domain_member_1234: {
                settings: {
                    companyCards: createCompanyCardFeedsWithRawKeys(['cdf', 'cdf1', 'cdf2', 'vcf5', 'gl1025']),
                    companyCardNicknames: {cdf1: 'Travel Mastercard', cdf2: ''},
                },
            },
        };
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', policyAccountID: fundID})};

        // When the selector resolves user-facing titles without changing feed identities
        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, {}, currentUserAccountID);

        // Then the nickname wins and empty or missing nicknames preserve each slot's number
        expect(result.map(({id, name}) => ({id, name}))).toEqual([
            {id: '1234_cdf', name: 'Mastercard'},
            {id: '1234_cdf1', name: 'Travel Mastercard'},
            {id: '1234_cdf2', name: 'Mastercard 2'},
            {id: '1234_vcf5', name: 'Visa 5'},
            {id: '1234_gl1025', name: 'American Express'},
        ]);
    });

    it.each([
        {preferredPolicy: 'WS', expectedSubtitle: 'company.com'},
        {preferredPolicy: 'MISSING', expectedSubtitle: 'company.com'},
        {preferredPolicy: undefined, expectedSubtitle: 'company.com'},
    ])('uses the domain origin regardless of preferredPolicy=$preferredPolicy', ({preferredPolicy, expectedSubtitle}) => {
        // Given a domain feed whose preferred workspace may or may not be loaded
        const cardFeeds = createCompanyCardFeeds({[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {preferredPolicy}});
        const policies: OnyxCollection<Policy> = {
            policy_WS: createTestPolicy({id: 'WS', name: 'Woo'}),
            policy_BACKING: createTestPolicy({id: 'BACKING', name: 'Backing workspace', policyAccountID: fundID}),
        };
        const domains: OnyxCollection<Domain> = {domain_company: createAdminDomain(fundID, currentUserAccountID)};

        // When the selector resolves supporting text using the fund's domain rather than its collection key
        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, domains, currentUserAccountID);

        // Then the domain, not either workspace, identifies the origin
        expect(result).toHaveLength(1);
        expect(result.at(0)?.subtitle).toBe(expectedSubtitle);
    });

    it.each([
        {preferredPolicy: 'MISSING', expectedSubtitle: 'Test Workspace'},
        {preferredPolicy: undefined, expectedSubtitle: 'Test Workspace'},
        {preferredPolicy: 'PREFERRED', expectedSubtitle: 'Test Workspace'},
    ])('uses the backing workspace regardless of preferredPolicy=$preferredPolicy', ({preferredPolicy, expectedSubtitle}) => {
        // Given a visible feed with no domain email and a loaded workspace backing its fund
        const cardFeeds = createCompanyCardFeeds({[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {preferredPolicy}});
        const policies: OnyxCollection<Policy> = {
            policy_WS: createTestPolicy({id: 'WS', policyAccountID: fundID}),
            policy_PREFERRED: createTestPolicy({id: 'PREFERRED', name: 'Preferred workspace'}),
        };

        // When the selector resolves the feed subtitle
        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, {}, currentUserAccountID);

        // Then the fund's workspace identifies the origin even when a different preferred workspace is loaded
        expect(result).toHaveLength(1);
        expect(result.at(0)?.subtitle).toBe(expectedSubtitle);
        expect(result.at(0)?.id).toBe('1234_cdf');
    });

    it.each([
        {role: CONST.POLICY.ROLE.ADMIN, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, name: 'Deleted workspace'},
        {role: CONST.POLICY.ROLE.USER, pendingAction: undefined, name: 'Member workspace'},
        {role: CONST.POLICY.ROLE.ADMIN, pendingAction: undefined, name: undefined},
    ])('does not use an unavailable backing workspace name for role=$role and pendingAction=$pendingAction', ({role, pendingAction, name}) => {
        // Given domain-admin visibility without an email and a backing policy that must not substitute for the domain
        const cardFeeds = createCompanyCardFeeds({[CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {preferredPolicy: 'MISSING'}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', policyAccountID: fundID, role, pendingAction, name})};
        const domains: OnyxCollection<Domain> = {domain_company: {...createAdminDomain(fundID, currentUserAccountID), email: ''}};

        // When domain access admits the feed despite unavailable workspace metadata
        const result = getVisibleCompanyCardFeedsForSelector(cardFeeds, translateLocal, undefined, policies, domains, currentUserAccountID);

        // Then workspace metadata cannot invent a name for this domain's origin
        expect(result).toHaveLength(1);
        expect(result.at(0)?.subtitle).toBeUndefined();
    });
});

describe('getAssignedCardFeedAccess', () => {
    const fundID = 1234;
    const currentUserLogin = 'admin@test.com';
    const bank = cardFeedAmericaExpressMock;
    const card = {bank, domainName: 'acme-corp.com', fundID: String(fundID)};

    function createCompanyCardFeeds(companyCards: NonNullable<NonNullable<CardFeeds['settings']>['companyCards']>): OnyxCollection<CardFeeds> {
        return {
            [`sharedNVP_private_domain_member_${fundID}`]: {
                settings: {
                    companyCardNicknames: {},
                    companyCards,
                },
            },
        };
    }

    // A domain feed's fundID is the domain's account ID, so the workspace can only come from the feed itself.
    it('resolves the workspace a feed links to', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS'})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: true});
    });

    // A feed's policy IDs come from the back end in whatever case it sent them, while the Onyx key is upper case.
    // Missing the workspace here reads as the cardholder not being able to fix the feed, which is the bug this resolves.
    it('resolves a workspace the feed names in a different case', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['ws']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS'})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: true});
    });

    it('falls back to the preferred policy when the feed links to none', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {preferredPolicy: 'WS'}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS'})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: true});
    });

    // The link is only worth offering on a workspace the cardholder can act in, so one they can fix the feed on wins
    // over one that would show them the same problem again.
    it('prefers a linked workspace the user can fix the feed on', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['MEMBER', 'ADMIN']}});
        const policies: OnyxCollection<Policy> = {
            policy_MEMBER: createTestPolicy({id: 'MEMBER', role: CONST.POLICY.ROLE.USER}),
            policy_ADMIN: createTestPolicy({id: 'ADMIN'}),
        };

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'ADMIN', isAdmin: true});
    });

    // A card admin is not a workspace admin but is exactly who the Company cards page lets fix a feed, so the role
    // alone would send them to ask somebody else to do what they can do themselves.
    it('offers the link to a card admin who is not a workspace admin', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', role: CONST.POLICY.ROLE.CARD_ADMIN, type: CONST.POLICY.TYPE.CORPORATE})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: true});
    });

    // The Company cards page is read-only for an auditor, so the link would open a page with the fix banner hidden.
    it('does not offer the link to an auditor of the linked workspace', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', role: CONST.POLICY.ROLE.AUDITOR, type: CONST.POLICY.TYPE.CORPORATE})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: false});
    });

    // A member cannot open the page at all, so the link would land on Not Found.
    it('does not offer the link to a member of the linked workspace', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', role: CONST.POLICY.ROLE.USER})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: false});
    });

    // An orphan feed names no workspace at all, so the fund is all that is left to go on.
    it('falls back to the workspace backing the fund when the feed names none', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS', policyAccountID: fundID})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, currentUserLogin)).toEqual({policyID: 'WS', isAdmin: true});
    });

    // The personal details that hold the login load separately from the policies, so a row rendered before they
    // arrive must still offer the link rather than telling an admin to ask themselves.
    it('offers the link when the login has not loaded yet', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS'})};

        expect(getAssignedCardFeedAccess(card, cardFeeds, policies, undefined)).toEqual({policyID: 'WS', isAdmin: true});
    });

    it('returns nothing for a card without a fundID', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS']}});
        const policies: OnyxCollection<Policy> = {policy_WS: createTestPolicy({id: 'WS'})};

        expect(getAssignedCardFeedAccess({bank, domainName: '', fundID: undefined}, cardFeeds, policies, currentUserLogin)).toEqual({policyID: undefined, isAdmin: false});
    });
});

describe('buildCardsData', () => {
    const emptyIllustrations = createMock<IllustrationsType>({});
    const emptyCompanyCardIcons = createMock<CompanyCardFeedIcons>({});

    it('uses cardTitle as the subtitle identifier when cardTitle is set', () => {
        // Given a company card with both a user-defined cardTitle and a masked cardName
        const card = createTestCard({
            cardID: 1,
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
            fundID: '5001',
            cardName: '480801XXXXXX2554',
            nameValuePairs: createCardNameValuePairs({cardTitle: 'My Business Card'}),
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        });
        const cardList: CardList = {1: card};

        // When building the card filter items
        const items = buildCardsData({}, cardList, {}, [], emptyIllustrations, emptyCompanyCardIcons);

        // Then the subtitle (cardName) uses the authoritative cardTitle
        expect(items[0].cardName).toBe('My Business Card');
    });

    it('uses cardTitle as the list item title (text) when set', () => {
        // Given a card with a user-defined cardTitle
        const card = createTestCard({
            cardID: 2,
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
            fundID: '5001',
            cardName: '480801XXXXXX2554',
            nameValuePairs: createCardNameValuePairs({cardTitle: 'My Business Card'}),
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        });
        const cardList: CardList = {2: card};

        // When building the card filter items
        const items = buildCardsData({}, cardList, {}, [], emptyIllustrations, emptyCompanyCardIcons);

        // Then the main title shows the user-defined name
        expect(items[0].text).toBe('My Business Card');
    });

    it("falls back to the owner's display name as the title when cardTitle is not set", () => {
        // Given a card with no user-defined title but an owner with a display name
        const card = createTestCard({
            cardID: 3,
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
            fundID: '5001',
            accountID: 100,
            cardName: '480801XXXXXX2554',
            nameValuePairs: undefined,
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        });
        const cardList: CardList = {3: card};
        const personalDetailsList: PersonalDetailsList = {100: createMock({accountID: 100, displayName: 'Jane Smith'})};

        // When building the card filter items
        const items = buildCardsData({}, cardList, personalDetailsList, [], emptyIllustrations, emptyCompanyCardIcons);

        // Then the owner's display name is used as the title
        expect(items[0].text).toBe('Jane Smith');
    });
});

describe('getPolicyIDsNamedByCardFeeds', () => {
    const fundID = 1234;
    const bank = cardFeedAmericaExpressMock;
    const card = {bank, domainName: 'acme-corp.com', fundID: String(fundID)};

    function createCompanyCardFeeds(companyCards: NonNullable<NonNullable<CardFeeds['settings']>['companyCards']>): OnyxCollection<CardFeeds> {
        return {
            [`sharedNVP_private_domain_member_${fundID}`]: {
                settings: {
                    companyCardNicknames: {},
                    companyCards,
                },
            },
        };
    }

    // These IDs decide which policies a consumer loads. Returning none leaves the workspace unresolved, which reads
    // as the cardholder not being an admin of it.
    it('collects every workspace a feed links to', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS1', 'WS2']}});

        expect(getPolicyIDsNamedByCardFeeds([card], cardFeeds)).toEqual(['WS1', 'WS2']);
    });

    it('collects the preferred policy as well as the linked ones', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS1'], preferredPolicy: 'WS2'}});

        expect(getPolicyIDsNamedByCardFeeds([card], cardFeeds)).toEqual(['WS1', 'WS2']);
    });

    it('lists a workspace two cards share only once', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS1']}});

        expect(getPolicyIDsNamedByCardFeeds([card, {...card, bank}], cardFeeds)).toEqual(['WS1']);
    });

    it('skips the empty entries a feed can carry', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['', 'WS1'], preferredPolicy: ''}});

        expect(getPolicyIDsNamedByCardFeeds([card], cardFeeds)).toEqual(['WS1']);
    });

    it('returns nothing for a feed that names no workspace', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {}});

        expect(getPolicyIDsNamedByCardFeeds([card], cardFeeds)).toEqual([]);
    });

    it('returns nothing for a card without a fundID', () => {
        const cardFeeds = createCompanyCardFeeds({[bank]: {linkedPolicyIDs: ['WS1']}});

        expect(getPolicyIDsNamedByCardFeeds([{bank, domainName: '', fundID: undefined}], cardFeeds)).toEqual([]);
    });
});

describe('getCombinedCardFeedsFromAllFeeds forceReimbursable', () => {
    const domainID = 1234;
    const feed = cardFeedAmericaExpressMock;
    const getFeed = (result: ReturnType<typeof getCombinedCardFeedsFromAllFeeds>) => Object.values(result).at(0);

    function buildFeeds(companyCard: Partial<CustomCardFeedData>, oAuthForceReimbursable?: FeedReimbursable): OnyxCollection<CardFeeds> {
        return {
            [`sharedNVP_private_domain_member_${domainID}`]: {
                settings: {
                    companyCards: {[feed]: companyCard},
                    oAuthAccountDetails: {[feed]: {accountList: [], credentials: '', expiration: 0, ...(oAuthForceReimbursable ? {forceReimbursable: oAuthForceReimbursable} : {})}},
                },
            },
        };
    }

    it('prefers the pending optimistic value over the stale OAuth value', () => {
        const result = getCombinedCardFeedsFromAllFeeds(
            buildFeeds({forceReimbursable: 'force_yes', pendingFields: {forceReimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}, 'force_no'),
        );
        expect(getFeed(result)?.forceReimbursable).toBe('force_yes');
        expect(getFeed(result)?.pendingFields?.forceReimbursable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
    });

    it('shows the rolled-back value and keeps the error after a failure', () => {
        const errors = {1: 'error'};
        const result = getCombinedCardFeedsFromAllFeeds(buildFeeds({forceReimbursable: 'force_no', errorFields: {forceReimbursable: errors}}, 'force_no'));
        expect(getFeed(result)?.forceReimbursable).toBe('force_no');
        expect(getFeed(result)?.errorFields?.forceReimbursable).toEqual(errors);
    });

    it('keeps the OAuth value when the local rollback cleared the setting', () => {
        const result = getCombinedCardFeedsFromAllFeeds(buildFeeds({forceReimbursable: undefined, errorFields: {forceReimbursable: {1: 'error'}}}, 'default_yes'));
        expect(getFeed(result)?.forceReimbursable).toBe('default_yes');
    });

    it('leaves OAuth data untouched when there is no local reimbursable change', () => {
        const result = getCombinedCardFeedsFromAllFeeds(buildFeeds({forceReimbursable: 'force_yes'}, 'force_no'));
        expect(getFeed(result)?.forceReimbursable).toBe('force_no');
    });
});

describe('getCombinedCardFeedsFromAllFeeds liabilityType', () => {
    const domainID = 1234;
    const feed = cardFeedAmericaExpressMock;

    it.each(['pending', 'failed', 'saved'])('preserves local liability feedback for a %s change without overriding unrelated OAuth settings', (state) => {
        // Given stale OAuth liability and metadata that would otherwise hide a local save or rollback
        const localValue = CONST.COMPANY_CARDS.DELETE_TRANSACTIONS.ALLOW;
        const oAuthValue = CONST.COMPANY_CARDS.DELETE_TRANSACTIONS.RESTRICT;
        const errors = {1: 'Save failed'};
        const feeds: OnyxCollection<CardFeeds> = {
            [`sharedNVP_private_domain_member_${domainID}`]: {
                settings: {
                    companyCards: {
                        [feed]: {
                            liabilityType: localValue,
                            forceReimbursable: 'force_yes',
                            ...(state === 'pending' ? {pendingFields: {liabilityType: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}} : {}),
                            ...(state === 'failed' ? {errorFields: {liabilityType: errors}} : {}),
                        },
                    },
                    oAuthAccountDetails: {
                        [feed]: {
                            accountList: [],
                            credentials: '',
                            expiration: 0,
                            liabilityType: oAuthValue,
                            forceReimbursable: 'force_no',
                            pendingFields: {forceReimbursable: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            errorFields: {forceReimbursable: errors},
                        },
                    },
                },
            },
        };

        // When feed settings and OAuth details are combined for display
        const combinedFeed = Object.values(getCombinedCardFeedsFromAllFeeds(feeds)).at(0);

        // Then local feedback wins only while needed, and unrelated OAuth properties retain their precedence
        expect(combinedFeed?.liabilityType).toBe(state === 'saved' ? oAuthValue : localValue);
        expect(combinedFeed?.pendingFields?.liabilityType).toBe(state === 'pending' ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined);
        expect(combinedFeed?.errorFields?.liabilityType).toEqual(state === 'failed' ? errors : undefined);
        expect(combinedFeed?.forceReimbursable).toBe('force_no');
        expect(combinedFeed?.pendingFields?.forceReimbursable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        expect(combinedFeed?.errorFields?.forceReimbursable).toEqual(errors);
    });
});

describe('getCombinedCardFeedsFromAllFeeds customFeedName', () => {
    const domainID = 1234;
    const feed = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CSV}1` as const;
    const layoutName = 'Corporate Visa export';
    const getFeed = (result: ReturnType<typeof getCombinedCardFeedsFromAllFeeds>) => Object.values(result).at(0);

    function buildFeeds(nickname: string | undefined): OnyxCollection<CardFeeds> {
        return {
            [`sharedNVP_private_domain_member_${domainID}`]: {
                settings: {
                    companyCards: {[feed]: {uploadLayoutSettings: {layoutName}}},
                    ...(nickname === undefined ? {} : {companyCardNicknames: {[feed]: nickname}}),
                },
            },
        };
    }

    it('falls back to the CSV layout name when the nickname is an empty string', () => {
        // Given a CSV feed whose nickname the server sent as an empty string
        const allFeeds = buildFeeds('');

        // When the feeds are combined for display
        const result = getCombinedCardFeedsFromAllFeeds(allFeeds);

        // Then the empty nickname counts as no nickname, so the feed is named after its layout instead of the generic CSV name
        expect(getFeed(result)?.customFeedName).toBe(layoutName);
    });

    it('falls back to the CSV layout name when there is no nickname', () => {
        // Given a CSV feed that has never been renamed
        const allFeeds = buildFeeds(undefined);

        // When the feeds are combined for display
        const result = getCombinedCardFeedsFromAllFeeds(allFeeds);

        // Then the feed is named after its layout
        expect(getFeed(result)?.customFeedName).toBe(layoutName);
    });

    it('keeps a nickname the admin set over the CSV layout name', () => {
        // Given a CSV feed the admin renamed
        const allFeeds = buildFeeds('Team cards');

        // When the feeds are combined for display
        const result = getCombinedCardFeedsFromAllFeeds(allFeeds);

        // Then the admin's name wins over the layout name
        expect(getFeed(result)?.customFeedName).toBe('Team cards');
    });
});
