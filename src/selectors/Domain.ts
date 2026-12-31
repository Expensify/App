import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    CardFeeds,
    Domain,
    DomainAccountMergeRequest,
    DomainAccountMergeRequestsToReview,
    DomainErrors,
    DomainPendingActions,
    DomainSecurityGroup,
    DomainSettings,
    SamlMetadata,
} from '@src/types/onyx';
import type {SecurityGroupKey, UserSecurityGroupData} from '@src/types/onyx/Domain';
import type {DomainSecurityGroupErrors} from '@src/types/onyx/DomainErrors';
import type {DomainSecurityGroupPendingActions} from '@src/types/onyx/DomainPendingActions';
import type {BaseVacationDelegate} from '@src/types/onyx/VacationDelegate';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import isObject from 'lodash/isObject';

type DomainSecurityGroupWithID = {
    id: string;
    details: DomainSecurityGroup;
};

const domainMemberSettingsSelector = (domainSettings: OnyxEntry<CardFeeds>) => domainSettings?.settings;

const domainSamlSettingsStateSelector = (domain: OnyxEntry<Domain>) =>
    domain
        ? {
              isSamlEnabledLoading: domain.isSamlEnabledLoading,
              samlEnabledError: domain.samlEnabledError,
              isSamlRequiredLoading: domain.isSamlRequiredLoading,
              samlRequiredError: domain.samlRequiredError,
          }
        : undefined;

const domainNameSelector = (domain: OnyxEntry<Domain>) => (domain?.email ? Str.extractEmailDomain(domain.email) : undefined);

const domainValidatedSelector = (domain: OnyxEntry<Domain>) => !!domain?.validated;

const domainIsLoadingMembersSelector = (domain: OnyxEntry<Domain>) => !!domain?.isLoadingMembers;

const domainSettingsPrimaryContactSelector = (domainSettings: OnyxEntry<DomainSettings>) => domainSettings?.settings?.technicalContactEmail;

const metaIdentitySelector = (samlMetadata: OnyxEntry<SamlMetadata>) => samlMetadata?.metaIdentity;

/**
 * Extracts a list of admin IDs (accountIDs) from the domain object.
 * It filters the domain properties for keys starting with the admin permissions prefix
 * and returns the values as an array of numbers.
 *
 * The same account can be listed under more than one permission key: the backend keys them by index, while an
 * optimistic grant keys them by accountID, so both entries point at that admin until the domain is refetched. Callers
 * identify an admin by accountID, so the duplicate is collapsed here.
 *
 * @param domain - The domain object from Onyx
 * @returns An array of admin account IDs
 */
function adminAccountIDsSelector(domain: OnyxEntry<Domain>): number[] {
    if (!domain) {
        return getEmptyArray<number>();
    }

    const accountIDs = Object.entries(domain).reduce<Set<number>>((acc, [key, value]) => {
        if (!key.startsWith(CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX) || value === undefined || value === null) {
            return acc;
        }

        acc.add(Number(value));

        return acc;
    }, new Set<number>());

    return accountIDs.size > 0 ? [...accountIDs] : getEmptyArray<number>();
}

const technicalContactSettingsSelector = (domainMemberSharedNVP: OnyxEntry<CardFeeds>) => {
    return {
        technicalContactEmail: domainMemberSharedNVP?.settings?.technicalContactEmail,
        useTechnicalContactBillingCard: domainMemberSharedNVP?.settings?.useTechnicalContactBillingCard,
    };
};

const domainEmailSelector = (domain: OnyxEntry<Domain>) => domain?.email;

/**
 * Extracts a list of member IDs (accountIDs) from the domain object.
 * It iterates through the security groups in the domain, extracts account IDs from the 'shared' property,
 * and returns a unique list of numbers.
 *
 * @param domain - The domain object from Onyx
 * @returns An array of unique member account IDs
 */
