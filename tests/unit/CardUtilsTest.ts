import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type {FeedKeysWithAssignedCards} from '@hooks/useFeedKeysWithAssignedCards';

import type IllustrationsType from '@styles/theme/illustrations/types';

import CONST from '@src/CONST';
import type {CombinedCardFeeds} from '@src/hooks/useCardFeeds';
import IntlStore from '@src/languages/IntlStore';
import type * as CardArtworkColorsModule from '@src/libs/CardArtworkColors';
import {
    canResolveTransactionCard,
    canSettleExpensifyCardBalance,
    checkIfNewFeedConnected,
    doesCardFeedExist,
    feedHasCards,
    filterAllInactiveCards,
    filterInactiveCards,
    filterInactiveCardsForWorkspace,
    forEachAssignedCard,
    formatCardExpiration,
    formatMaskedCardName,
    getAllCardsForWorkspace,
    getAssignedCardSortKey,
    getBankCardDetailsImage,
    getBankName,
    getBrokenConnectionUrlToFixPersonalCard,
    getCardConnectionStatusDisplay,
    getCardDescription,
    getCardDescriptionForSearchTable,
    getCardFeedIcon,
    getCardFeedWithDomainID,
    getCardHintText,
    getCardNameError,
    getCardsByCardholderName,
    getCardSettings,
    getCommercialFeedCardDescription,
    getQueuedExpensifyCardSettlement,
    getCompanyCardCustomName,
    getCompanyCardDescription,
    getCompanyCardFeed,
    getCompanyCardFeedWithDomainIDForCard,
    getCompanyFeeds,
    getConnectionBankAccountsForReconciliation,
    getCSVFeedType,
    getCustomFeedNameFromFeeds,
    getCustomOrFormattedFeedName,
    getDefaultCommercialFeedDisplayName,
    getDefaultExpensifyCardLimitType,
    getDisplayedExpensifyCardLimitType,
    getExpensifyCardLimitChangeWarningKey,
    getExpensifyCardLimitError,
    getExpensifyCardLimitTypeChangeWarningKey,
    getExpensifyCardNewAvailableSpend,
    getDisplayableExpensifyCards,
    getDisplayableThirdPartyCards,
    getDomainByFundID,
    getDomainOrWorkspaceAccountID,
    getEligibleBankAccountsForCard,
    getEligibleBankAccountsForUkEuCard,
    getExpensifyCardEnrollmentRoute,
    getExpensifyCardFeedIDs,
    getFeedNameForDisplay,
    getFeedType,
    getFilteredCardList,
    getLinkedPolicyIDsFromExpensifyCardSettings,
    getMonthFromExpirationDateString,
    getOriginalCompanyFeeds,
    getPlaidCountryForFeed,
    getPlaidInstitutionIconUrl,
    getPlaidInstitutionId,
    getPolicyLinkedExpensifyCardFeedIDs,
    getSelectedFeed,
    getTranslationKeyForCardStatus,
    getVisibleExpensifyCardLimitTypes,
    getWalletProviderNameKey,
    getYearFromExpirationDateString,
    hasActiveExpensifyCard,
    hasAssignedCardMatching,
    hasCardConnectionIssue,
    hasCardPendingDigitalWalletApproval,
    hasIssuedExpensifyCard,
    hasOnlyOneCardToAssign,
    shouldConfirmExpensifyCardLimitTypeChange,
    shouldShowExpensifyCardFixedLimitType,
    isBrokenConnectionPastDismissThreshold,
    isCardAlreadyAssigned,
    isCardConnectionBroken,
    isCardDetailsLoadingError,
    isCardFrozen,
    isLastScrapePastDismissThreshold,
    isCSVFeedOrExpensifyCard,
    isCSVUploadFeed,
    isCustomFeed as isCustomFeedCardUtils,
    isDirectFeed as isDirectFeedCardUtils,
    isActiveCard,
    isActiveExpensifyCard,
    isCardPendingDigitalWalletApproval,
    isExpensifyCard,
    isExpensifyCardFullySetUp,
    isExpensifyCardLimitType,
    isExpensifyCardPending,
    isExpiredCard,
    isMatchingCard,
    isPersonalCard,
    isTravelCardTransaction,
    isUkEuExpensifyCard,
    lastFourNumbersFromCardName,
    maskCardNumber,
    shouldShowPhoneNumberStep,
    getIssueNewCardDataFromCard,
    getIssueNewCardShippingStepCount,
    getIssueNewCardStartStepIndex,
    shouldShowShippingAddressStep,
    sortCardsByCardholderName,
    splitCardFeedWithDomainID,
    toMonthlySettlementDate,
} from '@src/libs/CardUtils';
import DateUtils from '@src/libs/DateUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {SpendRuleForm} from '@src/types/form';
import type {
    BankAccountList,
    Card,
    CardFeeds,
    CardList,
    CompanyCardFeed,
    CompanyCardFeedWithDomainID,
    Domain,
    ExpensifyCardSettings,
    ExpensifyCardSettingsBase,
    PersonalDetailsList,
    Policy,
    Transaction,
    WorkspaceCardsList,
} from '@src/types/onyx';
import type {IssueNewCard} from '@src/types/onyx/Card';
import type {CardFeedWithNumber, CompanyFeeds} from '@src/types/onyx/CardFeeds';
import type {Connections} from '@src/types/onyx/Policy';
import type {ACHDataReimbursementAccount} from '@src/types/onyx/ReimbursementAccount';
import type IconAsset from '@src/types/utils/IconAsset';

import type {FC} from 'react';
import type {OnyxCollection} from 'react-native-onyx';
import type {SvgProps} from 'react-native-svg';

import {buildFeedKeysWithAssignedCards} from '@selectors/Card';
import * as fs from 'fs';
import lodashSortBy from 'lodash/sortBy';
import * as path from 'path';

import createRandomCard, {createRandomCompanyCard, createRandomExpensifyCard} from '../utils/collections/card';
import createMock from '../utils/createMock';
import {formatPhoneNumber, localeCompare, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const shortDate = '0924';
const shortDateSlashed = '09/24';
const shortDateHyphen = '09-24';
const longDate = '092024';
const longDateSlashed = '09/2024';
const longDateHyphen = '09-2024';
const expectedMonth = '09';
const expectedYear = '2024';

const directFeedBanks = [
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT,
    CONST.COMPANY_CARD.FEED_BANK_NAME.BANK_OF_AMERICA,
    CONST.COMPANY_CARD.FEED_BANK_NAME.BREX,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK,
    CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.WELLS_FARGO,
];

// OAuth/Plaid feeds that require oAuthAccountDetails (matches backend: isOAuthBank || isPlaidBank)
const oAuthAndPlaidFeedTypes: CompanyCardFeed[] = [
    CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.BANK_OF_AMERICA,
    CONST.COMPANY_CARD.FEED_BANK_NAME.BREX,
    CONST.COMPANY_CARD.FEED_BANK_NAME.WELLS_FARGO,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT,
    CONST.COMPANY_CARD.FEED_BANK_NAME.MOCK_BANK,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Plaid institution IDs are dynamic runtime feed names that CompanyCardFeed cannot represent.
    'plaid.ins_123456' as CompanyCardFeed,
];

// Non-direct feeds that should show even WITHOUT oAuthAccountDetails (when feedKeysWithCards is NOT provided)
const nonDirectFeedTypes: CompanyCardFeed[] = [
    CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
    CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_1205,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CSV,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD,
    CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.PEX,
];

// Commercial feeds (isCustomFeed = true) — always shown regardless of card data
const commercialFeedTypes: CompanyCardFeed[] = [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD, CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX];

// "Gray zone" feeds: NOT commercial (isCustomFeed = false) AND NOT direct (isDirectFeed = false)
// These are only shown when they have assigned cards.
const grayZoneFeedTypes: CompanyCardFeed[] = [
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_1205,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CSV,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD,
    CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE,
    CONST.COMPANY_CARD.FEED_BANK_NAME.PEX,
];

const companyCardsCustomFeedSettings = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {
        pending: false,
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {
        liabilityType: 'personal',
    },
    [CONST.EXPENSIFY_CARD.BANK]: {
        liabilityType: 'personal',
    },
};
const numberedMasterCardFeed: CardFeedWithNumber = `${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}1`;
const numberedVisaFeed: CardFeedWithNumber = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}1`;
const numberedVisaFeedWithGap: CardFeedWithNumber = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}3`;
const companyCardsCustomFeedSettingsWithNumbers: CombinedCardFeeds = {
    [`${numberedMasterCardFeed}#1`]: {
        pending: true,
        domainID: 1,
        feed: numberedMasterCardFeed,
    },
    [`${numberedVisaFeed}#1`]: {
        liabilityType: 'personal',
        domainID: 1,
        feed: numberedVisaFeed,
    },
};
const companyCardsCustomVisaFeedSettingsWithNumbers: CombinedCardFeeds = {
    [`${numberedVisaFeed}#1`]: {
        pending: false,
        domainID: 1,
        feed: numberedVisaFeed,
    },
    [`${numberedVisaFeedWithGap}#1`]: {
        pending: false,
        domainID: 1,
        feed: numberedVisaFeedWithGap,
    },
};

const companyCardsDirectFeedSettings = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
        liabilityType: 'personal',
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: {
        liabilityType: 'personal',
    },
};
const companyCardsSettingsWithoutExpensifyBank = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {
        pending: false,
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {
        liabilityType: 'personal',
    },
    ...companyCardsDirectFeedSettings,
};

const companyCardsSettingsWithPendingRemovedFeeds = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {
        pending: true,
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {
        pending: false,
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX]: {
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    },
};

const oAuthAccountDetails = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
        accountList: ['CREDIT CARD...6607', 'CREDIT CARD...5501'],
        credentials: 'xxxxx',
        expiration: 1730998958,
    },
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: {
        accountList: ['CREDIT CARD...1233', 'CREDIT CARD...5678', 'CREDIT CARD...4444', 'CREDIT CARD...3333', 'CREDIT CARD...7788'],
        credentials: 'xxxxx',
        expiration: 1730998959,
    },
};

const directFeedCardsSingleList: WorkspaceCardsList = {
    // eslint-disable-next-line hosted/naming-convention
    '21570652': {
        accountID: 18439984,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
        cardID: 21570652,
        cardName: 'CREDIT CARD...5501',
        domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
        fraud: 'none',
        lastFourPAN: '5501',
        lastScrape: '',
        lastUpdated: '',
        lastScrapeResult: 200,
        scrapeMinDate: '2024-08-27',
        state: 3,
    },
};

const directFeedCardsMultipleList: WorkspaceCardsList = {
    // eslint-disable-next-line hosted/naming-convention
    '21570655': {
        accountID: 18439984,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
        cardID: 21570655,
        cardName: 'CREDIT CARD...5678',
        domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
        fraud: 'none',
        lastFourPAN: '5678',
        lastScrape: '',
        lastUpdated: '',
        lastScrapeResult: 200,
        scrapeMinDate: '2024-08-27',
        state: 3,
    },
    // eslint-disable-next-line hosted/naming-convention
    '21570656': {
        accountID: 18439984,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
        cardID: 21570656,
        cardName: 'CREDIT CARD...4444',
        domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
        fraud: 'none',
        lastFourPAN: '5678',
        lastScrape: '',
        lastUpdated: '',
        lastScrapeResult: 403,
        scrapeMinDate: '2024-08-27',
        state: 3,
    },
};
const customFeedCardsList: WorkspaceCardsList = {
    // eslint-disable-next-line hosted/naming-convention
    '21310091': {
        accountID: 18439984,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
        cardID: 21310091,
        cardName: '480801XXXXXX2554',
        domainName: 'expensify-policy41314f4dc5ce25af.exfy',
        fraud: 'none',
        lastFourPAN: '2554',
        lastUpdated: '',
        lastScrape: '2024-11-27 11:00:53',
        scrapeMinDate: '2024-10-17',
        state: 3,
    },
};
customFeedCardsList.cardList = {
    // eslint-disable-next-line hosted/naming-convention
    '480801XXXXXX2111': 'ENCRYPTED_CARD_NUMBER',
    // eslint-disable-next-line hosted/naming-convention
    '480801XXXXXX2554': 'ENCRYPTED_CARD_NUMBER',
    // eslint-disable-next-line hosted/naming-convention
    '480801XXXXXX2566': 'ENCRYPTED_CARD_NUMBER',
};
const customFeedName = 'Custom feed name';
const unknownFeed = 'ofx.chase.com';

const combinedCardFeeds: CombinedCardFeeds = {
    [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#11111111`]: {
        liabilityType: 'personal',
        pending: false,
        domainID: 11111111,
        customFeedName: 'Custom feed name',
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
    },
    [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#12345`]: {
        liabilityType: 'personal',
        pending: false,
        domainID: 12345,
        customFeedName: 'Custom feed name 2',
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
    },
    [`${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}#11111111`]: {
        pending: true,
        domainID: 11111111,
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
    },
    [`${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#22222222`]: {
        liabilityType: 'personal',
        domainID: 22222222,
        accountList: ['CREDIT CARD...6607', 'CREDIT CARD...5501'],
        credentials: 'xxxxx',
        expiration: 1730998958,
        pending: false,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
    },
    [`${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#12345`]: {
        liabilityType: 'personal',
        domainID: 12345,
        accountList: ['CREDIT CARD...6607', 'CREDIT CARD...5501'],
        credentials: 'xxxxx',
        expiration: 1730998958,
        pending: false,
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
    },
    [`${CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE}#11111111`]: {
        liabilityType: 'personal',
        domainID: 11111111,
        accountList: ['CREDIT CARD...1233', 'CREDIT CARD...5678', 'CREDIT CARD...4444', 'CREDIT CARD...3333', 'CREDIT CARD...7788'],
        credentials: 'xxxxx',
        expiration: 1730998959,
        pending: false,
        feed: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
    },
};

const combinedCardFeedsWithExpensifyCard: CombinedCardFeeds = {
    ...combinedCardFeeds,
    [`${CONST.EXPENSIFY_CARD.BANK}#11111111`]: {
        domainID: 11111111,
        pending: false,
        feed: CONST.EXPENSIFY_CARD.BANK,
    },
};

const policyWithCardsEnabled = createMock<Policy>({
    areExpensifyCardsEnabled: true,
});

const policyWithCardsDisabled = createMock<Policy>({
    areExpensifyCardsEnabled: false,
});

const cardSettingsWithPaymentBankAccountID = createMock<ExpensifyCardSettings>({
    US: {
        paymentBankAccountID: 12345,
    },
});

const cardSettingsWithoutPaymentBankAccountID = createMock<ExpensifyCardSettings>({
    US: {
        paymentBankAccountID: undefined,
    },
});

// Settings kept at the top level instead of under a program key, which are not read as a card program
const topLevelOnlyCardSettings = createMock<ExpensifyCardSettings & ExpensifyCardSettingsBase>({
    paymentBankAccountID: 12345,
    limit: 50000,
    currentBalance: 1000,
    remainingLimit: 49000,
    linkedPolicyIDs: ['policyID'],
});

