import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import * as API from '@libs/API';
import type {SetVacationDelegateParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import * as ErrorUtils from '@libs/ErrorUtils';
import {getPersonalDetailsOnyxDataForOptimisticUsers} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getMemberAccountIDsForWorkspace} from '@libs/PolicyUtils';
import {getAllReportActions} from '@libs/ReportActionsUtils';
import {getPolicyExpenseChat} from '@libs/ReportUtils';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, ReportActions, VacationDelegate} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {CurrentUser} from './Policy/Policy';

import {addMembersToWorkspace} from './Policy/Member';
import {resolveVacationDelegateDeletionConflicts} from './RequestConflictUtils';

type SetVacationDelegateOptions = {
    creator: string;
    delegate: string;

    /** UTC datetime (yyyy-MM-dd HH:mm:ss) when the backend should clear the delegate. No value means it never clears. */
    clearAfter?: string;
    currentDelegate?: string;
    currentClearAfter?: string;
    shouldOverridePolicyDiffWarning?: boolean;
};

function setVacationDelegate({creator, delegate, clearAfter, currentDelegate, currentClearAfter, shouldOverridePolicyDiffWarning = false}: SetVacationDelegateOptions) {
    // Without the override, the response can carry a policy diff that leads to the missing workspaces step, so the pick is parked in
    // pendingDelegate. The backend sets the whole NVP once it saves the delegate, which replaces the parked pick with the saved one.
    const pickedDelegate = {creator, delegate, clearAfter: clearAfter ?? null};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
            value: {
                ...(shouldOverridePolicyDiffWarning
                    ? {...pickedDelegate, pendingDelegate: null, pendingClearAfter: null}
                    : {pendingDelegate: delegate, pendingClearAfter: clearAfter ?? null}),
                errors: null,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                previousDelegate: currentDelegate ?? null,
                previousClearAfter: currentClearAfter ?? null,
                policyDiff: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
            value: {
                errors: null,
                pendingAction: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
            value: {
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('statusPage.vacationDelegateError'),
                pendingAction: null,
            },
        },
    ];

    const parameters: SetVacationDelegateParams = {
        creator,
        vacationDelegateEmail: delegate,
        clearAfter,
        overridePolicyDiffWarning: shouldOverridePolicyDiffWarning,
        returnPolicyDiffAsOnyxData: true,
    };

    API.write(WRITE_COMMANDS.SET_VACATION_DELEGATE, parameters, {optimisticData, successData, failureData});
}

function deleteVacationDelegate(vacationDelegate?: VacationDelegate) {
    if (isEmptyObject(vacationDelegate)) {
        return;
    }

    const {creator, delegate, clearAfter} = vacationDelegate;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
            value: {
                creator: null,
                delegate: null,
                clearAfter: null,
                errors: null,
                previousDelegate: vacationDelegate?.delegate,
                previousClearAfter: clearAfter ?? null,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                policyDiff: null,
                pendingDelegate: null,
                pendingClearAfter: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
            value: {
                errors: null,
                pendingAction: null,
                previousDelegate: null,
                previousClearAfter: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
            value: {
                creator,
                delegate,
                clearAfter,
                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('statusPage.vacationDelegateError'),
                pendingAction: null,
            },
        },
    ];

    API.write(
        WRITE_COMMANDS.DELETE_VACATION_DELEGATE,
        null,
        {optimisticData, successData, failureData},
        {
            checkAndFixConflictingRequest: (persistedRequests) => resolveVacationDelegateDeletionConflicts(persistedRequests),
        },
    );
}

function clearVacationDelegateError(previousDelegate?: string, previousClearAfter?: string) {
    Onyx.merge(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {
        errors: null,
        pendingAction: null,
        delegate: previousDelegate ?? null,
        clearAfter: previousClearAfter ?? null,
        previousDelegate: null,
        previousClearAfter: null,
        policyDiff: null,
        pendingDelegate: null,
        pendingClearAfter: null,
    });
}

type InviteVacationDelegateToWorkspacesOptions = {
    /** Login of the delegate to invite */
    delegate: string;

    /** Workspaces to invite the delegate into. These have to be loaded, since an unavailable workspace cannot be invited into. */
    policies: Policy[];

    /** The current user, on whose behalf the invitations are sent */
    inviter: CurrentUser;

    personalDetailsByLogins: PersonalDetailsByLogin;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
};

/**
 * Adds a vacation delegate as a member of every given workspace, one invitation per workspace. Workspaces the
 * current user does not administer are untouched here and are left for the backend to email their admins about.
 */
function inviteVacationDelegateToWorkspaces({delegate, policies, inviter, personalDetailsByLogins, translate, formatPhoneNumber}: InviteVacationDelegateToWorkspacesOptions) {
    // The delegate may have been picked from the selector without existing in personal details yet, so fall back to an optimistic accountID.
    const knownDelegateAccountID = personalDetailsByLogins[delegate]?.accountID;
    const delegateAccountID = knownDelegateAccountID ?? generateAccountID(delegate);
    const invitedEmailsToAccountIDs = {[delegate]: delegateAccountID};
    const isNewDelegate = knownDelegateAccountID === undefined;
    const personalDetailsOnyxData = getPersonalDetailsOnyxDataForOptimisticUsers(
        isNewDelegate ? [addSMSDomainIfPhoneNumber(delegate)] : [],
        isNewDelegate ? [delegateAccountID] : [],
        formatPhoneNumber,
    );

    const policyExpenseChatReportActions: Record<string, ReportActions> = {};
    for (const policy of policies) {
        const existingChatReportID = getPolicyExpenseChat(delegateAccountID, policy.id)?.reportID;
        if (!existingChatReportID) {
            continue;
        }
        policyExpenseChatReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${existingChatReportID}`] = getAllReportActions(existingChatReportID);
    }

    for (const [index, policy] of policies.entries()) {
        const isLastInvite = index === policies.length - 1;
        addMembersToWorkspace(
            invitedEmailsToAccountIDs,
            // Writes resolve in queue order, so only the last invitation may clean the optimistic delegate up from under the ones still in flight.
            isLastInvite ? personalDetailsOnyxData : {optimisticData: personalDetailsOnyxData.optimisticData},
            `${translate('workspace.common.invitedYouToWorkspace', inviter.displayName ?? '', policy.name)}\n\n${translate('workspace.common.welcomeNote')}`,
            policy,
            Object.values(getMemberAccountIDsForWorkspace(policy.employeeList, personalDetailsByLogins, false, false)),
            CONST.POLICY.ROLE.USER,
            inviter,
            policyExpenseChatReportActions,
        );
    }
}

export {setVacationDelegate, deleteVacationDelegate, clearVacationDelegateError, inviteVacationDelegateToWorkspaces};