function memberAccountIDsSelector(domain: OnyxEntry<Domain>): number[] {
    if (!domain) {
        return getEmptyArray<number>();
    }

    const memberIDs = Object.entries(domain).reduce<number[]>((acc, entry) => {
        if (isSecurityGroupEntry(entry)) {
            const [, securityGroup] = entry;

            for (const [id, memberValue] of Object.entries(securityGroup.shared)) {
                if (memberValue === null || memberValue === undefined) {
                    continue;
                }
                const accountID = Number(id);
                if (!Number.isNaN(accountID)) {
                    acc.push(accountID);
                }
            }
        }
        return acc;
    }, []);

    const uniqueIDs = [...new Set(memberIDs)];

    return uniqueIDs.length > 0 ? uniqueIDs : getEmptyArray<number>();
}

/**
 * Type guard to check if a domain entry is a security group entry.
 */
function isSecurityGroupEntry(entry: [string, unknown]): entry is [SecurityGroupKey, DomainSecurityGroup] {
    const [key, value] = entry;
    return key.startsWith(CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX) && isObject(value) && 'shared' in value && isObject(value.shared);
}

/**
 * Creates a selector for a single security group for a specific account ID.
 * The returned function searches through a domain and returns a group where
 * the account ID is present in the 'shared' property.
 *
 * @param accountID - The account ID to filter by
 * @returns A function that takes a domain and returns the filtered key and security group data
 */
function selectSecurityGroupForAccount(accountID: number) {
    return (domain: OnyxEntry<Domain>): UserSecurityGroupData => {
        if (!domain) {
            return undefined;
        }

        const accountIDStr = String(accountID);

        for (const entry of Object.entries(domain)) {
            if (!isSecurityGroupEntry(entry)) {
                continue;
            }

            const [key, group] = entry;

            if (group.shared?.[accountIDStr] != null) {
                return {
                    key,
                    securityGroup: group,
                };
            }
        }

        return undefined;
    };
}

const memberPendingActionSelector = (pendingAction: OnyxEntry<DomainPendingActions>) => pendingAction?.member ?? {};

/**
 * Get the vacation delegate for a specific member in a domain.
 *
 * @param accountID - The account ID of the domain member.
 */
function vacationDelegateSelector(accountID: number): (domain: OnyxEntry<Domain>) => BaseVacationDelegate | undefined {
    return (domain: OnyxEntry<Domain>) => domain?.[`${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${accountID}`];
}

const adminPendingActionSelector = (pendingAction: OnyxEntry<DomainPendingActions>) => pendingAction?.admin ?? {};

const defaultSecurityGroupIDSelector = (domain: OnyxEntry<Domain>) => domain?.domain_defaultSecurityGroupID;

/**
 * Creates a selector that finds a single security group by its ID.
 */