const cardFeedsCollection: Record<string, CardFeeds> = {
    // Policy with both custom and direct feeds
    FAKE_ID_1: {
        settings: {
            companyCardNicknames: {
                [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: customFeedName,
            },
            companyCards: {...companyCardsCustomFeedSettings, ...companyCardsDirectFeedSettings},
            oAuthAccountDetails,
        },
    },
    // Policy with pending and removed feeds
    FAKE_ID_2: {
        settings: {
            companyCards: companyCardsSettingsWithPendingRemovedFeeds,
        },
    },
};

/* eslint-disable hosted/naming-convention */
const allCardsList = createMock<OnyxCollection<WorkspaceCardsList>>({
    [`cards_11111111_${CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE}`]: directFeedCardsMultipleList,
    [`cards_11111111_${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}1`]: customFeedCardsList,
    [`cards_22222222_${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}`]: directFeedCardsSingleList,
    [`cards_11111111_${CONST.EXPENSIFY_CARD.BANK}`]: {
        '21570657': {
            accountID: 18439984,
            bank: CONST.EXPENSIFY_CARD.BANK,
            cardID: 21570657,
            cardName: 'CREDIT CARD...5644',
            domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
            fraud: 'none',
            lastFourPAN: '',
            lastScrape: '',
            lastUpdated: '',
            state: 2,
        },
    },
    [`cards_10101_${CONST.EXPENSIFY_CARD.BANK}`]: {
        '21570657': {
            accountID: 18439984,
            bank: CONST.EXPENSIFY_CARD.BANK,
            cardID: 21570657,
            cardName: 'CREDIT CARD...5644',
            domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
            fraud: 'none',
            lastFourPAN: '',
            lastScrape: '',
            lastUpdated: '',
            state: 2,
        },
    },
});

const mockIcon = (iconName: string): IconAsset => ({uri: iconName});
function MockSvgIllustration() {
    return null;
}
const mockSvgIllustration: FC<SvgProps> = MockSvgIllustration;

const mockIllustrations = createMock<IllustrationsType>({
    EmptyStateBackgroundImage: mockSvgIllustration,
    ExampleCheckES: {uri: 'ExampleCheckES'},
    ExampleCheckEN: {uri: 'ExampleCheckEN'},
    WorkspaceProfile: {uri: 'WorkspaceProfile'},
    ExpensifyApprovedLogo: mockSvgIllustration,
    GenericCompanyCard: mockIcon('GenericCompanyCard'),
    GenericCSVCompanyCardLarge: mockIcon('GenericCSVCompanyCardLarge'),
    GenericCompanyCardLarge: mockIcon('GenericCompanyCardLarge'),
});
type CompanyCardFeedIconsMock = Parameters<typeof getCardFeedIcon>[2];
type CompanyCardBankIconsMock = Parameters<typeof getBankCardDetailsImage>[2];

const mockCompanyCardFeedIcons: CompanyCardFeedIconsMock = {
    VisaCompanyCardDetailLarge: mockIcon('VisaCompanyCardDetailLarge'),
    AmexCardCompanyCardDetailLarge: mockIcon('AmexCardCompanyCardDetailLarge'),
    MasterCardCompanyCardDetailLarge: mockIcon('MasterCardCompanyCardDetailLarge'),
    BankOfAmericaCompanyCardDetailLarge: mockIcon('BankOfAmericaCompanyCardDetailLarge'),
    CapitalOneCompanyCardDetailLarge: mockIcon('CapitalOneCompanyCardDetailLarge'),
    ChaseCompanyCardDetailLarge: mockIcon('ChaseCompanyCardDetailLarge'),
    CitibankCompanyCardDetailLarge: mockIcon('CitibankCompanyCardDetailLarge'),
    WellsFargoCompanyCardDetailLarge: mockIcon('WellsFargoCompanyCardDetailLarge'),
    BrexCompanyCardDetailLarge: mockIcon('BrexCompanyCardDetailLarge'),
    StripeCompanyCardDetailLarge: mockIcon('StripeCompanyCardDetailLarge'),
    PlaidCompanyCardDetailLarge: mockIcon('PlaidCompanyCardDetailLarge'),
    ExpensifyCardImage: mockIcon('ExpensifyCardImage'),
};
const mockCompanyCardBankIcons: CompanyCardBankIconsMock = {
    AmexCardCompanyCardDetail: mockIcon('AmexCardCompanyCardDetail'),
    BankOfAmericaCompanyCardDetail: mockIcon('BankOfAmericaCompanyCardDetail'),
    CapitalOneCompanyCardDetail: mockIcon('CapitalOneCompanyCardDetail'),
    ChaseCompanyCardDetail: mockIcon('ChaseCompanyCardDetail'),
    CitibankCompanyCardDetail: mockIcon('CitibankCompanyCardDetail'),
    WellsFargoCompanyCardDetail: mockIcon('WellsFargoCompanyCardDetail'),
    BrexCompanyCardDetail: mockIcon('BrexCompanyCardDetail'),
    StripeCompanyCardDetail: mockIcon('StripeCompanyCardDetail'),
    MasterCardCompanyCardDetail: mockIcon('MasterCardCompanyCardDetail'),
    VisaCompanyCardDetail: mockIcon('VisaCompanyCardDetail'),
    PlaidCompanyCardDetail: mockIcon('PlaidCompanyCardDetail'),
};

describe('CardUtils', () => {
    describe('Expiration date formatting', () => {
        it('Should format expirationDate month and year to MM/YYYY', () => {
            expect(getMonthFromExpirationDateString(longDateSlashed)).toBe(expectedMonth);
            expect(getYearFromExpirationDateString(longDateSlashed)).toBe(expectedYear);
        });

        it('Should format expirationDate month and year to MM-YYYY', () => {
            expect(getMonthFromExpirationDateString(longDateHyphen)).toBe(expectedMonth);
            expect(getYearFromExpirationDateString(longDateHyphen)).toBe(expectedYear);
        });

        it('Should format expirationDate month and year to MMYYYY', () => {
            expect(getMonthFromExpirationDateString(longDate)).toBe(expectedMonth);
            expect(getYearFromExpirationDateString(longDate)).toBe(expectedYear);
        });

        it('Should format expirationDate month and year to MM/YY', () => {
            expect(getMonthFromExpirationDateString(shortDateSlashed)).toBe(expectedMonth);
            expect(getYearFromExpirationDateString(shortDateSlashed)).toBe(expectedYear);
        });

        it('Should format expirationDate month and year to MM-YY', () => {
            expect(getMonthFromExpirationDateString(shortDateHyphen)).toBe(expectedMonth);
            expect(getYearFromExpirationDateString(shortDateHyphen)).toBe(expectedYear);
        });

        it('Should format expirationDate month and year to MMYY', () => {
            expect(getMonthFromExpirationDateString(shortDate)).toBe(expectedMonth);
            expect(getYearFromExpirationDateString(shortDate)).toBe(expectedYear);
        });

        it('Should format to MM/YYYY given MM/YY', () => {
            expect(formatCardExpiration(shortDateSlashed)).toBe(longDateSlashed);
            expect(formatCardExpiration(shortDateSlashed)).toBe(longDateSlashed);
        });

        it('Should format to  MM/YYYY given MMYY', () => {
            expect(formatCardExpiration(shortDate)).toBe(longDateSlashed);
            expect(formatCardExpiration(shortDate)).toBe(longDateSlashed);
        });
    });

    describe('isCustomFeed', () => {
        it('Should return true for the custom visa feed with no number', () => {
            const customFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const isCustomFeed = isCustomFeedCardUtils(customFeed);
            expect(isCustomFeed).toBe(true);
        });

        it('Should return true for the custom visa feed with a number', () => {
            const customFeed = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}1` as const;
            const isCustomFeed = isCustomFeedCardUtils(customFeed);
            expect(isCustomFeed).toBe(true);
        });

        it('Should return true for the custom mastercard feed with no number', () => {
            const customFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD;
            const isCustomFeed = isCustomFeedCardUtils(customFeed);
            expect(isCustomFeed).toBe(true);
        });

        it('Should return true for the custom mastercard feed with a number', () => {
            const customFeed = `${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}3` as const;
            const isCustomFeed = isCustomFeedCardUtils(customFeed);
            expect(isCustomFeed).toBe(true);
        });

        it('Should return true for the custom amex feed with no number', () => {
            const customFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX;
            const isCustomFeed = isCustomFeedCardUtils(customFeed);
            expect(isCustomFeed).toBe(true);
        });

        it('Should return true for the custom amex feed with a number', () => {
            const customFeed = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX}2` as const;
            const isCustomFeed = isCustomFeedCardUtils(customFeed);
            expect(isCustomFeed).toBe(true);
        });

        it('Should return true for the mock commercial feed', () => {
            // Given a mock commercial feed.
            const customFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK;

            // When checking whether it is a custom feed.
            const isCustomFeed = isCustomFeedCardUtils(customFeed);

            // Then it is treated as a custom feed.
            expect(isCustomFeed).toBe(true);
        });

        test.each(directFeedBanks)('Should return false for the direct feed %s', (directFeed) => {
            const isCustomFeed = isCustomFeedCardUtils(directFeed);
            expect(isCustomFeed).toBe(false);
        });
    });

    describe('isDirectFeed', () => {
        test.each(oAuthAndPlaidFeedTypes)('Should return true for the OAuth/Plaid feed %s', (feed) => {
            expect(isDirectFeedCardUtils(feed)).toBe(true);
        });

        it('Should return true for a Plaid feed with a different institution ID', () => {
            expect(isDirectFeedCardUtils('plaid.ins_129663')).toBe(true);
        });

        it('Should return true for an OldDot OAuth feed variant with a number suffix', () => {
            expect(isDirectFeedCardUtils('oauth.americanexpressfdx.com 2003')).toBe(true);
        });

        test.each(nonDirectFeedTypes)('Should return false for the non-direct feed %s', (feed) => {
            expect(isDirectFeedCardUtils(feed)).toBe(false);
        });

        it('Should return false for the Expensify Card', () => {
            expect(isDirectFeedCardUtils(CONST.EXPENSIFY_CARD.BANK)).toBe(false);
        });

        it('Should return false for undefined', () => {
            expect(isDirectFeedCardUtils(undefined)).toBe(false);
        });
    });

    describe('getOriginalCompanyFeeds', () => {
        it('Should return both custom and direct feeds with filtered out "Expensify Card" bank', () => {
            const companyFeeds = getOriginalCompanyFeeds(cardFeedsCollection.FAKE_ID_1);
            expect(companyFeeds).toStrictEqual(companyCardsSettingsWithoutExpensifyBank);
        });

        it('Should return only feeds that are not pending/removed', () => {
            const companyFeeds = getOriginalCompanyFeeds(cardFeedsCollection.FAKE_ID_2);
            expect(Object.keys(companyFeeds).length).toStrictEqual(1);
        });

        it('Should return empty object if undefined is passed', () => {
            const companyFeeds = getOriginalCompanyFeeds(undefined);
            expect(companyFeeds).toStrictEqual({});
        });

        test.each(nonDirectFeedTypes)('Should include non-direct feed %s even without oAuthAccountDetails', (feed) => {
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        test.each(oAuthAndPlaidFeedTypes)('Should include OAuth/Plaid feed %s when oAuthAccountDetails is present', (feed) => {
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                    oAuthAccountDetails: {
                        [feed]: {
                            accountList: ['CREDIT CARD...1234'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        test.each(oAuthAndPlaidFeedTypes)('Should NOT filter OAuth/Plaid feed %s when allWorkspaceCards is not provided (no card data to decide)', (feed) => {
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        test.each(oAuthAndPlaidFeedTypes)('Should filter out OAuth/Plaid feed %s when allWorkspaceCards is provided but empty and no oAuthAccountDetails', (feed) => {
            const domainID = 12345;
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).not.toContain(feed);
        });

        it('Should filter out stale direct and gray-zone feeds in a mixed scenario when allWorkspaceCards is provided', () => {
            const domainID = 12345;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE]: {pending: false},
                    },
                    oAuthAccountDetails: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
                            accountList: ['CREDIT CARD...6607'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            const feedKeys = Object.keys(companyFeeds);

            // Commercial feeds should remain
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD);

            // Chase has oAuthAccountDetails so it should remain
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);

            // CapitalOne has no oAuthAccountDetails AND no cards — filtered (stale direct feed)
            expect(feedKeys).not.toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE);

            // Stripe is gray-zone with no cards — filtered
            expect(feedKeys).not.toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE);
        });

        it('Should NOT filter any direct feeds in a mixed scenario when allWorkspaceCards is not provided', () => {
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: {pending: false},
                    },
                    oAuthAccountDetails: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
                            accountList: ['CREDIT CARD...6607'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds);
            const feedKeys = Object.keys(companyFeeds);

            // All feeds should remain since no card data was provided to filter
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE);
        });

        it('Should filter out direct feed when allWorkspaceCards is provided and oAuthAccountDetails object exists but feed key is missing', () => {
            const domainID = 12345;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.BREX]: {pending: false},
                    },
                    oAuthAccountDetails: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
                            accountList: ['CREDIT CARD...6607'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            const feedKeys = Object.keys(companyFeeds);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
            expect(feedKeys).not.toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.BREX);
        });

        // --- Card-based fallback tests: no oAuthAccountDetails, but has assigned cards ---

        test.each(oAuthAndPlaidFeedTypes)('Should keep direct feed %s without oAuthAccountDetails when it has assigned cards', (feed) => {
            const domainID = 12345;
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${feed}`]: true,
            };
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        // --- No oAuthAccountDetails AND no assigned cards → filtered out ---

        test.each(oAuthAndPlaidFeedTypes)('Should filter out direct feed %s without oAuthAccountDetails AND without cards', (feed) => {
            const domainID = 12345;
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).not.toContain(feed);
        });

        // --- Has oAuthAccountDetails but no assigned cards → still shown ---

        test.each(oAuthAndPlaidFeedTypes)('Should keep direct feed %s with oAuthAccountDetails even when it has no assigned cards', (feed) => {
            const domainID = 12345;
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                    oAuthAccountDetails: {
                        [feed]: {
                            accountList: ['CREDIT CARD...9999'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        // --- Has both oAuthAccountDetails AND assigned cards → shown ---

        test.each(oAuthAndPlaidFeedTypes)('Should keep direct feed %s when it has both oAuthAccountDetails AND assigned cards', (feed) => {
            const domainID = 12345;
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${feed}`]: true,
            };
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                    oAuthAccountDetails: {
                        [feed]: {
                            accountList: ['CREDIT CARD...9999'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        // --- OldDot-style feed variants with space in key ---

        it('Should keep an OldDot OAuth feed (key with space) when it has assigned cards despite no oAuthAccountDetails', () => {
            const domainID = 67890;
            const feedName: CardFeedWithNumber = 'oauth.americanexpressfdx.com 3000';
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feedName]: {pending: false},
                    },
                },
            });
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${feedName}`]: true,
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            expect(Object.keys(companyFeeds)).toContain(feedName);
        });

        it('Should filter out an OldDot OAuth feed (key with space) with no oAuthAccountDetails and no cards', () => {
            const domainID = 67890;
            const feedName: CardFeedWithNumber = 'oauth.americanexpressfdx.com 3000';
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        [feedName]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).not.toContain(feedName);
        });

        // --- Mixed scenario with card fallback across feed types ---

        it('Should correctly handle a mix of feed types with varying oAuthAccountDetails and cards', () => {
            const domainID = 11111;
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        // Commercial feeds — always shown
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {pending: false},
                        // Direct feed with oAuthAccountDetails and no cards — shown
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {pending: false},
                        // Direct feed with no oAuthAccountDetails but has cards — shown
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: {pending: false},
                        // Direct feed with no oAuthAccountDetails and no cards — filtered
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.BREX]: {pending: false},
                        // Plaid feed with no oAuthAccountDetails but has cards — shown
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Plaid institution IDs are dynamic runtime feed keys that CompanyCardFeed cannot represent.
                        ['plaid.ins_999' as CompanyCardFeed]: {pending: false},
                        // Plaid feed with no oAuthAccountDetails and no cards — filtered
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Plaid institution IDs are dynamic runtime feed keys that CompanyCardFeed cannot represent.
                        ['plaid.ins_000' as CompanyCardFeed]: {pending: false},
                        // Gray-zone feed with assigned cards — shown
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE]: {pending: false},
                        // Gray-zone feed without assigned cards — filtered
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD]: {pending: false},
                        // Gray-zone feed without assigned cards — filtered
                        // cspell:disable-next-line
                        ['capitalonecards' as CompanyCardFeed]: {pending: false}, // eslint-disable-line @typescript-eslint/no-unsafe-type-assertion -- This legacy feed key is accepted at runtime but is not modeled by CompanyCardFeed.
                    },
                    oAuthAccountDetails: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: {
                            accountList: ['CREDIT CARD...6607'],
                            credentials: 'xxxxx',
                            expiration: 1730998958,
                        },
                    },
                },
            });
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE}`]: true,
                [`${domainID}_plaid.ins_999`]: true,
                [`${domainID}_${CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE}`]: true,
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            const feedKeys = Object.keys(companyFeeds);

            // Commercial — always shown
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD);

            // Direct feed with oAuthAccountDetails — shown
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);

            // Direct feed with cards but no oAuthAccountDetails — shown
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE);
            expect(feedKeys).toContain('plaid.ins_999');

            // Gray-zone feed with assigned cards — shown
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE);

            // Direct feed with neither oAuthAccountDetails nor cards — filtered
            expect(feedKeys).not.toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.BREX);
            expect(feedKeys).not.toContain('plaid.ins_000');

            // Gray-zone feeds without assigned cards — filtered
            expect(feedKeys).not.toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD);
            // cspell:disable-next-line
            expect(feedKeys).not.toContain('capitalonecards');
        });

        it('Should keep direct feed when cards exist with multiple cards assigned', () => {
            const domainID = 55555;
            const feedName = CONST.COMPANY_CARD.FEED_BANK_NAME.WELLS_FARGO;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [feedName]: {pending: false},
                    },
                },
            };
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${feedName}`]: true,
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            expect(Object.keys(companyFeeds)).toContain(feedName);
        });

        // --- Commercial feeds remain unaffected by allWorkspaceCards ---

        it('Should not filter commercial feeds even when allWorkspaceCards is provided and empty', () => {
            const domainID = 12345;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: {pending: false},
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            const feedKeys = Object.keys(companyFeeds);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.VISA);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD);
        });

        test.each(commercialFeedTypes)('Should keep commercial feed %s regardless of card data availability', (feed) => {
            const domainID = 12345;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        // --- Gray zone feeds (not commercial, not direct) ---

        test.each(grayZoneFeedTypes)('Should filter out gray-zone feed %s when feedKeysWithCards is provided but feed has no cards', (feed) => {
            const domainID = 12345;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).not.toContain(feed);
        });

        test.each(grayZoneFeedTypes)('Should keep gray-zone feed %s when it has assigned cards', (feed) => {
            const domainID = 12345;
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [feed]: {pending: false},
                    },
                },
            };
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${feed}`]: true,
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            expect(Object.keys(companyFeeds)).toContain(feed);
        });

        // cspell:disable-next-line
        it('Should filter out capitalonecards when it has no assigned cards', () => {
            const domainID = 12345;
            // cspell:disable-next-line
            const feedName = 'capitalonecards';
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This legacy feed key is accepted at runtime but is not modeled by CompanyCardFeed.
                        [feedName as CompanyCardFeed]: {pending: false},
                    },
                },
            });
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, {}, domainID);
            expect(Object.keys(companyFeeds)).not.toContain(feedName);
        });

        // cspell:disable-next-line
        it('Should keep capitalonecards when it has assigned cards', () => {
            const domainID = 12345;
            // cspell:disable-next-line
            const feedName = 'capitalonecards';
            const cardFeeds = createMock<CardFeeds>({
                settings: {
                    companyCards: {
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This legacy feed key is accepted at runtime but is not modeled by CompanyCardFeed.
                        [feedName as CompanyCardFeed]: {pending: false},
                    },
                },
            });
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`${domainID}_${feedName}`]: true,
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, domainID);
            expect(Object.keys(companyFeeds)).toContain(feedName);
        });

        it('Should not filter gray-zone feeds when feedKeysWithCards is not provided', () => {
            const cardFeeds: CardFeeds = {
                settings: {
                    companyCards: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.PEX]: {pending: false},
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.CSV]: {pending: false},
                    },
                },
            };
            const companyFeeds = getOriginalCompanyFeeds(cardFeeds);
            const feedKeys = Object.keys(companyFeeds);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.PEX);
            expect(feedKeys).toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV);
        });
    });

    describe('feedHasCards', () => {
        it('Should return true when the feed has a single assigned card', () => {
            const feedName = 'oauth.chase.com';
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                '12345_oauth.chase.com': true,
            };
            expect(feedHasCards(feedName, 12345, feedKeysWithCards)).toBe(true);
        });

        it('Should return true when the feed has multiple assigned cards', () => {
            const feedName = CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE;
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`12345_${feedName}`]: true,
            };
            expect(feedHasCards(feedName, 12345, feedKeysWithCards)).toBe(true);
        });

        it('Should return true for a Plaid feed with assigned cards', () => {
            const feedName = 'plaid.ins_123456';
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                '99999_plaid.ins_123456': true,
            };
            expect(feedHasCards(feedName, 99999, feedKeysWithCards)).toBe(true);
        });

        it('Should return true for an OldDot-style feed key (with space) with assigned cards', () => {
            const feedName = 'oauth.americanexpressfdx.com 3000';
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                '67890_oauth.americanexpressfdx.com 3000': true,
            };
            expect(feedHasCards(feedName, 67890, feedKeysWithCards)).toBe(true);
        });

        it('Should return false when the feed has no matching entry in allWorkspaceCards', () => {
            const feedKeysWithCards: FeedKeysWithAssignedCards = {};
            expect(feedHasCards('oauth.chase.com', 12345, feedKeysWithCards)).toBe(false);
        });

        it('Should return false when allWorkspaceCards is undefined', () => {
            expect(feedHasCards('oauth.chase.com', 12345, undefined)).toBe(false);
        });

        it('Should return false when domainID is 0', () => {
            expect(feedHasCards('oauth.chase.com', 0, {})).toBe(false);
        });

        it('Should return false when card entry only has cardList (unassigned) with no assigned cards', () => {
            const feedKeysWithCards: FeedKeysWithAssignedCards = {};
            expect(feedHasCards(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, 12345, feedKeysWithCards)).toBe(false);
        });

        it('Should return false when cards exist for a different domain ID', () => {
            const feedName = 'oauth.chase.com';
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                '99999_oauth.chase.com': true,
            };
            expect(feedHasCards(feedName, 12345, feedKeysWithCards)).toBe(false);
        });

        it('Should return false when cards exist for a different feed name on the same domain', () => {
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`12345_${CONST.COMPANY_CARD.FEED_BANK_NAME.BREX}`]: true,
            };
            expect(feedHasCards(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, 12345, feedKeysWithCards)).toBe(false);
        });

        it('Should return true when there are cards alongside a cardList property', () => {
            const feedName = CONST.COMPANY_CARD.FEED_BANK_NAME.WELLS_FARGO;
            const feedKeysWithCards: FeedKeysWithAssignedCards = {
                [`12345_${feedName}`]: true,
            };
            expect(feedHasCards(feedName, 12345, feedKeysWithCards)).toBe(true);
        });
    });

    describe('buildFeedKeysWithAssignedCards', () => {
        it('Should return empty object when allWorkspaceCards is undefined', () => {
            expect(buildFeedKeysWithAssignedCards(undefined)).toStrictEqual({});
        });

        it('Should return empty object when allWorkspaceCards is empty', () => {
            expect(buildFeedKeysWithAssignedCards({})).toStrictEqual({});
        });

        it('Should return empty object when entries only have cardList (no assigned cards)', () => {
            const cardsWithList = createMock<WorkspaceCardsList>({});
            cardsWithList.cardList = {
                'CREDIT CARD...1234': 'encrypted_value',
            };
            const allWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                cards_12345_oauth_chase_com: cardsWithList,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({});
        });

        it('Should include CSV feed keys even when entries only have cardList', () => {
            const csvFeed = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CSV}_123456_`;
            const cardsWithList = createMock<WorkspaceCardsList>({});
            cardsWithList.cardList = {
                'CREDIT CARD...1234': 'encrypted_value',
            };
            const allWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                [`cards_12345_${csvFeed}`]: cardsWithList,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({
                [`12345_${csvFeed}`]: true,
            });
        });

        it('Should extract feed keys that have assigned cards', () => {
            const chaseCards = createMock<WorkspaceCardsList>({'1001': {}});
            const brexCards = createMock<WorkspaceCardsList>({});
            brexCards.cardList = {
                'CREDIT CARD...5678': 'encrypted_value',
            };
            const plaidCards = createMock<WorkspaceCardsList>({'2001': {}});
            const allWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                'cards_12345_oauth.chase.com': chaseCards,
                'cards_12345_oauth.brex.com': brexCards,
                'cards_67890_plaid.ins_123456': plaidCards,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({
                '12345_oauth.chase.com': true,
                '67890_plaid.ins_123456': true,
            });
        });

        it('Should handle OldDot-style feed keys with spaces', () => {
            const oldDotCards = createMock<WorkspaceCardsList>({'3001': {}});
            const allWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                'cards_67890_oauth.americanexpressfdx.com 3000': oldDotCards,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({
                '67890_oauth.americanexpressfdx.com 3000': true,
            });
        });

        it('Should include entries that have both cardList and assigned cards', () => {
            const cardsWithListAndAssignment = createMock<WorkspaceCardsList>({});
            cardsWithListAndAssignment.cardList = {
                'CREDIT CARD...5678': 'encrypted_value',
            };
            cardsWithListAndAssignment['1001'] = createMock<Card>({
                cardID: 1001,
                bank: 'oauth.chase.com',
                accountID: 999,
                domainName: 'example.com',
                fundID: '12345',
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            });
            const allWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                'cards_12345_oauth.chase.com': cardsWithListAndAssignment,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({
                '12345_oauth.chase.com': true,
            });
        });

        it('Should skip null entries', () => {
            const plaidCards = createMock<WorkspaceCardsList>({'2001': {}});
            const allWorkspaceCards = createMock<NonNullable<OnyxCollection<WorkspaceCardsList>>>({
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This entry deliberately exercises the selector's runtime guard for null collection values.
                'cards_12345_oauth.chase.com': null as unknown as WorkspaceCardsList,
                'cards_67890_plaid.ins_123456': plaidCards,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({
                '67890_plaid.ins_123456': true,
            });
        });

        it('Should handle multiple feeds across different domains', () => {
            const firstChaseCards = createMock<WorkspaceCardsList>({'1001': {}});
            const secondChaseCards = createMock<WorkspaceCardsList>({'2001': {}});
            const plaidCards = createMock<WorkspaceCardsList>({});
            plaidCards.cardList = {'CARD...1': 'enc'};
            const allWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                'cards_11111_oauth.chase.com': firstChaseCards,
                'cards_22222_oauth.chase.com': secondChaseCards,
                'cards_11111_plaid.ins_999': plaidCards,
            });
            const result = buildFeedKeysWithAssignedCards(allWorkspaceCards);
            expect(result).toStrictEqual({
                '11111_oauth.chase.com': true,
                '22222_oauth.chase.com': true,
            });
        });
    });

    describe('getCompanyFeeds', () => {
        it('Should filter out Expensify Card bank by default', () => {
            const companyFeeds = getCompanyFeeds(combinedCardFeedsWithExpensifyCard);
            const feedKeys = Object.keys(companyFeeds);
            expect(feedKeys).not.toContain(`${CONST.EXPENSIFY_CARD.BANK}#11111111`);
        });

        it('Should filter out pending feeds when shouldFilterOutPendingFeeds is true', () => {
            const companyFeeds = getCompanyFeeds(combinedCardFeeds, false, true);
            const feedKeys = Object.keys(companyFeeds);
            expect(feedKeys).not.toContain(`${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}#11111111`);
        });

        it('Should filter out removed feeds when shouldFilterOutRemovedFeeds is true', () => {
            const companyFeeds = getCompanyFeeds(combinedCardFeeds, true, false);
            const feedKeys = Object.keys(companyFeeds);
            expect(feedKeys).not.toContain(`${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#22222222`);
        });

        it('Should return empty object if undefined is passed', () => {
            const companyFeeds = getCompanyFeeds(undefined);
            expect(companyFeeds).toStrictEqual({});
        });
    });

    describe('checkIfNewFeedConnected', () => {
        it('Should retain the Plaid feed after the initial feed update', () => {
            const plaidFeed = 'plaid.ins_123456#1' as CompanyCardFeedWithDomainID;
            const cardFeeds = createMock<CombinedCardFeeds>({
                [plaidFeed]: {
                    domainID: 1,
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Plaid institution IDs are dynamic runtime feed keys that CompanyCardFeed cannot represent.
                    feed: 'plaid.ins_123456' as CompanyCardFeed,
                    pending: false,
                },
            });

            expect(checkIfNewFeedConnected(cardFeeds, cardFeeds, 'ins_123456')).toEqual({isNewFeedConnected: plaidFeed, newFeed: undefined});
        });
    });

    describe('isCSVUploadFeed', () => {
        it('Should return true for ccupload feed', () => {
            expect(isCSVUploadFeed(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV)).toBe(true);
        });

        it('Should return true for ccupload feed with number suffix', () => {
            expect(isCSVUploadFeed('ccupload1')).toBe(true);
            expect(isCSVUploadFeed('ccupload4')).toBe(true);
        });

        it('Should return true for Classic csv feed', () => {
            expect(isCSVUploadFeed('csv')).toBe(true);
            expect(isCSVUploadFeed('csv1')).toBe(true);
        });

        it('Should return true for csv feed key with domain ID', () => {
            expect(isCSVUploadFeed('csv#123456')).toBe(true);
            expect(isCSVUploadFeed('ccupload1#158')).toBe(true);
        });

        it('Should return true regardless of case', () => {
            expect(isCSVUploadFeed('CCUpload1')).toBe(true);
            expect(isCSVUploadFeed('CSV1')).toBe(true);
        });

        it('Should return false for direct feeds', () => {
            expect(isCSVUploadFeed('oauth.chase.com')).toBe(false);
            expect(isCSVUploadFeed('plaid.ins_19')).toBe(false);
        });

        it('Should return false for custom feeds', () => {
            expect(isCSVUploadFeed(CONST.COMPANY_CARD.FEED_BANK_NAME.VISA)).toBe(false);
            expect(isCSVUploadFeed(CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD)).toBe(false);
        });

        it('Should return false for Expensify Card', () => {
            expect(isCSVUploadFeed(CONST.EXPENSIFY_CARD.BANK)).toBe(false);
        });

        it('Should return false for undefined or empty', () => {
            expect(isCSVUploadFeed(undefined)).toBe(false);
            expect(isCSVUploadFeed('')).toBe(false);
        });
    });

    describe('isCSVFeedOrExpensifyCard', () => {
        it('Should return true for CSV feed keys', () => {
            expect(isCSVFeedOrExpensifyCard('csv#123456')).toBe(true);
        });

        it('Should return true for ccupload feed keys', () => {
            expect(isCSVFeedOrExpensifyCard(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV)).toBe(true);
        });

        it('Should return true for Expensify Card feed key', () => {
            expect(isCSVFeedOrExpensifyCard('Expensify Card')).toBe(true);
        });

        it('Should return false for a direct bank feed', () => {
            expect(isCSVFeedOrExpensifyCard('plaid.ins_19')).toBe(false);
        });

        it('Should return false for a custom feed', () => {
            expect(isCSVFeedOrExpensifyCard(`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#12345`)).toBe(false);
        });
    });

    describe('getPlaidCountryForFeed', () => {
        const currencyList = {
            ETB: {symbol: 'Br', name: 'Ethiopian Birr', ISO4217: '230', countries: ['ET']},
        };

        it('Should return the feed country instead of the country of the workspace currency', () => {
            // Given a US Plaid feed linked to a workspace whose currency is ETB, which only maps to Ethiopia, a country Plaid does not support
            const feedCountry = CONST.COUNTRY.US;

            // When the country to reconnect the feed with is picked
            const country = getPlaidCountryForFeed(feedCountry, 'ETB', currencyList);

            // Then it is the feed's country, because Plaid rejects a link token request for Ethiopia
            expect(country).toBe(CONST.COUNTRY.US);
        });

        it('Should fall back to the country of the workspace currency when the feed has no country', () => {
            // Given a Plaid feed with no stored country on an ETB workspace
            const feedCountry = undefined;

            // When the country to reconnect the feed with is picked
            const country = getPlaidCountryForFeed(feedCountry, 'ETB', currencyList);

            // Then it comes from the workspace currency, since that is the only hint left
            expect(country).toBe('ET');
        });
    });

    describe('getSelectedFeed', () => {
        it('Should return last selected custom feed', () => {
            const lastSelectedCustomFeed: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#12345`;
            const selectedFeed = getSelectedFeed(lastSelectedCustomFeed, combinedCardFeeds);
            expect(selectedFeed).toBe(lastSelectedCustomFeed);
        });

        it('Should return last selected direct feed', () => {
            const lastSelectedDirectFeed: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#12345`;
            const selectedFeed = getSelectedFeed(lastSelectedDirectFeed, combinedCardFeeds);
            expect(selectedFeed).toBe(lastSelectedDirectFeed);
        });

        it('Should return the first available feed if lastSelectedFeed is undefined', () => {
            const lastSelectedFeed = undefined;
            const selectedFeed = getSelectedFeed(lastSelectedFeed, combinedCardFeeds);
            expect(selectedFeed).toBe(`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}#11111111`);
        });

        it('Should return undefined if lastSelectedFeed is undefined and there is no card feeds', () => {
            const lastSelectedFeed = undefined;
            const cardFeeds = undefined;
            const selectedFeed = getSelectedFeed(lastSelectedFeed, cardFeeds);
            expect(selectedFeed).toBe(undefined);
        });
    });

    describe('getDomainOrWorkspaceAccountID', () => {
        it('Should return the domain account that owns a domain feed', () => {
            const accountID = getDomainOrWorkspaceAccountID(7654321, {domainID: 1234567});
            expect(accountID).toBe(1234567);
        });

        it('Should return the workspace account when the feed has no domain', () => {
            const accountID = getDomainOrWorkspaceAccountID(7654321, {});
            expect(accountID).toBe(7654321);
        });

        it('Should return the workspace account when there is no feed data', () => {
            const accountID = getDomainOrWorkspaceAccountID(7654321, undefined);
            expect(accountID).toBe(7654321);
        });
    });

    describe('getCustomOrFormattedFeedName', () => {
        beforeAll(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });
        it('Should return custom name if exists', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const feedName = getCustomOrFormattedFeedName(translateLocal, feed, customFeedName);
            expect(feedName).toBe(customFeedName);
        });

        it('Should return formatted name if there is no custom name', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const customName = undefined;
            const feedName = getCustomOrFormattedFeedName(translateLocal, feed, customName);
            expect(feedName).toBe('Visa cards');
        });

        it('Should return undefined if no feed provided', () => {
            const feed = undefined;
            const feedName = getCustomOrFormattedFeedName(translateLocal, feed);
            expect(feedName).toBe(undefined);
        });

        it('Should return feed key name for unknown feed', () => {
            const companyCardNickname = '';
            const feedName = getCustomOrFormattedFeedName(translateLocal, unknownFeed, companyCardNickname);
            expect(feedName).toBe(unknownFeed);
        });

        const commercialFeedCases: Array<[Parameters<typeof getCustomOrFormattedFeedName>[1], string]> = [
            [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, 'Visa cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}1`, 'Visa 1 cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2`, 'Visa 2 cards'],
            [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD, 'Mastercard cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}1`, 'Mastercard 1 cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}2`, 'Mastercard 2 cards'],
            [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX, 'American Express cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX}1`, 'American Express 1 cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX}2`, 'American Express 2 cards'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}12345`, 'Visa 2 cards'],
        ];

        it.each(commercialFeedCases)('Should format commercial feed %s as %s', (feed, expectedFeedName) => {
            // Given a commercial feed whose slot must remain distinguishable without a nickname
            // When the shared title formatter includes the cards suffix
            const feedName = getCustomOrFormattedFeedName(translateLocal, feed);
            // Then the slot is preserved, including an explicit first slot
            expect(feedName).toBe(expectedFeedName);
        });

        const commercialFeedWithoutSuffixCases: Array<[Parameters<typeof getCustomOrFormattedFeedName>[1], string]> = [[`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2`, 'Visa 2']];

        it.each(commercialFeedWithoutSuffixCases)('Should format commercial feed %s without cards suffix as %s', (feed, expectedFeedName) => {
            const feedName = getCustomOrFormattedFeedName(translateLocal, feed, undefined, false);
            expect(feedName).toBe(expectedFeedName);
        });

        it('Should return custom name for numbered feed if custom name exists', () => {
            const numberedVisaFeedForCustomName: Parameters<typeof getCustomOrFormattedFeedName>[1] = `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2`;
            const feedName = getCustomOrFormattedFeedName(translateLocal, numberedVisaFeedForCustomName, customFeedName);
            expect(feedName).toBe(customFeedName);
        });

        it('Should prefer a nickname over a special commercial feed default', () => {
            // Given a special commercial feed with a nickname from the admin
            const feed = 'cdfaoc2' as Parameters<typeof getCustomOrFormattedFeedName>[1];
            // When its title is formatted with and without the cards suffix
            const withSuffix = getCustomOrFormattedFeedName(translateLocal, feed, customFeedName);
            const withoutSuffix = getCustomOrFormattedFeedName(translateLocal, feed, customFeedName, false);
            // Then the nickname wins in either consumer
            expect(withSuffix).toBe(customFeedName);
            expect(withoutSuffix).toBe(customFeedName);
        });
    });

    describe('getDefaultCommercialFeedDisplayName', () => {
        const defaultCommercialFeedCases: Array<[Parameters<typeof getDefaultCommercialFeedDisplayName>[0], string]> = [
            [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, 'Visa'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}1`, 'Visa 1'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2`, 'Visa 2'],
            [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD, 'Mastercard'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}1`, 'Mastercard 1'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD}2`, 'Mastercard 2'],
            [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX, 'American Express'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX}1`, 'American Express 1'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX}2`, 'American Express 2'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}12345`, 'Visa 2'],
        ];

        it.each(defaultCommercialFeedCases)('Should derive default display name for commercial feed %s as %s', (feed, expectedFeedName) => {
            // Given a commercial slot with no custom title
            // When its default name is derived
            const feedName = getDefaultCommercialFeedDisplayName(feed);
            // Then only slots without a suffix omit the number
            expect(feedName).toBe(expectedFeedName);
        });

        // cspell:words cdffoo cdfaocfoo
        const specialCommercialFeedCases = [
            ['cdf', 'Mastercard'],
            ['cdfaoc', 'AOC Solutions / Key Bank - Key2Purchase'],
            ['cdfaoc1', 'AOC Solutions / Key Bank - Key2Purchase 1'],
            ['cdfaoc2', 'AOC Solutions / Key Bank - Key2Purchase 2'],
            ['cdfkey', 'Key Bank - Key2Business'],
            ['cdfairplus', 'AirPlus'],
            ['cdfbmo', 'BMO'],
            ['cdfbrex', 'Brex'],
            ['cdfcitibank', 'Citi Mastercard'],
            ['vcfcitibank', 'Citi Visa'],
            ['vcfccf', 'Citi CCF'],
            ['vcfccf42', 'Citi CCF 42'],
            ['vcfcgi', 'Citi CGI'],
            ['cdfcsi', 'CSI Global'],
            ['cdfsdf', 'Diners Club SDF'],
            ['cdfdcf', 'Diners Club DCF'],
            ['cdfhsbc', 'HSBC Mastercard'],
            ['vcfhsbc', 'HSBC Visa'],
            ['vcfext', 'HSBC Visa External'],
            ['cdfvirt', 'Mastercard Virtual'],
            ['cdfseb', 'SEB Kort EuroCard'],
            ['cdfubt', 'UBT'],
            ['cdfwex', 'WEX'],
            ['vcfubs', 'UBS'],
            ['vcfintecoms', 'NBSA'],
            ['vcfbbva', 'BBVA'],
            ['vcffpcu', 'FPCU'],
            ['cdfhierarchy', 'Mastercard Hierarchy'],
            ['vcfhierarchy', 'Visa Hierarchy'],
            ['cdfvirthierarchy', 'Mastercard Virtual Hierarchy'],
            ['cdfcitihierarchy', 'Citi Mastercard Hierarchy'],
            ['vcfcgihierarchy', 'Citi CGI Hierarchy'],
            ['vcfccfhierarchy', 'Citi CCF Hierarchy'],
            ['vcfhsbchierarchy', 'HSBC Visa Hierarchy'],
            ['vcf', 'Visa'],
            ['vcfmock', 'Mock Commercial Feed'],
            ['vcfmock1', 'Mock Commercial Feed'],
            ['vcfmock2', 'Mock Commercial Feed 2'],
            ['gl1025', 'American Express'],
            ['gl1205', 'American Express Hierarchy'],
            ['gl12052', 'American Express Hierarchy 2'],
            ['vcfanzfav', 'ANZ NZ'],
            ['vcfanzfav1', 'ANZ NZ 1'],
            ['anzfav', 'ANZ NZ'],
            ['anzfav2', 'ANZ NZ 2'],
            ['vcfanz', 'ANZ'],
            ['cdffoo', 'Mastercard FOO'],
            ['cdfaocfoo2', 'AOC Solutions / Key Bank - Key2Purchase FOO2'],
            [`cdfaoc2${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}12345`, 'AOC Solutions / Key Bank - Key2Purchase 2'],
        ];

        it.each(specialCommercialFeedCases)('Should distinguish special commercial feed %s as %s', (feed, expectedFeedName) => {
            // Given a backend feed key that may share a prefix with another commercial feed
            // When its default title is derived using the most specific prefix
            const feedName = getDefaultCommercialFeedDisplayName(feed);
            // Then the provider, variant, and slot remain distinguishable
            expect(feedName).toBe(expectedFeedName);
        });
    });

    describe('doesCardFeedExist', () => {
        it('Should return true if feed exists in cardFeeds', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const exists = doesCardFeedExist(feed, cardFeedsCollection);
            expect(exists).toBe(true);
        });

        it('Should return false if feed has pendingAction delete', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX;
            const exists = doesCardFeedExist(feed, cardFeedsCollection);
            expect(exists).toBe(false);
        });

        it('Should return false if feed is undefined', () => {
            const feed = undefined;
            const exists = doesCardFeedExist(feed, cardFeedsCollection);
            expect(exists).toBe(false);
        });

        it('Should return false if cardFeeds is undefined', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const exists = doesCardFeedExist(feed, undefined);
            expect(exists).toBe(false);
        });

        it('Should return true for Expensify Card feed even though it is excluded from company feeds', () => {
            const feed = CONST.EXPENSIFY_CARD.BANK;
            const exists = doesCardFeedExist(feed, cardFeedsCollection);
            expect(exists).toBe(true);
        });

        it('Should return true for Expensify Card feed even with empty cardFeeds', () => {
            const feed = CONST.EXPENSIFY_CARD.BANK;
            const exists = doesCardFeedExist(feed, {});
            expect(exists).toBe(true);
        });
    });

    describe('getCustomFeedNameFromFeeds', () => {
        it('Should return custom feed name if it exists', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const customName = getCustomFeedNameFromFeeds(cardFeedsCollection, feed);
            expect(customName).toBe(customFeedName);
        });

        it('Should return undefined if no custom feed name exists', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
            const customName = getCustomFeedNameFromFeeds(cardFeedsCollection, feed);
            expect(customName).toBe(undefined);
        });

        it('Should return undefined if feed is undefined', () => {
            const feed = undefined;
            const customName = getCustomFeedNameFromFeeds(cardFeedsCollection, feed);
            expect(customName).toBe(undefined);
        });

        it('Should return undefined if cardFeeds is undefined', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const customName = getCustomFeedNameFromFeeds(undefined, feed);
            expect(customName).toBe(undefined);
        });
    });

    describe('getFeedNameForDisplay', () => {
        beforeAll(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });

        it('Should return "Deleted Feed" if feed does not exist', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX;
            const feedName = getFeedNameForDisplay(translateLocal, feed, {FAKE_ID_2: cardFeedsCollection.FAKE_ID_2});
            expect(feedName).toBe('Deleted feed');
        });

        it('Should return empty string when cardFeeds is undefined (loading state)', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
            const feedName = getFeedNameForDisplay(translateLocal, feed, undefined);
            expect(feedName).toBe('');
        });

        it('Should return custom name if provided via parameter', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const feedName = getFeedNameForDisplay(translateLocal, feed, {FAKE_ID_1: cardFeedsCollection.FAKE_ID_1}, customFeedName);
            expect(feedName).toBe(customFeedName);
        });

        it('Should return custom name from cardFeeds if no parameter provided', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const feedName = getFeedNameForDisplay(translateLocal, feed, cardFeedsCollection);
            expect(feedName).toBe(customFeedName);
        });

        it('Should return formatted feed name if no custom name exists', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
            const feedName = getFeedNameForDisplay(translateLocal, feed, {FAKE_ID_1: cardFeedsCollection.FAKE_ID_1});
            expect(feedName).toBe('Chase cards');
        });

        it('Should return empty string if feed is undefined', () => {
            const feed = undefined;
            const feedName = getFeedNameForDisplay(translateLocal, feed, {FAKE_ID_1: cardFeedsCollection.FAKE_ID_1});
            expect(feedName).toBe('');
        });

        it('Should return formatted name without "cards" suffix when shouldAddCardsSuffix is false', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
            const feedName = getFeedNameForDisplay(translateLocal, feed, {FAKE_ID_1: cardFeedsCollection.FAKE_ID_1}, undefined, false);
            expect(feedName).toBe('Chase');
        });
    });

    describe('lastFourNumbersFromCardName', () => {
        it('Should return last 4 numbers from the card name', () => {
            const lastFour = lastFourNumbersFromCardName('Business Card Cash - 3001');
            expect(lastFour).toBe('3001');
        });

        it('Should return empty string if card number does not have space', () => {
            const lastFour = lastFourNumbersFromCardName('480801XXXXXX2554');
            expect(lastFour).toBe('');
        });

        it('Should return empty string if card number does not have number in the end with dash', () => {
            const lastFour = lastFourNumbersFromCardName('Business Card Cash - Business');
            expect(lastFour).toBe('');
        });

        it('Should return last 4 numbers for an ellipsis name with a space (e.g. "CREDIT CARD...1234")', () => {
            const lastFour = lastFourNumbersFromCardName('CREDIT CARD...1234');
            expect(lastFour).toBe('1234');
        });

        it('Should return empty string for an ellipsis name without a space (e.g. "SomeCardName...1234")', () => {
            const lastFour = lastFourNumbersFromCardName('SomeCardName...1234');
            expect(lastFour).toBe('');
        });
    });

    describe('maskCardNumber', () => {
        it("Should return the card number divided into chunks of 4, with 'X' replaced by '•' if it's provided in the '480801XXXXXX2554' format", () => {
            const cardNumber = '480801XXXXXX2554';
            const maskedCardNumber = maskCardNumber(cardNumber, CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD);
            expect(maskedCardNumber).toBe('4808 01•• •••• 2554');
        });

        it('Should return card number without changes if it has empty space', () => {
            const cardNumber = 'CREDIT CARD...6607';
            const maskedCardNumber = maskCardNumber(cardNumber, CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
            expect(maskedCardNumber).toBe(cardNumber);
        });

        it("Should return the Amex direct feed card number divided into 4/6/5 chunks, with 'X' replaced by '•' if it's provided in '211944XXXXX6557' format", () => {
            const cardNumber = '211944XXXXX6557';
            const maskedCardNumber = maskCardNumber(cardNumber, CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT);
            expect(maskedCardNumber).toBe('2119 44•••• •6557');
        });

        it("Should return the Amex custom feed card number divided into 4/6/5 chunks, with 'X' replaced by '•' if it's provided in '211944XXXXX6557' format", () => {
            const cardNumber = '211944XXXXX6557';
            const maskedCardNumber = maskCardNumber(cardNumber, CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX);
            expect(maskedCardNumber).toBe('2119 44•••• •6557');
        });

        it('Should return masked card number even if undefined feed was provided', () => {
            const cardNumber = '480801XXXXXX2554';
            const maskedCardNumber = maskCardNumber(cardNumber, undefined);
            expect(maskedCardNumber).toBe('4808 01•• •••• 2554');
        });

        it('Should return empty string if invalid card name was provided', () => {
            const maskedCardNumber = maskCardNumber('', CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD);
            expect(maskedCardNumber).toBe('');
        });

        it('Should return card name without last 4 numbers', () => {
            const maskedCardNumber = maskCardNumber('Business Card Cash - 3001', undefined);
            expect(maskedCardNumber).toBe('Business Card Cash');
        });

        it('Should return CSV import card display name without 4-character formatting', () => {
            const maskedCardNumber = maskCardNumber('Checking', CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD);
            expect(maskedCardNumber).toBe('Checking');
        });

        it('Should return CSV import card display name as-is for longer names', () => {
            const maskedCardNumber = maskCardNumber('JustChecking', CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD);
            expect(maskedCardNumber).toBe('JustChecking');
        });
    });

    describe('getCardFeedName', () => {
        it('Should return a valid name if a valid feed was provided', () => {
            const feed = 'vcf';
            const feedName = getBankName(feed);
            expect(feedName).toBe('Visa');
        });

        it('Should return a valid name if an OldDot feed variation was provided', () => {
            const feed: CardFeedWithNumber = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT} 2003`;
            const feedName = getBankName(feed);
            expect(feedName).toBe('American Express');
        });

        it('Should return a valid name if a CSV imported feed variation was provided', () => {
            const feed = `cards_10101_${CONST.COMPANY_CARD.FEED_BANK_NAME.CSV}666`;
            const feedName = getBankName(feed);
            expect(feedName).toBe('CSV');
        });

        it('Should return empty string if invalid feed was provided', () => {
            const feed = 'vvcf';
            const feedName = getBankName(feed);
            expect(feedName).toBe('');
        });

        it('Should return empty string if feed is not provided (instead of TypeError crashing the app)', () => {
            const feed = undefined;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This test deliberately exercises the runtime guard for a missing required argument.
            const feedName = getBankName(feed as unknown as Parameters<typeof getBankName>[0]);
            expect(feedName).toBe('');
        });

        it('Should return the same value for repeated calls with the same feedType (cache)', () => {
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE;
            expect(getBankName(feed)).toBe('Chase');
            expect(getBankName(feed)).toBe('Chase');
        });

        it('Should match longest prefix first (e.g. AMEX_1205 before AMEX)', () => {
            const feedWithAmex1205Prefix = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_1205}something`;
            const feedName = getBankName(feedWithAmex1205Prefix);
            expect(feedName).toBe('American Express');
        });

        const canonicalDisplayFeedCases: Array<[Parameters<typeof getBankName>[0], string]> = [
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}2`, 'Visa'],
            [`${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX}2`, 'American Express'],
        ];

        it.each(canonicalDisplayFeedCases)('Should keep canonical bank name for display feed variant %s', (feed, expectedFeedName) => {
            const feedName = getBankName(feed);
            expect(feedName).toBe(expectedFeedName);
        });
    });

    describe('getCardFeedIcon', () => {
        it('Should return a valid illustration if a valid feed was provided', () => {
            const feed = 'vcf';
            const illustration = getCardFeedIcon(feed, mockIllustrations, mockCompanyCardFeedIcons);
            expect(illustration).toBe(mockCompanyCardFeedIcons.VisaCompanyCardDetailLarge);
        });

        it('Should return a valid illustration if an OldDot feed variation was provided', () => {
            const feed = 'oauth.americanexpressfdx.com 2003';
            const illustration = getCardFeedIcon(feed, mockIllustrations, mockCompanyCardFeedIcons);
            expect(illustration).toBe(mockCompanyCardFeedIcons.AmexCardCompanyCardDetailLarge);
        });

        it('Should return a valid illustration if a CSV imported feed variation was provided', () => {
            const feed = 'cards_2267989_ccupload666';
            const illustration = getCardFeedIcon(feed, mockIllustrations, mockCompanyCardFeedIcons);
            expect(illustration).toBe(mockIllustrations.GenericCSVCompanyCardLarge);
        });

        it('Should return valid illustration if a non-matching feed was provided', () => {
            const feed = '666';
            const illustration = getCardFeedIcon(feed, mockIllustrations, mockCompanyCardFeedIcons);
            expect(illustration).toBe(mockIllustrations.GenericCompanyCardLarge);
        });

        it.each([
            {name: 'returns the generic asset for undefined bank text', feed: undefined, expectedIcon: mockIllustrations.GenericCompanyCardLarge},
            {name: 'returns the generic asset for empty bank text', feed: '', expectedIcon: mockIllustrations.GenericCompanyCardLarge},
            {
                name: 'keeps Expensify prefix precedence over CSV infixes',
                feed: `${CONST.EXPENSIFY_CARD.BANK} TRAVEL_US ${CONST.COMPANY_CARD.FEED_BANK_NAME.CSV}`,
                expectedIcon: mockCompanyCardFeedIcons.ExpensifyCardImage,
            },
            {
                name: 'retains numbered Visa prefix variants',
                feed: `${CONST.COMPANY_CARD.FEED_BANK_NAME.VISA}3`,
                expectedIcon: mockCompanyCardFeedIcons.VisaCompanyCardDetailLarge,
            },
            {name: 'returns the generic asset for __proto__ bank text', feed: '__proto__', expectedIcon: mockIllustrations.GenericCompanyCardLarge},
            {name: 'returns the generic asset for constructor bank text', feed: 'constructor', expectedIcon: mockIllustrations.GenericCompanyCardLarge},
        ] satisfies Array<{name: string; feed: Parameters<typeof getCardFeedIcon>[0]; expectedIcon: ReturnType<typeof getCardFeedIcon>}>)('$name', ({feed, expectedIcon}) => {
            // Given raw bank text can be absent, empty, a legacy variant, an inherited property name, or an Expensify feed containing the CSV marker.
            // When the real resolver handles the unchanged input, it must preserve known-feed precedence and owned-entry fallback behavior.
            const illustration = getCardFeedIcon(feed, mockIllustrations, mockCompanyCardFeedIcons);
            // Then exact asset identity distinguishes the intended feed icon from a different valid illustration.
            expect(illustration).toBe(expectedIcon);
        });
    });

    describe('getBankCardDetailsImage', () => {
        it('Should return a valid illustration if a valid bank name was provided', () => {
            const bank = 'American Express';
            const illustration = getBankCardDetailsImage(bank, mockIllustrations, mockCompanyCardBankIcons);
            expect(illustration).toBe(mockCompanyCardBankIcons.AmexCardCompanyCardDetail);
        });

        it('Should return a valid illustration if Other bank name was provided', () => {
            const bank = 'Other';
            const illustration = getBankCardDetailsImage(bank, mockIllustrations, mockCompanyCardBankIcons);
            expect(illustration).toBe(mockIllustrations.GenericCompanyCard);
        });
    });

    describe('getFilteredCardList', () => {
        it('Should return filtered custom feed cards list as UnassignedCard array', () => {
            const cardsList = getFilteredCardList(customFeedCardsList, undefined, undefined);
            expect(cardsList).toStrictEqual([
                {cardName: '480801XXXXXX2111', cardID: 'ENCRYPTED_CARD_NUMBER'},
                {cardName: '480801XXXXXX2566', cardID: 'ENCRYPTED_CARD_NUMBER'},
            ]);
        });

        it('Should return filtered direct feed cards list with a single card (cardName equals cardID)', () => {
            const cardsList = getFilteredCardList(directFeedCardsSingleList, oAuthAccountDetails[CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE].accountList, undefined);
            expect(cardsList).toStrictEqual([{cardName: 'CREDIT CARD...6607', cardID: 'CREDIT CARD...6607'}]);
        });

        it('Should return filtered direct feed cards list with multiple cards (cardName equals cardID)', () => {
            const cardsList = getFilteredCardList(directFeedCardsMultipleList, oAuthAccountDetails[CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE].accountList, undefined);
            expect(cardsList).toStrictEqual([
                {cardName: 'CREDIT CARD...1233', cardID: 'CREDIT CARD...1233'},
                {cardName: 'CREDIT CARD...3333', cardID: 'CREDIT CARD...3333'},
                {cardName: 'CREDIT CARD...7788', cardID: 'CREDIT CARD...7788'},
            ]);
        });

        it('Should return empty array if no data was provided', () => {
            const cardsList = getFilteredCardList(undefined, undefined, undefined);
            expect(cardsList).toStrictEqual([]);
        });

        it('Should handle the case when all cards are already assigned in other workspaces', () => {
            const assignedCard1 = 'CREDIT CARD...5566';
            const assignedCard2 = 'CREDIT CARD...6677';

            const mockAllWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                cards_888888_feed: {
                    '11111': {
                        accountID: 999999,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                        cardID: 11111,
                        cardName: assignedCard1,
                        domainName: 'other-workspace.exfy',
                        state: 3,
                    },
                    '22222': {
                        accountID: 999999,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                        cardID: 22222,
                        cardName: assignedCard2,
                        domainName: 'other-workspace.exfy',
                        state: 3,
                    },
                },
            });

            const customFeedWithAllAssignedCards = createMock<WorkspaceCardsList>({});
            customFeedWithAllAssignedCards.cardList = {
                [assignedCard1]: 'ENCRYPTED_DATA',
                [assignedCard2]: 'ENCRYPTED_DATA',
            };
            const filteredCards = getFilteredCardList(customFeedWithAllAssignedCards, undefined, mockAllWorkspaceCards);
            expect(filteredCards).toStrictEqual([]);
        });

        it('Should filter out cards that are already assigned in another workspace (custom feed)', () => {
            const customFeedWorkspaceCardsList = createMock<WorkspaceCardsList>({
                '21310091': {
                    accountID: 18439984,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardID: 21310091,
                    cardName: '480801XXXXXX2554',
                    domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                    fraud: 'none',
                    lastFourPAN: '2554',
                    lastUpdated: '',
                    lastScrape: '2024-11-27 11:00:53',
                    scrapeMinDate: '2024-10-17',
                    state: 3,
                },
                '21310092': {
                    accountID: 18439985,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardID: 21310092,
                    cardName: '480801XXXXXX2666',
                    domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                    fraud: 'none',
                    lastFourPAN: '2666',
                    lastUpdated: '',
                    lastScrape: '2024-11-27 11:00:53',
                    scrapeMinDate: '2024-10-17',
                    state: 3,
                },
            });
            customFeedWorkspaceCardsList.cardList = {
                '480801XXXXXX2554': 'ENCRYPTED_CARD_NUMBER',
                '480801XXXXXX2666': 'ENCRYPTED_CARD_NUMBER',
            };

            const filteredCards = getFilteredCardList(customFeedWorkspaceCardsList, undefined, undefined);
            expect(filteredCards).toStrictEqual([]);
        });

        it('Should filter out cards that are already assigned in another workspace (direct feed)', () => {
            const assignedCard1 = 'CREDIT CARD...3344';
            const assignedCard2 = 'CREDIT CARD...3355';
            const unassignedCard = 'CREDIT CARD...6666';

            const mockAllWorkspaceCards = createMock<OnyxCollection<WorkspaceCardsList>>({
                cards_888888_feed: {
                    '67889': {
                        accountID: 999998,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
                        cardID: 67889,
                        cardName: assignedCard1,
                        domainName: 'other-workspace.exfy',
                        state: 3,
                    },
                    '67890': {
                        accountID: 999999,
                        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
                        cardID: 67890,
                        cardName: assignedCard2,
                        domainName: 'other-workspace.exfy',
                        state: 3,
                    },
                },
            });
            const accountList = [assignedCard1, assignedCard2, unassignedCard];
            const filteredCards = getFilteredCardList(undefined, accountList, mockAllWorkspaceCards);
            expect(filteredCards).toStrictEqual([{cardName: unassignedCard, cardID: unassignedCard}]);
        });

        it('Should filter parent cards only when a child card has matching digits for Amex Direct (FDX) feeds', () => {
            const amexDirectFeedName = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT}11111#domain123` as const;
            const accountList = ['Platinum Card - 11111', 'Platinum Card - JANE DOE - 11111', 'Platinum Card - JOHN SMITH - 33333'];
            const cardsList = getFilteredCardList(undefined, accountList, undefined, amexDirectFeedName);
            expect(cardsList).toStrictEqual([
                {cardName: 'Platinum Card - JANE DOE - 11111', cardID: 'Platinum Card - JANE DOE - 11111'},
                {cardName: 'Platinum Card - JOHN SMITH - 33333', cardID: 'Platinum Card - JOHN SMITH - 33333'},
            ]);
        });

        it('Should not filter parent cards when no child card has matching digits for Amex Direct feeds', () => {
            const amexDirectFeedName = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT}11111#domain123` as const;
            const accountList = ['Platinum Card - 11111', 'Platinum Card - JANE DOE - 22222', 'Platinum Card - JOHN SMITH - 33333'];
            const cardsList = getFilteredCardList(undefined, accountList, undefined, amexDirectFeedName);
            expect(cardsList).toStrictEqual([
                {cardName: 'Platinum Card - 11111', cardID: 'Platinum Card - 11111'},
                {cardName: 'Platinum Card - JANE DOE - 22222', cardID: 'Platinum Card - JANE DOE - 22222'},
                {cardName: 'Platinum Card - JOHN SMITH - 33333', cardID: 'Platinum Card - JOHN SMITH - 33333'},
            ]);
        });

        it('Should filter multiple parent cards across card programs for Amex Direct feeds', () => {
            const amexDirectFeedName = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT}11111#domain123` as const;
            const accountList = ['Platinum Card - 11111', 'Platinum Card - JANE DOE - 11111', 'Gold Card - 44444', 'Gold Card - JOHN SMITH - 44444'];
            const cardsList = getFilteredCardList(undefined, accountList, undefined, amexDirectFeedName);
            expect(cardsList).toStrictEqual([
                {cardName: 'Platinum Card - JANE DOE - 11111', cardID: 'Platinum Card - JANE DOE - 11111'},
                {cardName: 'Gold Card - JOHN SMITH - 44444', cardID: 'Gold Card - JOHN SMITH - 44444'},
            ]);
        });

        it('Should not filter cards for non-Amex Direct feeds', () => {
            const chaseFeedName = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#domain123` as const;
            const accountList = ['CREDIT CARD...6607', 'CREDIT CARD...5501'];
            const cardsList = getFilteredCardList(undefined, accountList, undefined, chaseFeedName);
            expect(cardsList).toStrictEqual([
                {cardName: 'CREDIT CARD...6607', cardID: 'CREDIT CARD...6607'},
                {cardName: 'CREDIT CARD...5501', cardID: 'CREDIT CARD...5501'},
            ]);
        });

        it('Should not filter cards when feedName is not provided', () => {
            const accountList = ['Card 1', 'Card 2', 'Card 3'];
            const cardsList = getFilteredCardList(undefined, accountList, undefined);
            expect(cardsList).toStrictEqual([
                {cardName: 'Card 1', cardID: 'Card 1'},
                {cardName: 'Card 2', cardID: 'Card 2'},
                {cardName: 'Card 3', cardID: 'Card 3'},
            ]);
        });
    });

    describe('hasOnlyOneCardToAssign', () => {
        it('should return true when there is exactly one unassigned card', () => {
            const cards = [{cardName: 'VISA ****1234', cardID: 'encrypted_123'}];
            expect(hasOnlyOneCardToAssign(cards)).toBe(true);
        });

        it('should return false when there are multiple unassigned cards', () => {
            const cards = [
                {cardName: 'VISA ****1234', cardID: 'encrypted_123'},
                {cardName: 'VISA ****5678', cardID: 'encrypted_456'},
            ];
            expect(hasOnlyOneCardToAssign(cards)).toBe(false);
        });

        it('should return false when there are no unassigned cards', () => {
            expect(hasOnlyOneCardToAssign([])).toBe(false);
        });
    });

    describe('getFeedType', () => {
        it('should return the feed name with a consecutive number, if there is already a feed with a number', () => {
            const feedType = getFeedType('vcf', companyCardsCustomFeedSettingsWithNumbers);
            expect(feedType).toBe('vcf2');
        });

        it('should return the feed name with 1, if there is already a feed without a number', () => {
            const feedType = getFeedType('vcf', companyCardsCustomFeedSettings);
            expect(feedType).toBe('vcf1');
        });

        it('should return the feed name with with the first smallest available number', () => {
            const feedType = getFeedType('vcf', companyCardsCustomVisaFeedSettingsWithNumbers);
            expect(feedType).toBe('vcf2');
        });

        it('should number mock commercial feeds', () => {
            // Given an existing numbered mock commercial feed.
            const cardFeeds = createMock<CombinedCardFeeds>({
                [`${CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK}1`]: {},
            });

            // When finding the next feed type.
            const feedType = getFeedType(CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK, cardFeeds);

            // Then the next number is returned.
            expect(feedType).toBe(`${CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK}2`);
        });
    });

    describe('getCSVFeedType', () => {
        it('returns the first gap when higher-numbered CSV feeds exist in companyCards only', () => {
            expect(
                getCSVFeedType(
                    createMock<CompanyFeeds>({
                        ccupload3: {pending: false},
                        ccupload7: {pending: false},
                    }),
                ),
            ).toBe('ccupload1');
        });

        it('returns ccupload2 when ccupload1 is already in companyCards', () => {
            expect(getCSVFeedType(createMock<CompanyFeeds>({ccupload1: {pending: false}}))).toBe('ccupload2');
        });

        it('returns ccupload1 when no CSV feeds exist', () => {
            expect(getCSVFeedType(undefined)).toBe('ccupload1');
        });
    });

    describe('hasIssuedExpensifyCard', () => {
        it('should return true when Expensify Card was issued for given workspace', () => {
            const workspaceAccountID = 11111111;
            expect(hasIssuedExpensifyCard(workspaceAccountID, allCardsList)).toBe(true);
        });

        it('should return false when Expensify Card was not issued for given workspace', () => {
            const workspaceAccountID = 11111111;
            expect(hasIssuedExpensifyCard(workspaceAccountID, {})).toBe(false);
        });

        it('should not erroneously return true when workspaceAccountID is 0', () => {
            const workspaceAccountID = 0;
            expect(hasIssuedExpensifyCard(workspaceAccountID, allCardsList)).toBe(false);
        });
    });

    describe('getAllCardsForWorkspace', () => {
        it.each([0, 9999])('includes only the matching linked domain feed at workspace account ID %s', (workspaceAccountID) => {
            // Given a linked domain feed and unrelated card lists with overlapping identifiers
            const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const card = createMock<Card>({cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN});
            const cardFeeds = {[getCardFeedWithDomainID(feed, 123)]: {domainID: 123, feed}};
            const cardLists: OnyxCollection<WorkspaceCardsList> = {
                [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}123_${feed}`]: {'1': card},
                [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}1234_${feed}`]: {'2': {...card, cardID: 2}},
                [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}123_${feed}2`]: {'3': {...card, cardID: 3}},
            };

            // When collecting the workspace's assigned cards
            const result = getAllCardsForWorkspace(workspaceAccountID, cardLists, cardFeeds);

            // Then combined feed keys resolve to the exact domain card collection
            expect(result).toEqual({'1': card});
        });

        it('should return all cards for a given workspace', () => {
            const workspaceAccountID = 11111111;
            expect(getAllCardsForWorkspace(workspaceAccountID, allCardsList)).toEqual({
                '21310091': {
                    accountID: 18439984,
                    bank: 'vcf',
                    cardID: 21310091,
                    cardName: '480801XXXXXX2554',
                    domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                    fraud: 'none',
                    lastFourPAN: '2554',
                    lastScrape: '2024-11-27 11:00:53',
                    lastUpdated: '',
                    scrapeMinDate: '2024-10-17',
                    state: 3,
                },
                '21570655': {
                    accountID: 18439984,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
                    cardID: 21570655,
                    cardName: 'CREDIT CARD...5678',
                    domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                    fraud: 'none',
                    lastFourPAN: '5678',
                    lastScrape: '',
                    lastScrapeResult: 200,
                    lastUpdated: '',
                    scrapeMinDate: '2024-08-27',
                    state: 3,
                },
                '21570656': {
                    accountID: 18439984,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE,
                    cardID: 21570656,
                    cardName: 'CREDIT CARD...4444',
                    domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                    fraud: 'none',
                    lastFourPAN: '5678',
                    lastScrape: '',
                    lastScrapeResult: 403,
                    lastUpdated: '',
                    scrapeMinDate: '2024-08-27',
                    state: 3,
                },
                '21570657': {
                    accountID: 18439984,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 21570657,
                    cardName: 'CREDIT CARD...5644',
                    domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                    state: 2,
                },
            });
        });
    });

    describe('isExpensifyCardFullySetUp', () => {
        it('should return true when policy has enabled cards and cardSettings has payment bank account ID', () => {
            const result = isExpensifyCardFullySetUp(policyWithCardsEnabled, cardSettingsWithPaymentBankAccountID);
            expect(result).toBe(true);
        });

        it('should return false when policy has disabled cards', () => {
            const result = isExpensifyCardFullySetUp(policyWithCardsDisabled, cardSettingsWithoutPaymentBankAccountID);
            expect(result).toBe(false);
        });

        it('should return false when cardSettings has no payment bank account ID', () => {
            const result = isExpensifyCardFullySetUp(policyWithCardsEnabled, cardSettingsWithoutPaymentBankAccountID);
            expect(result).toBe(false);
        });

        it('should return false when the settlement account is only at the top level of the settings', () => {
            // Given card settings that keep the settlement account at the top level instead of under a program key
            // When checking whether the Expensify Card is set up on a workspace with Expensify Cards enabled
            const result = isExpensifyCardFullySetUp(policyWithCardsEnabled, topLevelOnlyCardSettings);

            // Then it is not set up, because only a program's settings count
            expect(result).toBe(false);
        });

        it('should return false when cardSettings is undefined', () => {
            const result = isExpensifyCardFullySetUp(policyWithCardsEnabled, undefined);
            expect(result).toBe(false);
        });

        it('should return false when both policy and cardSettings are undefined', () => {
            const result = isExpensifyCardFullySetUp(undefined, undefined);
            expect(result).toBe(false);
        });
    });

    describe('getTranslationKeyForCardStatus', () => {
        it('maps STATE_NOT_ISSUED to pending order for physical cards', () => {
            expect(getTranslationKeyForCardStatus(CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED, false)).toBe('workspace.expensifyCard.statusPendingOrder');
        });

        it('maps NOT_ACTIVATED to shipped for physical cards', () => {
            expect(getTranslationKeyForCardStatus(CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED, false)).toBe('workspace.expensifyCard.statusShipped');
        });

        it('maps OPEN to active', () => {
            expect(getTranslationKeyForCardStatus(CONST.EXPENSIFY_CARD.STATE.OPEN, false)).toBe('workspace.expensifyCard.statusActive');
        });

        it('maps STATE_SUSPENDED to inactive', () => {
            expect(getTranslationKeyForCardStatus(CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED, false)).toBe('workspace.expensifyCard.statusInactive');
        });

        it('reports no status for a virtual card in a physical-only state', () => {
            expect(getTranslationKeyForCardStatus(CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED, true)).toBeUndefined();
            expect(getTranslationKeyForCardStatus(CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED, true)).toBeUndefined();
        });

        it('reports no status for an undefined or unrecognized state', () => {
            expect(getTranslationKeyForCardStatus(undefined, false)).toBeUndefined();
        });
    });

    describe('getDefaultExpensifyCardLimitType', () => {
        it('returns SMART when policy has approvals configured (approvalMode is ADVANCED)', () => {
            const policy = createMock<Policy>({
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            });

            expect(getDefaultExpensifyCardLimitType(policy)).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART);
        });

        it('returns SMART when policy has approvals configured (approvalMode is BASIC)', () => {
            const policy = createMock<Policy>({
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            });

            expect(getDefaultExpensifyCardLimitType(policy)).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART);
        });

        it('returns MONTHLY when policy has optional approvals (approvalMode is OPTIONAL)', () => {
            const policy = createMock<Policy>({
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
            });

            expect(getDefaultExpensifyCardLimitType(policy)).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY);
        });

        it('returns MONTHLY when policy type is PERSONAL (approvals are always optional)', () => {
            const policy = createMock<Policy>({
                type: CONST.POLICY.TYPE.PERSONAL,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            });

            expect(getDefaultExpensifyCardLimitType(policy)).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY);
        });

        it('returns SMART when policy is undefined (defaults to ADVANCED approval mode)', () => {
            expect(getDefaultExpensifyCardLimitType(undefined)).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART);
        });

        it('returns SMART when corporate policy has no approvalMode (defaults to ADVANCED)', () => {
            const policy = createMock<Policy>({
                type: CONST.POLICY.TYPE.CORPORATE,
            });

            expect(getDefaultExpensifyCardLimitType(policy)).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART);
        });
    });

    describe('getDisplayedExpensifyCardLimitType', () => {
        it('keeps a stored limit type', () => {
            // Given a card that already has a limit type, on a workspace whose default is a different type
            // When the displayed type is resolved
            const displayedLimitType = getDisplayedExpensifyCardLimitType(CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY);

            // Then the stored type is shown, because the default only fills in a missing type
            expect(displayedLimitType).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED);
        });

        it('uses the workspace default when the card has no stored limit type', () => {
            // Given a card issued before a limit type was stored, on a workspace that defaults to Monthly
            // When the displayed type is resolved
            const displayedLimitType = getDisplayedExpensifyCardLimitType(undefined, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY);

            // Then Monthly is shown, rather than the Smart limit that getTranslationKeyForLimitType falls back to for a missing type
            expect(displayedLimitType).toBe(CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY);
        });
    });

    describe('isExpensifyCardLimitType', () => {
        it.each(Object.values(CONST.EXPENSIFY_CARD.LIMIT_TYPES))('accepts the limit type %s', (limitType) => {
            // Given a limit type that a row of the card limit type picker can hold
            // When the limit type pages check the picked value before storing it
            const isLimitType = isExpensifyCardLimitType(limitType);

            // Then the value is accepted, so the page stores the picked limit type
            expect(isLimitType).toBe(true);
        });

        it.each(['annual', '', 1, undefined])('rejects %p, which is not a limit type', (value) => {
            // Given a value that no row of the card limit type picker holds
            // When the limit type pages check the picked value before storing it
            const isLimitType = isExpensifyCardLimitType(value);

            // Then the value is rejected, so the page keeps the limit type it already shows
            expect(isLimitType).toBe(false);
        });
    });

    describe('shouldShowExpensifyCardFixedLimitType', () => {
        it('hides Fixed when a monthly card has already spent its full unapproved limit', () => {
            const card = createMock<Card>({
                totalSpend: -5000,
                nameValuePairs: {
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
                    unapprovedExpenseLimit: 4000,
                },
            });

            expect(shouldShowExpensifyCardFixedLimitType(card)).toBe(false);
        });

        it('shows Fixed when spend is under the unapproved limit', () => {
            const card = createMock<Card>({
                totalSpend: -2000,
                nameValuePairs: {
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
                    unapprovedExpenseLimit: 4000,
                },
            });

            expect(shouldShowExpensifyCardFixedLimitType(card)).toBe(true);
        });

        it('shows Fixed when the current type is already Fixed', () => {
            const card = createMock<Card>({
                totalSpend: -5000,
                nameValuePairs: {
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED,
                    unapprovedExpenseLimit: 4000,
                },
            });

            expect(shouldShowExpensifyCardFixedLimitType(card)).toBe(true);
        });

        it('uses the fallback limit type when the card has no limitType', () => {
            const card = createMock<Card>({
                totalSpend: -5000,
                nameValuePairs: {
                    unapprovedExpenseLimit: 4000,
                },
            });

            expect(shouldShowExpensifyCardFixedLimitType(card)).toBe(true);
            expect(shouldShowExpensifyCardFixedLimitType(card, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY)).toBe(false);
        });
    });

    describe('getVisibleExpensifyCardLimitTypes', () => {
        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        });

        it('offers Smart, Monthly, and Fixed on a physical card that has not spent its limit', () => {
            // Given a physical card whose unapproved spend is still under the limit
            const card = createMock<Card>({
                totalSpend: -1000,
                nameValuePairs: {
                    isVirtual: false,
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
                    unapprovedExpenseLimit: 4000,
                },
            });

            // When the limit types this card can show are resolved
            const limitTypes = getVisibleExpensifyCardLimitTypes(card, policy);

            // Then Single Use is omitted, because it only exists on virtual cards
            expect(limitTypes).toEqual([CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY, CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED]);
        });

        it('hides Fixed when a monthly card has already spent its full unapproved limit', () => {
            // Given a monthly card that has already spent its full unapproved limit
            const card = createMock<Card>({
                totalSpend: -5000,
                nameValuePairs: {
                    isVirtual: false,
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
                    unapprovedExpenseLimit: 4000,
                },
            });

            // When the limit types this card can show are resolved
            const limitTypes = getVisibleExpensifyCardLimitTypes(card, policy);

            // Then Fixed is hidden, so the card cannot be switched onto a type that would decline new spend
            expect(limitTypes).toEqual([CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY]);
        });

        it('offers Single Use on a virtual card', () => {
            // Given a virtual card that has already spent its full unapproved limit
            const card = createMock<Card>({
                totalSpend: -5000,
                nameValuePairs: {
                    isVirtual: true,
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
                    unapprovedExpenseLimit: 4000,
                },
            });

            // When the limit types this card can show are resolved
            const limitTypes = getVisibleExpensifyCardLimitTypes(card, policy);

            // Then Single Use is offered and Fixed stays hidden
            expect(limitTypes).toEqual([CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE]);
        });
    });

    describe('shouldConfirmExpensifyCardLimitTypeChange', () => {
        const overLimitCard = createMock<Card>({
            unapprovedSpend: -5000,
            nameValuePairs: {
                limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
                unapprovedExpenseLimit: 4000,
            },
        });

        it('confirms switching from Monthly to Smart when unapproved spend is over the limit', () => {
            expect(shouldConfirmExpensifyCardLimitTypeChange(overLimitCard, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART)).toBe(true);
        });

        it('does not confirm switching from Monthly to Fixed', () => {
            expect(shouldConfirmExpensifyCardLimitTypeChange(overLimitCard, CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED)).toBe(false);
        });

        it('does not confirm when unapproved spend is under the limit', () => {
            const card = createMock<Card>({
                unapprovedSpend: -2000,
                nameValuePairs: {
                    limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
                    unapprovedExpenseLimit: 4000,
                },
            });

            expect(shouldConfirmExpensifyCardLimitTypeChange(card, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART)).toBe(false);
        });

        it('uses the fallback limit type when the card has no limitType', () => {
            const card = createMock<Card>({
                unapprovedSpend: -5000,
                nameValuePairs: {
                    unapprovedExpenseLimit: 4000,
                },
            });

            expect(shouldConfirmExpensifyCardLimitTypeChange(card, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART)).toBe(false);
            expect(shouldConfirmExpensifyCardLimitTypeChange(card, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY)).toBe(true);
        });
    });

    describe('getExpensifyCardLimitTypeChangeWarningKey', () => {
        it('warns about Smart Limit when the current type is Monthly or Fixed', () => {
            expect(getExpensifyCardLimitTypeChangeWarningKey(CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY)).toBe('workspace.expensifyCard.changeCardSmartLimitTypeWarning');
            expect(getExpensifyCardLimitTypeChangeWarningKey(CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED)).toBe('workspace.expensifyCard.changeCardSmartLimitTypeWarning');
        });

        it('warns about Monthly when the current type is Smart', () => {
            expect(getExpensifyCardLimitTypeChangeWarningKey(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART)).toBe('workspace.expensifyCard.changeCardMonthlyLimitTypeWarning');
        });
    });

    describe('getExpensifyCardNewAvailableSpend', () => {
        it('subtracts current spend from the new limit', () => {
            const card = createMock<Card>({
                availableSpend: 4000,
                nameValuePairs: {
                    unapprovedExpenseLimit: 10000,
                },
            });

            expect(getExpensifyCardNewAvailableSpend(card, 5000)).toBe(-1000);
            expect(getExpensifyCardNewAvailableSpend(card, 20000)).toBe(14000);
        });
    });

    describe('getExpensifyCardLimitChangeWarningKey', () => {
        it('returns the warning for the current limit type', () => {
            expect(getExpensifyCardLimitChangeWarningKey(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART)).toBe('workspace.expensifyCard.smartLimitWarning');
            expect(getExpensifyCardLimitChangeWarningKey(CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY)).toBe('workspace.expensifyCard.monthlyLimitWarning');
            expect(getExpensifyCardLimitChangeWarningKey(CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED)).toBe('workspace.expensifyCard.fixedLimitWarning');
            expect(getExpensifyCardLimitChangeWarningKey(undefined)).toBe('workspace.expensifyCard.fixedLimitWarning');
        });
    });

    describe('getCardNameError', () => {
        it('rejects empty, whitespace-only, and invisible-only names', () => {
            expect(getCardNameError('')).toBe(CONST.INPUT_VALIDATION_ERRORS.REQUIRED);
            expect(getCardNameError('   ')).toBe(CONST.INPUT_VALIDATION_ERRORS.REQUIRED);
            expect(getCardNameError('\u200B')).toBe(CONST.INPUT_VALIDATION_ERRORS.REQUIRED);
        });

        it('flags an HTML-like name the Name page already rejects', () => {
            // Given a card the admin is renaming from the table
            // When the new name is an HTML-like token such as </>
            // Then the name is invalid, because the Name page blocks it and the table must not save it
            expect(getCardNameError('</>')).toBe(CONST.INPUT_VALIDATION_ERRORS.INVALID);
        });

        it('allows a whitelisted angle-bracket token', () => {
            // Given a card the admin is renaming
            // When the new name is a harmless token the Name page already allows, such as <>
            // Then the name is valid, so the table and the Name page stay in agreement
            expect(getCardNameError('<>')).toBeUndefined();
        });

        it('measures length after sanitizing so padding does not count', () => {
            const paddedName = `${'a'.repeat(CONST.STANDARD_LENGTH_LIMIT)}   `;

            expect(getCardNameError(paddedName)).toBeUndefined();
            expect(getCardNameError('a'.repeat(CONST.STANDARD_LENGTH_LIMIT + 1))).toBe(CONST.INPUT_VALIDATION_ERRORS.TOO_LONG);
        });
    });

    describe('getExpensifyCardLimitError', () => {
        it('rejects empty, non-numeric, fractional, and oversized limits', () => {
            expect(getExpensifyCardLimitError('')).toBe(CONST.INPUT_VALIDATION_ERRORS.REQUIRED);
            expect(getExpensifyCardLimitError('abc')).toBe(CONST.INPUT_VALIDATION_ERRORS.INVALID);
            expect(getExpensifyCardLimitError('10.5')).toBe(CONST.INPUT_VALIDATION_ERRORS.NOT_INTEGER);
            expect(getExpensifyCardLimitError(String(CONST.EXPENSIFY_CARD.LIMIT_VALUE + 1))).toBe(CONST.INPUT_VALIDATION_ERRORS.TOO_HIGH);
        });

        it('accepts integer amounts at or below the max', () => {
            expect(getExpensifyCardLimitError('0')).toBeUndefined();
            expect(getExpensifyCardLimitError('1000')).toBeUndefined();
            expect(getExpensifyCardLimitError(String(CONST.EXPENSIFY_CARD.LIMIT_VALUE))).toBeUndefined();
        });
    });

    describe('filterInactiveCards', () => {
        it('should filter out closed, deactivated and suspended cards', () => {
            const activeCards = {card1: {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN}};
            const closedCards = {
                card2: {cardID: 2, state: CONST.EXPENSIFY_CARD.STATE.CLOSED},
                card3: {cardID: 3, state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED},
                card4: {cardID: 4, state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED},
            };
            const cardList = createMock<CardList>({...activeCards, ...closedCards});
            const filteredList = filterInactiveCards(cardList);
            expect(filteredList).toEqual(activeCards);
        });

        it('should return an empty object if undefined card list is passed', () => {
            const cards = filterInactiveCards(undefined);
            expect(cards).toEqual({});
        });
    });

    describe('isActiveCard', () => {
        it('keeps an open card', () => {
            const card = createMock<Card>({state: CONST.EXPENSIFY_CARD.STATE.OPEN});
            expect(isActiveCard(card)).toBe(true);
        });

        it('drops closed and deactivated cards regardless of includeDeactivated flag', () => {
            const closedCard = createMock<Card>({state: CONST.EXPENSIFY_CARD.STATE.CLOSED});
            const deactivatedCard = createMock<Card>({state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED});

            expect(isActiveCard(closedCard)).toBe(false);
            expect(isActiveCard(closedCard, true)).toBe(false);
            expect(isActiveCard(deactivatedCard)).toBe(false);
            expect(isActiveCard(deactivatedCard, true)).toBe(false);
        });

        it('keeps a suspended card only when it is frozen', () => {
            const frozenCard = createMock<Card>({
                state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                nameValuePairs: createMock<Card['nameValuePairs']>({frozen: {byAccountID: 1, date: '2024-01-01'}}),
            });
            const suspendedCard = createMock<Card>({state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED});

            expect(isActiveCard(frozenCard)).toBe(true);
            expect(isActiveCard(suspendedCard)).toBe(false);
        });

        it('keeps a non-frozen suspended card when includeDeactivated is true', () => {
            const suspendedCard = createMock<Card>({state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED});
            expect(isActiveCard(suspendedCard, true)).toBe(true);
        });
    });

    describe('hasAssignedCardMatching', () => {
        const cardsList = createMock<WorkspaceCardsList>({
            '1': {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: CONST.EXPENSIFY_CARD.BANK},
            '2': {cardID: 2, state: CONST.EXPENSIFY_CARD.STATE.CLOSED, bank: CONST.EXPENSIFY_CARD.BANK},
        });
        cardsList.cardList = {'CREDIT CARD...1234': 'encrypted-value'};

        it('returns false for an undefined card list', () => {
            expect(hasAssignedCardMatching(undefined, () => true)).toBe(false);
        });

        it('returns true when an assigned card matches the predicate', () => {
            expect(hasAssignedCardMatching(cardsList, (card) => card.state === CONST.EXPENSIFY_CARD.STATE.OPEN)).toBe(true);
        });

        it('returns false when no assigned card matches the predicate', () => {
            expect(hasAssignedCardMatching(cardsList, (card) => card.state === CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED)).toBe(false);
        });

        it('skips the cardList bucket of cards still available to assign', () => {
            const seenCardIDs: Array<number | undefined> = [];
            hasAssignedCardMatching(cardsList, (card) => {
                seenCardIDs.push(card.cardID);
                return false;
            });
            expect(seenCardIDs).toEqual([1, 2]);
        });

        it('short-circuits on the first match', () => {
            let callCount = 0;
            hasAssignedCardMatching(cardsList, () => {
                callCount += 1;
                return true;
            });
            expect(callCount).toBe(1);
        });
    });

    describe('forEachAssignedCard', () => {
        const cardsList = createMock<WorkspaceCardsList>({
            '1': {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN},
            '2': {cardID: 2, state: CONST.EXPENSIFY_CARD.STATE.CLOSED},
        });
        cardsList.cardList = {'CREDIT CARD...1234': 'encrypted-value'};

        it('does nothing for an undefined card list', () => {
            const callback = jest.fn();
            forEachAssignedCard(undefined, callback);
            expect(callback).not.toHaveBeenCalled();
        });

        it('runs the callback once for every assigned card', () => {
            const seenCardIDs: Array<number | undefined> = [];
            forEachAssignedCard(cardsList, (card) => seenCardIDs.push(card.cardID));
            expect(seenCardIDs).toEqual([1, 2]);
        });

        it('skips the cardList bucket of cards still available to assign', () => {
            forEachAssignedCard(cardsList, (card) => {
                expect(typeof card.cardID).toBe('number');
            });
        });
    });

    describe('sortCardsByCardholderName', () => {
        const mockPersonalDetails: PersonalDetailsList = {
            1: {
                accountID: 1,
                login: 'john@example.com',
                displayName: 'John Doe',
                firstName: 'John',
                lastName: 'Doe',
            },
            2: {
                accountID: 2,
                login: 'jane@example.com',
                displayName: 'Jane Smith',
                firstName: 'Jane',
                lastName: 'Smith',
            },
            3: {
                accountID: 3,
                login: 'unknown@example.com',
                // No displayName or firstName/lastName
            },
        };

        const mockCards: WorkspaceCardsList = {
            '1': {
                cardID: 1,
                accountID: 1,
                cardName: 'Card 1',
                bank: CONST.EXPENSIFY_CARD.BANK,
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            },
            '2': {
                cardID: 2,
                accountID: 2,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardName: 'Card 2',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            },
            '3': {
                cardID: 3,
                accountID: 3,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardName: 'Card 3',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            },
        };

        it('should sort cards by cardholder name in ascending order', () => {
            const policyMembersAccountIDs = [1, 2, 3];
            const cards = getCardsByCardholderName(mockCards, policyMembersAccountIDs);
            const sortedCards = sortCardsByCardholderName(cards, mockPersonalDetails, localeCompare, translateLocal, formatPhoneNumber);

            expect(sortedCards).toHaveLength(3);
            expect(sortedCards.at(0)?.cardID).toBe(2);
            expect(sortedCards.at(1)?.cardID).toBe(1);
            expect(sortedCards.at(2)?.cardID).toBe(3);
        });

        it('should filter out cards that are not associated with policy members', () => {
            const policyMembersAccountIDs = [1, 2]; // Exclude accountID 3
            const cards = getCardsByCardholderName(mockCards, policyMembersAccountIDs);
            const sortedCards = sortCardsByCardholderName(cards, mockPersonalDetails, localeCompare, translateLocal, formatPhoneNumber);

            expect(sortedCards).toHaveLength(2);
            expect(sortedCards.at(0)?.cardID).toBe(2);
            expect(sortedCards.at(1)?.cardID).toBe(1);
        });

        it('should handle undefined cardsList', () => {
            const policyMembersAccountIDs = [1, 2, 3];
            const cards = getCardsByCardholderName(undefined, policyMembersAccountIDs);
            const sortedCards = sortCardsByCardholderName(cards, mockPersonalDetails, localeCompare, translateLocal, formatPhoneNumber);

            expect(sortedCards).toHaveLength(0);
        });

        it('should handle undefined personalDetails', () => {
            const policyMembersAccountIDs = [1, 2, 3];
            const cards = getCardsByCardholderName(mockCards, policyMembersAccountIDs);
            const sortedCards = sortCardsByCardholderName(cards, undefined, localeCompare, translateLocal, formatPhoneNumber);

            expect(sortedCards).toHaveLength(3);
            // All cards should be sorted with default names
            expect(sortedCards.at(0)?.cardID).toBe(1);
            expect(sortedCards.at(1)?.cardID).toBe(2);
            expect(sortedCards.at(2)?.cardID).toBe(3);
        });

        it('should handle cards with missing accountID', () => {
            const cardsWithMissingAccountID: WorkspaceCardsList = {
                '1': {
                    cardID: 1,
                    accountID: 1,
                    cardName: 'Card 1',
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                    state: 2,
                },
                '2': {
                    cardID: 2,
                    cardName: 'Card 2',
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                    state: 2,
                },
            };

            const policyMembersAccountIDs = [1, 2];
            const cards = getCardsByCardholderName(cardsWithMissingAccountID, policyMembersAccountIDs);
            const sortedCards = sortCardsByCardholderName(cards, mockPersonalDetails, localeCompare, translateLocal, formatPhoneNumber);

            expect(sortedCards).toHaveLength(1);
            expect(sortedCards.at(0)?.cardID).toBe(1);
        });

        it('resolves the fallback name for cardholders without personal details through the provided translate function', () => {
            const policyMembersAccountIDs = [1, 2, 3];
            const cards = getCardsByCardholderName(mockCards, policyMembersAccountIDs);
            const requestedPaths: string[] = [];
            const translate: LocalizedTranslate = (translatePath, ...parameters) => {
                requestedPaths.push(translatePath);
                return translateLocal(translatePath, ...parameters);
            };

            // With no personal details available, each cardholder name falls back to translate('common.hidden').
            sortCardsByCardholderName(cards, undefined, localeCompare, translate, formatPhoneNumber);

            expect(requestedPaths).toContain('common.hidden');
        });

        it('orders cardholders without a display name by the value returned from the translate function', () => {
            // Only account 1 has personal details; account 2 falls back to the translated hidden name.
            const personalDetailsWithOneKnownUser: PersonalDetailsList = {
                1: {accountID: 1, login: 'mike@example.com', displayName: 'Mike'},
            };
            const cards = getCardsByCardholderName(mockCards, [1, 2]);

            // A translate whose hidden value sorts before "Mike" puts the nameless cardholder first.
            const translateHiddenFirst: LocalizedTranslate = (translatePath, ...parameters) =>
                translatePath === 'common.hidden' ? 'AAA hidden' : translateLocal(translatePath, ...parameters);
            expect(sortCardsByCardholderName(cards, personalDetailsWithOneKnownUser, localeCompare, translateHiddenFirst, formatPhoneNumber).map((card) => card.cardID)).toEqual([2, 1]);

            // A translate whose hidden value sorts after "Mike" puts the nameless cardholder last.
            const translateHiddenLast: LocalizedTranslate = (translatePath, ...parameters) =>
                translatePath === 'common.hidden' ? 'zzz hidden' : translateLocal(translatePath, ...parameters);
            expect(sortCardsByCardholderName(cards, personalDetailsWithOneKnownUser, localeCompare, translateHiddenLast, formatPhoneNumber).map((card) => card.cardID)).toEqual([1, 2]);
        });
    });

    describe('getCardDescription', () => {
        it('should return the correct card description for company card', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 21310091,
                cardName: '480801XXXXXX2554',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                fundID: '1',
                lastFourPAN: '2554',
                lastUpdated: '',
                lastScrape: '2024-11-27 11:00:53',
                scrapeMinDate: '2024-10-17',
                state: 3,
            };
            const description = getCardDescription(card, translateLocal);
            expect(description).toBe('Visa • 2554');
        });

        it('should return the CSV card display name instead of card ID', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CSV,
                cardID: 21310091,
                cardName: 'CSV_CARD_ID_123',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                lastFourPAN: '123',
                lastUpdated: '',
                lastScrape: '2024-11-27 11:00:53',
                scrapeMinDate: '2024-10-17',
                state: 3,
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    cardTitle: 'Marketing Team Card',
                }),
            };
            const description = getCardDescription(card, translateLocal);
            expect(description).toBe('Marketing Team Card');
        });

        it('should return the correct card description for Expensify card', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...5644',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            };
            const description = getCardDescription(card, translateLocal);
            expect(description).toBe(CONST.EXPENSIFY_CARD.BANK);
        });

        it('should return Consolidated Travel Billing for travel billing cards', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...6909',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '6909',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US,
                }),
            };
            const description = getCardDescription(card, translateLocal);
            expect(description).toBe('Consolidated Travel Billing');
        });

        it('should return the correct card description for personal card', () => {
            const personalCard: Card = {
                accountID: 1,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 1,
                cardName: 'Visa • 1234',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '1234',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
            };
            const description = getCardDescription(personalCard, translateLocal);
            expect(description).toBe('Visa • 1234');
        });
    });

    describe('getCardDescriptionForSearchTable', () => {
        it('should return Consolidated Travel Billing for travel billing cards when translate is provided', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...6909',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '6909',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US,
                }),
            };
            const description = getCardDescriptionForSearchTable(card, translateLocal, 'John Doe');
            expect(description).toBe('Consolidated Travel Billing');
        });

        it('should return normal description for non-travel Expensify cards', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'Expensify Card',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '5644',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
            };
            const description = getCardDescriptionForSearchTable(card, translateLocal, 'John Doe');
            expect(description).toBe("John Doe's card • 5644");
        });

        it('should use cardTitle before displayName for a company card that has cardTitle set', () => {
            // Given a company card with an authoritative cardTitle and a cardholder display name.
            const card: Card = {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 11111111,
                cardName: 'Chase Visa',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                lastFourPAN: '9999',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                nameValuePairs: createMock<Card['nameValuePairs']>({cardTitle: 'Corporate Visa'}),
            };

            // When the description is requested with a cardholder display name.
            const description = getCardDescriptionForSearchTable(card, translateLocal, 'Jane Smith');

            // Then cardTitle takes precedence over the display name, with lastFourPAN appended.
            expect(description).toBe('Corporate Visa • 9999');
        });

        it('should return cardTitle without lastFourPAN when lastFourPAN is absent', () => {
            // Given a company card with cardTitle but no last four digits on record.
            const card: Card = {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 22222222,
                cardName: 'Chase Visa',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
                nameValuePairs: createMock<Card['nameValuePairs']>({cardTitle: 'Corporate Visa'}),
            };

            // When the description is requested.
            const description = getCardDescriptionForSearchTable(card, translateLocal, 'Jane Smith');

            // Then cardTitle is returned as-is without a dot separator.
            expect(description).toBe('Corporate Visa');
        });
    });

    describe('getDisplayableExpensifyCards', () => {
        it('should return empty array when cardList is undefined', () => {
            const result = getDisplayableExpensifyCards(undefined);
            expect(result).toEqual([]);
        });

        it('should return empty array when no displayable cards exist', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardID: 1,
                    cardName: 'Test Card',
                    domainName: '',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.CLOSED,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toEqual([]);
        });

        it('should filter out inactive cards', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
                2: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 2,
                    cardName: 'Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '5678',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.CLOSED,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(1);
        });

        it('should filter out non-Expensify cards', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
                2: {
                    accountID: 1,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardID: 2,
                    cardName: 'Visa Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '5678',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(1);
        });

        it('should filter out CASH cards', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: CONST.COMPANY_CARDS.CARD_NAME.CASH,
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toEqual([]);
        });

        it('should show only physical card for combo cards (physical + virtual pair)', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468850,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '7428',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: false,
                    },
                },
                2: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468851,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '4592',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: true,
                    },
                },
            });
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(18468850); // Physical card comes first
            expect(result.at(0)?.nameValuePairs?.isVirtual).toBeFalsy();
        });

        it('should show admin-issued virtual cards separately', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468850,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '7428',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: false,
                    },
                },
                2: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468852,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767579',
                    lastFourPAN: '4592',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: true,
                        issuedBy: 10160771,
                    },
                },
            });
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(2); // Both cards shown (admin-issued virtual is not grouped)
        });

        it('should exclude travel cards', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468850,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '7428',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: false,
                    },
                },
                2: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468853,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767580',
                    lastFourPAN: '4592',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: true,
                        feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US,
                    },
                },
            });
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(18468850);
        });

        it('should show cards from different domains separately', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468850,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '7428',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: false,
                    },
                },
                2: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468854,
                    cardName: 'Expensify Card',
                    domainName: 'other.com',
                    fraud: 'none',
                    fundID: '767581',
                    lastFourPAN: '4592',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: false,
                    },
                },
            });
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(2); // Cards from different domains shown separately
        });

        it('should sort cards with physical cards first', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468851,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '4592',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: true,
                    },
                },
                2: {
                    accountID: 10160771,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 18468850,
                    cardName: 'Expensify Card',
                    domainName: 'expensify.com',
                    fraud: 'none',
                    fundID: '767578',
                    lastFourPAN: '7428',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        isVirtual: false,
                    },
                },
            });
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(18468850); // Physical card comes first even if virtual was added first
        });

        it('should filter out expired Expensify cards based on validThru', () => {
            jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-02-25 00:00:00');

            const cardList = createMock<CardList>({
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Expired Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        validThru: '2026-02-24 23:59:59',
                    },
                },
                2: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 2,
                    cardName: 'Valid Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '5678',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                    nameValuePairs: {
                        validThru: '2026-02-25 00:00:00',
                    },
                },
            });

            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(2);
        });

        it('should exclude pending-issue (STATE_NOT_ISSUED) Expensify cards from the displayable list', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Pending Issue Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toEqual([]);
        });

        it('should exclude pending-activation (NOT_ACTIVATED) Expensify cards from the displayable list', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Pending Activation Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toEqual([]);
        });

        it('should include OPEN Expensify cards with a normal limit', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Open Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(1);
        });

        it('should exclude STATE_DEACTIVATED Expensify cards from the displayable list', () => {
            const cardList: CardList = {
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Deactivated Expensify Card',
                    domainName: 'test.com',
                    fraud: 'none',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                },
            };
            const result = getDisplayableExpensifyCards(cardList);
            expect(result).toEqual([]);
        });
    });

    describe('getDisplayableThirdPartyCards', () => {
        const emptyCardFeedErrors = {
            cardsWithBrokenFeedConnection: {},
            personalCardsWithBrokenConnection: {},
        };

        function makeCompanyCard(overrides: Partial<Card> & {cardID: number}): Card {
            return {
                accountID: 1,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: '480801XXXXXX2554',
                domainName: 'expensify-policy123.exfy',
                fraud: 'none',
                fundID: '767578',
                lastFourPAN: '2554',
                lastScrape: '',
                lastUpdated: '',
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                ...overrides,
            };
        }

        function makePersonalPlaidCard(cardID: number): Card {
            return createMock<Card>({
                accountID: 1,
                bank: 'plaid.ins_109508',
                cardID,
                cardName: 'Chase Checking',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '4321',
                lastScrape: '',
                lastUpdated: '',
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            });
        }

        it('returns [] when cardList is undefined', () => {
            expect(getDisplayableThirdPartyCards(undefined, emptyCardFeedErrors)).toEqual([]);
        });

        it('returns [] when cardList contains only Expensify Cards', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Expensify Card',
                    domainName: 'expensify-policy1.exfy',
                    fraud: 'none',
                    fundID: '111',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
            });
            expect(getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors)).toEqual([]);
        });

        it('includes an active company card (has domainName, fundID, not Expensify)', () => {
            const cardList = createMock<CardList>({
                10: makeCompanyCard({cardID: 10}),
            });
            const result = getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(10);
        });

        it('includes an active personal Plaid card (isPersonalCard returns true)', () => {
            const cardList = createMock<CardList>({20: makePersonalPlaidCard(20)});
            const result = getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(20);
        });

        it('excludes Expensify Cards', () => {
            const cardList = createMock<CardList>({
                1: {
                    accountID: 1,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardID: 1,
                    cardName: 'Expensify Card',
                    domainName: 'expensify-policy1.exfy',
                    fraud: 'none',
                    fundID: '111',
                    lastFourPAN: '1234',
                    lastScrape: '',
                    lastUpdated: '',
                    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                },
                2: makeCompanyCard({cardID: 2}),
            });
            const result = getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors);
            expect(result).toHaveLength(1);
            expect(result.at(0)?.cardID).toBe(2);
        });

        it('excludes the cash card (cardName === CASH)', () => {
            const cardList = createMock<CardList>({
                30: makeCompanyCard({cardID: 30, cardName: CONST.COMPANY_CARDS.CARD_NAME.CASH}),
            });
            expect(getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors)).toEqual([]);
        });

        it('excludes cards not in ACTIVE_STATES', () => {
            const cardList = createMock<CardList>({
                40: makeCompanyCard({cardID: 40, state: CONST.EXPENSIFY_CARD.STATE.CLOSED}),
            });
            expect(getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors)).toEqual([]);
        });

        it('excludes a card for which isCardConnectionBroken(card) === true', () => {
            const cardList = createMock<CardList>({
                50: makeCompanyCard({cardID: 50, lastScrapeResult: 403}),
            });
            expect(getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors)).toEqual([]);
        });

        // The wallet reports a 434 card as Inactive, so counting it as spendable here would contradict that.
        it('excludes a card reporting an actionable scrape status the broken check ignores', () => {
            const cardList = createMock<CardList>({
                51: makeCompanyCard({cardID: 51, lastScrapeResult: 434}),
            });
            expect(getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors)).toEqual([]);
        });

        it('excludes a company card listed in cardFeedErrors.cardsWithBrokenFeedConnection', () => {
            const card = makeCompanyCard({cardID: 60});
            const cardList = createMock<CardList>({60: card});
            const result = getDisplayableThirdPartyCards(cardList, {
                cardsWithBrokenFeedConnection: {60: card},
                personalCardsWithBrokenConnection: {},
            });
            expect(result).toEqual([]);
        });

        it('excludes a personal card listed in cardFeedErrors.personalCardsWithBrokenConnection', () => {
            const card = makePersonalPlaidCard(70);
            const cardList = createMock<CardList>({70: card});
            const cardFeedErrors = {
                cardsWithBrokenFeedConnection: {},
                personalCardsWithBrokenConnection: {70: card},
            };
            const result = getDisplayableThirdPartyCards(cardList, cardFeedErrors);
            expect(result).toEqual([]);
        });

        it('returns third-party cards in cardID-ascending order regardless of input ordering (Q3)', () => {
            // CardList keyed by integer-indexed string keys is iterated in ascending numeric order
            // by Object.values per ES2015. lodashSortBy with a constant sort key (2) preserves that order.
            const cardList = createMock<CardList>({
                300: makeCompanyCard({cardID: 300, lastFourPAN: '0001'}),
                100: makeCompanyCard({cardID: 100, lastFourPAN: '0002', domainName: 'feed-a.exfy'}),
                200: makeCompanyCard({cardID: 200, lastFourPAN: '0003', domainName: 'feed-b.exfy'}),
            });
            const result = getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors);
            expect(result.map((c) => c.cardID)).toEqual([100, 200, 300]);
        });

        it('does not dedupe: two distinct third-party cards sharing the same domainName both appear (R-3 lock-in)', () => {
            const cardList = createMock<CardList>({
                400: makeCompanyCard({cardID: 400, lastFourPAN: '1111', domainName: 'same-domain.exfy'}),
                401: makeCompanyCard({cardID: 401, lastFourPAN: '2222', domainName: 'same-domain.exfy', fundID: '767579'}),
            });
            const result = getDisplayableThirdPartyCards(cardList, emptyCardFeedErrors);
            expect(result).toHaveLength(2);
            expect(result.map((c) => c.cardID).sort((a, b) => a - b)).toEqual([400, 401]);
        });
    });

    describe('PersonalCard (isPersonalCard)', () => {
        it('should return true when card has no fundID or fundID is "0"', () => {
            const cardWithNoFundID: Card = {
                accountID: 1,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 1,
                cardName: 'Personal Visa',
                domainName: '',
                fraud: 'none',
                lastFourPAN: '1234',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
            };
            expect(isPersonalCard(cardWithNoFundID)).toBe(true);

            const cardWithZeroFundID: Card = {
                ...cardWithNoFundID,
                fundID: '0',
            };
            expect(isPersonalCard(cardWithZeroFundID)).toBe(true);
        });

        it('should return true when card is CSV imported personal card (bank is PERSONAL_CARD.BANK_NAME.CSV)', () => {
            const csvPersonalCard: Card = {
                accountID: 1,
                bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV,
                cardID: 2,
                cardName: 'My Imported Card',
                domainName: '',
                fraud: 'none',
                fundID: '1',
                lastFourPAN: '5678',
                lastScrape: '',
                lastUpdated: '',
                state: 3,
            };
            expect(isPersonalCard(csvPersonalCard)).toBe(true);
        });
    });

    describe('isExpensifyCard', () => {
        it('should return true for Expensify Card', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...5644',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            };
            expect(isExpensifyCard(card)).toBe(true);
        });

        it('should return false for non-Expensify Card', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 21310091,
                cardName: '480801XXXXXX2554',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                lastFourPAN: '2554',
                lastUpdated: '',
                lastScrape: '2024-11-27 11:00:53',
                scrapeMinDate: '2024-10-17',
                state: 3,
            };
            expect(isExpensifyCard(card)).toBe(false);
        });
    });

    describe('isUkEuExpensifyCard', () => {
        it('should return true for UK/EU Expensify Card with feedCountry GB', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...5644',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    feedCountry: CONST.COUNTRY.GB,
                }),
            };
            expect(isUkEuExpensifyCard(card)).toBe(true);
        });

        it('should return false for US Expensify Card (no feedCountry)', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...5644',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            };
            expect(isUkEuExpensifyCard(card)).toBe(false);
        });

        it('should return false for US Expensify Card (feedCountry US)', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...5644',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    feedCountry: CONST.COUNTRY.US,
                }),
            };
            expect(isUkEuExpensifyCard(card)).toBe(false);
        });

        it('should return false for undefined card', () => {
            expect(isUkEuExpensifyCard(undefined)).toBe(false);
        });

        it('should return false for non-Expensify Card even with feedCountry GB', () => {
            const card: Card = {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 21310091,
                cardName: '480801XXXXXX2554',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                lastFourPAN: '2554',
                lastScrape: '2024-11-27 11:00:53',
                lastUpdated: '',
                state: 3,
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    feedCountry: CONST.COUNTRY.GB,
                }),
            };
            expect(isUkEuExpensifyCard(card)).toBe(false);
        });
    });

    describe('getCompanyCardDescription', () => {
        const mockTranslate: LocalizedTranslate = (key, ...parameters) => {
            if (key === 'cardTransactions.travelBilling' && parameters.length === 0) {
                return 'Consolidated Travel Billing';
            }
            return key;
        };
        const cardList: CardList = {
            '21310091': {
                accountID: 18439984,
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 21310091,
                cardName: '480801XXXXXX2554',
                domainName: 'expensify-policy41314f4dc5ce25af.exfy',
                fraud: 'none',
                lastFourPAN: '2554',
                lastUpdated: '',
                lastScrape: '2024-11-27 11:00:53',
                scrapeMinDate: '2024-10-17',
                state: 3,
            },
            '21570657': {
                accountID: 18439984,
                bank: CONST.EXPENSIFY_CARD.BANK,
                cardID: 21570657,
                cardName: 'CREDIT CARD...5644',
                domainName: 'expensify-policy17f617b9fe23d2f1.exfy',
                fraud: 'none',
                lastFourPAN: '',
                lastScrape: '',
                lastUpdated: '',
                state: 2,
            },
        };
        it('should return the correct description for a company card', () => {
            const description = getCompanyCardDescription(mockTranslate, 'Test', 21310091, cardList);
            expect(description).toBe('480801XXXXXX2554');
        });

        it('should return the correct description for an Expensify card', () => {
            const description = getCompanyCardDescription(mockTranslate, 'Test', 21570657, cardList);
            expect(description).toBe('Test');
        });

        it('should return "Consolidated Travel Billing" for a travel card', () => {
            const travelCardList = createMock<CardList>({
                '99999': {
                    cardID: 99999,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    nameValuePairs: {
                        feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US,
                    },
                },
            });
            const description = getCompanyCardDescription(mockTranslate, 'Expensify Card - 6909', 99999, travelCardList);
            expect(description).toBe('Consolidated Travel Billing');
        });

        it("should return 'Consolidated Travel Billing' for another member's travel card that isn't in the viewer's card list", () => {
            const description = getCompanyCardDescription(mockTranslate, 'Expensify Card - 6909', 99999, undefined, CONST.TRAVEL.PROGRAM_TRAVEL_US);
            expect(description).toBe('Consolidated Travel Billing');
        });

        it('should use cardTitle with lastFourPAN when the card has an authoritative cardTitle', () => {
            // Given a company card whose cardTitle has been set by the admin.
            const cardListWithTitle: CardList = {
                '30000001': createMock<Card>({
                    cardID: 30000001,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardName: '480801XXXXXX1234',
                    lastFourPAN: '1234',
                    nameValuePairs: {cardTitle: 'Corporate Visa'},
                }),
            };

            // When the description is requested for the company card.
            const description = getCompanyCardDescription(mockTranslate, 'Corporate Visa', 30000001, cardListWithTitle);

            // Then the authoritative cardTitle is shown with masked last digits.
            expect(description).toBe('Corporate Visa • 1234');
        });

        it('should use cardTitle alone when lastFourPAN is absent', () => {
            // Given a company card with cardTitle but no lastFourPAN recorded.
            const cardListWithTitle: CardList = {
                '30000002': createMock<Card>({
                    cardID: 30000002,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX,
                    cardName: 'Some Amex',
                    lastFourPAN: '',
                    nameValuePairs: {cardTitle: 'Amex Business'},
                }),
            };

            // When the description is requested.
            const description = getCompanyCardDescription(mockTranslate, 'Amex Business', 30000002, cardListWithTitle);

            // Then cardTitle is returned without a dot separator.
            expect(description).toBe('Amex Business');
        });

        it('should fall back to cardName when cardTitle is not set', () => {
            // Given a company card with no cardTitle — simulating a card not yet backfilled.
            const legacyCardList: CardList = {
                '30000003': createMock<Card>({
                    cardID: 30000003,
                    bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                    cardName: '480801XXXXXX5678',
                    lastFourPAN: '5678',
                    nameValuePairs: undefined,
                }),
            };

            // When the description is requested.
            const description = getCompanyCardDescription(mockTranslate, '480801XXXXXX5678', 30000003, legacyCardList);

            // Then the existing cardName is returned unchanged (no duplicate last-four appended).
            expect(description).toBe('480801XXXXXX5678');
        });
    });

    describe('getCommercialFeedCardDescription', () => {
        beforeAll(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });

        const commercialFeedCard: Card = createMock<Card>({
            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
            cardID: 21310091,
            cardName: '480801XXXXXX2554',
            lastFourPAN: '2554',
        });

        it('returns the feed name and last four for a commercial feed card instead of the masked PAN', () => {
            const description = getCommercialFeedCardDescription(translateLocal, commercialFeedCard, undefined);
            expect(description).toBe('Visa cards - 2554');
        });

        it('prefers the custom feed nickname when the admin has set one on the feed', () => {
            const description = getCommercialFeedCardDescription(translateLocal, commercialFeedCard, cardFeedsCollection.FAKE_ID_1);
            expect(description).toBe(`${customFeedName} - 2554`);
        });

        it("only reads the nickname from the card's own domain, not other domains sharing the same feed key", () => {
            const otherDomainNickname = 'Other domain Visa';
            const otherDomainCardFeeds: CardFeeds = {
                settings: {
                    companyCardNicknames: {
                        [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: otherDomainNickname,
                    },
                },
            };

            expect(getCommercialFeedCardDescription(translateLocal, commercialFeedCard, cardFeedsCollection.FAKE_ID_1)).toBe(`${customFeedName} - 2554`);
            expect(getCommercialFeedCardDescription(translateLocal, commercialFeedCard, otherDomainCardFeeds)).toBe(`${otherDomainNickname} - 2554`);
        });

        it('returns undefined for a direct feed card so the caller falls back to the existing description', () => {
            const directFeedCard: Card = createMock<Card>({
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                cardName: 'CREDIT CARD...5501',
                lastFourPAN: '5501',
            });
            const description = getCommercialFeedCardDescription(translateLocal, directFeedCard, cardFeedsCollection.FAKE_ID_1);
            expect(description).toBe(undefined);
        });

        it('returns undefined when the card has no lastFourPAN', () => {
            const cardWithoutLastFour: Card = createMock<Card>({
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardName: '480801XXXXXX2554',
            });
            const description = getCommercialFeedCardDescription(translateLocal, cardWithoutLastFour, cardFeedsCollection.FAKE_ID_1);
            expect(description).toBe(undefined);
        });

        it('prefers cardTitle over the feed name when cardTitle is set', () => {
            // Given a commercial feed card with an authoritative cardTitle.
            const cardWithTitle: Card = createMock<Card>({
                bank: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
                cardID: 21310091,
                cardName: '480801XXXXXX2554',
                lastFourPAN: '2554',
                nameValuePairs: {cardTitle: 'Corporate Visa'},
            });

            // When the feed also has a custom nickname.
            const description = getCommercialFeedCardDescription(translateLocal, cardWithTitle, cardFeedsCollection.FAKE_ID_1);

            // Then cardTitle is used instead of the feed name or nickname.
            expect(description).toBe('Corporate Visa • 2554');
        });
    });

    describe('isTravelCardTransaction', () => {
        it("returns true from the transaction's feedCountry even when the card isn't in the viewer's list", () => {
            expect(isTravelCardTransaction(CONST.TRAVEL.PROGRAM_TRAVEL_US, undefined)).toBe(true);
        });

        it('falls back to the card when the transaction has no feedCountry', () => {
            const travelCardList = createMock<CardList>({
                '99999': {
                    cardID: 99999,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    nameValuePairs: {
                        feedCountry: CONST.TRAVEL.PROGRAM_TRAVEL_US,
                    },
                },
            });
            expect(isTravelCardTransaction(undefined, travelCardList['99999'])).toBe(true);
        });

        it('returns false for a non-travel transaction with no card', () => {
            expect(isTravelCardTransaction(CONST.COUNTRY.US, undefined)).toBe(false);
        });
    });

    describe('Expensify card sort comparator', () => {
        it('should not change the order of non-Expensify cards', () => {
            const cardList = createMock<CardList>({
                10: {cardID: 10, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}, // non-Expensify
                11: {cardID: 11, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}, // non-Expensify
            });

            const sorted = lodashSortBy(Object.values(cardList), getAssignedCardSortKey);
            expect(sorted.map((r: Card) => r.cardID)).toEqual([10, 11]);
        });

        it('places physical Expensify card before its virtual sibling', () => {
            const cardList = createMock<CardList>({
                10: {cardID: 10, bank: CONST.EXPENSIFY_CARD.BANK, nameValuePairs: {isVirtual: true}}, // Expensify virtual
                11: {cardID: 11, bank: CONST.EXPENSIFY_CARD.BANK}, // Expensify physical
                99: {cardID: 99, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}, // non-Expensify
            });

            const sorted = lodashSortBy(Object.values(cardList), getAssignedCardSortKey);
            expect(sorted.map((r: Card) => r.cardID)).toEqual([11, 10, 99]);
        });
    });

    describe('getCompanyCardFeed', () => {
        it('should extract the original feed from a combined feed key', () => {
            const combinedKey: CompanyCardFeedWithDomainID = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#22222222`;
            const feed = getCompanyCardFeed(combinedKey);
            expect(feed).toBe(CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE);
        });
    });

    describe('getCardFeedWithDomainID', () => {
        it('should combine feed name domain ID', () => {
            const feedName = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const domainID = 11111111;
            const combinedKey = getCardFeedWithDomainID(feedName, domainID);
            expect(combinedKey).toBe(`${feedName}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${domainID}`);
        });
    });

    describe('splitCardFeedWithDomainID', () => {
        it('should split the feed name and domain ID', () => {
            const feedName = 'vcf#11111111';

            const splitFeedName = splitCardFeedWithDomainID(feedName);
            if (!splitFeedName) {
                throw new Error('Failed to split feed name');
            }

            expect(splitFeedName.feedName).toBe('vcf');
            expect(splitFeedName.domainID).toBe(11111111);
        });

        it('should return undefined for a feed name without separator', () => {
            const result = splitCardFeedWithDomainID('vcf');
            expect(result).toBeUndefined();
        });

        it('should return undefined for undefined input', () => {
            const result = splitCardFeedWithDomainID(undefined);
            expect(result).toBeUndefined();
        });

        it('should return undefined when domainID is not a number', () => {
            const result = splitCardFeedWithDomainID('vcf#abc');
            expect(result).toBeUndefined();
        });

        it('should return undefined when there are multiple separators', () => {
            const result = splitCardFeedWithDomainID('vcf#123#456');
            expect(result).toBeUndefined();
        });

        it('should handle direct feed with domain ID', () => {
            const result = splitCardFeedWithDomainID(`${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#22222222`);
            expect(result).toEqual({feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, domainID: 22222222});
        });

        it('should handle custom feed with number and domain ID', () => {
            const result = splitCardFeedWithDomainID('vcf1#99999');
            expect(result).toEqual({feedName: 'vcf1', domainID: 99999});
        });

        it('should handle plaid feed with domain ID', () => {
            const result = splitCardFeedWithDomainID('plaid.ins_129663#12345');
            expect(result).toEqual({feedName: 'plaid.ins_129663', domainID: 12345});
        });
    });

    describe('getPlaidInstitutionId', () => {
        it('should return institution ID from plaid feed name without domain ID', () => {
            const feedName = 'plaid.ins_123456';
            const institutionId = getPlaidInstitutionId(feedName);
            expect(institutionId).toBe('ins_123456');
        });

        it('should return institution ID from plaid feed name with domain ID', () => {
            const feedName = 'plaid.ins_129663#12345';
            const institutionId = getPlaidInstitutionId(feedName);
            expect(institutionId).toBe('ins_129663');
        });

        it('should return empty string for non-plaid feed', () => {
            const feedName = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const institutionId = getPlaidInstitutionId(feedName);
            expect(institutionId).toBe('');
        });
    });

    describe('getPlaidInstitutionIconUrl', () => {
        it('should return correct icon URL for plaid feed without domain ID', () => {
            const feedName = 'plaid.ins_123456';
            const iconUrl = getPlaidInstitutionIconUrl(feedName);
            expect(iconUrl).toBe(`${CONST.COMPANY_CARD_PLAID}ins_123456.png`);
        });

        it('should return correct icon URL for plaid feed with domain ID', () => {
            const feedName = 'plaid.ins_129663#12345';
            const iconUrl = getPlaidInstitutionIconUrl(feedName);
            expect(iconUrl).toBe(`${CONST.COMPANY_CARD_PLAID}ins_129663.png`);
        });
    });

    describe('filterAllInactiveCards', () => {
        it('should filter out closed, deactivated and suspended cards', () => {
            const cards: CardList = createMock<CardList>({
                '1': {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: 'vcf', cardName: 'a', domainName: '', fraud: 'none', lastFourPAN: '', lastScrape: '', lastUpdated: ''},
                '2': {cardID: 2, state: CONST.EXPENSIFY_CARD.STATE.CLOSED, bank: 'vcf', cardName: 'b', domainName: '', fraud: 'none', lastFourPAN: '', lastScrape: '', lastUpdated: ''},
                '3': {
                    cardID: 3,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    bank: 'vcf',
                    cardName: 'c',
                    domainName: '',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                },
                '4': {
                    cardID: 4,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                    bank: 'vcf',
                    cardName: 'd',
                    domainName: '',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                },
                '5': {
                    cardID: 5,
                    state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED,
                    bank: 'vcf',
                    cardName: 'e',
                    domainName: '',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                },
            });

            const result = filterAllInactiveCards(cards);
            const ids = Object.values(result).map((c) => c.cardID);
            expect(ids).toContain(1);
            expect(ids).toContain(5);
            expect(ids).not.toContain(2);
            expect(ids).not.toContain(3);
            expect(ids).not.toContain(4);
        });

        it('should return empty object when undefined is passed', () => {
            const result = filterAllInactiveCards(undefined);
            expect(result).toEqual({});
        });

        it('should return all cards when none are inactive', () => {
            const cards: CardList = createMock<CardList>({
                '1': {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: 'vcf', cardName: 'a', domainName: '', fraud: 'none', lastFourPAN: '', lastScrape: '', lastUpdated: ''},
                '2': {
                    cardID: 2,
                    state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED,
                    bank: 'vcf',
                    cardName: 'b',
                    domainName: '',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                },
            });

            const result = filterAllInactiveCards(cards);
            expect(Object.keys(result)).toHaveLength(2);
        });

        it('should return empty object when all cards are inactive', () => {
            const cards: CardList = createMock<CardList>({
                '1': {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.CLOSED, bank: 'vcf', cardName: 'a', domainName: '', fraud: 'none', lastFourPAN: '', lastScrape: '', lastUpdated: ''},
                '2': {
                    cardID: 2,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    bank: 'vcf',
                    cardName: 'b',
                    domainName: '',
                    fraud: 'none',
                    lastFourPAN: '',
                    lastScrape: '',
                    lastUpdated: '',
                },
            });

            const result = filterAllInactiveCards(cards);
            expect(Object.keys(result)).toHaveLength(0);
        });

        it('keeps admin-zeroed Expensify Cards (hasCustomUnapprovedExpenseLimit + limit 0) when includeDeactivated is true', () => {
            const baseFields = {bank: CONST.EXPENSIFY_CARD.BANK, domainName: '', fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE, lastFourPAN: '', lastScrape: '', lastUpdated: ''};
            const cards: CardList = createMock<CardList>({
                active: {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN, ...baseFields, cardName: '1234', nameValuePairs: {unapprovedExpenseLimit: 1000}},
                closed: {
                    cardID: 2,
                    state: CONST.EXPENSIFY_CARD.STATE.CLOSED,
                    ...baseFields,
                    cardName: '5678',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 0},
                },
                adminZeroedDeactivated: {
                    cardID: 3,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    ...baseFields,
                    cardName: '9012',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 0},
                },
                adminDeactivatedNonZero: {
                    cardID: 4,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    ...baseFields,
                    cardName: '3456',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 5000},
                },
                adminZeroedSuspended: {
                    cardID: 5,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                    ...baseFields,
                    cardName: '',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 0},
                },
                nonZeroSuspended: {cardID: 6, state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED, ...baseFields, cardName: '', nameValuePairs: {unapprovedExpenseLimit: 5000}},
                thirdPartyDeactivated: {
                    cardID: 7,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    ...baseFields,
                    cardName: '7890',
                    bank: 'vcf',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 0},
                },
                deactivatedNoCustomFlag: {
                    cardID: 8,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    ...baseFields,
                    cardName: '0000',
                    nameValuePairs: {unapprovedExpenseLimit: 0},
                },
            });

            const ids = Object.values(filterAllInactiveCards(cards, true)).map((c) => c.cardID);
            // All suspended cards are kept when includeDeactivated is true (admins can view/edit them)
            expect(ids).toEqual(expect.arrayContaining([1, 5, 6]));
            expect(ids).not.toContain(2);
            // STATE_DEACTIVATED cards are always excluded (server rejects limit updates with 403)
            expect(ids).not.toContain(3);
            expect(ids).not.toContain(4);
            expect(ids).not.toContain(7);
            expect(ids).not.toContain(8);
        });
    });

    describe('filterInactiveCardsForWorkspace', () => {
        it('keeps admin-zeroed Expensify Cards alongside active ones, drops everything else', () => {
            const cardsList = createMock<WorkspaceCardsList>({
                active: {cardID: 1, state: CONST.EXPENSIFY_CARD.STATE.OPEN, bank: CONST.EXPENSIFY_CARD.BANK, cardName: '1234', nameValuePairs: {unapprovedExpenseLimit: 1000}},
                closed: {cardID: 2, state: CONST.EXPENSIFY_CARD.STATE.CLOSED, bank: CONST.EXPENSIFY_CARD.BANK, cardName: '5678', nameValuePairs: {unapprovedExpenseLimit: 0}},
                adminZeroedDeactivated: {
                    cardID: 3,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardName: '9012',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 0},
                },
                deactivatedNonZero: {
                    cardID: 4,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardName: '3456',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 1000},
                },
                adminZeroedSuspended: {
                    cardID: 5,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardName: '',
                    nameValuePairs: {hasCustomUnapprovedExpenseLimit: true, unapprovedExpenseLimit: 0},
                },
                nonZeroSuspended: {
                    cardID: 6,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardName: '',
                    nameValuePairs: {unapprovedExpenseLimit: 5000},
                },
                deactivatedNoCustomFlag: {
                    cardID: 7,
                    state: CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED,
                    bank: CONST.EXPENSIFY_CARD.BANK,
                    cardName: '7890',
                    nameValuePairs: {unapprovedExpenseLimit: 0},
                },
            });
            cardsList.cardList = {assignable1: 'encrypted1'};

            const result = filterInactiveCardsForWorkspace(cardsList);
            expect(result.active).toBeDefined();
            // All suspended cards are kept so admins can view and edit them
            expect(result.adminZeroedSuspended).toBeDefined();
            expect(result.nonZeroSuspended).toBeDefined();
            expect(result.closed).toBeUndefined();
            // STATE_DEACTIVATED cards are always excluded (server rejects limit updates with 403)
            expect(result.adminZeroedDeactivated).toBeUndefined();
            expect(result.deactivatedNonZero).toBeUndefined();
            expect(result.deactivatedNoCustomFlag).toBeUndefined();
            expect(result.cardList).toBeDefined();
        });
    });

    describe('UnassignedCard type through getFilteredCardList', () => {
        describe('Commercial feeds (VCF, MCF, etc.) - cardID is encrypted value', () => {
            it('should return UnassignedCard with cardID being the encrypted value from cardList', () => {
                const workspaceCardsList = createMock<WorkspaceCardsList>({});
                workspaceCardsList.cardList = {
                    '490901XXXXXX1234': 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED1',
                    '490901XXXXXX5678': 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED2',
                };

                const result = getFilteredCardList(workspaceCardsList, undefined, undefined);
                const firstCard = result.at(0);

                expect(result).toHaveLength(2);
                expect(firstCard).toEqual({
                    cardName: '490901XXXXXX1234',
                    cardID: 'v12:74E3CA3C4C0FA02F4C754FEN4RYP3ED1',
                });
                expect(firstCard?.cardName).not.toBe(firstCard?.cardID);
            });

            it('should correctly distinguish cardName from cardID for commercial feeds', () => {
                const workspaceCardsList = createMock<WorkspaceCardsList>({});
                workspaceCardsList.cardList = {
                    'VISA ****1234': 'encrypted_abc123xyz',
                };

                const result = getFilteredCardList(workspaceCardsList, undefined, undefined);
                const firstCard = result.at(0);

                expect(firstCard?.cardName).toBe('VISA ****1234');
                expect(firstCard?.cardID).toBe('encrypted_abc123xyz');
                expect(firstCard?.cardName).not.toBe(firstCard?.cardID);
            });
        });

        describe('Direct feeds (Plaid, OAuth) - cardName equals cardID', () => {
            it('should return UnassignedCard with cardID equal to cardName for direct feeds', () => {
                const accountList = ['CREDIT CARD...6607', 'CREDIT CARD...1234'];

                const result = getFilteredCardList(undefined, accountList, undefined);
                const firstCard = result.at(0);

                expect(result).toHaveLength(2);
                expect(firstCard).toEqual({
                    cardName: 'CREDIT CARD...6607',
                    cardID: 'CREDIT CARD...6607',
                });
                expect(firstCard?.cardName).toBe(firstCard?.cardID);
            });

            it('should return cardName equal to cardID for Plaid feeds', () => {
                const accountList = ['Plaid Checking 0000'];

                const result = getFilteredCardList(undefined, accountList, undefined);
                const firstCard = result.at(0);

                expect(firstCard?.cardName).toBe('Plaid Checking 0000');
                expect(firstCard?.cardID).toBe('Plaid Checking 0000');
            });
        });
    });

    describe('isCardFrozen', () => {
        it('Should return true when card state is suspended and frozen property is set', () => {
            const card = createMock<Card>({
                state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                nameValuePairs: {
                    frozen: {byAccountID: 1, date: '2024-01-01'},
                },
            });
            expect(isCardFrozen(card)).toBe(true);
        });

        it('Should return false when card state is suspended but frozen property is missing', () => {
            const card = createMock<Card>({
                state: CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED,
                nameValuePairs: {},
            });
            expect(isCardFrozen(card)).toBe(false);
        });

        it('Should return false when card state is not suspended but frozen property is set', () => {
            const card = createMock<Card>({
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                nameValuePairs: {
                    frozen: {byAccountID: 1, date: '2024-01-01'},
                },
            });
            expect(isCardFrozen(card)).toBe(false);
        });

        it('Should return false when card is undefined', () => {
            expect(isCardFrozen(undefined)).toBe(false);
        });

        it('Should return false when card is valid but not suspended or frozen', () => {
            const card = createMock<Card>({
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                nameValuePairs: {},
            });
            expect(isCardFrozen(card)).toBe(false);
        });
    });

    describe('isMatchingCard', () => {
        it('should match by encryptedCardNumber for exact match', () => {
            const card: Card = createMock<Card>({
                encryptedCardNumber: 'encrypted123',
                cardName: 'Test Card - 1234',
            });

            expect(isMatchingCard(card, 'encrypted123', 'Different Name')).toBe(true);
        });

        it('should match by normalized card name when encryptedCardNumber does not match', () => {
            const card: Card = createMock<Card>({
                encryptedCardNumber: 'encrypted123',
                cardName: 'Business Platinum Card® - JOHN SMITH - 1234',
            });

            // Name without ® should still match
            expect(isMatchingCard(card, 'wrongEncrypted', 'Business Platinum Card - JOHN SMITH - 1234')).toBe(true);
        });

        it('should handle special characters (®, ™, ©) in card names', () => {
            const card: Card = createMock<Card>({
                cardName: 'Business Platinum Card® - JOHN SMITH™ - 1234©',
            });

            // All special characters should be normalized
            expect(isMatchingCard(card, '', 'Business Platinum Card - JOHN SMITH - 1234')).toBe(true);
        });

        it('should not match cards with different names after normalization', () => {
            const card: Card = createMock<Card>({
                cardName: 'Business Platinum Card® - JOHN SMITH - 1234',
            });

            expect(isMatchingCard(card, '', 'Business Gold Card - JANE DOE - 5678')).toBe(false);
        });

        it('should return false when card.cardName is undefined', () => {
            const card: Card = createMock<Card>({
                encryptedCardNumber: 'encrypted123',
            });

            expect(isMatchingCard(card, 'wrongEncrypted', 'Some Card Name')).toBe(false);
        });

        it('should return false when cardName parameter is empty', () => {
            const card: Card = createMock<Card>({
                cardName: 'Test Card - 1234',
            });

            expect(isMatchingCard(card, '', '')).toBe(false);
        });

        it('should handle cards with only numbers and dashes', () => {
            const card: Card = createMock<Card>({
                cardName: 'Card - 1234',
            });

            expect(isMatchingCard(card, '', 'Card - 1234')).toBe(true);
        });

        it('should trim whitespace when comparing', () => {
            const card: Card = createMock<Card>({
                cardName: '  Business Card - 1234  ',
            });

            expect(isMatchingCard(card, '', 'Business Card - 1234')).toBe(true);
        });

        it('should not match cards with same last 4 digits but different names', () => {
            const card: Card = createMock<Card>({
                cardName: 'Business Platinum Card® - JOHN SMITH - 1234',
            });

            // Different card name but same last 4 digits - should NOT match
            expect(isMatchingCard(card, '', 'Business Gold Card - JANE DOE - 1234')).toBe(false);
        });
    });

    describe('getBrokenConnectionUrlToFixPersonalCard', () => {
        const environmentURL = 'https://dev.new.expensify.com';
        const buildDynamicRoute = (suffix: string) => `r/123/${suffix}` as Route;

        it('Should return undefined when cards is undefined', () => {
            const cards = undefined;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This test deliberately exercises the runtime guard for a missing required cards argument.
            const result = getBrokenConnectionUrlToFixPersonalCard(cards as unknown as Parameters<typeof getBrokenConnectionUrlToFixPersonalCard>[0], environmentURL, buildDynamicRoute);
            expect(result).toBeUndefined();
        });

        it('Should return undefined when cards is null', () => {
            const cards = null;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This test deliberately exercises the runtime guard for a null required cards argument.
            const result = getBrokenConnectionUrlToFixPersonalCard(cards as unknown as Parameters<typeof getBrokenConnectionUrlToFixPersonalCard>[0], environmentURL, buildDynamicRoute);
            expect(result).toBeUndefined();
        });

        it('Should return wallet URL when cards is empty object', () => {
            const result = getBrokenConnectionUrlToFixPersonalCard({}, environmentURL, buildDynamicRoute);
            expect(result).toBe(`${environmentURL}/settings/wallet`);
        });

        it('Should return personal card details URL over the current page when there is exactly one card', () => {
            // Given one broken card shown on report 123
            const cards: Record<string, Card> = {
                '1': createMock<Card>({cardID: 12345}),
            };

            // When the fix link is built
            const result = getBrokenConnectionUrlToFixPersonalCard(cards, environmentURL, buildDynamicRoute);

            // Then it opens the card details over the report, so the report stays behind it after a reload
            expect(result).toBe(`${environmentURL}/r/123/personal-card/12345`);
        });

        it('Should return wallet URL when there are multiple cards', () => {
            const cards: Record<string, Card> = {
                '1': createMock<Card>({cardID: 111}),
                '2': createMock<Card>({cardID: 222}),
            };
            const result = getBrokenConnectionUrlToFixPersonalCard(cards, environmentURL, buildDynamicRoute);
            expect(result).toBe(`${environmentURL}/settings/wallet`);
        });

        it('Should use first card cardID for single-card URL', () => {
            const cards: Record<string, Card> = {
                cardKey: createMock<Card>({cardID: 99999}),
            };
            const result = getBrokenConnectionUrlToFixPersonalCard(cards, environmentURL, buildDynamicRoute);
            expect(result).toBe(`${environmentURL}/r/123/personal-card/99999`);
        });
    });

    describe('isCardAlreadyAssigned', () => {
        it('should detect Plaid card assigned in the same workspace', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                [`cards_100_plaid.ins_19`]: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'Plaid Credit Card 3333',
                        encryptedCardNumber: 'Plaid Credit Card 3333',
                        state: 3,
                        domainName: 'workspace1.exfy',
                    },
                },
            });

            expect(isCardAlreadyAssigned('Plaid Credit Card 3333', workspaceCardFeeds, 100, 'plaid.ins_19')).toBe(true);
        });

        it('should not match Plaid card assigned in a different workspace (defers to backend)', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                [`cards_200_plaid.ins_19`]: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'Plaid Credit Card 3333',
                        encryptedCardNumber: 'Plaid Credit Card 3333',
                        state: 3,
                        domainName: 'workspace2.exfy',
                    },
                },
            });

            // Workspace 100 checking, card is assigned in workspace 200. The client's only
            // identifier for a direct-feed card is the masked display name, which is not unique
            // across accounts, so we no longer block cross-workspace and defer to ASSIGN_COMPANY_CARD.
            expect(isCardAlreadyAssigned('Plaid Credit Card 3333', workspaceCardFeeds, 100, 'plaid.ins_19')).toBe(false);
        });

        it('should not match Plaid card from a different institution', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                [`cards_200_plaid.ins_99`]: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'Plaid Credit Card 3333',
                        encryptedCardNumber: 'Plaid Credit Card 3333',
                        state: 3,
                        domainName: 'workspace2.exfy',
                    },
                },
            });

            // Different institution feed (plaid.ins_19 vs plaid.ins_99)
            expect(isCardAlreadyAssigned('Plaid Credit Card 3333', workspaceCardFeeds, 100, 'plaid.ins_19')).toBe(false);
        });

        it('should detect commercial card assigned in the same domain', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                cards_100_vcf: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'ENCRYPTED_ABC',
                        state: 3,
                        domainName: 'company.exfy',
                    },
                },
            });

            expect(isCardAlreadyAssigned('ENCRYPTED_ABC', workspaceCardFeeds, 100, 'vcf')).toBe(true);
        });

        it('should not match commercial card with same display name in a different domain', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                cards_200_vcf: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'ENCRYPTED_DOMAIN_200',
                        state: 3,
                        domainName: 'other-company.exfy',
                    },
                },
            });

            // Different domain, different encrypted number — should not match
            expect(isCardAlreadyAssigned('ENCRYPTED_DOMAIN_100', workspaceCardFeeds, 100, 'vcf')).toBe(false);
        });

        it('should not match card pending deletion', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                [`cards_100_plaid.ins_19`]: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'Plaid Credit Card 3333',
                        encryptedCardNumber: 'Plaid Credit Card 3333',
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        state: 3,
                        domainName: 'workspace1.exfy',
                    },
                },
            });

            expect(isCardAlreadyAssigned('Plaid Credit Card 3333', workspaceCardFeeds, 100, 'plaid.ins_19')).toBe(false);
        });

        it('should not match OAuth card assigned in a different workspace (defers to backend)', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                [`cards_200_oauth.chase.com`]: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'CREDIT CARD...6607',
                        encryptedCardNumber: 'CREDIT CARD...6607',
                        state: 3,
                        domainName: 'workspace2.exfy',
                    },
                },
            });

            // A masked OAuth display name (e.g. "CREDIT CARD...6607") collides across two genuinely
            // different cards, so cross-workspace matching produced false positives. We now scope the
            // check to the current workspace and let the backend reject real cross-account duplicates.
            expect(isCardAlreadyAssigned('CREDIT CARD...6607', workspaceCardFeeds, 100, 'oauth.chase.com')).toBe(false);
        });

        it('should fall back to domain-scoped check when feedName is not provided', () => {
            const workspaceCardFeeds = createMock<OnyxCollection<WorkspaceCardsList>>({
                cards_200_vcf: {
                    '12345': {
                        cardID: 12345,
                        cardName: 'VISA - 1234',
                        encryptedCardNumber: 'ENCRYPTED_ABC',
                        state: 3,
                        domainName: 'other.exfy',
                    },
                },
            });

            // Without feedName, falls back to domain-scoped — domain 100 vs 200, should not match
            expect(isCardAlreadyAssigned('ENCRYPTED_ABC', workspaceCardFeeds, 100)).toBe(false);
            // Same domain should match
            expect(isCardAlreadyAssigned('ENCRYPTED_ABC', workspaceCardFeeds, 200)).toBe(true);
        });
    });
    describe('getCardSettings', () => {
        const nestedSettings = createMock<ExpensifyCardSettings>({
            domainName: 'example.com',
            preferredPolicy: 'policyID',
            US: {
                paymentBankAccountID: 67890,
                limit: 30000,
                currentBalance: 500,
            },
            TRAVEL_US: {
                paymentBankAccountID: 11111,
                isEnabled: true,
            },
        });

        it('should return undefined when cardSettings is undefined', () => {
            expect(getCardSettings(undefined)).toBeUndefined();
        });

        it('should return undefined when cardSettings is null', () => {
            // OnyxEntry may resolve to undefined rather than null,
            // but exercise the runtime guard for null as well.
            const cardSettings = null;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This test deliberately exercises the runtime guard for a null Onyx value.
            const result = getCardSettings(cardSettings as unknown as Parameters<typeof getCardSettings>[0]);
            expect(result).toBeUndefined();
        });

        it('should return undefined when the settings only exist at the top level', () => {
            // Given card settings that keep their program fields at the top level instead of under a program key
            // When reading the settings without a program key, the way most Expensify Card pages do
            const result = getCardSettings(topLevelOnlyCardSettings);

            // Then no card program is found, so the domain is not treated as having one set up
            expect(result).toBeUndefined();
        });

        it('should return undefined when the settings only exist at the top level and a program key is passed', () => {
            // Given card settings that keep their program fields at the top level instead of under a program key
            // When reading the settings of the US program
            const result = getCardSettings(topLevelOnlyCardSettings, 'US');

            // Then no settings are returned, because the US program has none of its own
            expect(result).toBeUndefined();
        });

        it('should return merged root + nested when feedCountry matches a nested key', () => {
            const result = getCardSettings(nestedSettings, 'US');
            expect(result?.paymentBankAccountID).toBe(67890);
            expect(result?.limit).toBe(30000);
            expect(result?.currentBalance).toBe(500);
            expect(result?.domainName).toBe('example.com');
        });

        it('should return undefined when feedCountry key does not exist', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This invalid program key deliberately exercises the runtime missing-key fallback.
            const result = getCardSettings(nestedSettings, 'CA' as Parameters<typeof getCardSettings>[1]);
            expect(result).toBeUndefined();
        });

        it('should return merged root + TRAVEL_US when feedCountry is TRAVEL_US', () => {
            const result = getCardSettings(nestedSettings, 'TRAVEL_US');
            expect(result?.paymentBankAccountID).toBe(11111);
            expect(result?.isEnabled).toBe(true);
            expect(result?.domainName).toBe('example.com');
        });

        it('should return undefined for primitive values as feedCountry', () => {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- This settings property is deliberately supplied as an invalid program key.
            const result = getCardSettings(nestedSettings, 'limit' as Parameters<typeof getCardSettings>[1]);
            expect(result).toBeUndefined();
        });

        it('should auto-detect US program when no feedCountry is provided', () => {
            const result = getCardSettings(nestedSettings);
            expect(result?.paymentBankAccountID).toBe(67890);
            expect(result?.limit).toBe(30000);
            expect(result?.currentBalance).toBe(500);
            expect(result?.domainName).toBe('example.com');
        });

        it('should auto-detect GB program when only GB nested key exists', () => {
            const gbOnlySettings = createMock<ExpensifyCardSettings>({
                domainName: 'uk-example.com',
                GB: {
                    paymentBankAccountID: 99999,
                    limit: 20000,
                },
            });
            const result = getCardSettings(gbOnlySettings);
            expect(result?.paymentBankAccountID).toBe(99999);
            expect(result?.domainName).toBe('uk-example.com');
        });

        it('should auto-detect CURRENT program for legacy pre-2024 nested format', () => {
            const currentSettings = createMock<ExpensifyCardSettings>({
                domainName: 'legacy.com',
                CURRENT: {
                    paymentBankAccountID: 55555,
                    limit: 10000,
                },
            });
            const result = getCardSettings(currentSettings);
            expect(result?.paymentBankAccountID).toBe(55555);
            expect(result?.domainName).toBe('legacy.com');
        });
    });

    describe('getLinkedPolicyIDsFromExpensifyCardSettings', () => {
        it('returns the linked policies of every program', () => {
            // Given card settings with policies linked to the US and Travel Billing programs, one of them in both with a different case
            const settings = createMock<ExpensifyCardSettings>({
                US: {linkedPolicyIDs: ['policy1', 'policy2']},
                TRAVEL_US: {linkedPolicyIDs: ['POLICY2', 'policy3']},
            });

            // When the linked policies are read
            const result = getLinkedPolicyIDsFromExpensifyCardSettings(settings);

            // Then every program's policies are returned once
            expect(result).toEqual(['policy1', 'policy2', 'policy3']);
        });

        it('ignores linked policies kept only at the top level of the settings', () => {
            // Given card settings that keep their linked policies at the top level instead of under a program key
            // When the linked policies are read
            const result = getLinkedPolicyIDsFromExpensifyCardSettings(topLevelOnlyCardSettings);

            // Then none are found, so the feed is not treated as linked to any workspace
            expect(result).toBeUndefined();
        });
    });

    describe('getPolicyLinkedExpensifyCardFeedIDs', () => {
        const fundID = '123';
        const [cardFeedID, travelFeedID] = getExpensifyCardFeedIDs(fundID);

        it('returns the card and Travel Billing feeds of the programs linked to the policy', () => {
            // Given a fund whose US and Travel Billing programs are both linked to the policy
            const settings = createMock<ExpensifyCardSettings>({
                US: {linkedPolicyIDs: ['policyID']},
                TRAVEL_US: {linkedPolicyIDs: ['policyID']},
            });

            // When the feeds linked to the policy are read
            const result = getPolicyLinkedExpensifyCardFeedIDs(settings, fundID, 'policyID');

            // Then both feeds are returned
            expect(result).toEqual([cardFeedID, travelFeedID]);
        });

        it('returns only the card feed when the policy is the preferred policy at the top level', () => {
            // Given a fund whose domain names the policy as its preferred workspace at the top level of the settings
            const settings = createMock<ExpensifyCardSettings>({
                preferredPolicy: 'policyID',
                US: {paymentBankAccountID: 12345},
                TRAVEL_US: {paymentBankAccountID: 12345},
            });

            // When the feeds linked to the policy are read
            const result = getPolicyLinkedExpensifyCardFeedIDs(settings, fundID, 'policyID');

            // Then only the card feed is returned, because Travel Billing is linked through its own program settings
            expect(result).toEqual([cardFeedID]);
        });

        it('returns no feeds when the policy is linked only at the top level of the settings', () => {
            // Given a fund that keeps its linked policies at the top level instead of under a program key
            // When the feeds linked to the policy are read
            const result = getPolicyLinkedExpensifyCardFeedIDs(topLevelOnlyCardSettings, fundID, 'policyID');

            // Then no feed is returned, because only a program's settings link a workspace
            expect(result).toEqual([]);
        });
    });

    describe('isExpiredCard', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('returns false when validThru is missing', () => {
            jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-02-25 00:00:00');
            expect(isExpiredCard(createMock<Card>({}))).toBe(false);
            expect(isExpiredCard(createMock<Card>({nameValuePairs: {}}))).toBe(false);
        });

        it('returns true when validThru is before current time (UTC)', () => {
            jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-02-25 00:00:00');
            expect(isExpiredCard(createMock<Card>({nameValuePairs: {validThru: '2026-02-24 23:59:59'}}))).toBe(true);
        });

        it('returns false when validThru equals current time', () => {
            jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-02-25 00:00:00');
            expect(isExpiredCard(createMock<Card>({nameValuePairs: {validThru: '2026-02-25 00:00:00'}}))).toBe(false);
        });

        it('returns false when validThru is after current time', () => {
            jest.spyOn(DateUtils, 'getDBTime').mockReturnValue('2026-02-25 00:00:00');
            expect(isExpiredCard(createMock<Card>({nameValuePairs: {validThru: '2026-02-25 00:00:01'}}))).toBe(false);
        });
    });

    describe('isBrokenConnectionPastDismissThreshold', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('returns false when the connection is not broken', () => {
            const spy = jest.spyOn(DateUtils, 'getDifferenceInDaysFromNow');
            const card: Card = {...createRandomCard(1), lastScrapeResult: 200, lastScrape: '2020-01-01'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(false);
            expect(spy).not.toHaveBeenCalled();
        });

        it('returns false when the connection is broken but lastScrape is missing', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: ''};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(false);
        });

        it('returns true when broken and unresolved for at least the grace period', () => {
            jest.spyOn(DateUtils, 'getDifferenceInDaysFromNow').mockReturnValue(CONST.COMPANY_CARDS.BROKEN_CONNECTION_DISMISS_AFTER_DAYS);
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: '2020-01-01 00:00:00'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(true);
        });

        it('returns false when broken but still within the grace period', () => {
            jest.spyOn(DateUtils, 'getDifferenceInDaysFromNow').mockReturnValue(CONST.COMPANY_CARDS.BROKEN_CONNECTION_DISMISS_AFTER_DAYS - 1);
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: '2020-01-01 00:00:00'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(false);
        });

        // Uses the real DateUtils (no mock) to prove the DB-format string is parsed correctly, since new Date() on
        // "yyyy-MM-dd HH:mm:ss" is not portable across JS engines and an invalid parse would silently never dismiss.
        it('parses the DB datetime format and dismisses a long-broken connection without mocking', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: '2020-01-01 00:00:00'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(true);
        });

        // Regression: a personal card's lastScrape can arrive as ISO 8601 instead of the DB format. The strict DB-format
        // parse returns NaN on it, so without the new Date() fallback the connection would never dismiss and the RBR would
        // linger forever (the reported bug). Uses the real DateUtils to prove the ISO string is parsed and dismissed.
        it('parses an ISO 8601 lastScrape and dismisses a long-broken connection without mocking', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: '2020-01-01T00:00:00Z'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(true);
        });

        it('parses an ISO 8601 lastScrape without a Z suffix and dismisses a long-broken connection', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: '2020-01-01T00:00:00'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(true);
        });

        it('returns false when lastScrape is not a valid date in any supported format', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: 'not-a-date'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(false);
        });

        // The server can set a connection error on the card even when lastScrapeResult is one of the ignored
        // statuses (e.g. 434), which isCardConnectionBroken treats as not broken — so this stays false for them.
        it('returns false for an ignored scrape status even when the last sync is long past the threshold', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, lastScrape: '2020-01-01 00:00:00'};
            expect(isBrokenConnectionPastDismissThreshold(card)).toBe(false);
        });
    });

    describe('hasCardConnectionIssue', () => {
        it('returns true for a scrape status that is not ignored', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, errors: undefined};
            expect(hasCardConnectionIssue(card)).toBe(true);
        });

        // 434 is an ignored status, so isCardConnectionBroken is false for it even though the bank changed the account
        // number and the user has to act.
        it('returns true for an actionable ignored scrape status', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, errors: {connectionError: 'The account number appears to have changed at the bank.'}};
            expect(isCardConnectionBroken(card)).toBe(false);
            expect(hasCardConnectionIssue(card)).toBe(true);
        });

        // Dismissing the row error clears card.errors, so keying off it would flip a still-broken card to Active.
        it('stays true for an actionable ignored scrape status after its errors are dismissed', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, errors: undefined};
            expect(hasCardConnectionIssue(card)).toBe(true);
        });

        it('returns false for an ignored scrape status that needs no action', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 530, errors: {someError: 'Transient server error'}};
            expect(hasCardConnectionIssue(card)).toBe(false);
        });

        it('returns false for a successful scrape', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 200, errors: undefined};
            expect(hasCardConnectionIssue(card)).toBe(false);
        });

        it('returns false while a scrape is pending', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, pendingFields: {lastScrape: 'update'}, errors: {connectionError: 'Broken'}};
            expect(hasCardConnectionIssue(card)).toBe(false);
        });
    });

    describe('isLastScrapePastDismissThreshold', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        // Unlike isBrokenConnectionPastDismissThreshold this is keyed on the last successful sync only, so it is true
        // for a long-stale card regardless of scrape status — including ignored statuses like 434, which still carry a
        // server-set connection error that would otherwise light the Account/Wallet indicators forever.
        it('returns true for a long-stale card with an ignored scrape status (e.g. 434)', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, lastScrape: '2020-01-01 00:00:00'};
            expect(isLastScrapePastDismissThreshold(card)).toBe(true);
        });

        it('returns true for a long-stale card with a broken scrape status', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 403, lastScrape: '2020-01-01 00:00:00'};
            expect(isLastScrapePastDismissThreshold(card)).toBe(true);
        });

        it('returns false when the last sync is within the grace period', () => {
            jest.spyOn(DateUtils, 'getDifferenceInDaysFromNow').mockReturnValue(CONST.COMPANY_CARDS.BROKEN_CONNECTION_DISMISS_AFTER_DAYS - 1);
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, lastScrape: '2024-08-26 18:58:19'};
            expect(isLastScrapePastDismissThreshold(card)).toBe(false);
        });

        it('returns false when lastScrape is missing (fail safe: keep prompting)', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, lastScrape: ''};
            expect(isLastScrapePastDismissThreshold(card)).toBe(false);
        });

        it('returns false when lastScrape is not a valid date', () => {
            const card: Card = {...createRandomCard(1), lastScrapeResult: 434, lastScrape: 'not-a-date'};
            expect(isLastScrapePastDismissThreshold(card)).toBe(false);
        });
    });

    describe('getCardHintText', () => {
        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('returns undefined when validFrom or validThru is missing', () => {
            const translate: LocalizedTranslate = jest.fn();

            expect(getCardHintText(undefined, '2026-02-25 00:00:00', undefined, undefined, translate)).toBeUndefined();
            expect(getCardHintText('2026-02-25 00:00:00', undefined, undefined, undefined, translate)).toBeUndefined();
            expect(translate).not.toHaveBeenCalled();
        });

        it('returns undefined when date formatting fails', () => {
            const translate: LocalizedTranslate = jest.fn();
            jest.spyOn(DateUtils, 'formatUTCDateTimeToDateInTimezone').mockReturnValue('');

            expect(getCardHintText('2026-02-01 00:00:00', '2026-02-25 00:00:00', undefined, undefined, translate)).toBeUndefined();
            expect(translate).not.toHaveBeenCalled();
        });

        it('returns translated hint text when both dates are formatted', () => {
            const translate: LocalizedTranslate = jest.fn().mockReturnValue('translated');
            jest.spyOn(DateUtils, 'formatUTCDateTimeToDateInTimezone').mockReturnValue('2026-02-01');
            jest.spyOn(DateUtils, 'formatToReadableString').mockReturnValueOnce('Feb 1, 2026').mockReturnValueOnce('Feb 25, 2026');

            const result = getCardHintText('2026-02-01 00:00:00', '2026-02-25 00:00:00', undefined, undefined, translate);

            expect(result).toBe('translated');
            expect(translate).toHaveBeenCalledWith('workspace.card.issueNewCard.validFromTo', {startDate: 'Feb 1, 2026', endDate: 'Feb 25, 2026'});
        });
    });
});

