import {useActivePolicyContext} from '@components/ActivePolicyProvider';
import {useSession} from '@components/OnyxListItemProvider';

import isTeachersUnitePolicyID from '@libs/isTeachersUnitePolicyID';
import {canCreateExpensesOnPolicy, canSubmitPerDiemExpenseFromWorkspace, isGroupPolicy, isPolicyMemberWithoutPendingDelete, isTimeTrackingEnabled} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';
import useOnyxState from './useOnyxState';

// TODO: temporary util - if we don't have employeeList object we don't check for the pending delete
function checkForUserPendingDelete(login: string, policy: OnyxEntry<Policy>) {
    if (isEmptyObject(policy?.employeeList)) {
        return true;
    }
    return isPolicyMemberWithoutPendingDelete(login, policy);
}

function isPolicyValidForMovingExpenses(policy: OnyxEntry<Policy>, login: string, isPerDiemRequest?: boolean, isTimeRequest?: boolean) {
    return (
        checkForUserPendingDelete(login, policy) &&
        canCreateExpensesOnPolicy(policy, login) &&
        isGroupPolicy(policy) &&
        policy?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
        // Teachers Unite doesn't support reimbursement, so it can never be a destination for moving/reporting an expense.
        !isTeachersUnitePolicyID(policy?.id) &&
        (!isPerDiemRequest || canSubmitPerDiemExpenseFromWorkspace(policy)) &&
        (!isTimeRequest || isTimeTrackingEnabled(policy))
    );
}

type PolicyQualificationResult = {
    singlePolicyID: string | undefined;
    isMemberOfMoreThanOnePolicy: boolean;
    validExpensePolicyID: string | undefined;
};

/**
 * Selector that computes which policies qualify for moving expenses.
 * Returns only IDs and flags — stable output that prevents re-renders when unrelated policies change.
 */
function getPolicyQualificationResult(
    policies: OnyxCollection<Policy>,
    login: string,
    isPerDiemRequest?: boolean,
    isTimeRequest?: boolean,
    expensePolicyID?: string,
): PolicyQualificationResult {
    if (!policies) {
        return {singlePolicyID: undefined, isMemberOfMoreThanOnePolicy: false, validExpensePolicyID: undefined};
    }

    let singlePolicyID: string | undefined;
    let isMemberOfMoreThanOnePolicy = false;
    for (const policy of Object.values(policies)) {
        if (!isPolicyValidForMovingExpenses(policy, login, isPerDiemRequest, isTimeRequest)) {
            continue;
        }
        if (!singlePolicyID) {
            singlePolicyID = policy?.id;
        } else {
            isMemberOfMoreThanOnePolicy = true;
            break;
        }
    }

    let validExpensePolicyID: string | undefined;
    if (expensePolicyID) {
        const expensePolicy = policies[`${ONYXKEYS.COLLECTION.POLICY}${expensePolicyID}`];
        if (expensePolicy && isPolicyValidForMovingExpenses(expensePolicy, login, isPerDiemRequest, isTimeRequest)) {
            validExpensePolicyID = expensePolicyID;
        }
    }

    return {singlePolicyID, isMemberOfMoreThanOnePolicy, validExpensePolicyID};
}

type PolicyForMovingExpenses = {
    policyForMovingExpensesID: string | undefined;
    policyForMovingExpenses: OnyxEntry<Policy>;
    shouldSelectPolicy: boolean;
    shouldNavigateToUpgradePath: boolean;
};

function usePolicyForMovingExpenses(
    isPerDiemRequest?: boolean,
    isTimeRequest?: boolean,
    expensePolicyID?: string,
    isUnreportedManagedCardTransaction?: boolean,
    shouldResolve = true,
): PolicyForMovingExpenses {
    const {activePolicyID, activePolicy} = useActivePolicyContext();

    const session = useSession();
    const login = session?.email ?? '';

    // Contextual selector — captures login/flags from closure.
    // Returns only IDs + flags (stable output) to prevent re-renders when unrelated policies change.
    const qualificationResult = useOnyxState((state) => {
        if (!shouldResolve) {
            return undefined;
        }
        return getPolicyQualificationResult(state[ONYXKEYS.COLLECTION.POLICY], login, isPerDiemRequest, isTimeRequest, expensePolicyID);
    });

    const {singlePolicyID, isMemberOfMoreThanOnePolicy, validExpensePolicyID} = qualificationResult ?? {};

    // Per-key lookup for the resolved policy (only fires when that specific policy changes)
    const resolvedPolicyID = validExpensePolicyID ?? singlePolicyID;
    const [resolvedPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${resolvedPolicyID}`);

    if (!shouldResolve) {
        return {policyForMovingExpensesID: undefined, policyForMovingExpenses: undefined, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false};
    }

    // If this is an employee's card transaction that we manage, then we should report it to their default policy
    // which we don't know. Sending an empty `policyID` instructs the backend to auto-select the preferred policy.
    // This never depends on a locally resolved policy, so it has to be answered before the upgrade path below.
    if (isUnreportedManagedCardTransaction) {
        return {policyForMovingExpensesID: undefined, policyForMovingExpenses: undefined, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false};
    }

    if (!resolvedPolicyID) {
        if (isPolicyValidForMovingExpenses(activePolicy, login, isPerDiemRequest, isTimeRequest)) {
            return {policyForMovingExpensesID: activePolicyID, policyForMovingExpenses: activePolicy, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false};
        }

        return {policyForMovingExpensesID: undefined, policyForMovingExpenses: undefined, shouldSelectPolicy: false, shouldNavigateToUpgradePath: true};
    }

    // If an expense policy ID is provided and valid, prefer it over the active policy
    if (validExpensePolicyID) {
        return {policyForMovingExpensesID: validExpensePolicyID, policyForMovingExpenses: resolvedPolicy, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false};
    }

    if (isPolicyValidForMovingExpenses(activePolicy, login, isPerDiemRequest, isTimeRequest)) {
        return {policyForMovingExpensesID: activePolicyID, policyForMovingExpenses: activePolicy, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false};
    }

    if (singlePolicyID && !isMemberOfMoreThanOnePolicy) {
        return {policyForMovingExpensesID: singlePolicyID, policyForMovingExpenses: resolvedPolicy, shouldSelectPolicy: false, shouldNavigateToUpgradePath: false};
    }

    if (isMemberOfMoreThanOnePolicy) {
        return {policyForMovingExpensesID: undefined, policyForMovingExpenses: undefined, shouldSelectPolicy: true, shouldNavigateToUpgradePath: false};
    }

    return {policyForMovingExpensesID: undefined, policyForMovingExpenses: undefined, shouldSelectPolicy: false, shouldNavigateToUpgradePath: true};
}

export default usePolicyForMovingExpenses;
