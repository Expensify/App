import {getLoginByAccountID} from '@libs/PersonalDetailsUtils';
import {isPolicyMember} from '@libs/PolicyUtils';
import {getSortedReportActions} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type {PersonalDetailsList, Policy, ReportActions} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {personalDetailsLoginSelector} from './PersonalDetails';

function getCurrentCycleApproverAccountIDs(reportActions: OnyxEntry<ReportActions>, shouldIncludeSubmitter: boolean): number[] | undefined {
    if (!reportActions) {
        return undefined;
    }

    const sortedActions = getSortedReportActions(Object.values(reportActions), true);

    // Walk reverse chronologically. A SUBMITTED action marks the start of the current
    // approval cycle — any FORWARDED actions older than that are stale (from a prior
    // submit, approve, reject, then resubmit cycle) and must be ignored. Collect every forward
    // in the cycle, newest first, so ineligible approvers can be skipped. The submitter is last
    // when they count as an approver.
    const approverAccountIDs: number[] = [];
    for (const action of sortedActions) {
        const isSubmitAction = action.actionName === CONST.REPORT.ACTIONS.TYPE.SUBMITTED;
        if (isSubmitAction && !shouldIncludeSubmitter) {
            break;
        }
        if ((isSubmitAction || action.actionName === CONST.REPORT.ACTIONS.TYPE.FORWARDED) && action.actorAccountID && !approverAccountIDs.includes(action.actorAccountID)) {
            approverAccountIDs.push(action.actorAccountID);
        }
        if (isSubmitAction) {
            break;
        }
    }

    return approverAccountIDs;
}

function currentCycleForwardedActorAccountIDsSelector(reportActions: OnyxEntry<ReportActions>): number[] | undefined {
    return getCurrentCycleApproverAccountIDs(reportActions, false);
}

/** A bill's owner submits it, so Auth also accepts the owner as the last approver of a bill, as Classic does. */
function currentCycleBillApproverAccountIDsSelector(reportActions: OnyxEntry<ReportActions>): number[] | undefined {
    return getCurrentCycleApproverAccountIDs(reportActions, true);
}

function submitterAndLastForwardedActorEmailSelector(
    rejectToStartAccountID: number | undefined,
    forwardedActorAccountIDs: number[] | undefined,
    currentUserAccountID: number | undefined,
    policy: OnyxEntry<Policy>,
) {
    return (personalDetailsList: OnyxEntry<PersonalDetailsList>) => ({
        submitterEmail: personalDetailsLoginSelector(rejectToStartAccountID)(personalDetailsList),
        // Skip the current user, the account at the start (the submitter, or the vendor of a bill), approvers no longer in the policy, and approvers
        // whose removal is optimistically pending (offline or in-flight), so a queued reject can't still target them.
        // isPolicyMember fails closed when employeeList isn't loaded, matching Auth's server-side strictness.
        // The pending-delete check is inlined (rather than calling isPolicyMemberWithoutPendingDelete) so the
        // owner-not-in-employeeList case still counts as a member — that helper only inspects employeeList.
        lastForwardedActorEmail: forwardedActorAccountIDs
            ?.filter((accountID) => accountID !== currentUserAccountID && accountID !== rejectToStartAccountID)
            .map((accountID) => getLoginByAccountID(accountID, personalDetailsList))
            .find((login) => {
                if (!isPolicyMember(policy, login)) {
                    return false;
                }
                const employee = login ? policy?.employeeList?.[login] : undefined;
                return !employee || employee.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            }),
    });
}

export {currentCycleBillApproverAccountIDsSelector, currentCycleForwardedActorAccountIDsSelector, submitterAndLastForwardedActorEmailSelector};