describe('formatMaskedCardName', () => {
    it('pads a 4-digit card name with leading Xs and groups into 4-char segments', () => {
        expect(formatMaskedCardName('3191')).toBe('XXXX-XXXX-XXXX-3191');
    });

    it('groups a full 16-char masked card name into 4-char segments', () => {
        expect(formatMaskedCardName('553312XXXXXX3223')).toBe('5533-12XX-XXXX-3223');
    });

    it('returns non-commercial card names unchanged', () => {
        expect(formatMaskedCardName('J. SMITH...4306')).toBe('J. SMITH...4306');
    });
});

describe('shouldShowShippingAddressStep', () => {
    it('shows the step for a physical card on the US program', () => {
        // Given a physical card issued in USD, so it ships on the US program
        const data = {cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL, currency: CONST.CURRENCY.USD};

        // Then the admin can enter where the card ships
        expect(shouldShowShippingAddressStep(data)).toBe(true);
    });

    it('hides the step for virtual cards and UK/EU cards', () => {
        // Given a virtual card, which never ships, and a UK/EU card, which needs a PIN before it ships
        const virtualCard = {cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.VIRTUAL, currency: CONST.CURRENCY.USD};
        const ukEuCard = {cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL, currency: CONST.CURRENCY.GBP};

        // Then neither gets the shipping address step
        expect(shouldShowShippingAddressStep(virtualCard)).toBe(false);
        expect(shouldShowShippingAddressStep(ukEuCard)).toBe(false);
    });
});