function selectGroupByID(groupID?: string) {
    return (domain: OnyxEntry<Domain>): DomainSecurityGroup | undefined => domain?.[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`];
}

function groupsSelector(domain: OnyxEntry<Domain>): DomainSecurityGroupWithID[] {
    if (!domain) {
        return getEmptyArray<DomainSecurityGroupWithID>();
    }

    const entries: Array<[string, unknown]> = Object.entries(domain);
    return entries.filter(isSecurityGroupEntry).map(([key, value]) => ({
        id: key.replace(CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX, ''),
        details: value,
    }));
}

const accountLockSelector = (accountID: number) => (domain: OnyxEntry<Domain>) => domain?.[`${CONST.DOMAIN.PRIVATE_LOCKED_ACCOUNT_PREFIX}${accountID}`];

const unlockRequestedSelector = (accountID: number) => (domain: OnyxEntry<Domain>) => domain?.[`${CONST.DOMAIN.PRIVATE_UNLOCK_REQUESTED_PREFIX}${accountID}`];

function selectRestrictedPrimaryPolicyID(groupID?: string) {
    return (domain: OnyxEntry<Domain>): string | undefined => {
        const targetGroup = groupsSelector(domain)?.find((g) => g.id === groupID);
        if (!targetGroup?.details.enableRestrictedPrimaryPolicy || !targetGroup?.details.restrictedPrimaryPolicyID) {
            return undefined;
        }
        return targetGroup.details.restrictedPrimaryPolicyID;
    };
}

/**
 * Creates a selector that checks if a given account ID is an admin of the domain.
 * It checks whether the account ID appears as a value in any expensify_adminPermissions_* entry.
 *
 * @param accountID - The account ID to check admin status for
 * @returns A selector function that takes a domain and returns boolean
 */
function isAdminSelector(accountID: number | undefined) {
    return (domain: OnyxEntry<Domain>): boolean => {
        if (!domain || !accountID) {
            return false;
        }

        return Object.entries(domain).some(
            ([key, value]) => key.startsWith(CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX) && value !== undefined && value !== null && Number(value) === accountID,
        );
    };
}

/** Creates a selector that reports whether the given account has a pending adminship request on the domain. */
function hasPendingAdminshipRequestSelector(accountID: number | undefined) {
    return (domain: OnyxEntry<Domain>): boolean => !!accountID && !!domain?.domain_adminRequesters?.[accountID];
}

/** Picks just what deciding whether a user still belongs on a non-admin domain screen needs: the name proves the domain loaded, the flag says they became an admin */
function domainAccessSelector(accountID: number | undefined) {
    return (domain: OnyxEntry<Domain>) => ({domainName: domainNameSelector(domain), isAdmin: isAdminSelector(accountID)(domain)});
}

/**
 * Extracts the accountIDs of all pending domain adminship requesters from the domain object.
 */
function pendingAdminRequesterAccountIDsSelector(domain: OnyxEntry<Domain>): number[] {
    if (!domain?.domain_adminRequesters) {
        return getEmptyArray<number>();
    }

    const accountIDs = Object.entries(domain.domain_adminRequesters).reduce<number[]>((acc, [accountID, value]) => {
        if (!value) {
            return acc;
        }

        acc.push(Number(accountID));

        return acc;
    }, []);

    return accountIDs.length > 0 ? accountIDs : getEmptyArray<number>();
}

const adminshipRequesterPendingActionSelector = (pendingAction: OnyxEntry<DomainPendingActions>) => pendingAction?.adminshipRequester ?? {};

const accountMergeRequestPendingActionSelector = (pendingAction: OnyxEntry<DomainPendingActions>) => pendingAction?.accountMergeRequest ?? {};

const accountMergeRequestDenySuccessSelector = (pendingAction: OnyxEntry<DomainPendingActions>) => pendingAction?.accountMergeRequestDenySuccess ?? {};

const accountMergeRequestApproveSuccessSelector = (pendingAction: OnyxEntry<DomainPendingActions>) => pendingAction?.accountMergeRequestApproveSuccess ?? {};

/**
 * Narrows one domain's merge-requests-to-review entry to its reviewable request IDs, so a denial-error check re-renders only when a request appears or is resolved.
 */
const reviewableMergeRequestIDsSelector = (mergeRequestsToReview: OnyxEntry<DomainAccountMergeRequestsToReview>): string[] => Object.keys(mergeRequestsToReview ?? {});

/**
 * Narrows the merge-requests-to-review collection to each domain's reviewable request IDs, so an error check only re-renders when a request
 * appears or is resolved rather than when any field on a reviewed request changes.
 */
const reviewableMergeRequestIDsByDomainSelector = (mergeRequestsToReviewByDomain: OnyxCollection<DomainAccountMergeRequestsToReview>): Record<string, string[]> => {
    const result: Record<string, string[]> = {};
    for (const [key, mergeRequestsToReview] of Object.entries(mergeRequestsToReviewByDomain ?? {})) {
        const requestIDs = Object.keys(mergeRequestsToReview ?? {});
        if (requestIDs.length === 0) {
            continue;
        }
        result[key] = requestIDs;
    }
    return result;
};

/**
 * Narrows the pending-actions collection to each domain's account-merge-request pending actions, so the "For you" row only re-renders when a
 * denial's pending action changes rather than on any pending change (a member move, a 2FA toggle, a settings edit) on any domain.
 */
const accountMergeRequestPendingActionsByDomainSelector = (pendingActionsByDomain: OnyxCollection<DomainPendingActions>): Record<string, DomainPendingActions['accountMergeRequest']> => {
    const result: Record<string, DomainPendingActions['accountMergeRequest']> = {};
    for (const [key, pendingActions] of Object.entries(pendingActionsByDomain ?? {})) {
        if (!pendingActions?.accountMergeRequest) {
            continue;
        }
        result[key] = pendingActions.accountMergeRequest;
    }
    return result;
};

type PendingDomainAdminRequests = {
    /** Total pending domain adminship requests across every domain the current user administers */
    count: number;
    /** accountIDs of the domains that contributed at least one pending request, for navigation */
    domainAccountIDs: number[];
};

const EMPTY_PENDING_DOMAIN_ADMIN_REQUESTS: PendingDomainAdminRequests = {count: 0, domainAccountIDs: []};

/**
 * Counts pending domain adminship requests visible to the current user.
 * A domain only contributes to the count when the current user administers it — requesters get their own
 * entry in `domain_adminRequesters` too (see the "Request sent" state), so without this gate a requester
 * would see a review prompt for a domain they don't administer. Requesters whose decline is still pending
 * (their `adminshipRequester` action is `DELETE`, see `declineDomainAdminshipRequest`) are excluded, matching
 * `hasPendingDomainAdminRequestsToReview` so the home task and the Domains badge stay in sync offline.
 */
function getPendingDomainAdminRequests(
    domains: OnyxCollection<Domain>,
    allDomainPendingActions: OnyxCollection<DomainPendingActions>,
    currentUserAccountID: number | undefined,
): PendingDomainAdminRequests {
    if (!domains || !currentUserAccountID) {
        return EMPTY_PENDING_DOMAIN_ADMIN_REQUESTS;
    }

    let count = 0;
    const domainAccountIDs: number[] = [];

    for (const domain of Object.values(domains)) {
        if (!domain || !isAdminSelector(currentUserAccountID)(domain)) {
            continue;
        }

        const requesterPendingActions = adminshipRequesterPendingActionSelector(allDomainPendingActions?.[`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domain.accountID}`]);
        const requesterAccountIDs = pendingAdminRequesterAccountIDsSelector(domain).filter(
            (accountID) => accountID !== currentUserAccountID && requesterPendingActions[accountID]?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        );
        if (requesterAccountIDs.length === 0) {
            continue;
        }

        count += requesterAccountIDs.length;
        domainAccountIDs.push(domain.accountID);
    }

    return count > 0 ? {count, domainAccountIDs} : EMPTY_PENDING_DOMAIN_ADMIN_REQUESTS;
}

type PendingAccountMergeApprovals = {
    /** Total pending account merge requests the current user can approve across every domain they administer */
    count: number;
    /** accountIDs of the domains that contributed at least one pending request, for navigation and GBR indicators */
    domainAccountIDs: number[];
};

const EMPTY_PENDING_ACCOUNT_MERGE_APPROVALS: PendingAccountMergeApprovals = {count: 0, domainAccountIDs: []};

/**
 * Counts the merge requests the current user can review (approve or deny) from the collection the backend hydrates, and collects their
 * distinct target domains. A denial in flight is excluded via its pending action, which lives on the pending-actions collection because
 * the OpenDomainPage response replaces the review collection.
 */
function getPendingAccountMergeApprovals(
    reviewableMergeRequestsByDomain: OnyxCollection<DomainAccountMergeRequestsToReview>,
    pendingActionsByDomain?: Record<string, DomainPendingActions['accountMergeRequest']>,
): PendingAccountMergeApprovals {
    if (!reviewableMergeRequestsByDomain) {
        return EMPTY_PENDING_ACCOUNT_MERGE_APPROVALS;
    }

    let count = 0;
    const domainAccountIDs = new Set<number>();
    for (const [key, domainRequests] of Object.entries(reviewableMergeRequestsByDomain)) {
        if (!domainRequests) {
            continue;
        }

        const domainAccountID = key.replace(ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW, '');
        const pendingActions = pendingActionsByDomain?.[`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`] ?? {};

        // Skip a request whose denial is in flight (DELETE pending action), so Home drops its task as soon as the admin denies it.
        const domainCount = Object.values(domainRequests).filter(
            (request) => !!request?.requestID && pendingActions[request.requestID]?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        ).length;
        if (domainCount === 0) {
            continue;
        }

        count += domainCount;
        domainAccountIDs.add(Number(domainAccountID));
    }

    return count > 0 ? {count, domainAccountIDs: [...domainAccountIDs]} : EMPTY_PENDING_ACCOUNT_MERGE_APPROVALS;
}

/** Creates a selector that extracts the pending action for a security group's setting */
function domainSecurityGroupSettingPendingActionSelector(settingName: keyof DomainSecurityGroupPendingActions, groupID?: string) {
    return (domainPendingActions: OnyxEntry<DomainPendingActions>) => {
        return domainPendingActions?.[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`]?.[settingName];
    };
}

