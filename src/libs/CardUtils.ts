import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CombinedCardFeed, CombinedCardFeeds} from '@hooks/useCardFeeds';
import type {FeedKeysWithAssignedCards} from '@hooks/useFeedKeysWithAssignedCards';

import type IllustrationsType from '@styles/theme/illustrations/types';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {SpendRuleForm} from '@src/types/form';
import type {
    BankAccountList,
    Card,
    CardFeeds,
    CardList,
    CompanyCardFeed,
    CurrencyList,
    Domain,
    ExpensifyCardManualBilling,
    ExpensifyCardSettings,
    ExpensifyCardSettingsBase,
    NestedExpensifyCardSettings,
    PersonalDetailsList,
    Policy,
    PolicyConnectionName,
    PrivatePersonalDetails,
    Transaction,
    WorkspaceCardsList,
} from '@src/types/onyx';
import type {CardLimitType, IssueNewCard, IssueNewCardData, IssueNewCardStep, UnassignedCard} from '@src/types/onyx/Card';
import type {
    BankName,
    CardFeed,
    CardFeedData,
    CardFeedWithDomainID,
    CardFeedWithNumber,
    CardTypeName,
    CompanyCardFeedWithDomainID,
    CompanyCardFeedWithNumber,
    CompanyFeeds,
    NonConnectableBankName,
    SelectableFeedReimbursable,
} from '@src/types/onyx/CardFeeds';
import type {CardFeedErrors} from '@src/types/onyx/DerivedValues';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';
import type {Connections} from '@src/types/onyx/Policy';
import type {ACHDataReimbursementAccount} from '@src/types/onyx/ReimbursementAccount';
import type {SearchFeedLabel} from '@src/types/onyx/SearchResults';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion, ValueOf} from 'type-fest';

import {format, fromUnixTime, isBefore, isValid} from 'date-fns';
import groupBy from 'lodash/groupBy';
import lodashSortBy from 'lodash/sortBy';

import type {ExpensifyCardFeedEntry} from './ExpensifyCardFeedSelectorUtils';

import {isBankAccountPartiallySetup} from './BankAccountUtils';
import {CARD_FEED_COLORS, GENERIC_CARD_COLORS} from './CardArtworkColors';
import containsHtmlTag from './containsHtmlTag';
import DateUtils from './DateUtils';
import {getLatestError} from './ErrorUtils';
import {hasOwnKey} from './ObjectUtils';
import {areAddressAndPersonalDetailsMissing, arePersonalDetailsMissing, temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {hasInProgressVBBA} from './ReimbursementAccountUtils';
import StringUtils from './StringUtils';

/**
 * Returns the artwork colors (background fill + WCAG-compliant overlay text) for a given feed.
 * Uses prefix-matching to handle feed names that include a suffix (e.g. "vcf123").
 */
function getCardFeedColors(cardFeed: string | undefined): {background: string; text: string} {
    if (!cardFeed) {
        return GENERIC_CARD_COLORS;
    }
    const feedKey = Object.keys(CARD_FEED_COLORS)
        .sort((a, b) => b.length - a.length)
        .find((key) => cardFeed.startsWith(key));
    return feedKey !== undefined ? CARD_FEED_COLORS[feedKey] : GENERIC_CARD_COLORS;
}

/** Returns the WCAG-compliant overlay text color for a given feed's card artwork. */
function getCardFeedTextColor(cardFeed: string | undefined): string {
    return getCardFeedColors(cardFeed).text;
}

const COMPANY_CARD_FEED_ICON_NAMES = [
    'VisaCompanyCardDetailLarge',
    'AmexCardCompanyCardDetailLarge',
    'MasterCardCompanyCardDetailLarge',
    'BankOfAmericaCompanyCardDetailLarge',
    'CapitalOneCompanyCardDetailLarge',
    'ChaseCompanyCardDetailLarge',
    'CitibankCompanyCardDetailLarge',
    'WellsFargoCompanyCardDetailLarge',
    'BrexCompanyCardDetailLarge',
    'StripeCompanyCardDetailLarge',
    'PlaidCompanyCardDetailLarge',
    'ExpensifyCardImage',
] as const;

type CompanyCardFeedIconName = TupleToUnion<typeof COMPANY_CARD_FEED_ICON_NAMES>;
type CompanyCardFeedIcons = Record<CompanyCardFeedIconName, IconAsset>;

const COMPANY_CARD_BANK_ICON_NAMES = [
    'AmexCardCompanyCardDetail',
    'BankOfAmericaCompanyCardDetail',
    'CapitalOneCompanyCardDetail',
    'ChaseCompanyCardDetail',
    'CitibankCompanyCardDetail',
    'WellsFargoCompanyCardDetail',
    'BrexCompanyCardDetail',
    'StripeCompanyCardDetail',
    'MasterCardCompanyCardDetail',
    'VisaCompanyCardDetail',
    'PlaidCompanyCardDetail',
] as const;

type CompanyCardBankIconName = TupleToUnion<typeof COMPANY_CARD_BANK_ICON_NAMES>;
type CompanyCardBankIcons = Record<CompanyCardBankIconName, IconAsset>;

const CUSTOM_FEED_PREFIXES = [
    CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
    CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
    CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX,
];

type CardConnectionStatusDisplay = {
    statusKey: TranslationPaths;
    statusTone: 'default' | 'success' | 'danger';
    messageKey?: TranslationPaths;
    actionKey?: TranslationPaths;
    shouldUsePersonalCardFix?: boolean;
    shouldUseCompanyCardsLink?: boolean;
    shouldUseReauthMessage?: boolean;
};

type CardConnectionStatusDisplayParams = {
    shouldShowConnectionStatus: boolean;
    isCardBroken: boolean;
    shouldShowRBR: boolean;
    isCardInactive: boolean;
    isCardPending: boolean;
    isExpensifyCard: boolean;
    isPersonalCard: boolean;
    isAdminForCardPolicy: boolean;
    doesCardNeedReauthentication?: boolean;
    policyID?: string;
};

const feedNamesMapping = {
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CSV]: CONST.COMPANY_CARDS.CARD_TYPE_NAMES.CSV,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK]: CONST.COMPANY_CARDS.CARD_TYPE_NAMES.MOCK_COMMERCIAL,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: CONST.COMPANY_CARDS.CARD_TYPE_NAMES.VISA,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: CONST.COMPANY_CARDS.CARD_TYPE_NAMES.MASTERCARD,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX]: CONST.COMPANY_CARDS.BANKS.AMEX,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE]: CONST.COMPANY_CARDS.BANKS.STRIPE,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT]: CONST.COMPANY_CARDS.BANKS.AMEX,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.BANK_OF_AMERICA]: CONST.COMPANY_CARDS.BANKS.BANK_OF_AMERICA,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: CONST.COMPANY_CARDS.BANKS.CAPITAL_ONE,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: CONST.COMPANY_CARDS.BANKS.CHASE,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK]: CONST.COMPANY_CARDS.BANKS.CITI_BANK,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.WELLS_FARGO]: CONST.COMPANY_CARDS.BANKS.WELLS_FARGO,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.BREX]: CONST.COMPANY_CARDS.BANKS.BREX,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_1205]: CONST.COMPANY_CARDS.BANKS.AMEX,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD]: CONST.COMPANY_CARDS.BANKS.AMEX,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.MOCK_BANK]: CONST.COMPANY_CARDS.BANKS.MOCK_BANK,
    [CONST.COMPANY_CARD.FEED_BANK_NAME.PEX]: CONST.COMPANY_CARDS.NON_CONNECTABLE_BANKS.PEX,
} satisfies Partial<Record<CardFeed, BankName | NonConnectableBankName | CardTypeName>>;

// Longest prefix first so e.g. AMEX_1205 matches before AMEX
const feedNamesMappingKeysByLength = ObjectUtils.typedKeys(feedNamesMapping).sort((a, b) => b.length - a.length);

const GET_BANK_NAME_CACHE_MAX_SIZE = 200;
const getBankNameCache = new Map<string, string>();

/**
 * @returns string with a month in MM format
 */
function getMonthFromExpirationDateString(expirationDateString: string) {
    return expirationDateString.substring(0, 2);
}

/**
 * Sorting logic for assigned cards.
 *
 * Ensure to sort physical Expensify cards first, no matter what their cardIDs are.
 * This way ensures the Expensify Combo Card detail is rendered correctly,
 * because we will always use the cardID of the physical card from the combo card duo.
 *
 * @param card - card to get the sort key for
 * @returns number
 */
function getAssignedCardSortKey(card: Card): number {
    if (!isExpensifyCard(card)) {
        return 2;
    }
    return card?.nameValuePairs?.isVirtual ? 1 : 0;
}

/**
 * Checks if the card is an Expensify card.
 * @param card - The card to check.
 * @returns boolean
 */
function isExpensifyCard(card?: Card) {
    if (!card) {
        return false;
    }
    return card.bank === CONST.EXPENSIFY_CARD.BANK;
}

/**
 * Checks if the card is on the UK/EU Expensify card program (feedCountry GB).
 * The UK/EU program is the only one that supports PIN management features and
 * requires Strong Customer Authentication (SCA) for revealing card details.
 * @param card - The card to check.
 * @returns boolean
 */
function isUkEuExpensifyCard(card: Card | undefined): boolean {
    return isExpensifyCard(card) && card?.nameValuePairs?.feedCountry === CONST.COUNTRY.GB;
}

/**
 * Checks whether the user's current location is an offline PIN market —
 * a region where PINs must be changed at an ATM rather than via the in-app flow.
 */
function isOfflinePINMarket(countryByIp: string | undefined): boolean {
    if (!countryByIp) {
        return false;
    }
    return CONST.EXPENSIFY_CARD.OFFLINE_PIN_MARKETS.includes(countryByIp);
}

/**
 * @param card
 * @param translate
 * @returns string in format %<bank> • <lastFourPAN || Not Activated>%.
 */
function getCardDescription(card: Card | undefined, translate: LocalizedTranslate) {
    if (!card) {
        return '';
    }
    if (isTravelCard(card)) {
        return translate('cardTransactions.travelBilling');
    }
    const isCSVCard = card.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD || card.bank?.includes(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV);
    if (isCSVCard) {
        return card.nameValuePairs?.cardTitle ?? card.cardName ?? '';
    }
    const isPlaid = !!getPlaidInstitutionId(card.bank);
    const bankName = isPlaid ? card?.cardName : getBankName(card.bank);
    const cardDescriptor = card.state === CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED ? translate('cardTransactions.notActivated') : card.lastFourPAN;
    const humanReadableBankName = card.bank === CONST.EXPENSIFY_CARD.BANK ? CONST.EXPENSIFY_CARD.BANK : bankName;
    return cardDescriptor && !isPlaid ? `${humanReadableBankName} ${CONST.DOT_SEPARATOR} ${cardDescriptor}` : `${humanReadableBankName}`;
}

/**
 * @param card - only the fields this reads, because a search card group has no full card and its bank is a plain string
 * @param displayName
 * @returns string in format %<defaultOrCustomCardName> • <lastFourPAN>%.
 */
function getCardDescriptionForSearchTable(card: Pick<Card, 'cardName' | 'lastFourPAN' | 'nameValuePairs'> & {bank?: string}, translate: LocalizedTranslate, displayName?: string) {
    if (isTravelCard(card)) {
        return translate('cardTransactions.travelBilling');
    }
    const isCSVCard = card.bank === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD || card.bank?.includes(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV);
    if (isCSVCard) {
        return card.nameValuePairs?.cardTitle ?? card.cardName ?? '';
    }
    const finalName = card.nameValuePairs?.cardTitle ?? getDefaultCardName(displayName ?? '') ?? card.cardName;
    return card.lastFourPAN ? `${finalName} ${CONST.DOT_SEPARATOR} ${card.lastFourPAN}` : `${finalName}`;
}

/**
 * Returns the formatted card name for a company card. Returns an empty string
 * if the card is not a real card, but a cash expense
 */
function getCompanyCardDescription(translate: LocalizedTranslate, transactionCardName?: string, cardID?: number, cards?: CardList, feedCountry?: string) {
    const formattedTransactionCardName = transactionCardName === CONST.EXPENSE.TYPE.CASH_CARD_NAME ? '' : transactionCardName;
    const card = cardID ? cards?.[cardID] : undefined;

    // feedCountry travels with the transaction, so a travel card belonging to another member (absent from the viewer's card
    // list) still shows the localized travel name instead of the server string.
    if (isTravelCardTransaction(feedCountry, card)) {
        return translate('cardTransactions.travelBilling');
    }

    if (!card) {
        return formattedTransactionCardName;
    }

    if (isExpensifyCard(card)) {
        return formattedTransactionCardName;
    }

    const cardTitle = card.nameValuePairs?.cardTitle;
    if (cardTitle) {
        return card.lastFourPAN ? `${cardTitle} ${CONST.DOT_SEPARATOR} ${card.lastFourPAN}` : cardTitle;
    }
    return card.cardName === CONST.EXPENSE.TYPE.CASH_CARD_NAME ? '' : card.cardName;
}

/**
 * `cardFeedsForDomain` must be scoped to the card's own domain (keyed by `card.fundID`), not the full
 * cross-domain collection: a user in two domains can have the same feed key with a different nickname in each.
 */
function getCommercialFeedCardDescription(translate: LocalizedTranslate, card: Card | undefined, cardFeedsForDomain: OnyxEntry<CardFeeds>): string | undefined {
    if (!card?.lastFourPAN || !isCustomFeed(card.bank)) {
        return undefined;
    }

    const cardTitle = card.nameValuePairs?.cardTitle;
    if (cardTitle) {
        return `${cardTitle} ${CONST.DOT_SEPARATOR} ${card.lastFourPAN}`;
    }

    const customFeedName = cardFeedsForDomain?.settings?.companyCardNicknames?.[card.bank];
    return `${getCustomOrFormattedFeedName(translate, card.bank, customFeedName)} - ${card.lastFourPAN}`;
}

function isCard(item: Card | Record<string, string>): item is Card {
    return typeof item === 'object' && 'cardID' in item && !!item.cardID && 'bank' in item && !!item.bank;
}

function isCardHiddenFromSearch(card: Card) {
    return !card?.nameValuePairs?.isVirtual && CONST.EXPENSIFY_CARD.HIDDEN_FROM_SEARCH_STATES.includes(card.state ?? 0);
}

/**
 * Removing an Expensify Card deactivates it instead of closing it, so both states mean the card can no longer be used.
 */
function isCardClosed(card: Card) {
    return card?.state === CONST.EXPENSIFY_CARD.STATE.CLOSED || card?.state === CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED;
}

function mergeCardListWithWorkspaceFeeds(workspaceFeeds: Record<string, WorkspaceCardsList | undefined>, cardList: CardList | undefined, shouldFilterOutPersonalCards = false) {
    const feedCards: CardList = {};
    for (const card of Object.values(cardList ?? {})) {
        if (!isCard(card) || (shouldFilterOutPersonalCards && isPersonalCard(card))) {
            continue;
        }

        feedCards[card.cardID] = card;
    }

    for (const currentCardFeed of Object.values(workspaceFeeds ?? {})) {
        for (const card of Object.values(currentCardFeed ?? {})) {
            if (!isCard(card)) {
                continue;
            }
            feedCards[card.cardID] = card;
        }
    }
    return feedCards;
}

/**
 * Whether the viewer can resolve the card an expense sits on: their own cards, plus the feeds of workspaces they
 * administer. "Auto report" needs it because the backend resolves each destination through the card, and one
 * unresolvable card fails the whole batched move. The `managedCard` flag cannot answer it, carrying no feed or
 * workspace identity.
 *
 * Search opens with only a subset of those cards, so a missing card proves nothing until `isCardListComplete` and
 * fails closed: a move the backend refuses costs the whole batch, while waiting for the list costs a moment.
 */
function canResolveTransactionCard(
    transaction: OnyxEntry<Pick<Transaction, 'managedCard' | 'cardID'>>,
    nonPersonalAndWorkspaceCards: OnyxEntry<CardList>,
    isCardListComplete: boolean,
): boolean {
    // Inlined rather than calling isManagedCardTransaction: TransactionUtils already imports this file.
    if (!transaction?.managedCard || !transaction.cardID) {
        return false;
    }

    if (!isCardListComplete) {
        return false;
    }

    return !!nonPersonalAndWorkspaceCards?.[transaction.cardID];
}

/**
 * @returns string with a year in YY or YYYY format
 */
function getYearFromExpirationDateString(expirationDateString: string) {
    const stringContainsNumbersOnly = /^\d+$/.test(expirationDateString);
    const cardYear = stringContainsNumbersOnly ? expirationDateString.substring(2) : expirationDateString.substring(3);

    return cardYear.length === 2 ? `20${cardYear}` : cardYear;
}