describe('getIssueNewCardDataFromCard', () => {
    const physicalCard: Card = {
        cardID: 1234,
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
        bank: CONST.EXPENSIFY_CARD.BANK,
        availableSpend: 160000,
        domainName: 'expensify-policy1234.exfy',
        lastFourPAN: '4321',
        lastUpdated: '',
        fraud: 'none',
        nameValuePairs: {
            cardTitle: "Alice's card",
            limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
            unapprovedExpenseLimit: 200000,
            isVirtual: false,
        },
    };

    it('copies the limit, limit type and name, and keeps a physical card physical', () => {
        // Given a physical card without a spend rule
        // When the admin replaces it
        const data = getIssueNewCardDataFromCard(physicalCard, 'alice@example.com', CONST.CURRENCY.USD, undefined, undefined);

        // Then the new card gets the same details for the same cardholder, with no spend rule
        expect(data).toMatchObject({
            assigneeEmail: 'alice@example.com',
            currency: CONST.CURRENCY.USD,
            cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL,
            limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART,
            limit: 200000,
            cardTitle: "Alice's card",
            spendRuleEnabled: false,
        });
        expect(data.validFrom).toBeUndefined();
        expect(data.spendRuleID).toBeUndefined();
    });

    it('copies the expiration dates of a virtual card and the spend rule it uses', () => {
        // Given a virtual card valid for December and January in Los Angeles, saved in UTC, with a spend rule
        const virtualCard: Card = {
            ...physicalCard,
            nameValuePairs: {...physicalCard.nameValuePairs, isVirtual: true, validFrom: '2026-12-01 08:00:00', validThru: '2027-02-01 07:59:59'},
        };

        const spendRule: SpendRuleForm = {
            cardIDs: ['1234'],
            restrictionAction: CONST.SPEND_RULES.ACTION.BLOCK,
            merchantNames: [],
            merchantMatchTypes: [],
            categories: [],
            currencies: [],
            maxAmount: '100',
        };

        // When the admin replaces it
        const data = getIssueNewCardDataFromCard(virtualCard, 'alice@example.com', CONST.CURRENCY.USD, spendRule, 'America/Los_Angeles');

        // Then the new card is virtual, gets the same calendar dates the issue card flow expects, and gets the rule as a new one because the old rule has no active card left
        expect(data).toMatchObject({
            cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.VIRTUAL,
            validFrom: '2026-12-01',
            validThru: '2027-01-31',
            spendRuleEnabled: true,
            spendRuleOption: CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.CREATE_NEW,
            spendRuleValue: {restrictionAction: CONST.SPEND_RULES.ACTION.BLOCK, maxAmount: '100'},
        });
        expect(data.spendRuleValue).not.toHaveProperty('cardIDs');
    });

    it('copies the expiration dates in UTC when the cardholder has no timezone', () => {
        // Given a virtual card issued to a cardholder with no timezone, so the issue card flow saved its dates in UTC
        const virtualCard: Card = {
            ...physicalCard,
            nameValuePairs: {...physicalCard.nameValuePairs, isVirtual: true, validFrom: '2026-12-01 00:00:00', validThru: '2027-01-31 23:59:59'},
        };

        // When the admin replaces it
        const data = getIssueNewCardDataFromCard(virtualCard, 'alice@example.com', CONST.CURRENCY.USD, undefined, undefined);

        // Then the new card keeps the same dates, so it isn't issued without them
        expect(data).toMatchObject({validFrom: '2026-12-01', validThru: '2027-01-31'});
    });
});

