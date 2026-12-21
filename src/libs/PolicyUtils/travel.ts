/**
 * Travel provisioning, accepted terms, and which travel step to show.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */
import CONST from '@src/CONST';
import type {Policy, PolicyEmployee, TravelSettings} from '@src/types/onyx';
import type {WorkspaceTravelSettings} from '@src/types/onyx/TravelSettings';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {getAdminsPrivateEmailDomains} from './domains';
import {canRoleAssignElevatedRoles, getPolicyRole, isPolicyAdmin} from './permissions';
import {getActivePolicies} from './policy';
import {isControlPolicy, isPaidGroupPolicy} from './policyType';

type TravelStep = ValueOf<typeof CONST.TRAVEL.STEPS>;

/** Whether a workspace has been provisioned with a Spotnana entity. */
function isWorkspaceProvisionedForTravel(travelSettings?: WorkspaceTravelSettings): boolean {
    return !!(travelSettings?.spotnanaCompanyID ?? travelSettings?.associatedTravelDomainAccountID);
}

/** Whether a workspace is provisioned for travel, falling back to the policy summary flag when its travel settings aren't loaded. */
function isPolicyProvisionedForTravel(policy: OnyxEntry<Policy>): boolean {
    return policy?.isTravelProvisioned === true || isWorkspaceProvisionedForTravel(policy?.travelSettings);
}

/** Whether travel is enabled on a workspace, meaning it can be used to book a trip. */
function hasAcceptedTravelTerms(policy: OnyxEntry<Policy>, accountTravelSettings: TravelSettings | undefined): boolean {
    return !!(policy?.travelSettings?.hasAcceptedTerms ?? (accountTravelSettings?.hasAcceptedTerms && isPolicyProvisionedForTravel(policy)));
}

/**
 * Whether an admin turned travel off for a member of a workspace. Only false is ever stored, so a member without a value
 * can book travel.
 */
function isMemberTravelAccessTurnedOff(policy: OnyxEntry<Policy>, login: string | undefined): boolean {
    return !!login && policy?.employeeList?.[login]?.canUseTravel === false;
}

/** Whether a member can book trips with a workspace, which is every member an admin didn't turn travel off for. */
function canMemberUseTravel(policy: OnyxEntry<Policy>, login: string | undefined): boolean {
    return !isMemberTravelAccessTurnedOff(policy, login);
}

/**
 * Whether the current user can change a member's travel access. Workspace admins can change anyone's, and travel admins
 * can change everyone's except the workspace owner's and those of members who can assign elevated roles, such as workspace
 * and integration admins, matching Auth. A member still being added has
 * an optimistic accountID the server doesn't know yet.
 */
function canChangeMemberTravelAccess(policy: OnyxEntry<Policy>, employee: PolicyEmployee | undefined, isTravelMemberAccessBetaEnabled: boolean): boolean {
    if (!isTravelMemberAccessBetaEnabled || !isWorkspaceProvisionedForTravel(policy?.travelSettings) || !employee || employee.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        return false;
    }
    if (isPolicyAdmin(policy)) {
        return true;
    }

    // The owner is recognized by the entry's email, since callers pass the employee rather than their login
    return (
        getPolicyRole(policy) === CONST.POLICY.ROLE.TRAVEL_ADMIN &&
        isControlPolicy(policy) &&
        !!employee.email &&
        employee.email !== policy?.owner &&
        !canRoleAssignElevatedRoles(employee.role)
    );
}

function isNonUSDPolicy(policy: OnyxEntry<Policy>): boolean {
    return !!policy?.outputCurrency && policy.outputCurrency !== CONST.CURRENCY.USD;
}

/**
 * Determines which travel step should be shown based on policy state
 */
function getTravelStep(
    policy: OnyxEntry<Policy>,
    travelSettings: TravelSettings | undefined,
    isTravelVerifiedBetaEnabled: boolean,
    policies: OnyxCollection<Policy>,
    currentUserLogin: string | undefined,
): TravelStep {
    const adminDomains = getAdminsPrivateEmailDomains(policy);
    const activePolicies = getActivePolicies(policies, currentUserLogin);
    const groupPaidPolicies = activePolicies.filter(isPaidGroupPolicy);

    if (adminDomains.length === 0 || groupPaidPolicies.length < 1 || !isPaidGroupPolicy(policy)) {
        return CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL;
    }
    if (policy?.travelSettings?.hasAcceptedTerms) {
        return CONST.TRAVEL.STEPS.BOOK_OR_MANAGE_YOUR_TRIP;
    }
    if (!isTravelVerifiedBetaEnabled && travelSettings?.lastTravelSignupRequestTime) {
        return CONST.TRAVEL.STEPS.REVIEWING_REQUEST;
    }
    return CONST.TRAVEL.STEPS.GET_STARTED_TRAVEL;
}

export {
    isWorkspaceProvisionedForTravel,
    isPolicyProvisionedForTravel,
    hasAcceptedTravelTerms,
    canMemberUseTravel,
    canChangeMemberTravelAccess,
    isMemberTravelAccessTurnedOff,
    isNonUSDPolicy,
    getTravelStep,
};