/**
 * @returns string with a month in MM/YYYY format
 */
function formatCardExpiration(expirationDateString: string) {
    // already matches MM/YYYY format
    const dateFormat = /^\d{2}\/\d{4}$/;
    if (dateFormat.test(expirationDateString)) {
        return expirationDateString;
    }

    const expirationMonth = getMonthFromExpirationDateString(expirationDateString);
    const expirationYear = getYearFromExpirationDateString(expirationDateString);

    return `${expirationMonth}/${expirationYear}`;
}

/**
 * @param cardList - collection of assigned cards
 * @returns collection of assigned cards grouped by domain
 */
function getDomainCards(cardsList: OnyxEntry<CardList>): Record<string, Card[]> {
    const {cardList: assignableCards, ...assignedCards} = cardsList ?? {};

    // Check for domainName to filter out personal credit cards.
    const activeCards = Object.values(assignedCards).filter((card) => !!card?.domainName && CONST.EXPENSIFY_CARD.ACTIVE_STATES.some((element) => element === card.state));

    return groupBy(activeCards, (card) => card.domainName);
}

/**
 * Returns a masked credit card string with spaces for every four symbols.
 * If the last four digits are provided, all preceding digits will be masked.
 * If not, the entire card string will be masked.
 *
 * @param [lastFour=""] - The last four digits of the card (optional).
 * @returns - The masked card string.
 */
function maskCard(lastFour = ''): string {
    const totalDigits = 16;
    const maskedLength = totalDigits - lastFour.length;

    // Create a string with '•' repeated for the masked portion
    const maskedString = '•'.repeat(maskedLength) + lastFour;

    // Insert space for every four symbols
    return maskedString.replaceAll(/(.{4})/g, '$1 ').trim();
}

/**
 * Returns a masked credit card string.
 * Converts given 'X' to '•' for the entire card string.
 *
 * @param cardName - card name with XXXX in the middle.
 * @param feed - card feed.
 * @param showOriginalName - show original card name instead of masked.
 * @returns - The masked card string.
 */
function maskCardNumber(cardName?: string, feed?: string, showOriginalName?: boolean): string {
    if (!cardName || cardName === '') {
        return '';
    }

    // CSV imported cards use user-provided display names, not card numbers - return as-is
    if (feed === CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD) {
        return cardName;
    }

    const hasSpace = /\s/.test(cardName);
    const maskedString = cardName.replaceAll('X', '•');
    const isAmexBank = [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX, CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT].some((value) => value === feed);

    if (hasSpace) {
        if (showOriginalName) {
            return cardName;
        }
        return cardName.replaceAll(/ - \d{4}$/g, '');
    }

    if (isAmexBank && maskedString.length === 15) {
        return maskedString.replaceAll(/(.{4})(.{6})(.{5})/g, '$1 $2 $3');
    }

    return maskedString.replaceAll(/(.{4})/g, '$1 ').trim();
}

/**
 * Returns last 4 number from company card name
 *
 * @param cardName - card name with dash in the middle and 4 numbers in the end.
 * @returns - Last 4 numbers
 */
function lastFourNumbersFromCardName(cardName: string | undefined): string {
    const name = cardName ?? '';
    const hasSpace = /\s/.test(name);
    const match = name.match(/(\d{4})$/);
    if (!cardName || cardName === '' || !hasSpace || !match) {
        return '';
    }
    return match[1];
}

/**
 * Checks if a card matches a given card identifier (encrypted card number or card name).
 * Uses exact match for encrypted card numbers, and normalized string comparison
 * for card names to handle special character differences from OAuth providers (e.g., ® vs no ®).
 *
 * @param card - The card to check
 * @param encryptedCardNumber - The encrypted card number to match against
 * @param cardName - The card name to match against
 * @returns true if the card matches either identifier
 */
function isMatchingCard(card: Card, encryptedCardNumber: string, cardName: string): boolean {
    if (card.encryptedCardNumber === encryptedCardNumber) {
        return true;
    }

    if (!card.cardName || !cardName) {
        return false;
    }

    return normalizeCardName(card.cardName) === normalizeCardName(cardName);
}

// Normalize both strings to remove special characters (®, ™, ©, etc.)
// This handles differences between OAuth provider card names and stored card names
function normalizeCardName(cardName: string): string {
    return cardName.replaceAll(/[^\w\s-]/g, '').trim();
}

function getMCardNumberString(cardNumber: string): string {
    return cardNumber.replaceAll(/\s/g, '');
}

/**
 * Returns the default Expensify Card limit type based on policy approval workflow.
 * When approvals are configured (not optional), defaults to SMART; otherwise MONTHLY.
 */
function getDefaultExpensifyCardLimitType(policy?: OnyxEntry<Policy>): ValueOf<typeof CONST.EXPENSIFY_CARD.LIMIT_TYPES> {
    let approvalMode = policy?.approvalMode ?? CONST.POLICY.APPROVAL_MODE.ADVANCED;
    if (policy?.type === CONST.POLICY.TYPE.PERSONAL) {
        approvalMode = CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    }
    const areApprovalsConfigured = approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    return areApprovalsConfigured ? CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART : CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY;
}

/**
 * Cards issued before a limit type was stored have none, and those fall back to the policy default rather than to the
 * `smartLimit` translation `getTranslationKeyForLimitType` returns for a missing type. Everything that shows a card's
 * limit type has to resolve it the same way, or the visible text, accessibility label, sort order, column width and
 * CSV export disagree with each other.
 */
function getDisplayedExpensifyCardLimitType(limitType: CardLimitType | undefined, defaultLimitType: CardLimitType): CardLimitType {
    return limitType ?? defaultLimitType;
}

/** Form pickers pass any value to `onValueChange`, so the card limit pages check it before storing it as a limit type */
function isExpensifyCardLimitType(value: unknown): value is CardLimitType {
    return Object.values(CONST.EXPENSIFY_CARD.LIMIT_TYPES).some((limitType) => limitType === value);
}

function getTranslationKeyForLimitType(limitType: ValueOf<typeof CONST.EXPENSIFY_CARD.LIMIT_TYPES> | undefined): TranslationPaths {
    switch (limitType) {
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART:
            return 'workspace.card.issueNewCard.smartLimit';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED:
            return 'workspace.card.issueNewCard.fixedAmount';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY:
            return 'workspace.card.issueNewCard.monthly';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE:
            return 'workspace.card.issueNewCard.singleUse';
        default:
            return 'workspace.card.issueNewCard.smartLimit';
    }
}

/**
 * Switching from Monthly or Fixed to Smart, or from Smart or Fixed to Monthly, can start
 * declining new spend when unapproved spend is already at the limit.
 */
const EXPENSIFY_CARD_LIMIT_TYPE_CHANGE_CONFIRMATION_COMBINATIONS: Array<[CardLimitType, CardLimitType]> = [
    [CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART],
    [CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY],
    [CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED, CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART],
    [CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY],
];

/**
 * Whether Fixed should be offered when editing an Expensify card's limit type.
 * Hidden when a monthly or Smart card has already spent its full unapproved limit.
 * `fallbackLimitType` is the policy default, used when the card has no `limitType` yet.
 */
function shouldShowExpensifyCardFixedLimitType(card?: Card, fallbackLimitType?: CardLimitType): boolean {
    if (!card?.totalSpend || !card.nameValuePairs?.unapprovedExpenseLimit) {
        return true;
    }

    const currentLimitType = card.nameValuePairs.limitType ?? fallbackLimitType;
    if (currentLimitType !== CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY && currentLimitType !== CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART) {
        return true;
    }

    return Math.abs(card.totalSpend) < card.nameValuePairs.unapprovedExpenseLimit;
}

/**
 * Smart and Monthly are always offered. Fixed is hidden once spend is already at the limit, and Single Use only exists on virtual cards.
 */
function getVisibleExpensifyCardLimitTypes(card: Card | undefined, policy: OnyxEntry<Policy>): CardLimitType[] {
    const limitTypes: CardLimitType[] = [CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART, CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY];
    if (shouldShowExpensifyCardFixedLimitType(card, getDefaultExpensifyCardLimitType(policy))) {
        limitTypes.push(CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED);
    }
    if (card?.nameValuePairs?.isVirtual) {
        limitTypes.push(CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE);
    }
    return limitTypes;
}

/**
 * Whether changing to `newLimitType` can decline new transactions because unapproved spend is already at the limit.
 * `fallbackLimitType` is the policy default, used when the card has no `limitType` yet.
 */
function shouldConfirmExpensifyCardLimitTypeChange(card: Card | undefined, newLimitType: CardLimitType, fallbackLimitType?: CardLimitType): boolean {
    if (!card?.unapprovedSpend || !card.nameValuePairs?.unapprovedExpenseLimit) {
        return false;
    }

    const unapprovedSpend = Math.abs(card.unapprovedSpend);
    if (unapprovedSpend < card.nameValuePairs.unapprovedExpenseLimit) {
        return false;
    }

    const currentLimitType = card.nameValuePairs.limitType ?? fallbackLimitType;
    return EXPENSIFY_CARD_LIMIT_TYPE_CHANGE_CONFIRMATION_COMBINATIONS.some(([fromLimitType, toLimitType]) => currentLimitType === fromLimitType && newLimitType === toLimitType);
}

/**
 * Warning copy for a limit-type change that would start declining transactions.
 * Monthly and Fixed warn about switching to Smart; every other current type warns about Monthly.
 */
function getExpensifyCardLimitTypeChangeWarningKey(
    currentLimitType: CardLimitType | undefined,
): 'workspace.expensifyCard.changeCardSmartLimitTypeWarning' | 'workspace.expensifyCard.changeCardMonthlyLimitTypeWarning' {
    if (currentLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY || currentLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED) {
        return 'workspace.expensifyCard.changeCardSmartLimitTypeWarning';
    }

    return 'workspace.expensifyCard.changeCardMonthlyLimitTypeWarning';
}

type ExpensifyCardLimitChangeWarningKey = 'workspace.expensifyCard.smartLimitWarning' | 'workspace.expensifyCard.monthlyLimitWarning' | 'workspace.expensifyCard.fixedLimitWarning';

/**
 * Remaining spend after applying `newLimit` in cents. Current spend is
 * `unapprovedExpenseLimit - availableSpend`, matching the RHP limit form so inline
 * table edits use the same formula.
 */
function getExpensifyCardNewAvailableSpend(card: Card | undefined, newLimit: number): number {
    const currentLimit = card?.nameValuePairs?.unapprovedExpenseLimit ?? 0;
    const currentSpend = currentLimit - (card?.availableSpend ?? 0);
    return newLimit - currentSpend;
}

/**
 * Warning copy when a new limit would leave remaining spend at or below zero.
 * Matches the RHP limit form so inline edits and the full-page form stay in sync.
 */
function getExpensifyCardLimitChangeWarningKey(limitType: CardLimitType | undefined): ExpensifyCardLimitChangeWarningKey {
    switch (limitType) {
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART:
            return 'workspace.expensifyCard.smartLimitWarning';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.MONTHLY:
            return 'workspace.expensifyCard.monthlyLimitWarning';
        case CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED:
        default:
            return 'workspace.expensifyCard.fixedLimitWarning';
    }
}

/**
 * Maps an Expensify Card `state` to the translation key for its status label shown in the workspace Expensify Card table.
 * `Pending order` and `Shipped` are physical-only states, so a virtual card in one of those states has no status to show.
 * Only recognized states map to a label; any other state (bad data, or an unexpected state that slips through
 * `filterInactiveCardsForWorkspace`) returns `undefined` so the status renders blank rather than defaulting to `Active`.
 */
function getTranslationKeyForCardStatus(state: ValueOf<typeof CONST.EXPENSIFY_CARD.STATE> | undefined, isVirtual: boolean): TranslationPaths | undefined {
    switch (state) {
        // Pending order and Shipped are physical-only states, so a virtual card in one of them has no meaningful status to show.
        case CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED:
            return isVirtual ? undefined : 'workspace.expensifyCard.statusPendingOrder';
        case CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED:
            return isVirtual ? undefined : 'workspace.expensifyCard.statusShipped';
        case CONST.EXPENSIFY_CARD.STATE.OPEN:
            return 'workspace.expensifyCard.statusActive';
        case CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED:
            return 'workspace.expensifyCard.statusInactive';
        // Any other state (e.g. bad data) has no status to show, so it's left blank rather than defaulting to Active.
        default:
            return undefined;
    }
}

function maskPin(pin: string | undefined): string {
    if (pin === undefined) {
        return '••••';
    }
    return pin;
}

function getEligibleBankAccountsForCard(bankAccountsList: OnyxEntry<BankAccountList>) {
    if (!bankAccountsList || isEmptyObject(bankAccountsList)) {
        return [];
    }
    return Object.values(bankAccountsList).filter(
        (bankAccount) =>
            bankAccount?.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS && bankAccount?.accountData?.allowDebit && !isBankAccountPartiallySetup(bankAccount?.accountData?.state),
    );
}

function getConnectionBankAccountsForReconciliation(connections: OnyxEntry<Partial<Connections>>, connectionName: PolicyConnectionName | undefined): Array<{id: string; name: string}> {
    if (!connections || !connectionName) {
        return [];
    }

    switch (connectionName) {
        case CONST.POLICY.CONNECTIONS.NAME.QBO:
            return (connections.quickbooksOnline?.data?.bankAccounts ?? []).map(({id, name}) => ({id, name}));
        case CONST.POLICY.CONNECTIONS.NAME.XERO:
            return (connections.xero?.data?.bankAccounts ?? []).map(({id, name}) => ({id, name}));
        case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
            return (connections.netsuite?.options?.data?.payableList ?? []).filter((account) => account.type === '_bank').map(({id, name}) => ({id, name}));
        case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
            return connections.intacct?.data?.bankAccounts ?? [];
        case CONST.POLICY.CONNECTIONS.NAME.QBD:
            return (connections.quickbooksDesktop?.data?.bankAccounts ?? []).map(({id, name}) => ({id, name}));
        default:
            return [];
    }
}

/**
 * Resolves the Expensify Card supported countries for a settlement currency, falling back to the hard-coded
 * list until the backend supplies it via Onyx.
 */
function getSupportedCardCountriesForCurrency(supportedCountriesByCurrency: OnyxEntry<Record<string, string[]>>, currency?: string): readonly string[] {
    const byCurrency: Record<string, readonly string[]> = supportedCountriesByCurrency ?? CONST.EXPENSIFY_CARD_SUPPORTED_COUNTRIES_BY_CURRENCY;
    return byCurrency[currency ?? ''] ?? [];
}

function getEligibleBankAccountsForUkEuCard(bankAccountsList: OnyxEntry<BankAccountList>, supportedCountriesByCurrency: OnyxEntry<Record<string, string[]>>, outputCurrency?: string) {
    if (!bankAccountsList || isEmptyObject(bankAccountsList)) {
        return [];
    }
    const supportedCountries = getSupportedCardCountriesForCurrency(supportedCountriesByCurrency, outputCurrency);
    return Object.values(bankAccountsList).filter(
        (bankAccount) =>
            bankAccount?.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
            bankAccount?.accountData?.allowDebit &&
            !isBankAccountPartiallySetup(bankAccount?.accountData?.state) &&
            bankAccount?.bankCurrency === outputCurrency &&
            supportedCountries.includes(bankAccount?.bankCountry),
    );
}

type ExpensifyCardEnrollmentRouteParams = {
    /** Policy to do the enrollment on */
    policyID: string;

    /** Selected policy's outputCurrency */
    currencyCode: string | undefined;

    /** Return value from useCanEnrollNewExpensifyCardProgram */
    isUkEuCurrencySupported: boolean;

    /** ONYXKEYS.BANK_ACCOUNT_LIST */
    bankAccountsList: OnyxEntry<BankAccountList>;

    /** ONYXKEYS.CARD_SUPPORTED_COUNTRIES */
    supportedCountriesByCurrency: OnyxEntry<Record<string, string[]>>;

    /** ONYXKEYS.REIMBURSEMENT_ACCOUNT ACH data, to know if the user should be shown the bank account setup flow */
    achData: ACHDataReimbursementAccount | undefined;
};