const issueNewCard: IssueNewCard = {
    currentStep: CONST.EXPENSIFY_CARD.STEP.SHIPPING_ADDRESS,
    isEditing: false,
    isChangeAssigneeDisabled: false,
    hasAssigneePhoneNumber: false,
    data: {
        assigneeEmail: 'zany@example.com',
        invitingMemberEmail: '',
        invitingMemberAccountID: 0,
        cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL,
        limitType: CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY,
        limit: 200000,
        cardTitle: "Zany's card",
        currency: CONST.CURRENCY.USD,
        shippingAddress: {
            legalFirstName: 'Zany',
            legalLastName: 'Smith',
            addressStreet: '224 Main Street',
            addressCity: 'San Francisco',
            addressState: 'CA',
            addressZip: '94123',
            addressCountry: CONST.COUNTRY.US,
        },
    },
};

describe('shouldShowPhoneNumberStep', () => {
    it('asks for a phone number when the admin entered the address and the cardholder has none', () => {
        // Given the admin entered an address for a cardholder without a phone number
        // Then the admin is asked for one, since the shipping label needs it
        expect(shouldShowPhoneNumberStep(issueNewCard)).toBe(true);
    });

    it('skips the phone number when the cardholder has one or is prompted for the address', () => {
        // Given a cardholder who already has a phone number, and one who will be prompted for their own details
        const cardholderWithPhoneNumber = {...issueNewCard, hasAssigneePhoneNumber: true};
        const promptedCardholder = {...issueNewCard, data: {...issueNewCard.data, shippingAddress: null}};

        // Then neither needs the admin to enter a phone number
        expect(shouldShowPhoneNumberStep(cardholderWithPhoneNumber)).toBe(false);
        expect(shouldShowPhoneNumberStep(promptedCardholder)).toBe(false);
    });
});

