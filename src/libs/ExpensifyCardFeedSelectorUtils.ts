import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isAdminSelector} from '@src/selectors/Domain';
import type {CardList, Domain, ExpensifyCardSettings, Policy} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';

import {
    getDomainByFundID,
    getDomainNameFromExpensifyCardSettings,
    getFundIdFromSettingsKey,
    getLinkedPolicyIDsFromExpensifyCardSettings,
    getPreferredPolicyFromExpensifyCardSettings,
    isPolicyIDInLinkedExpensifyCardPolicyList,
} from './CardUtils';
import {getDescriptionForPolicyDomainCard, getPolicyIDFromDomainName, isPolicyAdmin} from './PolicyUtils';
import {getIsTravelBillingPayByInvoice, hasTravelBillingSettlementAccount} from './TravelBillingUtils';

type ExpensifyCardFeedEntry = {
    settingsKey: string;
    fundID: number;
    settings: ExpensifyCardSettings;
};

/** Which program blocks of the card settings NVP count as a configured feed. Regular card feeds use US/GB; Travel Billing uses TRAVEL_US. */
type ExpensifyCardFeedProgram = 'US' | 'GB' | 'TRAVEL_US';

const DEFAULT_CARD_FEED_PROGRAMS: ExpensifyCardFeedProgram[] = [CONST.COUNTRY.US, CONST.COUNTRY.GB];

/** A feed qualifies when a program block has a settlement method: a bank account for cards, or a bank account or pay-by-invoice for travel. */
function hasConfiguredExpensifyCardFeed(settings: ExpensifyCardSettings | undefined, programs: ExpensifyCardFeedProgram[]): boolean {
    if (!settings) {
        return false;
    }

    for (const programKey of programs) {
        const nested = settings[programKey];
        if (!nested || typeof nested !== 'object' || Array.isArray(nested)) {
            continue;
        }
        if (programKey === CONST.TRAVEL.PROGRAM_TRAVEL_US) {
            // Linking a disabled travel feed doesn't turn it back on, so it goes through the enable flow.
            if (nested.isEnabled === false) {
                continue;
            }
            if (hasTravelBillingSettlementAccount(nested) || getIsTravelBillingPayByInvoice(nested)) {
                return true;
            }
            continue;
        }
        if (nested.paymentBankAccountID != null) {
            return true;
        }
    }

    return false;
}

/**
 * Determines whether an Expensify card feed should be visible to the current user.
 *
 * A feed is gathered from one of two sources, regardless of its `linkedPolicyIDs`:
 *  1. The user is an admin of the domain whose account ID matches the feed's fundID.
 *  2. The user is an admin of a non-deleted policy whose `policyAccountID` matches the feed's
 *     fundID (i.e. the fund backs that workspace account).
 *
 * Whether the feed shows as an available feed or under "From other workspaces" is decided
 * separately by `isFeedPrimaryForPolicy` using `linkedPolicyIDs`. There is intentionally no
 * decision based on `preferredPolicy` (oldDot-only) nor on whether a card has been issued.
 */
function isExpensifyCardFeedVisibleToAdmin(
    settings: ExpensifyCardSettings,
    policies: OnyxCollection<Policy>,
    fundID: number,
    domains: OnyxCollection<Domain>,
    currentUserAccountID: number,
    programs: ExpensifyCardFeedProgram[],
): boolean {
    if (!hasConfiguredExpensifyCardFeed(settings, programs)) {
        return false;
    }

    // Source 1: the user is an admin of the domain whose ID matches the fundID.
    const domain = getDomainByFundID(domains, fundID);
    if (isAdminSelector(currentUserAccountID)(domain)) {
        return true;
    }

    // Source 2: the user is an admin of a non-deleted policy whose policyAccountID matches the fundID.
    return Object.values(policies ?? {}).some(
        (policy) => policy?.policyAccountID === fundID && isPolicyAdmin(policy) && policy?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );
}

/** A feed shows as available for a policy when that policy is in the feed's `linkedPolicyIDs`; otherwise it shows under "From other workspaces". */
function isFeedPrimaryForPolicy(entry: ExpensifyCardFeedEntry, policyID: string): boolean {
    return isPolicyIDInLinkedExpensifyCardPolicyList(getLinkedPolicyIDsFromExpensifyCardSettings(entry.settings), policyID);
}