/** Returns the next enrollment route based on whether the workspace can use an existing bank account or must add one. */
function getExpensifyCardEnrollmentRoute({policyID, currencyCode, isUkEuCurrencySupported, bankAccountsList, supportedCountriesByCurrency, achData}: ExpensifyCardEnrollmentRouteParams) {
    const eligibleBankAccounts = isUkEuCurrencySupported
        ? getEligibleBankAccountsForUkEuCard(bankAccountsList, supportedCountriesByCurrency, currencyCode)
        : getEligibleBankAccountsForCard(bankAccountsList);
    if (!eligibleBankAccounts.length || hasInProgressVBBA(achData, currencyCode !== CONST.CURRENCY.USD, policyID)) {
        return ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID, backTo: ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID)});
    }
    return ROUTES.WORKSPACE_EXPENSIFY_CARD_BANK_ACCOUNT.getRoute(policyID);
}

/**
 * Returns whether any assigned card matches the predicate, skipping the `cardList` bucket of cards that are
 * still available to assign. Short-circuits on the first match and avoids the intermediate array/object copy
 * that `{cardList, ...rest}` + `Object.values().some()` would allocate.
 */
function hasAssignedCardMatching(cardsList: CardList | undefined, predicate: (card: Card) => boolean): boolean {
    if (!cardsList) {
        return false;
    }
    for (const key of Object.keys(cardsList)) {
        if (key === CONST.COMPANY_CARD.CARD_LIST) {
            continue;
        }
        const card = cardsList[key];
        if (card && predicate(card)) {
            return true;
        }
    }
    return false;
}

/**
 * Runs the callback for each assigned card, skipping the `cardList` bucket of cards that are still available
 * to assign. Iterates in place without the intermediate array/object copy that `{cardList, ...rest}` +
 * `Object.values()` would allocate.
 */
function forEachAssignedCard(cardsList: CardList | undefined, callback: (card: Card) => void): void {
    if (!cardsList) {
        return;
    }
    for (const key of Object.keys(cardsList)) {
        if (key === CONST.COMPANY_CARD.CARD_LIST) {
            continue;
        }
        const card = cardsList[key];
        if (card) {
            callback(card);
        }
    }
}

function getCardsByCardholderName(cardsList: OnyxEntry<WorkspaceCardsList>, policyMembersAccountIDs: number[]): Card[] {
    const result: Card[] = [];
    const policyMembersAccountIDSet = new Set(policyMembersAccountIDs);
    forEachAssignedCard(cardsList, (card) => {
        if (!card.accountID || !policyMembersAccountIDSet.has(card.accountID)) {
            return;
        }
        result.push(card);
    });
    return result;
}

function sortCardsByCardholderName(
    cards: Card[],
    personalDetails: OnyxEntry<PersonalDetailsList>,
    localeCompare: LocaleContextProps['localeCompare'],
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): Card[] {
    return cards.sort((cardA: Card, cardB: Card) => {
        const userA = cardA.accountID ? (personalDetails?.[cardA.accountID] ?? {}) : {};
        const userB = cardB.accountID ? (personalDetails?.[cardB.accountID] ?? {}) : {};
        const aName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: userA, translate, formatPhoneNumber});
        const bName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: userB, translate, formatPhoneNumber});
        return localeCompare(aName, bName);
    });
}

function filterCardsByPersonalDetails(card: Card, searchQuery: string, personalDetails?: PersonalDetailsList) {
    const normalizedSearchQuery = StringUtils.normalize(searchQuery.toLowerCase());
    const cardTitle = StringUtils.normalize(card.nameValuePairs?.cardTitle?.toLowerCase() ?? '');
    const lastFourPAN = StringUtils.normalize(card?.lastFourPAN?.toLowerCase() ?? '');
    const accountLogin = StringUtils.normalize(personalDetails?.[card.accountID ?? CONST.DEFAULT_NUMBER_ID]?.login?.toLowerCase() ?? '');
    const accountName = StringUtils.normalize(personalDetails?.[card.accountID ?? CONST.DEFAULT_NUMBER_ID]?.displayName?.toLowerCase() ?? '');
    return (
        cardTitle.includes(normalizedSearchQuery) ||
        lastFourPAN.includes(normalizedSearchQuery) ||
        accountLogin.includes(normalizedSearchQuery) ||
        accountName.includes(normalizedSearchQuery)
    );
}

function getCardFeedIcon(cardFeed: string | undefined, illustrations: IllustrationsType, companyCardIllustrations: CompanyCardFeedIcons): IconAsset {
    if (cardFeed === undefined) {
        return illustrations.GenericCompanyCardLarge;
    }

    const feedIcons = {
        [CONST.COMPANY_CARD.FEED_BANK_NAME.VISA]: companyCardIllustrations.VisaCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX]: companyCardIllustrations.AmexCardCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_1205]: companyCardIllustrations.AmexCardCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD]: companyCardIllustrations.AmexCardCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD]: companyCardIllustrations.MasterCardCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT]: companyCardIllustrations.AmexCardCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.BANK_OF_AMERICA]: companyCardIllustrations.BankOfAmericaCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE]: companyCardIllustrations.CapitalOneCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE]: companyCardIllustrations.ChaseCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.CITIBANK]: companyCardIllustrations.CitibankCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.WELLS_FARGO]: companyCardIllustrations.WellsFargoCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.BREX]: companyCardIllustrations.BrexCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.STRIPE]: companyCardIllustrations.StripeCompanyCardDetailLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.CSV]: illustrations.GenericCSVCompanyCardLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.PEX]: illustrations.GenericCompanyCardLarge,
        [CONST.COMPANY_CARD.FEED_BANK_NAME.MOCK_BANK]: illustrations.GenericCompanyCardLarge,
        [CONST.EXPENSIFY_CARD.BANK]: companyCardIllustrations.ExpensifyCardImage,
    };

    if (cardFeed.startsWith(CONST.EXPENSIFY_CARD.BANK)) {
        return companyCardIllustrations.ExpensifyCardImage;
    }

    const feedEntries = Object.entries(feedIcons);
    // Raw bank text can match inherited property names, so only owned feed entries can supply an icon.
    const [, feedIcon] = feedEntries.find(([feed]) => feed === cardFeed) ?? [];
    if (feedIcon) {
        return feedIcon;
    }

    // In existing OldDot setups other variations of feeds could exist, ex: vcf2, vcf3, cdfbmo
    const feedEntry = feedEntries.find(([feed]) => cardFeed.startsWith(feed));

    if (feedEntry) {
        return feedEntry[1];
    }

    if (cardFeed.includes(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV)) {
        return illustrations.GenericCSVCompanyCardLarge;
    }

    return illustrations.GenericCompanyCardLarge;
}

/**
 * Verify if the feed is a custom feed. Those are also referred to as commercial feeds.
 */
function isCustomFeed(feed: string | undefined): boolean {
    if (!feed) {
        return false;
    }

    return CUSTOM_FEED_PREFIXES.some((value) => feed.startsWith(value));
}

/**
 * Checks if a feed is a CSV upload feed (ccupload or csv prefix).
 * Covers both NewDot-created feeds (ccupload*) and Classic-created feeds (csv*).
 */
function isCSVUploadFeed(feed: string | undefined): boolean {
    if (!feed) {
        return false;
    }
    const lowerFeed = feed.toLowerCase();
    return lowerFeed.startsWith(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV) || lowerFeed.startsWith(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV_CLASSIC);
}

/**
 * Checks if a feed key represents a CSV feed or Expensify Card.
 * CSV feeds from Classic and Expensify Cards should not count toward the feed limit for Collect plan workspaces.
 */
function isCSVFeedOrExpensifyCard(feedKey: string): boolean {
    return isCSVUploadFeed(feedKey) || feedKey === CONST.EXPENSIFY_CARD.BANK;
}

/**
 * Checks if a feed is a direct feed (OAuth or Plaid based).
 * Mirrors the backend's Card::isOAuthBank and Card::isPlaidBank logic.
 */
function isDirectFeed(feed: string | undefined): boolean {
    if (!feed) {
        return false;
    }
    const lowerFeed = feed.toLowerCase();
    return lowerFeed.startsWith('oauth') || lowerFeed.startsWith('plaid');
}

/**
 * Checks whether a feed has any assigned cards using a precomputed lightweight map.
 * This is used as a validity signal: direct feeds use it as a fallback when oAuthAccountDetails is missing,
 * and "gray zone" feeds (neither commercial nor direct) use it as the sole visibility criterion.
 * The feedKeysWithCards map is produced by buildFeedKeysWithAssignedCards in selectors/Card.ts.
 */
function feedHasCards(feedName: string, domainID: number, feedKeysWithCards: FeedKeysWithAssignedCards | undefined): boolean {
    if (!feedKeysWithCards || !domainID) {
        return false;
    }

    return feedKeysWithCards[`${domainID}_${feedName}`] === true;
}

/**
 * Returns company feeds from cardFeeds, filtering out pending/deleted feeds, Expensify Card, stale direct feeds,
 * and "gray zone" feeds with no assigned cards.
 *
 * Feed visibility rules (when feedKeysWithCards is provided):
 * - Commercial feeds (isCustomFeed): always shown
 * - Direct feeds (isDirectFeed): shown if they have oAuthAccountDetails OR assigned cards
 * - CSV feeds: also shown without assigned cards when includeCSVFeedsWithoutCards is true (selector only; defaults to false)
 * - Remaining gray zone feeds: shown only if they have assigned cards
 */
function getOriginalCompanyFeeds(cardFeeds: OnyxEntry<CardFeeds>, feedKeysWithCards?: FeedKeysWithAssignedCards, domainID?: number, includeCSVFeedsWithoutCards = false): CompanyFeeds {
    const oAuthAccountDetails = cardFeeds?.settings?.oAuthAccountDetails;
    const resolvedDomainID = domainID ?? CONST.DEFAULT_NUMBER_ID;
    return Object.fromEntries(
        Object.entries(cardFeeds?.settings?.companyCards ?? {}).filter(([key, value]) => {
            if (value?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || value?.pending) {
                return false;
            }
            if (key === CONST.EXPENSIFY_CARD.BANK) {
                return false;
            }

            // When we don't have card data, we can't make informed filtering decisions - show all feeds.
            if (!feedKeysWithCards) {
                return true;
            }

            // The feed selector must allow linking CSV feeds before their cards have been loaded.
            if (includeCSVFeedsWithoutCards && isCSVUploadFeed(key)) {
                return true;
            }

            // A direct feed is stale if it has no oAuthAccountDetails AND no assigned cards.
            const hasOAuthDetails = !!oAuthAccountDetails && hasOwnKey(oAuthAccountDetails, key) && !!oAuthAccountDetails[key];
            if (isDirectFeed(key) && !hasOAuthDetails && !feedHasCards(key, resolvedDomainID, feedKeysWithCards)) {
                return false;
            }

            // "Gray zone" feeds (not commercial AND not direct) are only shown when they have assigned cards.
            if (!isCustomFeed(key) && !isDirectFeed(key) && !feedHasCards(key, resolvedDomainID, feedKeysWithCards)) {
                return false;
            }

            return true;
        }),
    );
}

function getCompanyFeeds(cardFeeds: OnyxEntry<CombinedCardFeeds>, shouldFilterOutRemovedFeeds = false, shouldFilterOutPendingFeeds = false): CombinedCardFeeds {
    return Object.fromEntries(
        Object.entries(cardFeeds ?? {}).filter(([, value]) => {
            if (shouldFilterOutRemovedFeeds && value.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                return false;
            }
            if (shouldFilterOutPendingFeeds && value.pending) {
                return false;
            }
            return !value.feed.includes(CONST.EXPENSIFY_CARD.BANK);
        }),
    );
}

function hasCompanyCardFeeds(cardFeeds: OnyxEntry<CombinedCardFeeds>): boolean {
    return Object.keys(getCompanyFeeds(cardFeeds, true, true)).length > 0;
}

function getBankName(feedType: string): string {
    const cacheKey = feedType ?? '';
    const cached = getBankNameCache.get(cacheKey);
    if (cached !== undefined) {
        return cached;
    }

    let result: string;
    if (feedType?.includes(CONST.COMPANY_CARD.FEED_BANK_NAME.CSV)) {
        result = CONST.COMPANY_CARDS.CARD_TYPE.CSV;
    } else {
        const feedKey = feedNamesMappingKeysByLength.find((feed) => feedType?.startsWith(feed));
        result = feedKey ? feedNamesMapping[feedKey] : '';
    }

    if (getBankNameCache.size >= GET_BANK_NAME_CACHE_MAX_SIZE) {
        getBankNameCache.clear();
    }
    getBankNameCache.set(cacheKey, result);
    return result;
}

const ANZ_NZ_COMMERCIAL_FEED_BASE = 'vcfanzfav';
const ANZ_NZ_COMMERCIAL_FEED_DISPLAY_NAME = 'ANZ NZ';

const COMMERCIAL_FEED_DISPLAY_BASES = [
    {base: ANZ_NZ_COMMERCIAL_FEED_BASE, displayName: ANZ_NZ_COMMERCIAL_FEED_DISPLAY_NAME, shouldHideOne: false},
    {base: CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK, displayName: getBankName(CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK), shouldHideOne: true},
    {base: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX, displayName: getBankName(CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX), shouldHideOne: false},
    {base: CONST.COMPANY_CARD.FEED_BANK_NAME.VISA, displayName: getBankName(CONST.COMPANY_CARD.FEED_BANK_NAME.VISA), shouldHideOne: false},
    {base: CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD, displayName: getBankName(CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD), shouldHideOne: false},
    {base: CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_1205, displayName: 'American Express Hierarchy', shouldHideOne: false},
    {base: 'anzfav', displayName: ANZ_NZ_COMMERCIAL_FEED_DISPLAY_NAME, shouldHideOne: false},
    {base: 'vcfanz', displayName: 'ANZ', shouldHideOne: false},
    {base: 'cdfaoc', displayName: 'AOC Solutions / Key Bank - Key2Purchase', shouldHideOne: false},
    {base: 'cdfkey', displayName: 'Key Bank - Key2Business', shouldHideOne: false},
    {base: 'cdfairplus', displayName: 'AirPlus', shouldHideOne: false},
    {base: 'cdfbmo', displayName: 'BMO', shouldHideOne: false},
    {base: 'cdfbrex', displayName: 'Brex', shouldHideOne: false},
    {base: 'cdfcitibank', displayName: 'Citi Mastercard', shouldHideOne: false},
    {base: 'vcfcitibank', displayName: 'Citi Visa', shouldHideOne: false},
    {base: 'vcfccf', displayName: 'Citi CCF', shouldHideOne: false},
    {base: 'vcfcgi', displayName: 'Citi CGI', shouldHideOne: false},
    {base: 'cdfcsi', displayName: 'CSI Global', shouldHideOne: false},
    {base: 'cdfsdf', displayName: 'Diners Club SDF', shouldHideOne: false},
    {base: 'cdfdcf', displayName: 'Diners Club DCF', shouldHideOne: false},
    {base: 'cdfhsbc', displayName: 'HSBC Mastercard', shouldHideOne: false},
    {base: 'vcfhsbc', displayName: 'HSBC Visa', shouldHideOne: false},
    {base: 'vcfext', displayName: 'HSBC Visa External', shouldHideOne: false},
    {base: 'cdfvirt', displayName: 'Mastercard Virtual', shouldHideOne: false},
    {base: 'cdfseb', displayName: 'SEB Kort EuroCard', shouldHideOne: false},
    {base: 'cdfubt', displayName: 'UBT', shouldHideOne: false},
    {base: 'cdfwex', displayName: 'WEX', shouldHideOne: false},
    {base: 'vcfubs', displayName: 'UBS', shouldHideOne: false},
    {base: 'vcfintecoms', displayName: 'NBSA', shouldHideOne: false},
    {base: 'vcfbbva', displayName: 'BBVA', shouldHideOne: false},
    {base: 'vcffpcu', displayName: 'FPCU', shouldHideOne: false},
    {base: 'cdfhierarchy', displayName: 'Mastercard Hierarchy', shouldHideOne: false},
    {base: 'vcfhierarchy', displayName: 'Visa Hierarchy', shouldHideOne: false},
    {base: 'cdfvirthierarchy', displayName: 'Mastercard Virtual Hierarchy', shouldHideOne: false},
    {base: 'cdfcitihierarchy', displayName: 'Citi Mastercard Hierarchy', shouldHideOne: false},
    {base: 'vcfcgihierarchy', displayName: 'Citi CGI Hierarchy', shouldHideOne: false},
    {base: 'vcfccfhierarchy', displayName: 'Citi CCF Hierarchy', shouldHideOne: false},
    {base: 'vcfhsbchierarchy', displayName: 'HSBC Visa Hierarchy', shouldHideOne: false},
].sort((a, b) => b.base.length - a.base.length);