describe('getIssueNewCardShippingStepCount', () => {
    it('adds no steps for a virtual card', () => {
        // Given a virtual card, which never ships
        const virtualCard = {...issueNewCard, data: {...issueNewCard.data, cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.VIRTUAL}};

        // Then the flow has no shipping steps
        expect(getIssueNewCardShippingStepCount(virtualCard)).toBe(0);
    });

    it('adds the shipping address step, plus the phone number step only when the admin has to enter one', () => {
        // Given a physical US card prompted to the cardholder, one with an address for a cardholder without a phone number, and one whose cardholder has a phone number
        const promptedCardholder = {...issueNewCard, data: {...issueNewCard.data, shippingAddress: null}};
        const cardholderWithPhoneNumber = {...issueNewCard, hasAssigneePhoneNumber: true};

        // Then only the cardholder without a phone number adds the phone number step
        expect(getIssueNewCardShippingStepCount(promptedCardholder)).toBe(1);
        expect(getIssueNewCardShippingStepCount(issueNewCard)).toBe(2);
        expect(getIssueNewCardShippingStepCount(cardholderWithPhoneNumber)).toBe(1);
    });
});

describe('getIssueNewCardStartStepIndex', () => {
    it('starts at the first step before the flow begins', () => {
        // Given no issue card flow yet
        // Then the progress indicator starts at the first step
        expect(getIssueNewCardStartStepIndex(undefined)).toBe(0);
    });

    it('places the shipping steps after the card name and the confirmation after them', () => {
        // Given an admin on the shipping address step, the phone number step and the confirmation
        const onPhoneNumberStep = {...issueNewCard, currentStep: CONST.EXPENSIFY_CARD.STEP.PHONE_NUMBER};
        const onConfirmation = {...issueNewCard, currentStep: CONST.EXPENSIFY_CARD.STEP.CONFIRMATION};
        const onVirtualCardConfirmation = {...onConfirmation, data: {...issueNewCard.data, cardType: CONST.EXPENSIFY_CARD.CARD_TYPE.VIRTUAL}};

        // Then each step follows the five before it, and a virtual card's confirmation follows the card name
        expect(getIssueNewCardStartStepIndex(issueNewCard)).toBe(5);
        expect(getIssueNewCardStartStepIndex(onPhoneNumberStep)).toBe(6);
        expect(getIssueNewCardStartStepIndex(onConfirmation)).toBe(7);
        expect(getIssueNewCardStartStepIndex(onVirtualCardConfirmation)).toBe(5);
    });

    it('moves every step back one when the cardholder is already picked', () => {
        // Given a flow started for a specific cardholder, so the assignee step is skipped
        const withoutAssigneeStep = {...issueNewCard, isChangeAssigneeDisabled: true};

        // Then the shipping address step is one place earlier
        expect(getIssueNewCardStartStepIndex(withoutAssigneeStep)).toBe(4);
    });
});