/** Creates a selector that extracts the errors for a security group's setting */
function domainSecurityGroupSettingErrorsSelector(settingName: keyof DomainSecurityGroupErrors, groupID?: string) {
    return (domainErrors: OnyxEntry<DomainErrors>) => {
        return domainErrors?.[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`]?.[settingName];
    };
}

/** Creates a selector that returns true if a security group has any pending delete action. */
function isSecurityGroupPendingDeleteSelector(groupID?: string) {
    return (domainPendingActions: OnyxEntry<DomainPendingActions>): boolean => {
        const groupPendingActions = domainPendingActions?.[`${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`];
        return Object.values(groupPendingActions ?? {}).some((action) => action === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    };
}

/** Finds the current user's own pending domain-account-merge request within the collection, so subscribers only re-render when their own request changes. */
const pendingMergeRequestByRequesterSelector = (requesterAccountID: number) => (pendingMergeRequests: OnyxCollection<DomainAccountMergeRequest>) =>
    Object.values(pendingMergeRequests ?? {}).find((requested) => requested?.requesterAccountID === requesterAccountID);

export {
    pendingMergeRequestByRequesterSelector,
    domainMemberSettingsSelector,
    selectRestrictedPrimaryPolicyID,
    domainSettingsPrimaryContactSelector,
    domainSamlSettingsStateSelector,
    domainNameSelector,
    domainValidatedSelector,
    domainIsLoadingMembersSelector,
    metaIdentitySelector,
    adminAccountIDsSelector,
    memberAccountIDsSelector,
    domainEmailSelector,
    adminPendingActionSelector,
    technicalContactSettingsSelector,
    defaultSecurityGroupIDSelector,
    selectSecurityGroupForAccount,
    memberPendingActionSelector,
    isSecurityGroupEntry,
    groupsSelector,
    vacationDelegateSelector,
    accountLockSelector,
    unlockRequestedSelector,
    isAdminSelector,
    domainAccessSelector,
    hasPendingAdminshipRequestSelector,
    pendingAdminRequesterAccountIDsSelector,
    adminshipRequesterPendingActionSelector,
    accountMergeRequestPendingActionSelector,
    accountMergeRequestApproveSuccessSelector,
    accountMergeRequestDenySuccessSelector,
    reviewableMergeRequestIDsSelector,
    reviewableMergeRequestIDsByDomainSelector,
    accountMergeRequestPendingActionsByDomainSelector,
    getPendingDomainAdminRequests,
    getPendingAccountMergeApprovals,
    selectGroupByID,
    domainSecurityGroupSettingPendingActionSelector,
    domainSecurityGroupSettingErrorsSelector,
    isSecurityGroupPendingDeleteSelector,
};

export {type DomainSecurityGroupWithID};