function getDefaultCommercialFeedDisplayName(feed: string | undefined): string | undefined {
    const feedName = feed ? getCardFeedWithoutDomainID(feed) : '';
    const displayBase = COMMERCIAL_FEED_DISPLAY_BASES.find(({base}) => feedName.startsWith(base));
    if (!displayBase) {
        return;
    }

    const suffix = feedName.slice(displayBase.base.length);
    if (!suffix || (displayBase.shouldHideOne && suffix === '1')) {
        return displayBase.displayName;
    }

    // Preserve unknown variants so they cannot be mistaken for the base feed.
    return `${displayBase.displayName} ${/^\d+$/.test(suffix) ? suffix : suffix.toUpperCase()}`;
}

const getBankCardDetailsImage = (bank: BankName, illustrations: IllustrationsType, companyCardIllustrations: CompanyCardBankIcons): IconAsset => {
    const iconMap: Record<BankName, IconAsset> = {
        [CONST.COMPANY_CARDS.BANKS.AMEX]: companyCardIllustrations.AmexCardCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.BANK_OF_AMERICA]: companyCardIllustrations.BankOfAmericaCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.CAPITAL_ONE]: companyCardIllustrations.CapitalOneCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.CHASE]: companyCardIllustrations.ChaseCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.CITI_BANK]: companyCardIllustrations.CitibankCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.WELLS_FARGO]: companyCardIllustrations.WellsFargoCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.BREX]: companyCardIllustrations.BrexCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.STRIPE]: companyCardIllustrations.StripeCompanyCardDetail,
        [CONST.COMPANY_CARDS.BANKS.MOCK_BANK]: illustrations.GenericCompanyCard,
        [CONST.COMPANY_CARDS.BANKS.OTHER]: illustrations.GenericCompanyCard,
        [CONST.COMPANY_CARDS.BANKS.FILE_IMPORT]: illustrations.FileImportTable,
    };
    return iconMap[bank];
};

function getCustomOrFormattedFeedName(
    translate: LocalizedTranslate,
    // Only string operations read the feed, so any feed key or card bank name can be passed
    feed?: string,
    customFeedName?: string,
    shouldAddCardsSuffix = true,
): string | undefined {
    if (!feed) {
        return;
    }

    if (customFeedName && typeof customFeedName !== 'string') {
        return '';
    }

    const feedName = getDefaultCommercialFeedDisplayName(feed) ?? getBankName(feed);
    const formattedFeedName = feedName && shouldAddCardsSuffix ? translate('workspace.companyCards.feedName', feedName) : feedName;

    // Custom feed name can be empty. Fallback to default feed name
    // Fallback to feed key name for unknown feeds
    return customFeedName || formattedFeedName || feed;
}

/**
 * Check if a card feed exists in the card feeds collection.
 */
function doesCardFeedExist(feed: string | undefined, cardFeeds: OnyxCollection<CardFeeds> | undefined): boolean {
    if (!feed || !cardFeeds) {
        return false;
    }

    // Expensify Cards are a native card product, not a third-party feed that can be disconnected
    if (feed === CONST.EXPENSIFY_CARD.BANK) {
        return true;
    }

    for (const feedData of Object.values(cardFeeds)) {
        const companyFeeds = getOriginalCompanyFeeds(feedData);
        if (feed in companyFeeds) {
            return true;
        }
    }

    return false;
}

/**
 * Retrieve the custom nickname for a feed from the card feeds collection.
 */
function getCustomFeedNameFromFeeds(cardFeeds: OnyxCollection<CardFeeds> | undefined, feed: string | undefined): string | undefined {
    if (!feed || !cardFeeds) {
        return undefined;
    }

    for (const feedData of Object.values(cardFeeds)) {
        // Read by the raw feed key, which can be a Plaid feed outside the typed nickname keys
        const nicknames: Readonly<Record<string, string | undefined>> | undefined = feedData?.settings?.companyCardNicknames;
        const nickname = nicknames?.[feed];
        if (nickname) {
            return nickname;
        }
    }

    return undefined;
}

/**
 * Get the feed name for display purposes.
 * Returns "Deleted Feed" if the feed doesn't exist, otherwise returns the formatted feed name.
 */
function getFeedNameForDisplay(
    translate: LocaleContextProps['translate'],
    feed: string | undefined,
    cardFeeds: OnyxCollection<CardFeeds> | undefined,
    customFeedName?: string,
    shouldAddCardsSuffix = true,
    feedCountry?: string,
): string {
    // If feed is undefined or cardFeeds is not available, return empty string to avoid showing incorrect state
    if (!feed || !cardFeeds) {
        return '';
    }

    const feedExists = doesCardFeedExist(feed, cardFeeds);

    if (!feedExists) {
        return translate('workspace.companyCards.deletedFeed');
    }

    // Travel Billing cards share the Expensify Card bank, so feedCountry is what distinguishes them.
    if (feed === CONST.EXPENSIFY_CARD.BANK && feedCountry === CONST.TRAVEL.PROGRAM_TRAVEL_US) {
        return translate('search.filters.card.travelBilling');
    }

    const customName = customFeedName ?? getCustomFeedNameFromFeeds(cardFeeds, feed);

    return getCustomOrFormattedFeedName(translate, feed, customName, shouldAddCardsSuffix) ?? '';
}

function formatSearchFeedLabel(translate: LocalizedTranslate, label: SearchFeedLabel | null | undefined, fallbackName = ''): string {
    switch (label?.type) {
        case 'personal':
            return translate('cardTransactions.personalCard');
        case 'deleted':
            return translate('workspace.companyCards.deletedFeed');
        case 'travel':
            return translate('search.filters.card.travelBilling');
        case 'default':
            return translate('workspace.companyCards.feedName', label.name);
        case 'literal':
            return label.name;
        default:
            // Auth sends null when there is no feed; older snapshots may only have the feed name.
            return label === null ? '' : fallbackName;
    }
}

function getPlaidInstitutionIconUrl(feedName?: CardFeedWithNumber | CardFeedWithDomainID) {
    const institutionId = getPlaidInstitutionId(feedName);
    if (!institutionId) {
        return '';
    }
    return `${CONST.COMPANY_CARD_PLAID}${institutionId}.png`;
}

function getPlaidInstitutionId(feedName?: CardFeedWithNumber | CardFeedWithDomainID) {
    const feedNameWithoutDomainID = getCompanyCardFeed(feedName);
    const feed = feedNameWithoutDomainID?.split('.');
    if (!feed || feed?.at(0) !== CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID) {
        return '';
    }

    return feed.at(1);
}

function isPlaidSupportedCountry(selectedCountry?: string) {
    if (!selectedCountry) {
        return false;
    }
    return CONST.PLAID_SUPPORT_COUNTRIES.includes(selectedCountry);
}

function getDomainOrWorkspaceAccountID(workspaceAccountID: number, cardFeedData: CardFeedData | undefined): number {
    return cardFeedData?.domainID ?? workspaceAccountID;
}

function getPlaidCountry(outputCurrency?: string, currencyList?: CurrencyList, countryByIp?: string) {
    const selectedCurrency = outputCurrency ? currencyList?.[outputCurrency] : null;
    const countries = selectedCurrency?.countries;

    if (outputCurrency === CONST.CURRENCY.EUR) {
        if (countryByIp && countries?.includes(countryByIp)) {
            return countryByIp;
        }
        return '';
    }
    const country = countries?.[0];
    return country ?? '';
}

/**
 * Gets the country to open Plaid with when reconnecting an existing Plaid feed.
 * The feed keeps the country its bank connection was made in. That country can differ from the one the workspace currency
 * points to, for example when the feed is linked from another workspace, and Plaid rejects a country it does not support.
 * So the workspace currency is only a fallback for feeds that have no stored country.
 */
function getPlaidCountryForFeed(feedCountry: string | undefined, outputCurrency?: string, currencyList?: CurrencyList, countryByIp?: string) {
    return feedCountry || getPlaidCountry(outputCurrency, currencyList, countryByIp);
}

function getCorrectStepForPlaidSelectedBank(selectedBank: BankName) {
    if (selectedBank === CONST.COMPANY_CARDS.BANKS.STRIPE) {
        return CONST.COMPANY_CARDS.STEP.CARD_INSTRUCTIONS;
    }

    if (selectedBank === CONST.COMPANY_CARDS.BANKS.OTHER) {
        return CONST.COMPANY_CARDS.STEP.PLAID_CONNECTION;
    }

    return CONST.COMPANY_CARDS.STEP.BANK_CONNECTION;
}

function getSelectedFeed(lastSelectedFeed: OnyxEntry<CompanyCardFeedWithDomainID>, cardFeeds: OnyxEntry<CombinedCardFeeds>): CompanyCardFeedWithDomainID | undefined {
    const availableFeeds = getCompanyFeeds(cardFeeds, true);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Server feeds can have commercial names such as cdfbmo that the company feed types do not cover.
    const defaultFeed = Object.keys(availableFeeds).at(0) as CompanyCardFeedWithDomainID | undefined;
    const isValidLastFeed = !!lastSelectedFeed && lastSelectedFeed.includes(CONST.COMPANY_CARD.FEED_KEY_SEPARATOR) && availableFeeds[lastSelectedFeed];

    return isValidLastFeed ? lastSelectedFeed : defaultFeed;
}

function getCardFeedWithDomainID(feedName: CompanyCardFeedWithNumber, domainID: number | string): CompanyCardFeedWithDomainID;
function getCardFeedWithDomainID(feedName: CardFeedWithNumber, domainID: number | string): CardFeedWithDomainID;
function getCardFeedWithDomainID(feedName: CardFeedWithNumber, domainID: number | string): CardFeedWithDomainID {
    return `${feedName}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}${domainID}`;
}

/**
 * The company card feed a card belongs to, in the `feed#domainID` form used by `lastSelectedFeed`.
 * Returns undefined for personal cards and Expensify cards, which have no company card feed.
 */
function getCompanyCardFeedWithDomainIDForCard(card: Card): CompanyCardFeedWithDomainID | undefined {
    if (!card.fundID || isPersonalCard(card) || isExpensifyCard(card)) {
        return undefined;
    }

    return getCardFeedWithDomainID(getCompanyCardFeed(card.bank), card.fundID);
}