describe('getEligibleBankAccountsForCard', () => {
    const openBusinessAccount: BankAccountList = {
        '1': {
            accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
            bankCurrency: 'USD',
            bankCountry: 'US',
        },
    };

    const setupBusinessAccount: BankAccountList = {
        '2': {
            accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.SETUP},
            bankCurrency: 'USD',
            bankCountry: 'US',
        },
    };

    const verifyingBusinessAccount: BankAccountList = {
        '3': {
            accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.VERIFYING},
            bankCurrency: 'USD',
            bankCountry: 'US',
        },
    };

    const pendingBusinessAccount: BankAccountList = {
        '4': {
            accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.PENDING},
            bankCurrency: 'USD',
            bankCountry: 'US',
        },
    };

    it('includes bank accounts with OPEN state', () => {
        expect(getEligibleBankAccountsForCard(openBusinessAccount)).toHaveLength(1);
    });

    it('excludes bank accounts with SETUP state', () => {
        expect(getEligibleBankAccountsForCard(setupBusinessAccount)).toHaveLength(0);
    });

    it('excludes bank accounts with VERIFYING state', () => {
        expect(getEligibleBankAccountsForCard(verifyingBusinessAccount)).toHaveLength(0);
    });

    it('excludes bank accounts with PENDING state', () => {
        expect(getEligibleBankAccountsForCard(pendingBusinessAccount)).toHaveLength(0);
    });

    it('filters partially set up accounts from a mixed list', () => {
        const mixedList: BankAccountList = {
            ...openBusinessAccount,
            ...setupBusinessAccount,
            ...pendingBusinessAccount,
        };
        const result = getEligibleBankAccountsForCard(mixedList);
        expect(result).toHaveLength(1);
        expect(result.at(0)?.accountData?.state).toBe(CONST.BANK_ACCOUNT.STATE.OPEN);
    });
});

describe('getEligibleBankAccountsForUkEuCard', () => {
    it('excludes partially set up accounts', () => {
        const bankAccounts: BankAccountList = {
            '1': {
                accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                bankCurrency: 'GBP',
                bankCountry: 'GB',
            },
            '2': {
                accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.SETUP},
                bankCurrency: 'GBP',
                bankCountry: 'GB',
            },
        };
        const result = getEligibleBankAccountsForUkEuCard(bankAccounts, {GBP: ['GB', 'GI']}, 'GBP');
        expect(result).toHaveLength(1);
        expect(result.at(0)?.accountData?.state).toBe(CONST.BANK_ACCOUNT.STATE.OPEN);
    });

    it('uses only the supported countries for the workspace settlement currency', () => {
        const bankAccounts: BankAccountList = {
            '1': {
                accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                bankCurrency: 'EUR',
                bankCountry: 'BE',
            },
            '2': {
                accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                bankCurrency: 'EUR',
                bankCountry: 'GB',
            },
        };
        const supportedCountriesByCurrency = {GBP: ['GB', 'GI'], EUR: ['BE', 'DK']};
        const result = getEligibleBankAccountsForUkEuCard(bankAccounts, supportedCountriesByCurrency, 'EUR');
        expect(result).toHaveLength(1);
        expect(result.at(0)?.bankCountry).toBe('BE');
    });

    it('returns no accounts when the settlement currency has no supported-country entry', () => {
        const bankAccounts: BankAccountList = {
            '1': {
                accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                bankCurrency: 'GBP',
                bankCountry: 'GB',
            },
        };
        const result = getEligibleBankAccountsForUkEuCard(bankAccounts, {EUR: ['BE', 'DK']}, 'GBP');
        expect(result).toHaveLength(0);
    });

    it('falls back to the hard-coded supported countries when the backend list is unavailable', () => {
        const bankAccounts: BankAccountList = {
            '1': {
                accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
                bankCurrency: 'GBP',
                bankCountry: 'GB',
            },
        };
        const result = getEligibleBankAccountsForUkEuCard(bankAccounts, undefined, 'GBP');
        expect(result).toHaveLength(1);
        expect(result.at(0)?.bankCountry).toBe('GB');
    });
});

describe('getExpensifyCardEnrollmentRoute', () => {
    const policyID = 'policy123';
    const addBankAccountRoute = ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID, backTo: ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID)});
    const eligibleBankAccounts: BankAccountList = {
        '1': {
            accountData: {type: CONST.BANK_ACCOUNT.TYPE.BUSINESS, allowDebit: true, state: CONST.BANK_ACCOUNT.STATE.OPEN},
            bankCurrency: CONST.CURRENCY.USD,
            bankCountry: 'US',
        },
    };

    it('returns the add bank account route when no eligible account exists', () => {
        expect(
            getExpensifyCardEnrollmentRoute({
                policyID,
                currencyCode: CONST.CURRENCY.USD,
                isUkEuCurrencySupported: false,
                bankAccountsList: {},
                supportedCountriesByCurrency: undefined,
                achData: undefined,
            }),
        ).toBe(addBankAccountRoute);
    });

    it('returns the bank account selector route when an eligible account exists', () => {
        expect(
            getExpensifyCardEnrollmentRoute({
                policyID,
                currencyCode: CONST.CURRENCY.USD,
                isUkEuCurrencySupported: false,
                bankAccountsList: eligibleBankAccounts,
                supportedCountriesByCurrency: undefined,
                achData: undefined,
            }),
        ).toBe(ROUTES.WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT.getRoute(policyID));
    });

    it('returns the add bank account route when setup is in progress', () => {
        const achData = createMock<ACHDataReimbursementAccount>({bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.SETUP, policyID});
        expect(
            getExpensifyCardEnrollmentRoute({
                policyID,
                currencyCode: CONST.CURRENCY.USD,
                isUkEuCurrencySupported: false,
                bankAccountsList: eligibleBankAccounts,
                supportedCountriesByCurrency: undefined,
                achData,
            }),
        ).toBe(addBankAccountRoute);
    });

    it('returns the bank account selector route when another workspace has setup in progress', () => {
        const achData = createMock<ACHDataReimbursementAccount>({bankAccountID: 1, state: CONST.BANK_ACCOUNT.STATE.SETUP, policyID: 'anotherPolicy'});
        expect(
            getExpensifyCardEnrollmentRoute({
                policyID,
                currencyCode: CONST.CURRENCY.USD,
                isUkEuCurrencySupported: false,
                bankAccountsList: eligibleBankAccounts,
                supportedCountriesByCurrency: undefined,
                achData,
            }),
        ).toBe(ROUTES.WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT.getRoute(policyID));
    });
});

describe('getConnectionBankAccountsForReconciliation', () => {
    it('returns empty array when connections is undefined', () => {
        expect(getConnectionBankAccountsForReconciliation(undefined, CONST.POLICY.CONNECTIONS.NAME.QBO)).toEqual([]);
    });

    it('returns QBO bank accounts mapped to id and name', () => {
        const connections = createMock<Connections>({
            quickbooksOnline: {
                data: {
                    bankAccounts: [
                        {id: 'qbo-1', name: 'QBO Checking'},
                        {id: 'qbo-2', name: 'QBO Savings'},
                    ],
                },
            },
        });
        expect(getConnectionBankAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.QBO)).toEqual([
            {id: 'qbo-1', name: 'QBO Checking'},
            {id: 'qbo-2', name: 'QBO Savings'},
        ]);
    });

    it('returns Xero bank accounts mapped to id and name', () => {
        const connections = createMock<Connections>({
            xero: {
                data: {
                    bankAccounts: [{id: 'xero-1', name: 'Xero Account'}],
                },
            },
        });
        expect(getConnectionBankAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.XERO)).toEqual([{id: 'xero-1', name: 'Xero Account'}]);
    });

    it('returns only _bank type accounts for NetSuite', () => {
        const connections = createMock<Connections>({
            netsuite: {
                options: {
                    data: {
                        payableList: [
                            {id: 'ns-1', name: 'NS Bank', type: '_bank'},
                            {id: 'ns-2', name: 'NS Credit Card', type: '_creditCard'},
                            {id: 'ns-3', name: 'NS Bank 2', type: '_bank'},
                        ],
                    },
                },
            },
        });
        expect(getConnectionBankAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.NETSUITE)).toEqual([
            {id: 'ns-1', name: 'NS Bank'},
            {id: 'ns-3', name: 'NS Bank 2'},
        ]);
    });

    it('returns Sage Intacct bank accounts', () => {
        const connections = createMock<Connections>({
            intacct: {
                data: {
                    bankAccounts: [{id: 'si-1', name: 'Intacct Account'}],
                },
            },
        });
        expect(getConnectionBankAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT)).toEqual([{id: 'si-1', name: 'Intacct Account'}]);
    });

    it('returns QBD bank accounts mapped to id and name', () => {
        const connections = createMock<Connections>({
            quickbooksDesktop: {
                data: {
                    bankAccounts: [{id: 'qbd-1', name: 'QBD Checking'}],
                },
            },
        });
        expect(getConnectionBankAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.QBD)).toEqual([{id: 'qbd-1', name: 'QBD Checking'}]);
    });

    it('returns empty array when the connection has no bank accounts data', () => {
        const connections = createMock<Connections>({
            quickbooksOnline: {},
        });
        expect(getConnectionBankAccountsForReconciliation(connections, CONST.POLICY.CONNECTIONS.NAME.QBO)).toEqual([]);
    });
});

