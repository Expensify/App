/**
 * Helpers for the "Who can book travel?" step of enabling travel: restoring, locking and saving the member choice.
 */
import CONST from '@src/CONST';
import type {TravelProvisioning} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import type {TravelMembersSelection} from './actions/Travel';

type TravelMemberCandidate = {
    accountID: number;
    email: string;

    /** Whether the accountID is real, rather than a placeholder because the member's personal details haven't loaded */
    hasKnownAccountID: boolean;
};

/** The member choice saved for this workspace, ignoring one made while enabling travel on another workspace. */
function getSavedTravelMembersSelection(travelProvisioning: OnyxEntry<TravelProvisioning>, policyID: string): Partial<TravelMembersSelection> {
    if (travelProvisioning?.travelMembersPolicyID !== policyID) {
        return {};
    }
    return {
        shouldEnableAllTravelMembers: travelProvisioning.shouldEnableAllTravelMembers,
        travelMemberAccountIDs: travelProvisioning.travelMemberAccountIDs,
    };
}

/**
 * The member choice to send when accepting the travel terms. It is only sent when this session asked for it on this
 * workspace, so a choice left by an abandoned session or made for another workspace isn't sent.
 */
function getTravelMembersSelectionToSend(travelProvisioning: OnyxEntry<TravelProvisioning>, policyID: string): TravelMembersSelection | undefined {
    if (
        !travelProvisioning?.enabledSteps?.includes(CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TRAVEL_MEMBERS) ||
        travelProvisioning.travelMembersPolicyID !== policyID ||
        travelProvisioning.shouldEnableAllTravelMembers === undefined
    ) {
        return undefined;
    }
    return {
        shouldEnableAllTravelMembers: !!travelProvisioning.shouldEnableAllTravelMembers,
        travelMemberAccountIDs: travelProvisioning.travelMemberAccountIDs ?? [],
    };
}

/** Whether the member always keeps travel: the admin enabling it and the workspace owner, which the server also keeps on. */
function isAlwaysTravelMember(member: TravelMemberCandidate, currentUserLogin: string | undefined, policyOwnerLogin: string | undefined): boolean {
    return member.email === currentUserLogin || member.email === policyOwnerLogin;
}

/**
 * Whether a member's choice can't be changed: everyone is chosen, they always keep travel, or their accountID hasn't
 * loaded and the server would not match it.
 */
function isTravelMemberChoiceLocked(
    member: TravelMemberCandidate,
    shouldEnableAllTravelMembers: boolean,
    currentUserLogin: string | undefined,
    policyOwnerLogin: string | undefined,
): boolean {
    return shouldEnableAllTravelMembers || isAlwaysTravelMember(member, currentUserLogin, policyOwnerLogin) || !member.hasKnownAccountID;
}

/** The chosen accountIDs to save, leaving out members whose accountID is a placeholder. Choosing everyone sends none. */
function getTravelMemberAccountIDsToSave(members: TravelMemberCandidate[], selectedAccountIDs: number[], shouldEnableAllTravelMembers: boolean): number[] {
    if (shouldEnableAllTravelMembers) {
        return [];
    }
    const realAccountIDs = new Set(members.filter((member) => member.hasKnownAccountID).map((member) => member.accountID));
    return selectedAccountIDs.filter((accountID) => realAccountIDs.has(accountID));
}

export {getSavedTravelMembersSelection, getTravelMembersSelectionToSend, isAlwaysTravelMember, isTravelMemberChoiceLocked, getTravelMemberAccountIDsToSave};
export type {TravelMemberCandidate};