function splitCardFeedWithDomainID(feedName: CardFeedWithNumber | CardFeedWithDomainID | undefined): {feedName: CardFeedWithNumber; domainID: number | undefined} | undefined {
    if (!feedName) {
        return;
    }

    const feedNameParts = feedName.split(CONST.COMPANY_CARD.FEED_KEY_SEPARATOR);

    if (feedNameParts.length !== 2) {
        return;
    }

    const feedNamePart = feedNameParts.at(0);
    const domainIDPart = feedNameParts.at(1);
    const domainID = Number(domainIDPart);

    if (!feedNamePart || Number.isNaN(domainID)) {
        return;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Server feeds can have commercial names such as cdfbmo that the company feed types do not cover.
    return {feedName: feedNamePart as CompanyCardFeedWithNumber, domainID};
}

function isSelectedFeedExpired(cardFeed: CombinedCardFeed | undefined): boolean {
    return cardFeed?.expiration ? isBefore(fromUnixTime(cardFeed.expiration), new Date()) : false;
}

/**
 * For Amex Direct (FDX) feeds, parent cards aggregate child accounts and should not be assignable.
 * Parent cards follow the format "CardType - Digits" (2 segments separated by " - "),
 * while child cards include a cardholder name: "CardType - NAME - Digits" (3 segments).
 * A parent card is removed only when a child card with the same card type AND digits exists.
 *
 * Returns the set of parent card names that should be filtered out.
 */
function getAmexDirectParentCardNames(accountList: string[], feedName?: CompanyCardFeedWithDomainID): Set<string> {
    const isAmexDirectFeed = feedName ? getCompanyCardFeed(feedName).startsWith(CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT) : false;
    if (!isAmexDirectFeed) {
        return new Set();
    }

    // Map account names into parts once to avoid repeated splitting
    const parsedAccounts = accountList.map((name) => ({
        name,
        segments: name.split(' - '),
    }));

    // Create a lookup for children: "CardType|Digits"
    const childKeys = new Set(parsedAccounts.filter(({segments}) => segments.length >= 3).map(({segments}) => `${segments.at(0)}\0${segments.at(-1)}`));

    // Identify parent cards (2 segments) that have a matching child with same card type AND digits
    // Filter for parents that exist in the child lookup
    const parentNames = parsedAccounts
        .filter(({segments}) => segments.length === 2 && childKeys.has(`${segments.at(0)}\0${segments.at(1)}`))
        .map((account) => normalizeCardName(account.name));

    return new Set(parentNames);
}

/**
 * Filters out Amex Direct parent cards from the account list.
 */
function filterAmexDirectParentCard(accountList: string[], feedName?: CompanyCardFeedWithDomainID): string[] {
    const parentCards = getAmexDirectParentCardNames(accountList, feedName);
    if (parentCards.size === 0) {
        return accountList;
    }
    return accountList.filter((name) => !parentCards.has(normalizeCardName(name)));
}

/**
 * Returns list of unassigned cards that can be assigned.
 *
 * This function normalizes the difference between:
 * - Direct feeds (Plaid/OAuth): cards stored as string[] in accountList
 * - Commercial feeds (Visa/Mastercard/Amex): cards stored as Record<displayName, encryptedValue> in cardList
 *
 * @returns Array of UnassignedCard objects with consistent displayName and cardIdentifier properties
 */
function getFilteredCardList(
    list: WorkspaceCardsList | undefined,
    accountList: string[] | undefined,
    workspaceCardFeeds: OnyxCollection<WorkspaceCardsList>,
    feedName?: CompanyCardFeedWithDomainID,
): UnassignedCard[] {
    const customFeedCardsToAssign = list?.[CONST.COMPANY_CARD.CARD_LIST];
    const assignedCards = new Set<string>();
    forEachAssignedCard(list, (card) => {
        if (!card.cardName) {
            return;
        }
        assignedCards.add(card.cardName);
    });

    // Get cards assigned across all workspaces
    const allWorkspaceAssignedCards = new Set<string>();
    for (const workspaceCards of Object.values(workspaceCardFeeds ?? {})) {
        forEachAssignedCard(workspaceCards, (card) => {
            if (!card.cardName) {
                return;
            }
            allWorkspaceAssignedCards.add(card.cardName);
        });
    }

    // For direct feeds (Plaid/OAuth): displayName === cardIdentifier
    if (accountList) {
        return filterAmexDirectParentCard(accountList, feedName)
            .filter((cardName) => !assignedCards.has(cardName) && !allWorkspaceAssignedCards.has(cardName))
            .map((cardName) => ({
                cardName,
                cardID: cardName,
            }));
    }

    // For commercial feeds: displayName is the key, cardIdentifier is the encrypted value
    return Object.entries(customFeedCardsToAssign ?? {})
        .filter(([cardName]) => !assignedCards.has(cardName) && !allWorkspaceAssignedCards.has(cardName))
        .map(([cardName, encryptedCardNumber]) => ({
            cardName,
            cardID: encryptedCardNumber,
        }));
}

function hasOnlyOneCardToAssign(list: UnassignedCard[]) {
    return list.length === 1;
}

function getDefaultCardName(cardholder?: string) {
    if (!cardholder) {
        return '';
    }
    return `${cardholder}'s card`;
}

/** Admins can enter where a physical card ships only on the US program, since UK/EU cards need a PIN first */
function shouldShowShippingAddressStep(data: Partial<IssueNewCardData> | undefined): boolean {
    return data?.cardType === CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL && data?.currency === CONST.CURRENCY.USD;
}

/** Issue card flow data for a new card with the same details as the given card, so the admin can replace it in a few steps */
function getIssueNewCardDataFromCard(
    card: Card,
    assigneeEmail: string,
    currency: string,
    spendRule: SpendRuleForm | undefined,
    assigneeTimeZone: SelectedTimezone | undefined,
): Partial<IssueNewCardData> {
    const isVirtual = !!card.nameValuePairs?.isVirtual;
    // The issue card flow saves the dates in UTC when the cardholder has no timezone
    const formatValidityDate = (utcDateTime: string) =>
        assigneeTimeZone ? DateUtils.formatUTCDateTimeToDateInTimezone(utcDateTime, assigneeTimeZone) : DateUtils.formatMachineDateWithUTCTimeZone(utcDateTime);

    return {
        assigneeEmail,
        currency,
        cardType: isVirtual ? CONST.EXPENSIFY_CARD.CARD_TYPE.VIRTUAL : CONST.EXPENSIFY_CARD.CARD_TYPE.PHYSICAL,
        limitType: card.nameValuePairs?.limitType,
        limit: card.nameValuePairs?.unapprovedExpenseLimit,
        cardTitle: card.nameValuePairs?.cardTitle,
        validFrom: isVirtual && card.nameValuePairs?.validFrom ? formatValidityDate(card.nameValuePairs.validFrom) : undefined,
        validThru: isVirtual && card.nameValuePairs?.validThru ? formatValidityDate(card.nameValuePairs.validThru) : undefined,
        spendRuleEnabled: !!spendRule,
        // A rule drops out of Copy existing once its last card is deactivated, so it's copied as a new rule
        spendRuleOption: spendRule ? CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION.CREATE_NEW : undefined,
        spendRuleValue: spendRule
            ? {
                  restrictionAction: spendRule.restrictionAction,
                  merchantNames: spendRule.merchantNames,
                  merchantMatchTypes: spendRule.merchantMatchTypes,
                  categories: spendRule.categories,
                  currencies: spendRule.currencies,
                  maxAmount: spendRule.maxAmount,
              }
            : undefined,
    };
}

/** The admin enters a phone number for the shipping label when they entered the address and the cardholder has no phone number */
function shouldShowPhoneNumberStep(issueNewCard: OnyxEntry<IssueNewCard>): boolean {
    return shouldShowShippingAddressStep(issueNewCard?.data) && !!issueNewCard?.data?.shippingAddress && issueNewCard?.hasAssigneePhoneNumber !== true;
}

/** How many steps the shipping address and phone number add to the issue card flow */
function getIssueNewCardShippingStepCount(issueNewCard: OnyxEntry<IssueNewCard>): number {
    return Number(shouldShowShippingAddressStep(issueNewCard?.data)) + Number(shouldShowPhoneNumberStep(issueNewCard));
}

/** Where the issue card flow's progress indicator starts for the current step */
function getIssueNewCardStartStepIndex(issueNewCard: OnyxEntry<IssueNewCard>): number {
    if (!issueNewCard) {
        return 0;
    }

    const STEP_INDEXES: Record<IssueNewCardStep, number> = {
        [CONST.EXPENSIFY_CARD.STEP.ASSIGNEE]: 0,
        [CONST.EXPENSIFY_CARD.STEP.INVITE_NEW_MEMBER]: 0,
        [CONST.EXPENSIFY_CARD.STEP.CARD_TYPE]: 1,
        [CONST.EXPENSIFY_CARD.STEP.LIMIT_TYPE]: 2,
        [CONST.EXPENSIFY_CARD.STEP.SPEND_RULES]: 3,
        [CONST.EXPENSIFY_CARD.STEP.CARD_NAME]: 4,
        [CONST.EXPENSIFY_CARD.STEP.SHIPPING_ADDRESS]: 5,
        [CONST.EXPENSIFY_CARD.STEP.PHONE_NUMBER]: 6,
        [CONST.EXPENSIFY_CARD.STEP.CONFIRMATION]: 5 + getIssueNewCardShippingStepCount(issueNewCard),
    };

    const stepIndex = STEP_INDEXES[issueNewCard.currentStep];
    return issueNewCard.isChangeAssigneeDisabled ? stepIndex - 1 : stepIndex;
}

/** The reason a proposed card name is invalid. Callers translate it via `getCardNameErrorMessage`. */
type CardNameError = typeof CONST.INPUT_VALIDATION_ERRORS.REQUIRED | typeof CONST.INPUT_VALIDATION_ERRORS.INVALID | typeof CONST.INPUT_VALIDATION_ERRORS.TOO_LONG;

/**
 * Validates a card name against every rule (required, HTML-like characters, length). Sanitize first so RHP forms,
 * assign/issue steps, and inline table edits reject and persist the same value.
 */
function getCardNameError(newName: string): CardNameError | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (StringUtils.isEmptyString(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.REQUIRED;
    }

    // The Name page rejects these in FormProvider. Inline rename only calls this helper, so </> would otherwise save from the table.
    if (containsHtmlTag(sanitized)) {
        return CONST.INPUT_VALIDATION_ERRORS.INVALID;
    }

    if (StringUtils.getUTF8ByteLength(sanitized) > CONST.STANDARD_LENGTH_LIMIT) {
        return CONST.INPUT_VALIDATION_ERRORS.TOO_LONG;
    }

    return undefined;
}

/** Translates a {@link CardNameError} into a user-facing message for the given name. */
function getCardNameErrorMessage(translate: LocaleContextProps['translate'], error: CardNameError, name: string): string {
    switch (error) {
        case CONST.INPUT_VALIDATION_ERRORS.REQUIRED:
            return translate('common.error.fieldRequired');
        case CONST.INPUT_VALIDATION_ERRORS.INVALID:
            return translate('common.error.invalidCharacter');
        case CONST.INPUT_VALIDATION_ERRORS.TOO_LONG:
        default:
            return translate('common.error.characterLimitExceedCounter', StringUtils.getUTF8ByteLength(StringUtils.sanitizeName(name)), CONST.STANDARD_LENGTH_LIMIT);
    }
}

/** The reason a proposed Expensify card limit is invalid. Callers translate it via `getExpensifyCardLimitErrorMessage`. */
type ExpensifyCardLimitError =
    | typeof CONST.INPUT_VALIDATION_ERRORS.REQUIRED
    | typeof CONST.INPUT_VALIDATION_ERRORS.INVALID
    | typeof CONST.INPUT_VALIDATION_ERRORS.NOT_INTEGER
    | typeof CONST.INPUT_VALIDATION_ERRORS.TOO_HIGH;

/**
 * Validates an Expensify card limit against the same rules the RHP edit form uses.
 * `newLimit` is the dollar amount as a string. Returns an error code, or undefined when the limit is valid.
 */
function getExpensifyCardLimitError(newLimit: string): ExpensifyCardLimitError | undefined {
    if (!newLimit) {
        return CONST.INPUT_VALIDATION_ERRORS.REQUIRED;
    }

    if (Number.isNaN(Number(newLimit))) {
        return CONST.INPUT_VALIDATION_ERRORS.INVALID;
    }

    if (!Number.isInteger(Number(newLimit))) {
        return CONST.INPUT_VALIDATION_ERRORS.NOT_INTEGER;
    }

    if (Number(newLimit) > CONST.EXPENSIFY_CARD.LIMIT_VALUE) {
        return CONST.INPUT_VALIDATION_ERRORS.TOO_HIGH;
    }

    return undefined;
}

/** Translates an {@link ExpensifyCardLimitError} into a user-facing message. */
function getExpensifyCardLimitErrorMessage(translate: LocaleContextProps['translate'], error: ExpensifyCardLimitError): string {
    switch (error) {
        case CONST.INPUT_VALIDATION_ERRORS.REQUIRED:
            return translate('common.error.fieldRequired');
        case CONST.INPUT_VALIDATION_ERRORS.NOT_INTEGER:
            return translate('iou.error.invalidIntegerAmount');
        case CONST.INPUT_VALIDATION_ERRORS.TOO_HIGH:
            return translate('workspace.card.issueNewCard.cardLimitError');
        case CONST.INPUT_VALIDATION_ERRORS.INVALID:
        default:
            return translate('iou.error.invalidAmount');
    }
}

/** Resolves a company card's custom name. cardTitle is the authoritative value; the shared and personal NVPs are legacy fallbacks for cards not yet reached by the backfill. */
function getCompanyCardCustomName(
    cardID: string | number | undefined,
    sharedCardCustomNames: OnyxEntry<Record<string, string>>,
    customCardNames: OnyxEntry<Record<string, string>>,
    cardTitle?: string,
): string | undefined {
    if (!cardID) {
        return undefined;
    }
    return cardTitle ?? sharedCardCustomNames?.[cardID] ?? customCardNames?.[cardID];
}

/** Returns the date option for a card assignment — CUSTOM when not editing, or the existing option when editing. */
function getCardAssignmentDateOption(isEditing: boolean | undefined, existingDateOption?: string): ValueOf<typeof CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS> {
    if (!isEditing) {
        return CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.CUSTOM;
    }
    if (existingDateOption === CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.FROM_BEGINNING) {
        return CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.FROM_BEGINNING;
    }
    return CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.CUSTOM;
}

/**
 * Gets the start date for a card assignment.
 * When not editing, always returns the current date.
 * When editing, returns the existing start date or current date as fallback.
 *
 * @param isEditing - Whether the card assignment is being edited
 * @param existingStartDate - The existing start date from previous assignment
 * @returns Formatted start date string in yyyy-MM-dd format
 */
function getCardAssignmentStartDate(isEditing: boolean | undefined, existingStartDate?: string): string {
    return isEditing ? (existingStartDate ?? format(new Date(), CONST.DATE.FNS_FORMAT_STRING)) : format(new Date(), CONST.DATE.FNS_FORMAT_STRING);
}

function checkIfNewFeedConnected(prevFeedsData: CombinedCardFeeds, currentFeedsData: CombinedCardFeeds, plaidBank?: string, selectedBank?: string | null) {
    const prevFeeds = Object.keys(prevFeedsData);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Bank connection expects a company feed, but filtering the combined keys could change which new feed it selects.
    const currentFeeds = Object.keys(currentFeedsData) as CompanyCardFeedWithDomainID[];
    const newFeed = currentFeeds.find((feed) => !prevFeeds.includes(feed));

    const plaidBankFound = plaidBank
        ? currentFeeds.find((feed) => {
              return splitCardFeedWithDomainID(feed)?.feedName === `${CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID}.${plaidBank}`;
          })
        : undefined;

    // Signing in to a bank again renews the expiration of its existing feed, even when no new feed is created.
    // A feed load can change the expiration too, so changes that arrive while the feed is loading are ignored.
    const reconnectedFeed = selectedBank
        ? currentFeeds.find((feed) => {
              const prevFeed = prevFeedsData[feed];
              const currentFeed = currentFeedsData[feed];
              if (!prevFeed || prevFeed.status?.isLoading || currentFeed.status?.isLoading) {
                  return false;
              }
              return getBankName(feed) === selectedBank && (currentFeed.expiration ?? 0) > (prevFeed.expiration ?? 0);
          })
        : undefined;

    return {
        isNewFeedConnected: currentFeeds.length > prevFeeds.length || plaidBankFound,
        newFeed,
        reconnectedFeed,
    };
}

/**
 * Whether a card should be kept by the inactive-card filters. Closed and deactivated cards are excluded;
 * suspended cards are only kept when frozen, or when `includeDeactivated` is set (workspace card management
 * views) so admin-zeroed Expensify Cards remain manageable.
 */
function isActiveCard(card: Card, includeDeactivated = false): boolean {
    if (card.state === CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED) {
        return !!card.nameValuePairs?.frozen || includeDeactivated;
    }
    return card.state !== CONST.EXPENSIFY_CARD.STATE.CLOSED && card.state !== CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED;
}

/**
 * Filters cards by state. Closed and deactivated cards are excluded by default; suspended cards are
 * only kept when frozen. When `includeDeactivated` is true (workspace card management views), admin-zeroed
 * Expensify Cards are also kept — these are cards an admin set to a $0 limit, which the backend then
 * transitions to deactivated/suspended. Admins still need to be able to find and manage them.
 */
function filterAllInactiveCards(cards: WorkspaceCardsList | undefined, includeDeactivated = false, includeCardList = false): CardList {
    const result: CardList = {};
    if (!cards) {
        return result;
    }

    for (const key of Object.keys(cards)) {
        const card = cards[key];
        if (!card || (key === CONST.COMPANY_CARD.CARD_LIST && !includeCardList)) {
            continue;
        }

        if (key === CONST.COMPANY_CARD.CARD_LIST) {
            result[key] = card;
            continue;
        }

        if (isActiveCard(card, includeDeactivated)) {
            result[key] = card;
        }
    }
    return result;
}

function filterInactiveCards(cardsList: WorkspaceCardsList | undefined) {
    return filterAllInactiveCards(cardsList, false, true) as WorkspaceCardsList;
}

/**
 * Onyx selector for workspace Expensify Card management pages. Same as `filterInactiveCards`, but also
 * keeps all suspended cards so admins can view and edit them.
 */
function filterInactiveCardsForWorkspace(cardsList: WorkspaceCardsList | undefined) {
    return filterAllInactiveCards(cardsList, true, true) as WorkspaceCardsList;
}

function getAllCardsForWorkspace(
    workspaceAccountID: number,
    allCardList: OnyxCollection<WorkspaceCardsList>,
    cardFeeds?: CombinedCardFeeds,
    expensifyCardSettings?: OnyxCollection<ExpensifyCardSettings>,
    includeDeactivated = false,
): CardList {
    const cards: CardList = {};
    const companyCardsDomainKeys = new Set(Object.values(cardFeeds ?? {}).map(({domainID, feed}) => `${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainID}_${feed}`));
    const expensifyCardsDomainIDs = Object.keys(expensifyCardSettings ?? {})
        .map((key) => key.split('_').at(-1))
        .filter((id): id is string => !!id);

    for (const key of Object.keys(allCardList ?? {})) {
        const isWorkspaceAccountCards = workspaceAccountID !== CONST.DEFAULT_NUMBER_ID && key.includes(workspaceAccountID.toString());
        const isCompanyDomainCards = companyCardsDomainKeys.has(key);
        const isExpensifyDomainCards = expensifyCardsDomainIDs.some((domainID) => key.includes(domainID.toString()) && key.includes(CONST.EXPENSIFY_CARD.BANK));
        if (!isWorkspaceAccountCards && !isCompanyDomainCards && !isExpensifyDomainCards) {
            continue;
        }
        Object.assign(cards, filterAllInactiveCards(allCardList?.[key], includeDeactivated));
    }
    return cards;
}

function isSmartLimitEnabled(cardsList: CardList) {
    return hasAssignedCardMatching(cardsList, (card) => card.nameValuePairs?.limitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.SMART);
}

const CUSTOM_FEEDS = [
    CONST.COMPANY_CARD.FEED_BANK_NAME.MASTER_CARD,
    CONST.COMPANY_CARD.FEED_BANK_NAME.VISA,
    CONST.COMPANY_CARD.FEED_BANK_NAME.VCF_MOCK,
    CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX,
    CONST.COMPANY_CARD.FEED_BANK_NAME.CSV,
];

function collectUsedCSVFeedSlotNumbersFromCompanyCards(companyCards: CompanyFeeds | undefined, csvPrefix: string): number[] {
    const numbers: number[] = [];
    for (const key of Object.keys(companyCards ?? {})) {
        if (!key.startsWith(csvPrefix)) {
            continue;
        }
        const suffix = key.slice(csvPrefix.length);
        if (!suffix) {
            continue;
        }
        const n = Number.parseInt(suffix, 10);
        if (!Number.isNaN(n) && n > 0) {
            numbers.push(n);
        }
    }
    return numbers;
}

/**
 * Next available CSV file-import feed (`ccuploadN`) from `settings.companyCards` keys only,
 * including feeds omitted from {@link getFeedType}'s `CombinedCardFeeds` input.
 */
function getCSVFeedType(companyCards: CompanyFeeds | undefined): CompanyCardFeedWithNumber {
    const csvPrefix = CONST.COMPANY_CARD.FEED_BANK_NAME.CSV;
    const feedNumbers = [...new Set(collectUsedCSVFeedSlotNumbersFromCompanyCards(companyCards, csvPrefix))].sort((a, b) => a - b);

    let firstAvailableNumber = 1;
    for (const num of feedNumbers) {
        if (num && num !== firstAvailableNumber) {
            return `${csvPrefix}${firstAvailableNumber}`;
        }
        firstAvailableNumber++;
    }

    return `${csvPrefix}${firstAvailableNumber}`;
}

function getFeedType(feedKey: CompanyCardFeed, cardFeeds: OnyxEntry<CombinedCardFeeds>): CompanyCardFeedWithNumber {
    if (CUSTOM_FEEDS.some((feed) => feed === feedKey)) {
        const feedKeys: CardFeedWithDomainID[] = cardFeeds ? ObjectUtils.typedKeys(cardFeeds) : [];
        const filteredFeeds = feedKeys.filter((str) => str.includes(feedKey)).map((str) => getCompanyCardFeed(str));

        const feedNumbers = filteredFeeds.map((str) => parseInt(str.replace(feedKey, ''), 10)).filter(Boolean);
        feedNumbers.sort((a, b) => a - b);

        let firstAvailableNumber = 1;
        for (const num of feedNumbers) {
            if (num && num !== firstAvailableNumber) {
                return `${feedKey}${firstAvailableNumber}`;
            }
            firstAvailableNumber++;
        }

        return `${feedKey}${firstAvailableNumber}`;
    }
    return feedKey;
}

/**
 * Check if the card has a broken connection
 *
 * @param card the card to check
 * @returns true if the card has a broken connection, false otherwise
 */
function isCardConnectionBroken(card: Card): boolean {
    if (card.pendingFields?.lastScrape) {
        return false;
    }
    return !!card.lastScrapeResult && !CONST.COMPANY_CARDS.BROKEN_CONNECTION_IGNORED_STATUSES.includes(card.lastScrapeResult);
}

/**
 * Whether a card's connection has a problem worth reflecting in its status. This is broader than
 * `isCardConnectionBroken`, which ignores some scrape statuses so we do not prompt about them. One of those, 434,
 * still needs the user to act because the bank changed the account number, so a card reporting it would otherwise
 * read as Active. This keys off the scrape result rather than the card's errors, which the user can dismiss and
 * which would then leave a still-broken card reading as Active.
 *
 * @param card the card to check
 * @returns true if the card's connection has a problem to show, false otherwise
 */
function hasCardConnectionIssue(card: Card): boolean {
    if (card.pendingFields?.lastScrape) {
        return false;
    }
    if (isCardConnectionBroken(card)) {
        return true;
    }
    return !!card.lastScrapeResult && CONST.COMPANY_CARDS.ACTIONABLE_IGNORED_SCRAPE_STATUSES.includes(card.lastScrapeResult);
}

/**
 * Check if the card connection is broken specifically because the user needs to re-authenticate with their bank
 *
 * @param card the card to check
 * @returns true if the connection needs re-authentication, false otherwise
 */
function doesCardConnectionNeedReauthentication(card: Card): boolean {
    return isCardConnectionBroken(card) && !!card.lastScrapeResult && CONST.COMPANY_CARDS.REAUTH_SCRAPE_STATUSES.includes(card.lastScrapeResult);
}

function getCardConnectionStatusDisplay({
    shouldShowConnectionStatus,
    isCardBroken,
    shouldShowRBR,
    isCardInactive: isCardInactiveStatus,
    isCardPending: isCardPendingStatus,
    isExpensifyCard: isExpensifyCardStatus,
    isPersonalCard: isPersonalCardStatus,
    isAdminForCardPolicy,
    doesCardNeedReauthentication,
    policyID,
}: CardConnectionStatusDisplayParams): CardConnectionStatusDisplay | undefined {
    if (!shouldShowConnectionStatus) {
        return undefined;
    }

    // An Expensify Card is suspended by the back end rather than disconnected from a bank feed, and it has no bank
    // feed to break, so a feed or workspace error is never something its cardholder can fix and no connection message
    // is right for it in any state. It still reports its status so the row keeps the background, hover and press
    // styling every other row in the list gets, which hangs off the status being present rather than the message.
    if (isExpensifyCardStatus) {
        if (isCardInactiveStatus) {
            return {statusKey: 'walletPage.cardStatus.inactive', statusTone: 'default'};
        }
        // A card waiting to be issued or activated cannot be spent on yet. It shares the tone with a pending bank
        // account, so the wallet reads the same way whichever kind of row the status is on.
        if (isCardPendingStatus) {
            return {statusKey: 'walletPage.cardStatus.pending', statusTone: 'danger'};
        }
        return {statusKey: 'walletPage.cardStatus.active', statusTone: 'success'};
    }

    const shouldShowMessage = isCardBroken || shouldShowRBR || isCardInactiveStatus;
    const shouldUsePersonalCardFix = shouldShowMessage && isPersonalCardStatus;
    const shouldUseCompanyCardsLink = shouldShowMessage && !isPersonalCardStatus && isAdminForCardPolicy && !!policyID;
    const shouldUseReauthMessage = shouldShowMessage && !!doesCardNeedReauthentication && isPersonalCardStatus;
    let messageKey: TranslationPaths | undefined;

    if (shouldShowMessage) {
        if (shouldUseCompanyCardsLink) {
            messageKey = 'walletPage.cardStatus.fixConnectionIn';
        } else if (shouldUseReauthMessage) {
            messageKey = 'walletPage.cardStatus.reconnectBank';
        } else if (isPersonalCardStatus) {
            messageKey = 'walletPage.cardStatus.fixConnection';
        } else {
            messageKey = 'walletPage.cardStatus.askAdminToFixConnection';
        }
    }

    return {
        statusKey: shouldShowMessage ? 'walletPage.cardStatus.inactive' : 'walletPage.cardStatus.active',
        statusTone: shouldShowMessage ? 'danger' : 'success',
        messageKey,
        actionKey: shouldUsePersonalCardFix ? 'common.actionBadge.fix' : undefined,
        shouldUsePersonalCardFix,
        shouldUseCompanyCardsLink,
        shouldUseReauthMessage,
    };
}

/**
 * Parses a card's last sync. `card.lastScrape` is usually the Expensify DB datetime format ("2024-11-27 11:00:53"),
 * which carries no offset but is UTC, so it is turned into ISO 8601 with a `Z` rather than read as device local time.
 * That matches how the App reads a DB datetime elsewhere, see `DateUtils.getLocalDateFromDatetime`. A personal card's
 * value can already be ISO 8601, which the fallback handles.
 *
 * @param card the card to read
 * @returns the parsed date, or undefined when there is no usable value
 */
function parseCardLastScrape(card: Card): Date | undefined {
    if (!card.lastScrape) {
        return undefined;
    }
    let lastScrapeDate = new Date(`${card.lastScrape.replace(' ', 'T')}Z`);
    if (Number.isNaN(lastScrapeDate.getTime())) {
        lastScrapeDate = new Date(card.lastScrape);
    }
    return Number.isNaN(lastScrapeDate.getTime()) ? undefined : lastScrapeDate;
}

/**
 * Check whether a card's last successful sync is at least the dismiss threshold (90 days) old.
 *
 * `lastScrape` is the last successful update timestamp (a separate `lastImportAttempt` tracks
 * attempts), so its age equals how long the card has gone without a working sync. A card can carry
 * a server-set connection error even when `lastScrapeResult` is one of the ignored statuses (e.g.
 * 434), so this deliberately does NOT require `isCardConnectionBroken`. Use it to decide whether
 * a card's errors should still surface account-level indicators.
 *
 * @param card the card to check
 * @returns true if the last successful sync is at least the grace period old
 */
function isLastScrapePastDismissThreshold(card: Card): boolean {
    const lastScrapeDate = parseCardLastScrape(card);
    if (!lastScrapeDate) {
        return false;
    }
    return DateUtils.getDifferenceInDaysFromNow(lastScrapeDate) >= CONST.COMPANY_CARDS.BROKEN_CONNECTION_DISMISS_AFTER_DAYS;
}

/**
 * Builds a card's "Last updated" value: Updating... while an update runs, Never without a usable `lastScrape`, otherwise
 * the full local timestamp. `localDate` is set only for a timestamp, so callers can also show it in a shorter form.
 *
 * @param card the card to read
 * @returns the text the card details page shows, and the sync time in the viewer's timezone when there is one
 */
function getCardLastUpdated(card: Card, translate: LocalizedTranslate, getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime']): {text: string; localDate?: Date} {
    if (card.isLoadingLastUpdated) {
        return {text: translate('workspace.moreFeatures.companyCards.updating')};
    }
    const localDate = card.lastScrape ? getLocalDateFromDatetime(card.lastScrape) : undefined;
    // A malformed lastScrape would make format() throw, so it reads as never synced.
    if (!localDate || !isValid(localDate)) {
        return {text: translate('workspace.moreFeatures.companyCards.neverUpdated')};
    }
    return {text: format(localDate, CONST.DATE.FNS_DATE_TIME_FORMAT_STRING), localDate};
}

/**
 * Turn the Expensify Card monthly settlement day of the month into a date, so it can be formatted for display.
 *
 * @param dayOfMonth the day of the month the workspace settles on
 * @returns a date on that day of the month, or undefined when the value is not a day of the month
 */
function toMonthlySettlementDate(dayOfMonth: ExpensifyCardSettingsBase['monthlySettlementDate']): Date | undefined {
    if (!dayOfMonth) {
        return undefined;
    }

    if (!Number.isInteger(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) {
        return undefined;
    }
    return new Date(new Date().getFullYear(), 0, dayOfMonth);
}

/**
 * Check whether a broken card connection has been unresolved long enough that we should stop
 * actively prompting the user (remove the time-sensitive task and the RBR). The error itself is
 * kept, so this is only used to gate the proactive surfacing, not the underlying broken state.
 *
 * @param card the card to check
 * @returns true if the connection is broken and has been unresolved for at least the grace period
 */
function isBrokenConnectionPastDismissThreshold(card: Card): boolean {
    return isCardConnectionBroken(card) && isLastScrapePastDismissThreshold(card);
}

/**
 * Checks if an Expensify Card was issued for a given workspace.
 */
function hasIssuedExpensifyCard(workspaceAccountID: number, allCardList: OnyxCollection<WorkspaceCardsList>): boolean {
    const cards = getAllCardsForWorkspace(workspaceAccountID, allCardList);
    return Object.values(cards).some((card) => card.bank === CONST.EXPENSIFY_CARD.BANK);
}

/**
 * Check if the Expensify Card is fully set up and a new card can be issued
 */
function isExpensifyCardFullySetUp(policy?: OnyxEntry<Policy>, cardSettings?: OnyxEntry<ExpensifyCardSettings>): boolean {
    return !!(policy?.areExpensifyCardsEnabled && getCardSettings(cardSettings)?.paymentBankAccountID);
}

/**
 * Whether the feed the Card reconciliation page opens on can be reconciled. The page blocks itself on any other feed,
 * so a link to it is only offered when this holds.
 */
function isReconciliationFeedFullySetUp(policy: OnyxEntry<Policy>, candidates: ExpensifyCardFeedEntry[], fundID: number): boolean {
    return isExpensifyCardFullySetUp(policy, candidates.find((entry) => entry.fundID === fundID)?.settings);
}

/**
 * The set of valid card program keys used to key nested settings in ExpensifyCardSettings.
 * 'US' and 'GB' are geo-based programs, 'CURRENT' is the legacy pre-2024 US program,
 * and 'TRAVEL_US' is the travel billing program. These map directly to the keys
 * the backend nests card settings under.
 */
type CardProgramKey = typeof CONST.COUNTRY.US | typeof CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT | typeof CONST.COUNTRY.GB | typeof CONST.TRAVEL.PROGRAM_TRAVEL_US;

/**
 * Detects which card program key exists in the card settings object.
 * Returns the first matching program key (US, CURRENT, or GB), or undefined if none found.
 * Used to determine the correct nested key for optimistic writes.
 */
function getCardProgramKey(cardSettings: OnyxEntry<ExpensifyCardSettings>): CardProgramKey | undefined {
    if (!cardSettings) {
        return undefined;
    }

    const programKeys: CardProgramKey[] = [CONST.COUNTRY.US, CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT, CONST.COUNTRY.GB];
    return programKeys.find((key) => {
        const value = cardSettings[key];
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    });
}

type QueuedExpensifyCardSettlement = {
    /** Whether anything is queued */
    isQueued: boolean;

    /** The rounded amount of a queued partial settlement, in cents, unset for a full settlement */
    partialAmount?: number;
};

/** Reads what is queued for the next billing run: "true" for a full settlement or a partial settlement object. */
function getQueuedExpensifyCardSettlement(manualBilling: OnyxEntry<ExpensifyCardManualBilling>): QueuedExpensifyCardSettlement {
    if (manualBilling && typeof manualBilling === 'object') {
        return {isQueued: true, partialAmount: manualBilling.amount};
    }
    return {isQueued: manualBilling === 'true'};
}

/** Whether the admin can queue a settlement: only a monthly balance waits to be settled, and only one settlement can be queued at a time */
function canSettleExpensifyCardBalance(settings: NestedExpensifyCardSettings | undefined, manualBilling: OnyxEntry<ExpensifyCardManualBilling>): boolean {
    return !!settings?.monthlySettlementDate && !getQueuedExpensifyCardSettlement(manualBilling).isQueued;
}

function getCardSettings(cardSettings: OnyxEntry<ExpensifyCardSettings>, programKey?: CardProgramKey): NestedExpensifyCardSettings | undefined {
    if (!cardSettings) {
        return undefined;
    }

    const getMergedProgramSettings = (key: CardProgramKey): NestedExpensifyCardSettings | undefined => {
        const programSettings = cardSettings[key];
        if (programSettings && typeof programSettings === 'object' && !Array.isArray(programSettings)) {
            // Nested program values take precedence — they are the authoritative source for
            // program-specific fields (e.g. paymentBankAccountID, monthlySettlementDate).
            return {...cardSettings, ...programSettings} as NestedExpensifyCardSettings;
        }
        return undefined;
    };

    if (programKey) {
        return getMergedProgramSettings(programKey);
    }

    // Auto-detect: try known card programs in priority order.
    // Newer domains nest settings under US/GB, legacy ones under CURRENT.
    return getMergedProgramSettings(CONST.COUNTRY.US) ?? getMergedProgramSettings(CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT) ?? getMergedProgramSettings(CONST.COUNTRY.GB);
}

/**
 * Error to show under the Expensify Card settlement account, or undefined when no card settlement change failed.
 * Only a card failure sets the program error, while the root one also holds the backend message and Travel Billing errors.
 */
function getSettlementAccountErrors(cardSettings: OnyxEntry<ExpensifyCardSettings>, programKey: CardProgramKey | undefined): Errors | undefined {
    const programErrors = programKey ? cardSettings?.[programKey]?.errorFields?.paymentBankAccountID : undefined;
    if (!programErrors) {
        return undefined;
    }
    // The backend message lives in the root field, the program one is the App's generic fallback
    const rootErrors = cardSettings?.errorFields?.paymentBankAccountID;
    return isEmptyObject(rootErrors) ? getLatestError(programErrors) : getLatestError(rootErrors);
}

const CARD_PROGRAM_KEYS: readonly CardProgramKey[] = [CONST.COUNTRY.US, CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT, CONST.COUNTRY.GB];
const NESTED_EXPENSIFY_CARD_PROGRAM_KEYS: readonly CardProgramKey[] = [...CARD_PROGRAM_KEYS, CONST.TRAVEL.PROGRAM_TRAVEL_US];

function getNestedExpensifyCardProgramSettings(settings: ExpensifyCardSettings, key: CardProgramKey): ExpensifyCardSettingsBase | undefined {
    const nested = settings[key];
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        return nested;
    }
    return undefined;
}

function collectLinkedPolicyIDsFromBase(base: ExpensifyCardSettingsBase | undefined): string[] {
    if (!base) {
        return [];
    }
    return base.linkedPolicyIDs ?? [];
}

function dedupePolicyIDsCaseInsensitive(ids: string[]): string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const id of ids) {
        const key = id.toUpperCase();
        if (!seen.has(key)) {
            seen.add(key);
            result.push(id);
        }
    }
    return result;
}