/**
 * Drift-detection: verifies that the background colors in src/libs/CardArtworkColors.ts
 * still match what the SVG artwork files actually contain. If a card SVG is updated without
 * updating CardArtworkColors.ts, this test will fail with a clear message pointing to the
 * affected entry.
 */
describe('CardArtworkColors drift detection', () => {
    const ROOT = path.resolve(__dirname, '../..');

    /** Inline copy of the parser from scripts/generateCardColors.ts */
    function normalizeHex(color: string): string {
        const h = color.trim().toLowerCase();
        if (/^#[0-9a-f]{3}$/.test(h)) {
            return `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
        }
        return h;
    }

    function extractBackgroundFill(svgContent: string): string | null {
        const styleMap: Record<string, string> = {};
        const styleMatch = svgContent.match(/<style>([\s\S]*?)<\/style>/);
        if (styleMatch) {
            for (const m of styleMatch[1].matchAll(/\.([\w-]+)\s*\{([^}]+)\}/g)) {
                const fillMatch = m[2].match(/\bfill:\s*([#\w(),.%]+)/);
                if (fillMatch) {
                    styleMap[m[1]] = fillMatch[1].trim();
                }
            }
        }
        const withoutDefs = svgContent.replaceAll(/<defs>[\s\S]*?<\/defs>/g, '');
        const tagRegex = /<(?:rect|path)\s[^>]*?\/?>/g;
        let match: RegExpExecArray | null;
        // eslint-disable-next-line no-cond-assign
        while ((match = tagRegex.exec(withoutDefs)) !== null) {
            const tag = match[0];
            const fillAttr = tag.match(/\bfill="([^"]+)"/)?.[1];
            const classAttr = tag.match(/\bclass="([^"]+)"/)?.[1];
            if (fillAttr && fillAttr !== 'none') {
                return normalizeHex(fillAttr);
            }
            if (classAttr) {
                for (const cn of classAttr.split(/\s+/)) {
                    const resolved = styleMap[cn];
                    if (resolved && resolved !== 'none') {
                        return normalizeHex(resolved);
                    }
                }
            }
        }
        return null;
    }

    const FEED_ARTWORK: Array<{keys: string[]; svgPath: string}> = [
        {keys: ['Expensify Card'], svgPath: 'assets/images/expensify-card.svg'},
        {keys: ['vcf'], svgPath: 'assets/images/companyCards/large/card-visa-large.svg'},
        {keys: ['cdf'], svgPath: 'assets/images/companyCards/large/card-mastercard-large.svg'},
        {
            keys: ['gl1025', 'gl1205', 'oauth.americanexpressfdx.com', 'americanexpressfd.us'],
            svgPath: 'assets/images/companyCards/large/card-amex-large.svg',
        },
        {keys: ['oauth.bankofamerica.com'], svgPath: 'assets/images/companyCards/large/card-bofa-large.svg'},
        {keys: ['oauth.capitalone.com'], svgPath: 'assets/images/companyCards/large/card-capital_one-large.svg'},
        {keys: ['oauth.chase.com'], svgPath: 'assets/images/companyCards/large/card-chase-large.svg'},
        {keys: ['oauth.citibank.com'], svgPath: 'assets/images/companyCards/large/card-citi-large.svg'},
        {keys: ['oauth.wellsfargo.com'], svgPath: 'assets/images/companyCards/large/card-wellsfargo-large.svg'},
        {keys: ['oauth.brex.com'], svgPath: 'assets/images/companyCards/large/card-brex-large.svg'},
        {keys: ['stripe'], svgPath: 'assets/images/companyCards/large/card-stripe-large.svg'},
        {keys: ['plaid'], svgPath: 'assets/images/companyCards/large/card-plaid-large.svg'},
    ];

    const GENERIC_SVG_PATH = 'assets/images/companyCards/large/generic-light-large.svg';

    it('GENERIC_CARD_COLORS.background matches generic-light-large.svg', () => {
        const {GENERIC_CARD_COLORS} = jest.requireActual<typeof CardArtworkColorsModule>('@src/libs/CardArtworkColors');
        const svg = fs.readFileSync(path.join(ROOT, GENERIC_SVG_PATH), 'utf-8');
        const actual = extractBackgroundFill(svg);
        expect(actual).not.toBeNull();
        expect(GENERIC_CARD_COLORS.background).toBe(actual);
    });

    it.each(FEED_ARTWORK.flatMap(({keys, svgPath}) => keys.map((key) => ({key, svgPath}))))('CARD_FEED_COLORS[$key].background matches $svgPath', ({key, svgPath}) => {
        const {CARD_FEED_COLORS} = jest.requireActual<typeof CardArtworkColorsModule>('@src/libs/CardArtworkColors');
        const svg = fs.readFileSync(path.join(ROOT, svgPath), 'utf-8');
        const actual = extractBackgroundFill(svg);
        expect(actual).not.toBeNull();
        expect(CARD_FEED_COLORS[key].background).toBe(actual);
    });
});

describe('getCompanyCardCustomName', () => {
    const sharedCardCustomNames = {'1234': 'Shared name'};
    const customCardNames = {'1234': 'Personal name', '5678': 'Other personal name'};

    it('returns undefined when cardID is not provided', () => {
        expect(getCompanyCardCustomName(undefined, sharedCardCustomNames, customCardNames)).toBeUndefined();
    });

    it('prefers the shared NVP name over the personal NVP name', () => {
        // Given a card with entries in both alias maps but no cardTitle
        // When the name is resolved
        expect(getCompanyCardCustomName('1234', sharedCardCustomNames, customCardNames)).toBe('Shared name');
    });

    it('falls back to the personal NVP name when the shared NVP has no entry', () => {
        expect(getCompanyCardCustomName('5678', sharedCardCustomNames, customCardNames)).toBe('Other personal name');
    });

    it('returns undefined when neither NVP has a name for the card', () => {
        expect(getCompanyCardCustomName('9999', sharedCardCustomNames, customCardNames)).toBeUndefined();
    });

    it('prefers cardTitle over both alias maps', () => {
        // Given a card with an authoritative cardTitle and conflicting entries in both alias maps
        // When the name is resolved
        // Then cardTitle wins because it is the single authoritative value post-backfill
        expect(getCompanyCardCustomName('1234', sharedCardCustomNames, customCardNames, 'Authoritative Title')).toBe('Authoritative Title');
    });

    it('falls back to the shared NVP when cardTitle is not set', () => {
        // Given a card with no cardTitle but an entry in the shared alias map
        // When the name is resolved without a cardTitle
        // Then the shared alias is used as a legacy fallback for cards the backfill has not yet reached
        expect(getCompanyCardCustomName('1234', sharedCardCustomNames, customCardNames, undefined)).toBe('Shared name');
    });
});

describe('getCardConnectionStatusDisplay', () => {
    const defaultParams = {
        shouldShowConnectionStatus: true,
        isCardBroken: false,
        shouldShowRBR: false,
        isCardInactive: false,
        isCardPending: false,
        isExpensifyCard: false,
        isPersonalCard: false,
        isAdminForCardPolicy: false,
        policyID: undefined,
    };

    it('returns undefined when connection status is disabled', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, shouldShowConnectionStatus: false})).toBeUndefined();
    });

    it('returns an active success status for a healthy card', () => {
        expect(getCardConnectionStatusDisplay(defaultParams)).toEqual({
            statusKey: 'walletPage.cardStatus.active',
            statusTone: 'success',
            messageKey: undefined,
            actionKey: undefined,
            shouldUsePersonalCardFix: false,
            shouldUseCompanyCardsLink: false,
            shouldUseReauthMessage: false,
        });
    });

    it('returns the personal-card fix action for a broken personal card', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardBroken: true, isPersonalCard: true})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.fixConnection',
            actionKey: 'common.actionBadge.fix',
            shouldUsePersonalCardFix: true,
            shouldUseCompanyCardsLink: false,
            shouldUseReauthMessage: false,
        });
    });

    it('returns the company-cards link message for an admin company card', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, shouldShowRBR: true, isAdminForCardPolicy: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.fixConnectionIn',
            actionKey: undefined,
            shouldUsePersonalCardFix: false,
            shouldUseCompanyCardsLink: true,
            shouldUseReauthMessage: false,
        });
    });

    it('returns the ask-admin message for a non-admin company card', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardInactive: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.askAdminToFixConnection',
            actionKey: undefined,
            shouldUsePersonalCardFix: false,
            shouldUseCompanyCardsLink: false,
            shouldUseReauthMessage: false,
        });
    });

    // The status is still reported so the row renders like every other one, but with no message to fix a connection
    // the card does not have.
    it('reports a neutral inactive status with no message for an inactive Expensify Card', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardInactive: true, isExpensifyCard: true, isAdminForCardPolicy: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'default',
        });
    });

    // A feed or workspace error still shows its own dot on the row, but the card has no bank feed, so a connection
    // message is never the right copy for it.
    it('reports a neutral inactive status for an inactive Expensify Card whose feed reports an error', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardInactive: true, isExpensifyCard: true, shouldShowRBR: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'default',
        });
    });

    // A workspace error turns `shouldShowRBR` on for the Expensify Card feed key too, so an active card would
    // otherwise read as Inactive with a connection to fix.
    it('keeps an active Expensify Card active when its feed reports an error', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isExpensifyCard: true, shouldShowRBR: true, isAdminForCardPolicy: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.active',
            statusTone: 'success',
        });
    });

    // A card waiting to be issued or activated is not spendable yet, so it reads neither Active nor Inactive.
    it('reports a pending status for an Expensify Card waiting to be issued or activated', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isExpensifyCard: true, isCardPending: true})).toEqual({
            statusKey: 'walletPage.cardStatus.pending',
            statusTone: 'danger',
        });
    });

    // Suspended outranks pending, so a card the back end turned off never reads as merely waiting.
    it('keeps an inactive Expensify Card inactive even while it is pending', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isExpensifyCard: true, isCardPending: true, isCardInactive: true})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'default',
        });
    });

    it('leaves a non-pending Expensify Card active', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isExpensifyCard: true})).toEqual({
            statusKey: 'walletPage.cardStatus.active',
            statusTone: 'success',
        });
    });

    it('does not show a company-cards link without a policy ID', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, shouldShowRBR: true, isAdminForCardPolicy: true})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.askAdminToFixConnection',
            actionKey: undefined,
            shouldUsePersonalCardFix: false,
            shouldUseCompanyCardsLink: false,
            shouldUseReauthMessage: false,
        });
    });

    it('returns the reconnect bank message for a broken personal card that needs re-auth', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardBroken: true, doesCardNeedReauthentication: true, isPersonalCard: true})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.reconnectBank',
            actionKey: 'common.actionBadge.fix',
            shouldUsePersonalCardFix: true,
            shouldUseCompanyCardsLink: false,
            shouldUseReauthMessage: true,
        });
    });

    it('asks the admin to fix a non-admin company card that needs re-auth instead of showing the reconnect bank message', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardBroken: true, doesCardNeedReauthentication: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.askAdminToFixConnection',
            actionKey: undefined,
            shouldUsePersonalCardFix: false,
            shouldUseCompanyCardsLink: false,
            shouldUseReauthMessage: false,
        });
    });

    it('prefers the company cards link over the reconnect bank message for an admin', () => {
        expect(getCardConnectionStatusDisplay({...defaultParams, isCardBroken: true, doesCardNeedReauthentication: true, isAdminForCardPolicy: true, policyID: 'ABC123'})).toEqual({
            statusKey: 'walletPage.cardStatus.inactive',
            statusTone: 'danger',
            messageKey: 'walletPage.cardStatus.fixConnectionIn',
            actionKey: undefined,
            shouldUsePersonalCardFix: false,
            shouldUseCompanyCardsLink: true,
            shouldUseReauthMessage: false,
        });
    });
});

describe('getCompanyCardFeedWithDomainIDForCard', () => {
    it('returns the feed key of the card feed the card belongs to', () => {
        const card = createMock<Card>({cardID: 1, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT, fundID: '7001'});

        expect(getCompanyCardFeedWithDomainIDForCard(card)).toBe(`${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT}#7001`);
    });

    it('returns undefined for a personal card, which has no fundID', () => {
        const card = createMock<Card>({cardID: 2, bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE, fundID: '0'});

        expect(getCompanyCardFeedWithDomainIDForCard(card)).toBeUndefined();
    });

    it('returns undefined for an Expensify Card, which has no company card feed', () => {
        const card = createMock<Card>({cardID: 3, bank: CONST.EXPENSIFY_CARD.BANK, fundID: '7001'});

        expect(getCompanyCardFeedWithDomainIDForCard(card)).toBeUndefined();
    });
});

describe('getDomainByFundID', () => {
    const FUND_ID = 767578;

    function makeDomain(accountID: number): Domain {
        return createMock<Domain>({accountID});
    }

    it('resolves the domain keyed by `domain_<fundID>`', () => {
        const domain = makeDomain(FUND_ID);
        const domains: OnyxCollection<Domain> = {
            [`${ONYXKEYS.COLLECTION.DOMAIN}${FUND_ID}`]: domain,
        };
        expect(getDomainByFundID(domains, FUND_ID)).toBe(domain);
    });

    it('falls back to a domain whose `accountID` matches the fund when it is not keyed by the fund ID', () => {
        const domain = makeDomain(FUND_ID);
        const domains: OnyxCollection<Domain> = {
            [`${ONYXKEYS.COLLECTION.DOMAIN}1`]: domain,
        };
        expect(getDomainByFundID(domains, FUND_ID)).toBe(domain);
    });

    it('prefers the domain keyed by `domain_<fundID>` over one that only matches on `accountID`', () => {
        const keyedDomain = makeDomain(999);
        const accountIDMatch = makeDomain(FUND_ID);
        const domains: OnyxCollection<Domain> = {
            [`${ONYXKEYS.COLLECTION.DOMAIN}${FUND_ID}`]: keyedDomain,
            [`${ONYXKEYS.COLLECTION.DOMAIN}1`]: accountIDMatch,
        };
        expect(getDomainByFundID(domains, FUND_ID)).toBe(keyedDomain);
    });

    it('returns undefined when `domains` is undefined', () => {
        expect(getDomainByFundID(undefined, FUND_ID)).toBeUndefined();
    });

    it('returns undefined when no domain is keyed by or has an `accountID` matching the fund', () => {
        const domains: OnyxCollection<Domain> = {
            [`${ONYXKEYS.COLLECTION.DOMAIN}1`]: makeDomain(1),
        };
        expect(getDomainByFundID(domains, FUND_ID)).toBeUndefined();
    });

    it('ignores undefined entries when scanning for an `accountID` match', () => {
        const domain = makeDomain(FUND_ID);
        const domains: OnyxCollection<Domain> = {
            [`${ONYXKEYS.COLLECTION.DOMAIN}1`]: undefined,
            [`${ONYXKEYS.COLLECTION.DOMAIN}2`]: domain,
        };
        expect(getDomainByFundID(domains, FUND_ID)).toBe(domain);
    });
});

describe('isActiveExpensifyCard', () => {
    it('is true for an Expensify Card in an active state', () => {
        expect(isActiveExpensifyCard(createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}))).toBe(true);
    });

    it('is false for an Expensify Card that is no longer active', () => {
        expect(isActiveExpensifyCard(createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED}))).toBe(false);
    });

    it('is false for a company card, which never has an Expensify Card wallet prompt', () => {
        expect(isActiveExpensifyCard(createRandomCompanyCard(1))).toBe(false);
    });
});

describe('isCardPendingDigitalWalletApproval', () => {
    it('is true when the card has a wallet addition awaiting approval', () => {
        const card: Card = {
            ...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
            nameValuePairs: createMock<Card['nameValuePairs']>({
                pendingDigitalWalletApproval: {walletProvider: CONST.EXPENSIFY_CARD.WALLET_PROVIDER.APPLE_PAY, cardLastFourDigits: '1234'},
            }),
        };
        expect(isCardPendingDigitalWalletApproval(card)).toBe(true);
    });

    it('is false when the card has no wallet addition awaiting approval', () => {
        expect(isCardPendingDigitalWalletApproval(createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}))).toBe(false);
    });
});

describe('isExpensifyCardPending', () => {
    it('is true for a card waiting to be issued', () => {
        expect(isExpensifyCardPending(createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED}))).toBe(true);
    });

    it('is true for a card waiting to be activated', () => {
        expect(isExpensifyCardPending(createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED}))).toBe(true);
    });

    // Those two states describe a physical card on its way to the cardholder. A virtual card is spendable as soon as
    // it is assigned, so reading it as pending would tell the cardholder to wait for something that never arrives.
    it('is false for a virtual card in either of those states', () => {
        const card: Card = {
            ...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED}),
            nameValuePairs: createMock<Card['nameValuePairs']>({isVirtual: true}),
        };
        expect(isExpensifyCardPending(card)).toBe(false);
    });

    // A company card's states mean something else entirely, so the Expensify Card states must not be read off one.
    it('is false for a company card in one of those states', () => {
        const companyCard: Card = {...createRandomCompanyCard(1), state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED};

        expect(isExpensifyCardPending(companyCard)).toBe(false);
    });

    it('is false for a card that has been issued and activated', () => {
        expect(isExpensifyCardPending(createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}))).toBe(false);
    });

    it('is false when there is no card', () => {
        expect(isExpensifyCardPending(undefined)).toBe(false);
    });
});

describe('hasActiveExpensifyCard', () => {
    it('is true when the user holds an active Expensify Card', () => {
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};
        expect(hasActiveExpensifyCard(cardList)).toBe(true);
    });

    it('is false when the user only holds company cards', () => {
        const cardList: CardList = {'1': createRandomCompanyCard(1)};
        expect(hasActiveExpensifyCard(cardList)).toBe(false);
    });

    it('is false when there is no card list', () => {
        expect(hasActiveExpensifyCard(undefined)).toBe(false);
    });
});

describe('hasCardPendingDigitalWalletApproval', () => {
    it('is true when any Expensify Card has a wallet addition awaiting approval', () => {
        const cardList: CardList = {
            '1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
            '2': {
                ...createRandomExpensifyCard(2, {state: CONST.EXPENSIFY_CARD.STATE.OPEN}),
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    pendingDigitalWalletApproval: {walletProvider: CONST.EXPENSIFY_CARD.WALLET_PROVIDER.ANDROID_PAY, cardLastFourDigits: '1234'},
                }),
            },
        };
        expect(hasCardPendingDigitalWalletApproval(cardList)).toBe(true);
    });

    it('is false when the pending approval sits on a card that is no longer active', () => {
        const cardList: CardList = {
            '1': {
                ...createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.CLOSED}),
                nameValuePairs: createMock<Card['nameValuePairs']>({
                    pendingDigitalWalletApproval: {walletProvider: CONST.EXPENSIFY_CARD.WALLET_PROVIDER.APPLE_PAY, cardLastFourDigits: '1234'},
                }),
            },
        };
        expect(hasCardPendingDigitalWalletApproval(cardList)).toBe(false);
    });

    it('is false when no card has a wallet addition awaiting approval', () => {
        const cardList: CardList = {'1': createRandomExpensifyCard(1, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};
        expect(hasCardPendingDigitalWalletApproval(cardList)).toBe(false);
    });
});

describe('toMonthlySettlementDate', () => {
    it('reads the value as the day of the month, not as milliseconds since the epoch', () => {
        expect(toMonthlySettlementDate(10)?.getDate()).toBe(10);
    });

    it('resolves every day of the month to its own day', () => {
        const days = Array.from({length: 31}, (value, index) => index + 1);
        expect(days.map((day) => toMonthlySettlementDate(day)?.getDate())).toEqual(days);
    });

    it('returns undefined when the workspace has no settlement date', () => {
        expect(toMonthlySettlementDate(undefined)).toBeUndefined();
    });

    it('returns undefined for a value that cannot be a day of the month', () => {
        expect(toMonthlySettlementDate(0)).toBeUndefined();
        expect(toMonthlySettlementDate(32)).toBeUndefined();
        expect(toMonthlySettlementDate(10.5)).toBeUndefined();
        expect(toMonthlySettlementDate(1706353253)).toBeUndefined();
        expect(toMonthlySettlementDate(NaN)).toBeUndefined();
    });
});

describe('getWalletProviderNameKey', () => {
    it('maps APPLE_PAY to the Apple Wallet key', () => {
        expect(getWalletProviderNameKey(CONST.EXPENSIFY_CARD.WALLET_PROVIDER.APPLE_PAY)).toBe('appleWallet');
    });

    it('maps ANDROID_PAY to the Google Wallet key, since that is how the card provider names Google Wallet', () => {
        expect(getWalletProviderNameKey(CONST.EXPENSIFY_CARD.WALLET_PROVIDER.ANDROID_PAY)).toBe('googleWallet');
    });

    it('falls back to the generic key when the provider is missing, which happens when the card provider reports UNKNOWN', () => {
        expect(getWalletProviderNameKey(undefined)).toBe('digitalWallet');
    });

    it('capitalizes only the generic key, since the brand names already read correctly at the start of a sentence', () => {
        expect(getWalletProviderNameKey(undefined, true)).toBe('digitalWalletCapitalized');
        expect(getWalletProviderNameKey(CONST.EXPENSIFY_CARD.WALLET_PROVIDER.APPLE_PAY, true)).toBe('appleWallet');
    });
});

describe('canResolveTransactionCard', () => {
    const cardID = 4242;
    const visibleCards: CardList = {[cardID]: createMock<Card>({cardID})};

    function buildCardTransaction(values: Partial<Transaction>): Transaction {
        return createMock<Transaction>({managedCard: true, cardID, ...values});
    }

    it('accepts a managed card expense whose card the mover can see', () => {
        // Given a card the mover can see, so it is their own or on a feed they administer
        const transaction = buildCardTransaction({});

        // When checking whether the backend could resolve a destination
        const canResolve = canResolveTransactionCard(transaction, visibleCards, true);

        // Then it can
        expect(canResolve).toBe(true);
    });

    it('rejects a managed card expense on a feed the mover does not administer', () => {
        // Given a card absent from the mover's list. This is the regression in #101767, where the card sat on the
        // submitter's own workspace feed and only the draft report was shared
        const transaction = buildCardTransaction({cardID: 9999});

        // When checking whether the backend could resolve a destination
        const canResolve = canResolveTransactionCard(transaction, visibleCards, true);

        // Then it cannot, so "Auto report" stays hidden rather than failing the whole batch
        expect(canResolve).toBe(false);
    });

    it('rejects an expense that is not on a managed card', () => {
        // Given an expense with no managed card, such as a manually created one
        const transaction = buildCardTransaction({managedCard: false});

        // When checking whether the backend could resolve a destination
        const canResolve = canResolveTransactionCard(transaction, visibleCards, true);

        // Then it cannot, having no card to resolve through
        expect(canResolve).toBe(false);
    });

    it('rejects a managed card expense that carries no card ID', () => {
        // Given a cardID that never reached the search snapshot, leaving nothing to look up
        const transaction = buildCardTransaction({cardID: undefined});

        // When checking whether the backend could resolve a destination
        const canResolve = canResolveTransactionCard(transaction, visibleCards, true);

        // Then it cannot: an unverifiable card fails closed
        expect(canResolve).toBe(false);
    });

    it('rejects every expense once a complete list turns out to hold no cards', () => {
        // Given a complete list that is empty, so the mover owns no card and administers no feed
        const transaction = buildCardTransaction({});

        // When checking whether the backend could resolve a destination
        const canResolve = canResolveTransactionCard(transaction, undefined, true);

        // Then it cannot, keeping the option hidden rather than offering a move that would fail
        expect(canResolve).toBe(false);
    });

    it('rejects a card the list has not finished loading, even one it already holds', () => {
        // Given a list Search has not finished fetching, so it cannot vouch for any card yet
        const transaction = buildCardTransaction({});

        // When checking whether the backend could resolve a destination
        const canResolve = canResolveTransactionCard(transaction, visibleCards, false);

        // Then it cannot, since a move the backend refuses costs the whole batch
        expect(canResolve).toBe(false);
    });
});

describe('getQueuedExpensifyCardSettlement', () => {
    it('reads a full settlement queued as the string the backend sends', () => {
        // Given the manual billing value the backend sends for a full settlement
        // When it is read
        // Then it counts as a queued full settlement
        expect(getQueuedExpensifyCardSettlement('true')).toEqual({isQueued: true});
    });

    it('treats an empty or false value as nothing queued', () => {
        // Given the values present when nothing is queued, including a "false" string that a truthiness check would misread
        // When they are read
        // Then nothing is queued
        expect(getQueuedExpensifyCardSettlement(undefined)).toEqual({isQueued: false});
        expect(getQueuedExpensifyCardSettlement('')).toEqual({isQueued: false});
        expect(getQueuedExpensifyCardSettlement('false')).toEqual({isQueued: false});
    });

    it('reads a queued partial settlement with its amount', () => {
        // Given the object the backend sends for a queued partial settlement
        // When it is read
        // Then it is queued, partial, and carries the amount that will be billed
        expect(getQueuedExpensifyCardSettlement({type: 'partial', amount: 400})).toEqual({isQueued: true, partialAmount: 400});
    });
});

describe('canSettleExpensifyCardBalance', () => {
    it('allows settling a monthly balance when nothing is queued', () => {
        // Given a workspace that settles on the 10th of each month with nothing queued for the next billing run
        // When the Settle balance button and page check whether a settlement can be queued
        // Then they allow it, because the balance would otherwise wait for the monthly run
        expect(canSettleExpensifyCardBalance({monthlySettlementDate: 10}, undefined)).toBe(true);
    });

    it('does not allow settling a daily balance', () => {
        // Given a workspace on daily settlement, which has no monthly settlement date
        // When the button and page check whether a settlement can be queued
        // Then they refuse it, because the balance is already settled every business day
        expect(canSettleExpensifyCardBalance({monthlySettlementDate: 0}, undefined)).toBe(false);
        expect(canSettleExpensifyCardBalance(undefined, undefined)).toBe(false);
    });

    it('does not allow a second settlement while one is queued', () => {
        // Given a monthly workspace with a full or a partial settlement already queued for the next billing run
        // When the button and page check whether a settlement can be queued
        // Then they refuse it, because the backend holds one queued settlement at a time
        expect(canSettleExpensifyCardBalance({monthlySettlementDate: 10}, 'true')).toBe(false);
        expect(canSettleExpensifyCardBalance({monthlySettlementDate: 10}, {type: 'partial', amount: 400})).toBe(false);
    });
});

describe('isCardDetailsLoadingError', () => {
    it.each([
        ['cardPage.cardDetailsLoadingFailure', true],
        ['cardPage.unexpectedError', true],
        ['validateCodeForm.error.incorrectSecurityCode', false],
        ['validateCodeForm.error.tooManyAttempts', false],
    ] as const)('%s returns %s', (error, expected) => {
        // Given the error a card reveal failed with, then only a card loading error lets the same code be sent again
        expect(isCardDetailsLoadingError(error)).toBe(expected);
    });
});
