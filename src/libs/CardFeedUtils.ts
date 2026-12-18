import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {AdditionalCardProps} from '@components/SelectionList/ListItem/CardListItem';

import type {FeedKeysWithAssignedCards} from '@hooks/useFeedKeysWithAssignedCards';

import type IllustrationsType from '@styles/theme/illustrations/types';

import CONST from '@src/CONST';
import type {CombinedCardFeeds} from '@src/hooks/useCardFeeds';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardFeeds, CardList, Domain, ExpensifyCardSettings, PersonalDetailsList, Policy, WorkspaceCardsList} from '@src/types/onyx';
import type {CardFeedsStatus, CardFeedsStatusByDomainID, CardFeedWithNumber, CombinedCardFeed, CompanyCardFeedWithNumber, CustomCardFeedData} from '@src/types/onyx/CardFeeds';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import ObjectUtils from '@src/types/utils/ObjectUtils';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isAdminSelector} from '@selectors/Domain';
import {Str} from 'expensify-common';

import type {CompanyCardFeedIcons} from './CardUtils';
import type {OptionData} from './ReportUtils';

import {
    feedHasCards,
    getCardFeedIcon,
    getCardFeedWithDomainID,
    getCompanyCardFeed,
    getCustomOrFormattedFeedName,
    getDomainByFundID,
    getOriginalCompanyFeeds,
    getPlaidInstitutionIconUrl,
    isCard,
    isCardClosed,
    isCardHiddenFromSearch,
    isCSVUploadFeed,
    isCustomFeed,
    isDirectFeed,
    isPersonalCard,
} from './CardUtils';
import {getExpensifyCardFeedDescription} from './ExpensifyCardFeedSelectorUtils';
import {canMemberWrite, getPolicyForAssignedCard, isPolicyAdmin} from './PolicyUtils';

/** The fields of an assigned card needed to resolve the workspace behind its feed */
type AssignedCardForFeedAccess = Pick<Card, 'bank' | 'domainName' | 'fundID'>;

type CardFilterItem = Partial<OptionData> & AdditionalCardProps & {isCardFeed?: boolean; correspondingCards?: string[]; cardFeedKey: string; plaidUrl?: string; keyForList: string};
type CardFeedForDisplay<TFeed extends CardFeedWithNumber = CardFeedWithNumber> = {
    id: string;
    feed: TFeed;
    fundID: string;
    name: string;
    country?: string;
    linkedPolicyIDs?: string[];

    /**
     * Supporting text in the Spend page feed filter and Add cards "From other workspaces" list so feeds
     * of the same type can be told apart: the origin workspace name or the domain backing the feed.
     */
    subtitle?: string;
};
type CardFeedsForDisplay = Record<string, CardFeedForDisplay>;

/**
 * Resolves the display name of a linked policy when preferredPolicy differs from the current policyID.
 */