/**
 * Linked workspace IDs from the program nests, US / CURRENT / GB / TRAVEL_US unless `programKeys` narrows them.
 * Deduplicates case-insensitively; keeps API casing for Onyx lookups.
 */
function getLinkedPolicyIDsFromExpensifyCardSettings(
    settings: ExpensifyCardSettings | OnyxEntry<ExpensifyCardSettings>,
    programKeys: readonly CardProgramKey[] = NESTED_EXPENSIFY_CARD_PROGRAM_KEYS,
): string[] | undefined {
    if (!settings) {
        return undefined;
    }
    const ids: string[] = [];
    for (const key of programKeys) {
        ids.push(...collectLinkedPolicyIDsFromBase(getNestedExpensifyCardProgramSettings(settings, key)));
    }
    if (ids.length === 0) {
        return undefined;
    }
    return dedupePolicyIDsCaseInsensitive(ids);
}

/** True if `policyID` is in the linked list (case-insensitive). */
function isPolicyIDInLinkedExpensifyCardPolicyList(linkedPolicyIDs: string[] | undefined, policyID: string): boolean {
    return !!linkedPolicyIDs?.some((id) => id.toUpperCase() === policyID.toUpperCase());
}

/** A fund's Expensify Card feed and its Travel Billing feed, which the cards are stored under separately. */
function getExpensifyCardFeedIDs(fundID: string | number): [string, string] {
    return [`${fundID}_${CONST.EXPENSIFY_CARD.BANK}`, `${fundID}_${CONST.EXPENSIFY_CARD.BANK}_${CONST.TRAVEL.PROGRAM_TRAVEL_US}`];
}

/**
 * The feed IDs of one fund's programs that `policyID` is linked to.
 *
 * A fund keeps its card programs and its Travel Billing program side by side under separate feed IDs, and a
 * workspace is linked to each program on its own. A fund that reaches the workspace through Travel Billing alone
 * therefore holds no cards the workspace can use from its regular feed.
 */