function getAdminExpensifyCardFeedEntries(
    cardSettingsCollection: OnyxCollection<ExpensifyCardSettings>,
    policies: OnyxCollection<Policy>,
    domains: OnyxCollection<Domain>,
    currentUserAccountID: number,
    programs: ExpensifyCardFeedProgram[] = DEFAULT_CARD_FEED_PROGRAMS,
): ExpensifyCardFeedEntry[] {
    return Object.entries(cardSettingsCollection ?? {}).flatMap(([settingsKey, settings]) => {
        if (!settings) {
            return [];
        }
        const fundID = getFundIdFromSettingsKey(settingsKey);
        if (!isExpensifyCardFeedVisibleToAdmin(settings, policies, fundID, domains, currentUserAccountID, programs)) {
            return [];
        }
        return [{settingsKey, fundID, settings}];
    });
}

/**
 * Returns the travel feeds a workspace can use: the ones it's already linked to, the ones on a company domain, and its own.
 * A feed on another workspace's account is left out, because members of the joining workspace can't get travel cards from it.
 */
function filterTravelBillingFeedsForPolicy(entries: ExpensifyCardFeedEntry[], policyID: string, policies: OnyxCollection<Policy>, domains: OnyxCollection<Domain>): ExpensifyCardFeedEntry[] {
    if (entries.length === 0) {
        return [];
    }
    const policyIDsByAccountID = new Map(Object.values(policies ?? {}).map((policy) => [policy?.policyAccountID, policy?.id]));

    return entries.filter(({fundID, settings}) => {
        // The fund's regular card feed has its own linked workspaces, so only the travel program's list counts here.
        if (isPolicyIDInLinkedExpensifyCardPolicyList(settings[CONST.TRAVEL.PROGRAM_TRAVEL_US]?.linkedPolicyIDs, policyID)) {
            return true;
        }

        // The hosting workspace may not be loaded, but the domain name of its account still contains its policyID.
        const hostPolicyID =
            policyIDsByAccountID.get(fundID) ?? getPolicyIDFromDomainName(getDomainByFundID(domains, fundID)?.email ?? getDomainNameFromExpensifyCardSettings(settings) ?? '');
        return !hostPolicyID || hostPolicyID.toUpperCase() === policyID.toUpperCase();
    });
}

function partitionExpensifyCardFeedsForSelector(entries: ExpensifyCardFeedEntry[], policyID: string): {primary: ExpensifyCardFeedEntry[]; other: ExpensifyCardFeedEntry[]} {
    if (entries.length === 0) {
        return {primary: [], other: []};
    }
    const primary = entries.filter((e) => isFeedPrimaryForPolicy(e, policyID));
    const other = entries.filter((e) => !isFeedPrimaryForPolicy(e, policyID));
    return {primary, other};
}

function getExpensifyCardFeedDescription(
    cardSettings: OnyxEntry<ExpensifyCardSettings>,
    policies: OnyxCollection<Policy>,
    domains?: OnyxCollection<Domain>,
    fundID?: number,
    cardList?: CardList,
): string {
    const domainNameFromSettings = getDomainNameFromExpensifyCardSettings(cardSettings);
    if (domainNameFromSettings) {
        return getDescriptionForPolicyDomainCard(domainNameFromSettings, policies);
    }

    const linkedPolicyIDs = getLinkedPolicyIDsFromExpensifyCardSettings(cardSettings);
    const preferredPolicyID = getPreferredPolicyFromExpensifyCardSettings(cardSettings);
    const policyIDForName = linkedPolicyIDs?.length ? linkedPolicyIDs.at(0) : preferredPolicyID;
    const policyName = policyIDForName && policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyIDForName.toUpperCase()}`]?.name;
    if (policyName) {
        return policyName;
    }

    if (!fundID) {
        return '';
    }

    const domainEntry = getDomainByFundID(domains, fundID);
    if (domainEntry?.email) {
        return getDescriptionForPolicyDomainCard(Str.extractEmailDomain(domainEntry.email), policies);
    }

    const cardDomainName = Object.values(cardList ?? {}).find((card) => card?.fundID === fundID.toString() && card.bank === CONST.EXPENSIFY_CARD.BANK)?.domainName;
    if (cardDomainName) {
        return getDescriptionForPolicyDomainCard(cardDomainName, policies);
    }

    const policyOwner = Object.values(policies ?? {}).find((policy) => policy?.policyAccountID === fundID)?.owner;
    return policyOwner ? getDescriptionForPolicyDomainCard(Str.extractEmailDomain(policyOwner), policies) : '';
}

export {
    filterTravelBillingFeedsForPolicy,
    getAdminExpensifyCardFeedEntries,
    getExpensifyCardFeedDescription,
    partitionExpensifyCardFeedsForSelector,
    type ExpensifyCardFeedEntry,
    type ExpensifyCardFeedProgram,
};