function getLinkedPolicyName(allPolicies: OnyxCollection<Policy>, preferredPolicy: string | undefined, currentPolicyID: string, fallbackName: string | undefined): string | undefined {
    if (preferredPolicy && preferredPolicy !== currentPolicyID) {
        return allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${preferredPolicy}`]?.name ?? fallbackName;
    }
    return fallbackName;
}

function createCardFilterItem(
    card: Card,
    personalDetailsList: PersonalDetailsList,
    selectedCardIDs: ReadonlySet<string>,
    illustrations: IllustrationsType,
    companyCardIcons: CompanyCardFeedIcons,
    customCardNames?: Record<string, string>,
): CardFilterItem {
    const personalDetails = personalDetailsList[card?.accountID ?? CONST.DEFAULT_NUMBER_ID];
    const isSelected = selectedCardIDs.has(card.cardID.toString());
    const icon = getCardFeedIcon(card?.bank, illustrations, companyCardIcons);
    let cardName = card?.nameValuePairs?.cardTitle;
    const text = personalDetails?.displayName ?? cardName;
    const plaidUrl = getPlaidInstitutionIconUrl(card?.bank);
    const isCSVImportCard = card?.bank === CONST.PERSONAL_CARDS.BANK_NAME.CSV;
    const isPersonal = isPersonalCard(card);
    if (isPersonal && !isCSVImportCard) {
        cardName = customCardNames?.[card?.cardID] ?? card?.cardName;
    }

    return {
        lastFourPAN: isCSVImportCard ? card?.cardName : card.lastFourPAN,
        isVirtual: card?.nameValuePairs?.isVirtual,
        shouldShowOwnersAvatar: true,
        cardName,
        cardOwnerPersonalDetails: personalDetails ?? undefined,
        text,
        plaidUrl,
        keyForList: card.cardID.toString(),
        isSelected,
        bankIcon: {
            icon,
        },
        isCardFeed: false,
        cardFeedKey: '',
    };
}

function buildCardsData(
    workspaceCardFeeds: Record<string, WorkspaceCardsList | undefined>,
    userCardList: CardList,
    personalDetailsList: PersonalDetailsList,
    selectedCards: string[],
    illustrations: IllustrationsType,
    companyCardIcons: CompanyCardFeedIcons,
    isClosedCards = false,
    customCardNames?: Record<string, string>,
): CardFilterItem[] {
    // Filter condition to build different cards data for closed cards and individual cards based on the isClosedCards flag, we don't want to show closed cards in the individual cards section
    const filterCondition = (card: Card) => (isClosedCards ? isCardClosed(card) : !isCardHiddenFromSearch(card) && !isCardClosed(card) && isCard(card));
    const selectedCardIDs = new Set(selectedCards);
    const userAssignedCards: CardFilterItem[] = Object.values(userCardList ?? {})
        .filter((card) => filterCondition(card))
        .map((card) => createCardFilterItem(card, personalDetailsList, selectedCardIDs, illustrations, companyCardIcons, customCardNames));

    // When user is admin of a workspace he sees all the cards of workspace under cards_ Onyx key
    const allWorkspaceCards: CardFilterItem[] = Object.values(workspaceCardFeeds)
        .filter((cardFeed) => !isEmptyObject(cardFeed))
        .flatMap((cardFeed) => {
            return Object.values(cardFeed ?? {})
                .filter(isCard)
                .filter((card) => !userCardList?.[card.cardID] && filterCondition(card))
                .map((card) => createCardFilterItem(card, personalDetailsList, selectedCardIDs, illustrations, companyCardIcons, customCardNames));
        });

    return [...userAssignedCards, ...allWorkspaceCards];
}

/**
 * Returns the wire-level country segment used in the Search feed filter token for a card. We only
 * care about Travel Billing feed country segment since it has its own
 * Onyx key and its own search feed. Every other bank and every other Expensify Card program
 * (US/GB/CURRENT) shares the 2-segment token, so we return an empty string and the token and the
 * Onyx key always line up.
 */
function getFeedCountryForDisplay(card: Card): string {
    if (card.bank !== CONST.EXPENSIFY_CARD.BANK) {
        return '';
    }
    return card.nameValuePairs?.feedCountry === CONST.TRAVEL.PROGRAM_TRAVEL_US ? CONST.TRAVEL.PROGRAM_TRAVEL_US : '';
}

function getExpensifyCardFeedsForDisplay(
    allCards: CardList | undefined,
    translate: LocaleContextProps['translate'] | undefined,
    policies?: OnyxCollection<Policy>,
    domains?: OnyxCollection<Domain>,
    expensifyCardSettings?: OnyxCollection<ExpensifyCardSettings>,
    searchFeedIDs?: string[],
): CardFeedsForDisplay {
    const result: CardFeedsForDisplay = {};
    const cardsByFundID = new Map<string, Card>();

    const addFeed = (fundID: string, feedCountry: string) => {
        const id = feedCountry ? `${fundID}_${CONST.EXPENSIFY_CARD.BANK}_${feedCountry}` : `${fundID}_${CONST.EXPENSIFY_CARD.BANK}`;
        if (result[id]) {
            return;
        }

        // Travel Billing lives on its own feed but shares the `Expensify Card` bank. Use the
        // translated label so the Feed dropdown shows "Travel Billing" for travel cards and
        // "Expensify Card" for everything else.
        const name = translate && feedCountry === CONST.TRAVEL.PROGRAM_TRAVEL_US ? translate('search.filters.card.travelBilling') : CONST.EXPENSIFY_CARD.BANK;

        // Reuse the Expensify Card feed selector's origin resolver so the filter shows the same
        // domain/workspace supporting text (empty string means we have nothing to disambiguate with).
        const cardSettings = expensifyCardSettings?.[`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${fundID}`];
        const feedCard = cardsByFundID.get(fundID);
        const subtitle = getExpensifyCardFeedDescription(cardSettings, policies, domains, Number(fundID), feedCard ? {[feedCard.cardID]: feedCard} : undefined) || undefined;

        result[id] = {
            id,
            feed: CONST.EXPENSIFY_CARD.BANK,
            fundID,
            name,
            subtitle,
            ...(feedCountry ? {country: feedCountry} : {}),
        };
    };

    for (const card of Object.values(allCards ?? {})) {
        if (card.bank !== CONST.EXPENSIFY_CARD.BANK || !card.fundID) {
            continue;
        }
        if (!cardsByFundID.has(card.fundID)) {
            cardsByFundID.set(card.fundID, card);
        }
        addFeed(card.fundID, getFeedCountryForDisplay(card));
    }

    // Search can provide an accessible feed even when all its cards fell outside the initial payload.
    for (const id of searchFeedIDs ?? []) {
        const [fundID, bank, ...countryParts] = id.split('_');
        const country = countryParts.join('_');
        if (!fundID || bank !== CONST.EXPENSIFY_CARD.BANK || (country && country !== CONST.TRAVEL.PROGRAM_TRAVEL_US)) {
            continue;
        }
        addFeed(fundID, country);
    }

    return result;
}

/**
 * Resolves the domain/workspace supporting text for company card feed filters and selectors.
 *
 * The fund identifies the feed's origin, independently of preferred or linked workspaces.
 * Returns `undefined` when the origin's name is unavailable.
 */
function getCompanyFeedSubtitle(fundID: string, policyNameByFundID: Map<number, string | undefined>, domains: OnyxCollection<Domain> | undefined): string | undefined {
    const numericFundID = Number(fundID);
    const domain = getDomainByFundID(domains, numericFundID);
    if (domain) {
        return domain.email ? Str.extractEmailDomain(domain.email) : undefined;
    }

    return policyNameByFundID.get(numericFundID);
}

/**
 * Given a collection of card feeds, return formatted card feeds.
 *
 * The `allCards` parameter is only used to determine if we should add the "Expensify Card" feeds.
 * `policies`, `domains` and `expensifyCardSettings` are optional and only used to resolve each feed's
 * domain/workspace supporting text (`subtitle`). Omit them when the subtitle isn't needed.
 */
function getCardFeedsForDisplay(
    allCardFeeds: OnyxCollection<CardFeeds>,
    allCards: CardList | undefined,
    translate: LocalizedTranslate,
    feedKeysWithCards?: FeedKeysWithAssignedCards,
    policies?: OnyxCollection<Policy>,
    domains?: OnyxCollection<Domain>,
    expensifyCardSettings?: OnyxCollection<ExpensifyCardSettings>,
    searchFeedIDs?: string[],
): CardFeedsForDisplay {
    const cardFeedsForDisplay: CardFeedsForDisplay = {};
    // Index origins once because a fund can contain several feeds shared to other workspaces.
    const policyNameByFundID = new Map<number, string | undefined>();
    for (const policy of Object.values(policies ?? {})) {
        if (policy?.policyAccountID === undefined || policy.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        policyNameByFundID.set(policy.policyAccountID, policy.name);
    }

    for (const [domainKey, cardFeeds] of Object.entries(allCardFeeds ?? {})) {
        // sharedNVP_private_domain_member_123456 -> 123456
        const fundID = domainKey.split('_').at(-1);
        if (!fundID) {
            continue;
        }

        for (const [feed] of ObjectUtils.typedEntries(getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, Number(fundID)))) {
            const id = `${fundID}_${feed}`;

            if (cardFeedsForDisplay[id]) {
                continue;
            }

            cardFeedsForDisplay[id] = {
                id,
                feed,
                fundID,
                name: getCustomOrFormattedFeedName(translate, feed, cardFeeds?.settings?.companyCardNicknames?.[feed], false) ?? feed,
                subtitle: getCompanyFeedSubtitle(fundID, policyNameByFundID, domains),
            };
        }
    }

    Object.assign(cardFeedsForDisplay, getExpensifyCardFeedsForDisplay(allCards, translate, policies, domains, expensifyCardSettings, searchFeedIDs));

    return cardFeedsForDisplay;
}

/**
 * The settings of the company card feed an assigned card belongs to.
 *
 * Both direct and custom feeds keep their settings, including the workspaces they are linked to, in `companyCards`.
 * `oAuthAccountDetails` only holds a direct feed's credentials. The card's `bank` can carry the `#domainID` suffix,
 * which is not part of the settings key.
 */
function getFeedSettingsForCard(card: AssignedCardForFeedAccess, allCardFeeds: OnyxCollection<CardFeeds>): CustomCardFeedData | undefined {
    if (!card.fundID) {
        return undefined;
    }

    return allCardFeeds?.[`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${card.fundID}`]?.settings?.companyCards?.[getCompanyCardFeed(card.bank)];
}

/**
 * The workspaces the given cards' feeds name, so a consumer can make sure those policies are loaded before it
 * resolves a card to its workspace. A feed names them with `linkedPolicyIDs`, or with a single `preferredPolicy`.
 */
function getPolicyIDsNamedByCardFeeds(cards: AssignedCardForFeedAccess[], allCardFeeds: OnyxCollection<CardFeeds>): string[] {
    const policyIDs = new Set<string>();

    for (const card of cards) {
        const feedSettings = getFeedSettingsForCard(card, allCardFeeds);
        for (const linkedPolicyID of feedSettings?.linkedPolicyIDs ?? []) {
            if (linkedPolicyID) {
                policyIDs.add(linkedPolicyID);
            }
        }
        if (feedSettings?.preferredPolicy) {
            policyIDs.add(feedSettings.preferredPolicy);
        }
    }

    return [...policyIDs];
}

/**
 * The workspace an assigned company card sends its holder to, and whether they are allowed to fix its feed.
 *
 * The wallet offers a link to the Company cards page, so it has to agree with what that page already shows. The
 * workspace comes from the feed's own `linkedPolicyIDs`, then its `preferredPolicy`, and only a feed naming neither
 * falls back to the fund, as in `getCardFeedsForDisplayPerPolicy`. A domain feed's `fundID` is the domain's account
 * ID rather than a workspace's, so that fallback cannot find the workspace for one on its own.
 *
 * Whether the link is offered is the Company cards page's own write permission rather than the workspace role, so a
 * card admin who can fix the feed is offered it, while a member or an auditor who would land on Not Found or a
 * read-only page is told to ask an admin instead.
 */
function getAssignedCardFeedAccess(
    card: AssignedCardForFeedAccess,
    allCardFeeds: OnyxCollection<CardFeeds>,
    policies: OnyxCollection<Policy>,
    currentUserLogin: string | undefined,
): {policyID: string | undefined; isAdmin: boolean} {
    const fundID = Number(card.fundID);
    if (!fundID) {
        return {policyID: undefined, isAdmin: false};
    }

    const feedSettings = getFeedSettingsForCard(card, allCardFeeds);
    const linkedPolicyIDs = feedSettings?.linkedPolicyIDs?.filter(Boolean) ?? [];
    const namedPolicyIDs = linkedPolicyIDs.length ? linkedPolicyIDs : [feedSettings?.preferredPolicy].filter((policyID): policyID is string => !!policyID);
    // A feed spells its policy IDs however the back end sent them, while the Onyx key is upper case, so the ID is
    // normalized here as it is wherever else a feed's workspace is looked up.
    const namedPolicies = namedPolicyIDs.map((policyID) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID.toUpperCase()}`]).filter((policy) => !!policy);

    // The link goes to a workspace's Company cards page, which checks this same permission before it renders
    // anything, so asking it here is what decides whether the link can do what it offers. A missing login falls back
    // to the role the policy itself carries rather than hiding the link, because the personal details that hold the
    // login load separately from the policy.
    const canFixFeedOn = (policy: OnyxEntry<Policy>) => canMemberWrite(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS);

    // A feed can name more than one workspace. Prefer one the cardholder can fix the feed on, so the link lands
    // somewhere they can act rather than on a workspace that would only show them the same problem again.
    const policyForCard = namedPolicies.find(canFixFeedOn) ?? namedPolicies.at(0) ?? getPolicyForAssignedCard(card, policies);

    return {policyID: policyForCard?.id, isAdmin: canFixFeedOn(policyForCard)};
}

/**
 * Given a collection of card feeds, return formatted card feeds grouped per policy.
 *
 * Each feed is assigned to one or more policies using a three-tier fallback:
 *  1. **linkedPolicyIDs** – if the feed has explicit linked policies, it is indexed under each of them.
 *  2. **preferredPolicy** – if there are no linked policies but a preferred policy exists, use that.
 *  3. **policyAccountID match** – if neither is set (orphan feed), fall back to any policy whose
 *     policyAccountID matches the feed's fundID so the feed still surfaces under the correct workspace.
 *     If no policy matches, the feed is stored under an empty-string key to avoid being silently lost.
 *
 * Note: "Expensify Card" feeds are not included.
 */
function getCardFeedsForDisplayPerPolicy(
    allCardFeeds: OnyxCollection<CardFeeds>,
    translate: LocalizedTranslate,
    feedKeysWithCards: FeedKeysWithAssignedCards | undefined,
    policies: OnyxCollection<Policy>,
): Record<string, CardFeedForDisplay[]> {
    const cardFeedsForDisplayPerPolicy: Record<string, CardFeedForDisplay[]> = {};
    const policiesByFundID = new Map<number, Policy[]>();
    for (const policy of Object.values(policies ?? {})) {
        if (typeof policy?.policyAccountID !== 'number') {
            continue;
        }
        const matchingPolicies = policiesByFundID.get(policy.policyAccountID) ?? [];
        matchingPolicies.push(policy);
        policiesByFundID.set(policy.policyAccountID, matchingPolicies);
    }

    for (const [domainKey, cardFeeds] of Object.entries(allCardFeeds ?? {})) {
        // sharedNVP_private_domain_member_123456 -> 123456
        const fundID = domainKey.split('_').at(-1);
        if (!fundID) {
            continue;
        }

        for (const [feed, feedData] of ObjectUtils.typedEntries(getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, Number(fundID)))) {
            const preferredPolicy = feedData && 'preferredPolicy' in feedData ? (feedData.preferredPolicy ?? '') : '';
            const country = feedData && 'country' in feedData ? (feedData.country ?? '') : '';
            const linkedPolicyIDs = feedData && 'linkedPolicyIDs' in feedData ? feedData.linkedPolicyIDs : undefined;
            const id = `${fundID}_${feed}`;
            const feedEntry: CardFeedForDisplay = {
                id,
                feed,
                country,
                fundID,
                linkedPolicyIDs,
                name: getCustomOrFormattedFeedName(translate, feed, cardFeeds?.settings?.companyCardNicknames?.[feed], false) ?? feed,
            };

            const validLinkedPolicyIDs = linkedPolicyIDs?.filter(Boolean);
            if (validLinkedPolicyIDs?.length) {
                // Index the feed under each linked policy so it appears for all of them
                for (const linkedPolicyID of validLinkedPolicyIDs) {
                    (cardFeedsForDisplayPerPolicy[linkedPolicyID] ||= []).push(feedEntry);
                }
            } else if (preferredPolicy) {
                (cardFeedsForDisplayPerPolicy[preferredPolicy] ||= []).push(feedEntry);
            } else {
                // Orphan feed: no linkedPolicyIDs and no preferredPolicy.
                // Find policies whose policyAccountID matches the fundID so the feed
                // still appears under the correct workspace.
                const matchingPolicies = policiesByFundID.get(Number(fundID));
                if (matchingPolicies) {
                    for (const policy of matchingPolicies) {
                        if (policy.id) {
                            (cardFeedsForDisplayPerPolicy[policy.id] ||= []).push(feedEntry);
                        }
                    }
                } else {
                    // Still store under empty key so the feed is not silently lost
                    (cardFeedsForDisplayPerPolicy[''] ||= []).push(feedEntry);
                }
            }
        }
    }

    return cardFeedsForDisplayPerPolicy;
}

/**
 * Returns the company card feeds that should be visible to the current user in the feed selector,
 * enumerated exactly once per feed (keyed by `${fundID}_${feed}`).
 *
 * A feed is gathered from one of two sources:
 *  1. A domain the user is an admin of (the domain's account ID matches the feed's fundID).
 *  2. A policy the user is an admin of whose `policyAccountID` matches the feed's fundID.
 *
 * Whether a feed shows as an available feed or under "From other workspaces" is decided by the
 * caller using `linkedPolicyIDs` (active policy in `linkedPolicyIDs` → available, otherwise other).
 * There is intentionally no decision based on `preferredPolicy`.
 *
 * Note: "Expensify Card" feeds are not included (handled by the Expensify card selector).
 */
function getVisibleCompanyCardFeedsForSelector(
    allCardFeeds: OnyxCollection<CardFeeds>,
    translate: LocalizedTranslate,
    feedKeysWithCards: FeedKeysWithAssignedCards | undefined,
    policies: OnyxCollection<Policy>,
    domains: OnyxCollection<Domain>,
    currentUserAccountID: number,
): Array<CardFeedForDisplay<CompanyCardFeedWithNumber>> {
    const visibleFeeds: Array<CardFeedForDisplay<CompanyCardFeedWithNumber>> = [];
    const seenFeedIDs = new Set<string>();

    // Precompute the fundIDs (policyAccountIDs) backed by non-deleted policies the user can administer.
    // This avoids re-scanning every policy for each domain entry (was O(domains × policies)).
    const adminPolicyFundIDs = new Set<number>();
    const adminPolicyNameByFundID = new Map<number, string | undefined>();
    for (const policy of Object.values(policies ?? {})) {
        if (policy?.policyAccountID === undefined || !isPolicyAdmin(policy) || policy.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        adminPolicyFundIDs.add(policy.policyAccountID);
        adminPolicyNameByFundID.set(policy.policyAccountID, policy.name);
    }

    for (const [domainKey, cardFeeds] of Object.entries(allCardFeeds ?? {})) {
        // sharedNVP_private_domain_member_123456 -> 123456
        const fundID = domainKey.split('_').at(-1);
        if (!fundID) {
            continue;
        }
        const numericFundID = Number(fundID);

        // Visibility: the user must be an admin of the feed's domain or of a policy backed by this fund.
        const domain = getDomainByFundID(domains, numericFundID);
        const isDomainAdmin = isAdminSelector(currentUserAccountID)(domain);
        const isWorkspaceAdmin = adminPolicyFundIDs.has(numericFundID);
        if (!isDomainAdmin && !isWorkspaceAdmin) {
            continue;
        }

        for (const [key, feedData] of ObjectUtils.typedEntries(getOriginalCompanyFeeds(cardFeeds, feedKeysWithCards, numericFundID))) {
            // Skip an entry without a feed key, because it has no feed to show.
            if (!key) {
                continue;
            }
            const country = feedData && 'country' in feedData ? (feedData.country ?? '') : '';
            const linkedPolicyIDs = feedData && 'linkedPolicyIDs' in feedData ? feedData.linkedPolicyIDs : undefined;
            const feed = key;
            const id = `${fundID}_${feed}`;
            if (seenFeedIDs.has(id)) {
                continue;
            }
            seenFeedIDs.add(id);
            visibleFeeds.push({
                id,
                feed,
                country,
                fundID,
                linkedPolicyIDs,
                name: getCustomOrFormattedFeedName(translate, feed, cardFeeds?.settings?.companyCardNicknames?.[feed], false) ?? feed,
                subtitle: getCompanyFeedSubtitle(fundID, adminPolicyNameByFundID, domains),
            });
        }
    }

    return visibleFeeds;
}

/**
 * Finds a feed by id in the card feeds grouped by policy.
 *
 * @param feedId - The feed id (e.g. `${fundID}_${feed}`) to look up
 * @param cardFeedsByPolicy - Card feeds per policy from getCardFeedsForDisplayPerPolicy
 * @returns The matching CardFeedForDisplay or undefined
 */
function getFeedInfo(feedId: string, cardFeedsByPolicy?: Record<string, CardFeedForDisplay[]>): CardFeedForDisplay | undefined {
    if (!feedId || !cardFeedsByPolicy) {
        return undefined;
    }
    for (const cardFeeds of Object.values(cardFeedsByPolicy)) {
        const found = cardFeeds.find((item) => item.id === feedId);
        if (found) {
            return found;
        }
    }
    return undefined;
}

function getCardFeedStatus(feed: CardFeeds | undefined): CardFeedsStatus {
    return {
        errors: feed?.errors,
        isLoading: feed?.isLoading,
    };
}

function getWorkspaceCardFeedsStatus(allFeeds: OnyxCollection<CardFeeds> | undefined): CardFeedsStatusByDomainID {
    return Object.entries(allFeeds ?? {}).reduce<CardFeedsStatusByDomainID>((acc, [onyxKey, feeds]) => {
        const domainID = Number(onyxKey.split('_').at(-1));
        acc[domainID] = getCardFeedStatus(feeds);
        return acc;
    }, {});
}

function getCombinedCardFeedsFromAllFeeds(
    allFeeds: OnyxCollection<CardFeeds> | undefined,
    includeFeedPredicate?: (feed: CombinedCardFeed) => boolean,
    feedKeysWithCards?: FeedKeysWithAssignedCards,
): CombinedCardFeeds {
    return Object.entries(allFeeds ?? {}).reduce<CombinedCardFeeds>((acc, [onyxKey, feeds]) => {
        const domainID = Number(onyxKey.split('_').at(-1));

        const workspaceFeedsSettings = feeds?.settings;
        const companyCards = workspaceFeedsSettings?.companyCards;

        if (!companyCards) {
            return acc;
        }

        for (const [feedName, feedSettings] of ObjectUtils.typedEntries(companyCards)) {
            const oAuthAccountDetails = workspaceFeedsSettings?.oAuthAccountDetails?.[feedName];
            const customFeedName = workspaceFeedsSettings?.companyCardNicknames?.[feedName];
            const status = workspaceFeedsSettings?.cardFeedsStatus?.[feedName];

            if (!domainID) {
                continue;
            }

            // When we have card data, filter out stale feeds:
            // - Direct feeds without oAuthAccountDetails AND no assigned cards
            // - "Gray zone" feeds (not commercial, not direct, not CSV upload) without assigned cards
            // CSV upload feeds are always shown when they exist in settings, since their
            // unassigned cards are loaded on-demand when the feed is selected.
            if (feedKeysWithCards) {
                if (isDirectFeed(feedName) && !oAuthAccountDetails && !feedHasCards(feedName, domainID, feedKeysWithCards)) {
                    continue;
                }
                if (!isCustomFeed(feedName) && !isDirectFeed(feedName) && !isCSVUploadFeed(feedName) && !feedHasCards(feedName, domainID, feedKeysWithCards)) {
                    continue;
                }
            }

            // Use local settings during pending or failed saves. The OAuth values may be stale.
            const hasLocalReimbursableChange = !!feedSettings?.pendingFields?.forceReimbursable || !!feedSettings?.errorFields?.forceReimbursable;
            const hasLocalLiabilityChange = !!feedSettings?.pendingFields?.liabilityType || !!feedSettings?.errorFields?.liabilityType;
            const localSettingsOverrides: Partial<CombinedCardFeed> =
                oAuthAccountDetails && (hasLocalReimbursableChange || hasLocalLiabilityChange)
                    ? {
                          ...(hasLocalReimbursableChange ? {forceReimbursable: feedSettings?.forceReimbursable ?? oAuthAccountDetails.forceReimbursable} : {}),
                          ...(hasLocalLiabilityChange ? {liabilityType: feedSettings?.liabilityType ?? oAuthAccountDetails.liabilityType} : {}),
                          pendingFields: {...oAuthAccountDetails.pendingFields, ...feedSettings?.pendingFields},
                          errorFields: {...oAuthAccountDetails.errorFields, ...feedSettings?.errorFields},
                      }
                    : {};

            const combinedCardFeed: CombinedCardFeed = {
                ...feedSettings,
                ...oAuthAccountDetails,
                ...localSettingsOverrides,
                // An empty nickname means the feed has no custom name, so `||` lets it fall back to the CSV layout name
                customFeedName: customFeedName || feedSettings?.uploadLayoutSettings?.layoutName,
                domainID,
                feed: feedName,
                status,
            };

            if (includeFeedPredicate && !includeFeedPredicate(combinedCardFeed)) {
                continue;
            }

            const combinedFeedKey = getCardFeedWithDomainID(feedName, domainID);

            acc[combinedFeedKey] = combinedCardFeed;
        }

        return acc;
    }, {});
}

function findMatchingCards(cardFeeds: CombinedCardFeeds, cardLists: OnyxCollection<WorkspaceCardsList>, cardFeed?: CardFeedWithNumber, cardID?: number) {
    const feedsWithDomainIDs = Object.keys(cardFeeds);
    return Object.values(cardLists ?? {})
        .flatMap((cardList) => Object.values(cardList ?? {}))
        .filter(isCard)
        .filter((card) => {
            const feedKey = card.bank;
            const feedDomainID = card.fundID ?? CONST.DEFAULT_MISSING_ID;
            const feedWithDomainID = getCardFeedWithDomainID(feedKey, feedDomainID);
            if (!feedsWithDomainIDs.includes(feedWithDomainID)) {
                return false;
            }
            if (cardFeed && cardFeed !== feedKey) {
                return false;
            }
            if (cardID && cardID !== card.cardID) {
                return false;
            }
            return true;
        });
}

function getCardsUsingCustomExportCount(
    cardFeeds: CombinedCardFeeds,
    cardLists: OnyxCollection<WorkspaceCardsList>,
    exportType: ValueOf<typeof CONST.COMPANY_CARDS.EXPORT_CARD_TYPES>,
): {
    perFeedCount: Partial<Record<CardFeedWithNumber, number>>;
    totalCount: number;
} {
    const perFeedCount: Partial<Record<CardFeedWithNumber, number>> = {};
    let totalCount = 0;
    for (const card of findMatchingCards(cardFeeds, cardLists)) {
        const feedKey = card.bank;
        if (typeof card.nameValuePairs !== 'object') {
            continue;
        }
        if (!(exportType in card.nameValuePairs)) {
            continue;
        }
        perFeedCount[feedKey] = (perFeedCount[feedKey] ?? 0) + 1;
        totalCount += 1;
    }
    return {perFeedCount, totalCount};
}

function getCardsCustomExportPendingAction(
    cardFeeds: CombinedCardFeeds,
    cardLists: OnyxCollection<WorkspaceCardsList>,
    exportType: ValueOf<typeof CONST.COMPANY_CARDS.EXPORT_CARD_TYPES>,
    cardFeed?: CardFeedWithNumber,
    cardID?: number,
): PendingAction | undefined {
    for (const card of findMatchingCards(cardFeeds, cardLists, cardFeed, cardID)) {
        if (typeof card.nameValuePairs !== 'object') {
            continue;
        }
        if (!(exportType in (card.nameValuePairs.pendingFields ?? {}))) {
            continue;
        }
        return card.nameValuePairs.pendingFields?.[exportType];
    }
    return undefined;
}

function areCardsCustomExportInErrorFields(
    cardFeeds: CombinedCardFeeds,
    cardLists: OnyxCollection<WorkspaceCardsList>,
    exportType: ValueOf<typeof CONST.COMPANY_CARDS.EXPORT_CARD_TYPES>,
    cardFeed?: CardFeedWithNumber,
    cardID?: number,
): boolean {
    for (const card of findMatchingCards(cardFeeds, cardLists, cardFeed, cardID)) {
        if (typeof card.nameValuePairs !== 'object') {
            continue;
        }
        if (!(exportType in (card.nameValuePairs.errorFields ?? {}))) {
            continue;
        }
        return true;
    }
    return false;
}

export type {CardFilterItem, CardFeedForDisplay};
export {
    buildCardsData,
    getFeedInfo,
    getLinkedPolicyName,
    getCardFeedsForDisplay,
    getExpensifyCardFeedsForDisplay,
    getCardFeedsForDisplayPerPolicy,
    getPolicyIDsNamedByCardFeeds,
    getAssignedCardFeedAccess,
    getVisibleCompanyCardFeedsForSelector,
    getCombinedCardFeedsFromAllFeeds,
    getWorkspaceCardFeedsStatus,
    getCardsUsingCustomExportCount,
    getCardsCustomExportPendingAction,
    areCardsCustomExportInErrorFields,
    findMatchingCards,
};