function getPolicyLinkedExpensifyCardFeedIDs(settings: ExpensifyCardSettings, fundID: string, policyID: string): string[] {
    const isLinkedToPolicy = (base: ExpensifyCardSettingsBase | undefined) =>
        !!base && (isPolicyIDInLinkedExpensifyCardPolicyList(base.linkedPolicyIDs, policyID) || base.preferredPolicy?.toUpperCase() === policyID.toUpperCase());

    const [cardFeedID, travelFeedID] = getExpensifyCardFeedIDs(fundID);
    const feedIDs: string[] = [];
    // The root preferredPolicy is the domain's preferred workspace. It links the card programs, while Travel Billing is only linked through its own program settings.
    const isRootPreferredPolicy = settings.preferredPolicy?.toUpperCase() === policyID.toUpperCase();
    const isLinkedToCardProgram = isRootPreferredPolicy || CARD_PROGRAM_KEYS.some((key) => isLinkedToPolicy(getNestedExpensifyCardProgramSettings(settings, key)));
    if (isLinkedToCardProgram) {
        feedIDs.push(cardFeedID);
    }
    if (isLinkedToPolicy(getNestedExpensifyCardProgramSettings(settings, CONST.TRAVEL.PROGRAM_TRAVEL_US))) {
        feedIDs.push(travelFeedID);
    }
    return feedIDs;
}

/** Resolves preferredPolicy from the settings root or the first nested program block that defines it, among `programKeys` when given. */
function getPreferredPolicyFromExpensifyCardSettings(
    settings: ExpensifyCardSettings | OnyxEntry<ExpensifyCardSettings>,
    programKeys: readonly CardProgramKey[] = NESTED_EXPENSIFY_CARD_PROGRAM_KEYS,
): string | undefined {
    if (!settings) {
        return undefined;
    }
    if (settings.preferredPolicy) {
        return settings.preferredPolicy;
    }
    for (const key of programKeys) {
        const preferred = getNestedExpensifyCardProgramSettings(settings, key)?.preferredPolicy;
        if (preferred) {
            return preferred;
        }
    }
    return undefined;
}

/** Resolves domainName from the settings root or any nested program block that defines it. */
function getDomainNameFromExpensifyCardSettings(settings: ExpensifyCardSettings | OnyxEntry<ExpensifyCardSettings>): string | undefined {
    if (!settings) {
        return undefined;
    }
    if (settings.domainName) {
        return settings.domainName;
    }
    for (const key of NESTED_EXPENSIFY_CARD_PROGRAM_KEYS) {
        const nestedDomainName = getNestedExpensifyCardProgramSettings(settings, key)?.domainName;
        if (nestedDomainName) {
            return nestedDomainName;
        }
    }
    return undefined;
}

/**
 * Resolves the domain backing a fund (card account). Domains are normally keyed by their account ID,
 * but as a fallback we scan for a domain whose `accountID` matches the fund.
 */
function getDomainByFundID(domains: OnyxCollection<Domain> | undefined, fundID: number): OnyxEntry<Domain> {
    return domains?.[`${ONYXKEYS.COLLECTION.DOMAIN}${fundID}`] ?? Object.values(domains ?? {}).find((entry) => entry?.accountID === fundID);
}

function isCardPendingIssue(card?: Card) {
    return card?.state === CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED;
}

function isCardPendingActivate(card?: Card) {
    return card?.state === CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED;
}

/** The two states a card passes through before it can be spent on, whether or not the cardholder can act on them. */
function isCardPendingIssueOrActivation(card?: Card) {
    return isCardPendingIssue(card) || isCardPendingActivate(card);
}

/**
 * True when an Expensify Card is waiting to be issued or activated and so cannot be spent on yet.
 *
 * Those two states describe a physical card on its way to the cardholder. A virtual card is issued and spendable as
 * soon as it is assigned and has no activation step, so it is never waiting on either, which is why
 * `isExpensifyCardPendingAction` leaves virtual cards out as well.
 */
function isExpensifyCardPending(card?: Card) {
    return card?.bank === CONST.EXPENSIFY_CARD.BANK && !card.nameValuePairs?.isVirtual && isCardPendingIssueOrActivation(card);
}

/** True when this card has a wallet addition waiting for the cardholder to confirm or deny. */
function isCardPendingDigitalWalletApproval(card?: Card) {
    return !!card?.nameValuePairs?.pendingDigitalWalletApproval;
}

/** An Expensify Card in a state the Wallet and Home surfaces display. */
function isActiveExpensifyCard(card: Card) {
    return isCard(card) && isExpensifyCard(card) && CONST.EXPENSIFY_CARD.ACTIVE_STATES.includes(card.state ?? 0);
}

/** True when the user holds an Expensify Card. */
function hasActiveExpensifyCard(cards: CardList | undefined) {
    return hasAssignedCardMatching(cards, isActiveExpensifyCard);
}

/** True when one of the user's Expensify Cards has a wallet addition waiting to be confirmed or denied. */
function hasCardPendingDigitalWalletApproval(cards: CardList | undefined) {
    return hasAssignedCardMatching(cards, (card) => isActiveExpensifyCard(card) && isCardPendingDigitalWalletApproval(card));
}

/** Maps the card provider's wallet name. Google Wallet comes back as ANDROID_PAY. Only the generic name needs a capitalized variant. */
function getWalletProviderNameKey(
    walletProvider?: ValueOf<typeof CONST.EXPENSIFY_CARD.WALLET_PROVIDER>,
    shouldStartSentence = false,
): 'appleWallet' | 'googleWallet' | 'digitalWallet' | 'digitalWalletCapitalized' {
    if (walletProvider === CONST.EXPENSIFY_CARD.WALLET_PROVIDER.APPLE_PAY) {
        return 'appleWallet';
    }
    if (walletProvider === CONST.EXPENSIFY_CARD.WALLET_PROVIDER.ANDROID_PAY) {
        return 'googleWallet';
    }
    return shouldStartSentence ? 'digitalWalletCapitalized' : 'digitalWallet';
}

function isCardWithCustomZeroLimit(card: Card): boolean {
    return !!card.nameValuePairs?.hasCustomUnapprovedExpenseLimit && card.nameValuePairs?.unapprovedExpenseLimit === 0;
}

/**
 * Check if a card has potential fraud that needs review.
 * Returns true if the card has fraud type 'domain' or 'individual'.
 */
function isCardWithPotentialFraud(card: Card): boolean {
    return card.fraud === CONST.EXPENSIFY_CARD.FRAUD_TYPES.DOMAIN || card.fraud === CONST.EXPENSIFY_CARD.FRAUD_TYPES.INDIVIDUAL || !!card.nameValuePairs?.possibleFraud;
}

function isCardPendingReplace(card?: Card) {
    return (
        isCardPendingIssueOrActivation(card) &&
        !!card?.nameValuePairs?.terminationReason &&
        card?.nameValuePairs?.statusChanges?.at(-1)?.status === CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED
    );
}

function isExpensifyCardPendingAction(card?: Card, privatePersonalDetails?: PrivatePersonalDetails): boolean {
    return (
        card?.bank === CONST.EXPENSIFY_CARD.BANK &&
        !card.nameValuePairs?.isVirtual &&
        (isCardPendingIssueOrActivation(card) || isCardPendingReplace(card) || arePersonalDetailsMissing(privatePersonalDetails)) &&
        (!card.lastScrapeResult || CONST.COMPANY_CARDS.BROKEN_CONNECTION_IGNORED_STATUSES.includes(card.lastScrapeResult))
    );
}

function hasPendingExpensifyCardAction(cards: CardList | undefined, privatePersonalDetails?: PrivatePersonalDetails) {
    return hasAssignedCardMatching(cards, (card) => isExpensifyCardPendingAction(card, privatePersonalDetails));
}

/**
 * A virtual Expensify card is actionable for the missing-personal-details flow only when it is active, not expired,
 * and not a Travel CVV card. This is the same card set that renders the "Add details" CTA in the Wallet list
 * (PaymentMethodList) and the home time-sensitive section, so all of those surfaces stay in sync.
 */
function isActionableVirtualExpensifyCard(card: Card | undefined): boolean {
    return !!card && isExpensifyCard(card) && !!card.nameValuePairs?.isVirtual && !isTravelCard(card) && !isExpiredCard(card) && CONST.EXPENSIFY_CARD.ACTIVE_STATES.includes(card.state ?? 0);
}

function hasVirtualExpensifyCardMissingPersonalDetails(cards: CardList | undefined, privatePersonalDetails?: PrivatePersonalDetails, isActingAsDelegate?: boolean) {
    // Delegates can't complete the missing-personal-details flow (it requires the original
    // account's validateCode), so surfacing a brick road in the wallet would be misleading.
    // Mirrors the same gate applied in useTimeSensitiveCards for the home prompt.
    if (isActingAsDelegate) {
        return false;
    }
    if (!areAddressAndPersonalDetailsMissing(privatePersonalDetails)) {
        return false;
    }
    return hasAssignedCardMatching(cards, isActionableVirtualExpensifyCard);
}
const isCurrencySupportedForECards = (currency?: string) => {
    if (!currency) {
        return false;
    }
    const supportedCurrencies: string[] = [CONST.CURRENCY.GBP, CONST.CURRENCY.EUR];
    return supportedCurrencies.includes(currency);
};

function getFundIdFromSettingsKey(key: string) {
    const prefix = ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS;
    if (!key?.startsWith(prefix)) {
        return CONST.DEFAULT_NUMBER_ID;
    }
    const fundIDStr = key.substring(prefix.length);

    const fundID = Number(fundIDStr);
    return Number.isNaN(fundID) ? CONST.DEFAULT_NUMBER_ID : fundID;
}

function getCardFeedWithoutDomainID(feedWithDomainID: string): string {
    const [feed] = feedWithDomainID.split(CONST.COMPANY_CARD.FEED_KEY_SEPARATOR);
    return feed;
}

/** Extract feed from feed with domainID */
function getCompanyCardFeed(feedWithDomainID: CardFeedWithNumber | CardFeedWithDomainID | undefined): CompanyCardFeedWithNumber {
    if (!feedWithDomainID) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The empty fallback is outside the feed type shared by 23 production calls in 20 files.
        return '' as CompanyCardFeedWithNumber;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Server feeds can have commercial names such as cdfbmo that the company feed types do not cover.
    return getCardFeedWithoutDomainID(feedWithDomainID) as CompanyCardFeedWithNumber;
}

/**
 * Check if the given card is a personal card.
 * Personal cards have no fundID, fundID === '0', or are CSV imported cards.
 *
 * @param card the card which needs to be checked
 * @returns true if the card is a personal card, false otherwise
 */
function isPersonalCard(card?: Card) {
    return !card?.fundID || card.fundID === '0' || card?.bank === CONST.PERSONAL_CARDS.BANK_NAME.CSV;
}

/**
 * Split masked card number into first and last digits
 *
 * @param cardNumber the card number to split
 * @param maskChar the character used to mask the card number
 * @returns the first and last digits of the card number
 */
function formatMaskedCardName(cardName: string): string {
    if (!/^[0-9X]+$/.test(cardName)) {
        return cardName;
    }
    const padded = cardName.padStart(16, 'X');
    return padded.match(/.{1,4}/g)?.join('-') ?? padded;
}

function isCardAlreadyAssigned(cardNumberToCheck: string, workspaceCardFeeds: OnyxCollection<WorkspaceCardsList>, domainOrWorkspaceAccountID: number, feedName?: string): boolean {
    if (!cardNumberToCheck || !workspaceCardFeeds) {
        return false;
    }

    for (const key of Object.keys(workspaceCardFeeds)) {
        const workspaceCards = workspaceCardFeeds[key];
        if (!workspaceCards) {
            continue;
        }

        // Strip the collection prefix and split on the first underscore only,
        // so feed names containing underscores (e.g., "plaid.ins_123456") are preserved.
        const feedKey = key.replace(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST, '');
        const separatorIndex = feedKey.indexOf('_');
        if (separatorIndex === -1) {
            continue;
        }

        const feedDomainID = Number(feedKey.substring(0, separatorIndex));
        const feedBankName = feedKey.substring(separatorIndex + 1);

        if (Number.isNaN(feedDomainID) || !feedBankName) {
            continue;
        }

        // Only flag a card already assigned within the CURRENT workspace/domain (and feed).
        // Direct feeds (Plaid/OAuth) must NOT be matched across other workspaces: the only
        // identifier the client has for them is the masked display name (getFilteredCardList
        // sets cardID = cardName, which CardSelectionStep stores into encryptedCardNumber),
        // e.g. "CREDIT CARD...6607", which is not unique across accounts. Genuine cross-account
        // duplicates are rejected server-side by ASSIGN_COMPANY_CARD — the same path Expensify
        // Classic uses, which is why the identical assignment succeeds there.
        if (feedDomainID !== domainOrWorkspaceAccountID) {
            continue;
        }
        if (feedName && feedBankName !== feedName) {
            continue;
        }

        const hasMatchingAssignedCard = hasAssignedCardMatching(
            workspaceCards,
            (card) => card.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && isMatchingCard(card, cardNumberToCheck, cardNumberToCheck),
        );
        if (hasMatchingAssignedCard) {
            return true;
        }
    }
    return false;
}

const getPersonalBankCardDetailsImage = (bank: ValueOf<typeof CONST.PERSONAL_CARDS.BANKS>, illustrations: IllustrationsType, companyCardIllustrations: CompanyCardBankIcons): IconAsset => {
    const iconMap: Record<ValueOf<typeof CONST.PERSONAL_CARDS.BANKS>, IconAsset> = {
        [CONST.PERSONAL_CARDS.BANKS.AMEX]: companyCardIllustrations.AmexCardCompanyCardDetail,
        [CONST.PERSONAL_CARDS.BANKS.BANK_OF_AMERICA]: companyCardIllustrations.BankOfAmericaCompanyCardDetail,
        [CONST.PERSONAL_CARDS.BANKS.CAPITAL_ONE]: companyCardIllustrations.CapitalOneCompanyCardDetail,
        [CONST.PERSONAL_CARDS.BANKS.CHASE]: companyCardIllustrations.ChaseCompanyCardDetail,
        [CONST.PERSONAL_CARDS.BANKS.CITI_BANK]: companyCardIllustrations.CitibankCompanyCardDetail,
        [CONST.PERSONAL_CARDS.BANKS.WELLS_FARGO]: companyCardIllustrations.WellsFargoCompanyCardDetail,
        [CONST.PERSONAL_CARDS.BANKS.OTHER]: illustrations.GenericCompanyCard,
        [CONST.PERSONAL_CARDS.BANKS.MOCK_BANK]: illustrations.GenericCompanyCard,
    };
    return iconMap[bank];
};

/**
 * Generate a random cardID up to 53 bits aka 9,007,199,254,740,991 (Number.MAX_SAFE_INTEGER).
 * There were approximately 24,000,000 reports with sequential IDs generated before we started using this approach, those make up roughly 0.25 billionth of the space for these numbers,
 * so we live with the 1 in 4 billion chance of a collision with an older ID until we can switch to 64-bit IDs.
 *
 */
function generateCardID(): number {
    return Math.floor(Math.random() * 2 ** 21) * 2 ** 32 + Math.floor(Math.random() * 2 ** 32);
}

/**
 * Check if the card has expired
 */
function isExpiredCard(card: Card): boolean {
    if (!card.nameValuePairs?.validThru) {
        return false;
    }
    const currentTime = DateUtils.getDBTime();
    return card.nameValuePairs.validThru < currentTime;
}

/**
 * Check if there are any assigned cards that should be displayed in the wallet page.
 * This includes active Expensify cards, company cards (domain), and personal cards.
 */
function hasDisplayableAssignedCards(cardList: CardList | undefined): boolean {
    if (!cardList) {
        return false;
    }

    return Object.values(cardList).some(
        (card) =>
            CONST.EXPENSIFY_CARD.ACTIVE_STATES.includes(card.state ?? 0) &&
            (isExpensifyCard(card) || !!card.domainName || isPersonalCard(card)) &&
            card.cardName !== CONST.COMPANY_CARDS.CARD_NAME.CASH &&
            (!isExpensifyCard(card) || !isExpiredCard(card)) &&
            (!isExpensifyCard(card) || !isCardWithCustomZeroLimit(card)),
    );
}

function isCardFrozen(card?: OnyxEntry<Card>): boolean {
    return card?.state === CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED && card?.nameValuePairs?.frozen != null;
}

function isCardInactive(card?: OnyxEntry<Card>): boolean {
    return card?.state === CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED && !card?.nameValuePairs?.frozen;
}

/**
 * Return url for fixing broken personal card connection
 *
 * @param cards list of the broken cards
 * @param environmentURL environment url
 * @param buildDynamicRoute builds the card details route on top of the screen showing the link
 * @returns url
 */
function getBrokenConnectionUrlToFixPersonalCard(cards: Record<string, Card>, environmentURL: string, buildDynamicRoute: (dynamicRouteSuffixWithParams: string) => Route) {
    if (!cards) {
        return undefined;
    }
    if (Object.keys(cards).length === 1) {
        const card = Object.values(cards).at(0);
        return `${environmentURL}/${buildDynamicRoute(DYNAMIC_ROUTES.PERSONAL_CARD_DETAILS.getRoute(card?.cardID.toString()))}`;
    }

    return `${environmentURL}/${ROUTES.SETTINGS_WALLET}`;
}

function isTravelCard(card: Pick<Card, 'nameValuePairs'> | undefined): boolean {
    return card?.nameValuePairs?.feedCountry === CONST.TRAVEL.PROGRAM_TRAVEL_US;
}

/**
 * A transaction is on a travel card when the backend stamps its feedCountry, which travels with the transaction so the icon
 * resolves even for another member's card that isn't in the viewer's own card list. Falls back to the card object for old
 * cached transactions that predate the feedCountry field.
 */
function isTravelCardTransaction(feedCountry: string | undefined, card: Card | undefined): boolean {
    return feedCountry === CONST.TRAVEL.PROGRAM_TRAVEL_US || isTravelCard(card);
}

/**
 * Gets displayable Expensify cards, filtering out inactive cards and grouping combo cards
 * (physical + virtual pairs) so only the physical card is shown per domain.
 *
 * @param cardList - The card list to filter
 * @returns Array of displayable Expensify cards with combo cards deduplicated by domain
 */
function getDisplayableExpensifyCards(cardList: CardList | undefined): Card[] {
    if (!hasDisplayableAssignedCards(cardList)) {
        return [];
    }

    const activeCards = filterAllInactiveCards(cardList);
    const activeExpensifyCards = Object.values(activeCards).filter(
        (card) =>
            isExpensifyCard(card) &&
            !isExpiredCard(card) &&
            card.cardName !== CONST.COMPANY_CARDS.CARD_NAME.CASH &&
            !isTravelCard(card) &&
            !isCardWithCustomZeroLimit(card) &&
            !isCardPendingIssue(card) &&
            !isCardPendingActivate(card),
    );

    const sortedCards = lodashSortBy(activeExpensifyCards, getAssignedCardSortKey);
    const seenDomains = new Set<string>();

    return sortedCards.filter((card) => {
        const isAdminIssuedVirtualCard = !!card.nameValuePairs?.issuedBy && !!card.nameValuePairs?.isVirtual;
        const isComboCard = !!card.domainName && !isAdminIssuedVirtualCard;

        // Always show non-combo cards (admin-issued virtual or cards without domain)
        if (!isComboCard) {
            return true;
        }

        // For combo cards, only show the first one per domain (physical card comes first due to sorting)
        if (seenDomains.has(card.domainName)) {
            return false;
        }

        seenDomains.add(card.domainName);
        return true;
    });
}

/**
 * Active, non-Expensify, non-cash cards (employer feed or personal Plaid) that are not flagged
 * as broken at the card- or feed-level, sorted by cardID ascending. The card-level check is
 * `hasCardConnectionIssue` so that a card the wallet reports as Inactive is not counted as
 * spendable here, which also covers the scrape statuses the broken check ignores (e.g. 434).
 *
 * No `domainName` dedupe: third-party cards don't share the Expensify "one domain ⇒ one
 * physical+virtual pair" invariant, so deduping would silently collapse distinct cards.
 *
 * `cardFeedErrors` maps are `Record<string, Card>` (presence = broken), so filter with
 * truthy/falsy — `=== true` would always be false and let broken cards through.
 */
function getDisplayableThirdPartyCards(cardList: CardList | undefined, cardFeedErrors: Pick<CardFeedErrors, 'cardsWithBrokenFeedConnection' | 'personalCardsWithBrokenConnection'>): Card[] {
    if (!cardList) {
        return [];
    }

    const {cardsWithBrokenFeedConnection, personalCardsWithBrokenConnection} = cardFeedErrors;
    const cards = Object.values(cardList).filter(
        (card) =>
            CONST.EXPENSIFY_CARD.ACTIVE_STATES.includes(card.state ?? 0) &&
            !isExpensifyCard(card) &&
            (!!card.domainName || isPersonalCard(card)) &&
            card.cardName !== CONST.COMPANY_CARDS.CARD_NAME.CASH &&
            !hasCardConnectionIssue(card) &&
            !cardsWithBrokenFeedConnection[card.cardID] &&
            !personalCardsWithBrokenConnection[card.cardID],
    );

    // Stable sort by `getAssignedCardSortKey` (constant `2` for all non-Expensify cards),
    // so the result preserves the cardID-ascending order produced by `Object.values` over
    // integer-indexed keys.
    return lodashSortBy(cards, getAssignedCardSortKey);
}

/**
 * Determines the currency of the card and/or feed. Data sources are prioritized as follows:
 * 1. Card currency, if card is passed and has a currency set on it
 * 2. Feed settings currency, if settings are passed and have a currency
 * 3. Use USD for US program keys
 * 4. For UK/EU feeds, determine currency based on card country, defaulting to GBP
 * 5. Finally, if all else fails, fallback to USD
 */
function getCardOrFeedCurrency(card?: OnyxEntry<Card>, cardSettings?: OnyxEntry<ExpensifyCardSettings>): string {
    // If currency is set on the card itself, use it.
    if (card?.nameValuePairs?.currency) {
        return card.nameValuePairs.currency;
    }

    // If not, attempt to get currency from the card settings.
    const feedCountry = card?.nameValuePairs?.feedCountry;
    const programKey = NESTED_EXPENSIFY_CARD_PROGRAM_KEYS.find((key) => key === feedCountry);
    // Skip settings for a nonempty, unrecognized feedCountry to avoid using another program's currency.
    // If feedCountry is missing or empty, getCardSettings looks for a program.
    const settings = !feedCountry || programKey ? getCardSettings(cardSettings, programKey) : undefined;
    if (settings?.currency) {
        return settings.currency;
    }

    // Fall back to the program and country to try to determine the correct currency.
    // US programs are always USD
    if (programKey === CONST.COUNTRY.US || programKey === CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT) {
        return CONST.CURRENCY.USD;
    }

    // For UK/EU cards, determine currency by country
    const country = card?.nameValuePairs?.country;
    if (programKey === CONST.COUNTRY.GB) {
        // Only Gibraltar and UK use GBP. If country is not set at all, also assume GBP.
        if (!country || country === CONST.COUNTRY.GB || country === CONST.COUNTRY.GI) {
            return CONST.CURRENCY.GBP;
        }

        // All other countries on this program use EUR
        return CONST.CURRENCY.EUR;
    }

    // Finally if all else fails, default to USD
    return CONST.CURRENCY.USD;
}

/**
 * Returns the shared currency for the selected cards when they all match. Returns undefined otherwise.
 */
function getSelectedCardsSharedCurrency(cardIDs: string[] | undefined, cardsList: OnyxEntry<WorkspaceCardsList>): string | undefined {
    if (!cardIDs?.length) {
        return undefined;
    }

    const cardsRecord = cardsList ?? {};
    const currencies = new Set<string>();

    for (const cardID of cardIDs) {
        const card = cardsRecord[cardID];
        if (!card) {
            continue;
        }

        const currency = card.nameValuePairs?.currency;
        if (currency) {
            currencies.add(currency);
        }
    }

    if (currencies.size !== 1) {
        return undefined;
    }

    return Array.from(currencies).at(0);
}

function getCardHintText(
    validFrom: string | undefined,
    validThru: string | undefined,
    assigneeTimeZone: SelectedTimezone | undefined,
    dateFnsLocale: DateFnsLocale | undefined,
    translate: LocalizedTranslate,
) {
    if (!validFrom || !validThru) {
        return;
    }
    const formatDateForDisplay = (utcDateTime: string): string => {
        const dateInTimezone = DateUtils.formatUTCDateTimeToDateInTimezone(utcDateTime, assigneeTimeZone);
        return dateInTimezone ? DateUtils.formatToReadableString(dateInTimezone, dateFnsLocale) : '';
    };
    const startDate = formatDateForDisplay(validFrom);
    const endDate = formatDateForDisplay(validThru);
    if (!startDate || !endDate) {
        return;
    }
    return translate('workspace.card.issueNewCard.validFromTo', {startDate, endDate});
}

/**
 * Resolves card-related fields on transactions for report layout display.
 * The search API pre-resolves cardName, but local Onyx transactions have raw values.
 * This ensures the report layout matches the search page.
 */
function resolveTransactionCardFields<T extends Transaction>(transactions: T[], cardList: CardList | undefined, translate: LocalizedTranslate): Array<T & {isCardFeedDeleted?: boolean}> {
    return transactions.map((transaction) => {
        let updates: Partial<T & {isCardFeedDeleted?: boolean}> = {};

        // Resolve card name from cardList
        if (cardList) {
            const card = transaction.cardID ? cardList[transaction.cardID] : undefined;
            if (card) {
                const resolvedCardName = getCardDescription(card, translate);
                if (resolvedCardName && resolvedCardName !== transaction.cardName) {
                    updates = {...updates, cardName: resolvedCardName};
                }
            }
        }

        if (Object.keys(updates).length === 0) {
            return transaction;
        }

        return {...transaction, ...updates};
    });
}

function isSelectableFeedReimbursable(value: unknown): value is SelectableFeedReimbursable {
    return Object.values(CONST.COMPANY_CARDS.FEED_REIMBURSABLE).some((option) => option === value);
}

/**
 * Normalizes unset and legacy settings so they match the options available to admins.
 * Undefined or an empty string means `force_no`, and legacy `none` means `default_no`.
 * Unknown server values return undefined to avoid displaying an incorrect setting.
 */
function getEffectiveFeedReimbursable(value: string | undefined): SelectableFeedReimbursable | undefined {
    if (!value) {
        return CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO;
    }
    if (value === CONST.COMPANY_CARDS.FEED_REIMBURSABLE_LEGACY_NONE) {
        return CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO;
    }
    return isSelectableFeedReimbursable(value) ? value : undefined;
}

/**
 * Whether revealing a card failed while loading its details (ie the network dropped), so the same magic code can still work on a retry
 */
function isCardDetailsLoadingError(error: TranslationPaths): boolean {
    return error === 'cardPage.cardDetailsLoadingFailure' || error === 'cardPage.unexpectedError';
}

export {
    getEffectiveFeedReimbursable,
    canResolveTransactionCard,
    getAssignedCardSortKey,
    getCardFeedTextColor,
    getDefaultExpensifyCardLimitType,
    getDisplayedExpensifyCardLimitType,
    shouldShowExpensifyCardFixedLimitType,
    shouldConfirmExpensifyCardLimitTypeChange,
    getExpensifyCardLimitTypeChangeWarningKey,
    getExpensifyCardNewAvailableSpend,
    getExpensifyCardLimitChangeWarningKey,
    isExpensifyCard,
    isUkEuExpensifyCard,
    isOfflinePINMarket,
    getDomainCards,
    formatCardExpiration,
    getMonthFromExpirationDateString,
    getBrokenConnectionUrlToFixPersonalCard,
    getYearFromExpirationDateString,
    maskCard,
    maskCardNumber,
    getCardDescription,
    getMCardNumberString,
    getTranslationKeyForLimitType,
    isExpensifyCardLimitType,
    getTranslationKeyForCardStatus,
    getVisibleExpensifyCardLimitTypes,
    maskPin,
    getEligibleBankAccountsForCard,
    getExpensifyCardEnrollmentRoute,
    sortCardsByCardholderName,
    isCurrencySupportedForECards,
    getCardFeedIcon,
    getBankName,
    getDefaultCommercialFeedDisplayName,
    isSelectedFeedExpired,
    isTravelCard,
    isTravelCardTransaction,
    getCompanyFeeds,
    hasCompanyCardFeeds,
    isCustomFeed,
    isCSVUploadFeed,
    isCSVFeedOrExpensifyCard,
    getBankCardDetailsImage,
    getSelectedFeed,
    getPlaidCountry,
    getPlaidCountryForFeed,
    getCustomOrFormattedFeedName,
    doesCardFeedExist,
    getCustomFeedNameFromFeeds,
    getFeedNameForDisplay,
    formatSearchFeedLabel,
    isCardClosed,
    isPlaidSupportedCountry,
    filterAmexDirectParentCard,
    getFilteredCardList,
    hasOnlyOneCardToAssign,
    checkIfNewFeedConnected,
    getDefaultCardName,
    shouldShowShippingAddressStep,
    getIssueNewCardDataFromCard,
    shouldShowPhoneNumberStep,
    getIssueNewCardShippingStepCount,
    getIssueNewCardStartStepIndex,
    getCardNameError,
    getCardNameErrorMessage,
    getExpensifyCardLimitError,
    getExpensifyCardLimitErrorMessage,
    getCompanyCardCustomName,
    getCardAssignmentDateOption,
    getCardAssignmentStartDate,
    getDomainOrWorkspaceAccountID,
    mergeCardListWithWorkspaceFeeds,
    isCard,
    getAllCardsForWorkspace,
    isCardHiddenFromSearch,
    getCSVFeedType,
    getFeedType,
    isCardConnectionBroken,
    hasCardConnectionIssue,
    doesCardConnectionNeedReauthentication,
    getCardConnectionStatusDisplay,
    isBrokenConnectionPastDismissThreshold,
    isLastScrapePastDismissThreshold,
    getCardLastUpdated,
    toMonthlySettlementDate,
    isSmartLimitEnabled,
    lastFourNumbersFromCardName,
    isMatchingCard,
    normalizeCardName,
    hasIssuedExpensifyCard,
    CARD_PROGRAM_KEYS,
    isExpensifyCardFullySetUp,
    isReconciliationFeedFullySetUp,
    getCardSettings,
    getSettlementAccountErrors,
    getCardProgramKey,
    getQueuedExpensifyCardSettlement,
    canSettleExpensifyCardBalance,
    getExpensifyCardFeedIDs,
    getLinkedPolicyIDsFromExpensifyCardSettings,
    getPolicyLinkedExpensifyCardFeedIDs,
    getPreferredPolicyFromExpensifyCardSettings,
    getDomainNameFromExpensifyCardSettings,
    getDomainByFundID,
    isPolicyIDInLinkedExpensifyCardPolicyList,
    filterAllInactiveCards,
    hasAssignedCardMatching,
    forEachAssignedCard,
    isActiveCard,
    filterInactiveCards,
    filterInactiveCardsForWorkspace,
    getPersonalBankCardDetailsImage,
    isCardPendingIssue,
    isCardPendingActivate,
    isExpensifyCardPending,
    isCardPendingDigitalWalletApproval,
    isActiveExpensifyCard,
    hasActiveExpensifyCard,
    hasCardPendingDigitalWalletApproval,
    getWalletProviderNameKey,
    isCardPendingReplace,
    isCardWithCustomZeroLimit,
    hasPendingExpensifyCardAction,
    hasVirtualExpensifyCardMissingPersonalDetails,
    isActionableVirtualExpensifyCard,
    isExpensifyCardPendingAction,
    getFundIdFromSettingsKey,
    getCardsByCardholderName,
    filterCardsByPersonalDetails,
    getCompanyCardDescription,
    getCommercialFeedCardDescription,
    getPlaidInstitutionIconUrl,
    getPlaidInstitutionId,
    getCorrectStepForPlaidSelectedBank,
    isDirectFeed,
    feedHasCards,
    getOriginalCompanyFeeds,
    getCardFeedWithoutDomainID,
    getCompanyCardFeed,
    getCardFeedWithDomainID,
    getCompanyCardFeedWithDomainIDForCard,
    splitCardFeedWithDomainID,
    getEligibleBankAccountsForUkEuCard,
    getSupportedCardCountriesForCurrency,
    getConnectionBankAccountsForReconciliation,
    isPersonalCard,
    COMPANY_CARD_FEED_ICON_NAMES,
    COMPANY_CARD_BANK_ICON_NAMES,
    formatMaskedCardName,
    isCardAlreadyAssigned,
    getCardDescriptionForSearchTable,
    generateCardID,
    hasDisplayableAssignedCards,
    isCardFrozen,
    isCardInactive,
    isCardWithPotentialFraud,
    getDisplayableExpensifyCards,
    getDisplayableThirdPartyCards,
    isExpiredCard,
    getCardOrFeedCurrency,
    getSelectedCardsSharedCurrency,
    getCardHintText,
    resolveTransactionCardFields,
    isCardDetailsLoadingError,
};

export type {CompanyCardFeedIcons, CompanyCardBankIcons, CardProgramKey};
