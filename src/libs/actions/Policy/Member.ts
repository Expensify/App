import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import {getImportFailedFinalModal} from '@libs/actions/ImportSpreadsheet';
import * as API from '@libs/API';
import type {
    AddMembersToWorkspaceParams,
    CheckBulkTransferPolicyBillingOwnerParams,
    DeleteMembersFromWorkspaceParams,
    OpenPolicyMemberProfilePageParams,
    OpenWorkspaceMembersPageParams,
    QueueBulkExportPolicyMembersParams,
    QueueBulkTransferPolicyBillingOwnerParams,
    RequestWorkspaceOwnerChangeParams,
    UpdatePolicyMemberDisplayNameParams,
    UpdateWorkspaceMembersRoleParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ApiUtils from '@libs/ApiUtils';
import {getMemberCategoryVisibilityPatches} from '@libs/CategoryUtils';
import type {CategoryVisibleToPatches} from '@libs/CategoryUtils';
import DateUtils from '@libs/DateUtils';
import * as ErrorUtils from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import Log from '@libs/Log';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {rand64} from '@libs/NumberUtils';
import Parser from '@libs/Parser';
import {buildPersonalDetailsUpdate} from '@libs/PersonalDetailsUtils';
import type {PersonalDetailsOnyxUpdate} from '@libs/PersonalDetailsUtils';
import * as PhoneNumber from '@libs/PhoneNumber';
import {canRoleCreateExpenses, getDefaultApprover, getOwnerChangePayerSuccessData, hasDynamicExternalWorkflow, isControlPolicy, isPolicyAdmin, isSubmitPolicy} from '@libs/PolicyUtils';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import * as ReportUtils from '@libs/ReportUtils';
import {getApprovalWorkflowRulesForPolicy} from '@libs/RuleUtils';
import {buildApproverChainFromRules, getApproverChainKey, getApproversFromImportedApprovers} from '@libs/WorkflowUtils';

import {markExportInitiatedLocally} from '@userActions/Export';
import * as FormActions from '@userActions/FormActions';
import type {DisplayNamePersonalDetails} from '@userActions/PersonalDetails';
import {buildOptimisticDisplayNameDetails} from '@userActions/PersonalDetails';
import {getOnboardingTaskCompletionOnSuccessData} from '@userActions/Task';
import {importApprovalWorkflowRules} from '@userActions/Workflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    ImportedSpreadsheetMemberData,
    InvitedEmailsToAccountIDs,
    Policy,
    PolicyCategories,
    PolicyCategory,
    PolicyEmployee,
    PolicyEmployeeList,
    PolicyOwnershipChangeChecks,
    Report,
    ReportAction,
    ReportActions,
    Rule,
} from '@src/types/onyx';
import type {ImportFinalModal} from '@src/types/onyx/ImportedSpreadsheet';
import type {ImportedSpreadsheetApprover} from '@src/types/onyx/ImportedSpreadsheetMemberData';
import type {JoinWorkspaceResolution} from '@src/types/onyx/OriginalMessage';
import type {ApprovalRule} from '@src/types/onyx/Policy';
import type {NotificationPreference, Participant} from '@src/types/onyx/Report';
import type {AnyOnyxUpdate, OnyxData} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxCollectionInputValue, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import type {CurrentUser} from './Policy';

import {createPolicyExpenseChats} from './Policy';

type WorkspaceMembersRoleData = {
    email: string;
    role: ValueOf<typeof CONST.POLICY.ROLE>;
};

type AddMembersToWorkspaceOptions = {
    /** Who the invited members submit to, instead of the workspace's default approver */
    approverEmail?: string;

    /** The notification preference of the invited members' workspace chats */
    policyExpenseChatNotificationPreference?: NotificationPreference;

    /** Whether the invited members work from the office, for commuter exclusions */
    hasOfficeWorkArrangement?: boolean;

    /** The workspace's categories, so the invited members' category visibility is right until the backend sends visibleTo */
    policyCategories?: OnyxEntry<PolicyCategories>;

    /** The only categories the invited members can use. Left out, they can use every category */
    categoryNames?: string[];

    /**
     * Every current member, including ones with errors. A category open to everyone that categoryNames leaves out is
     * limited to them, so it stays open to every existing member. Left out, the members passed for the announce room are used.
     */
    categoryVisibilityMemberAccountIDs?: number[];
};

function hasPolicyAdminsRoomsAccess(role: string | undefined): boolean {
    return (
        role === CONST.POLICY.ROLE.ADMIN ||
        role === CONST.POLICY.ROLE.CARD_ADMIN ||
        role === CONST.POLICY.ROLE.PEOPLE_ADMIN ||
        role === CONST.POLICY.ROLE.PAYMENTS_ADMIN ||
        role === CONST.POLICY.ROLE.EDITOR
    );
}

let allReportActions: OnyxCollection<ReportActions>;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    callback: (actions) => (allReportActions = actions),
});

let policyOwnershipChecks: Record<string, PolicyOwnershipChangeChecks>;
/** We use `connectWithoutView` here since this connection only stores non-reactive data that is needed across different pages */
Onyx.connectWithoutView({
    key: ONYXKEYS.POLICY_OWNERSHIP_CHANGE_CHECKS,
    callback: (value) => {
        policyOwnershipChecks = value ?? {};
    },
});

/**
 * Build optimistic data for adding members to the announcement/admins room
 */
function buildRoomMembersOnyxData(
    roomType: typeof CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE | typeof CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
    policyID: string,
    accountIDs: number[],
): OnyxData<typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT> {
    const report = ReportUtils.getRoom(roomType, policyID);
    const reportMetadata = ReportUtils.getReportMetadata(report?.reportID);
    const roomMembers: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT> = {
        optimisticData: [],
        failureData: [],
        successData: [],
    };

    if (!report || accountIDs.length === 0) {
        return roomMembers;
    }

    const participantAccountIDs = [...Object.keys(report.participants ?? {}).map(Number), ...accountIDs];
    const pendingChatMembers = ReportUtils.getPendingChatMembers(accountIDs, reportMetadata?.pendingChatMembers ?? [], CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

    roomMembers.optimisticData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
            value: {
                participants: ReportUtils.buildParticipantsFromAccountIDs(participantAccountIDs),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
            value: {
                pendingChatMembers,
            },
        },
    );

    roomMembers.failureData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
            value: {
                participants: accountIDs.reduce((acc, curr) => {
                    Object.assign(acc, {[curr]: null});
                    return acc;
                }, {}),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
            value: {
                pendingChatMembers: reportMetadata?.pendingChatMembers ?? null,
            },
        },
    );
    roomMembers.successData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
            value: {
                participants: accountIDs.reduce((acc, curr) => {
                    if (ReportUtils.isOptimisticPersonalDetail(curr)) {
                        Object.assign(acc, {[curr]: null});
                    }
                    return acc;
                }, {}),
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
            value: {
                pendingChatMembers: reportMetadata?.pendingChatMembers ?? null,
            },
        },
    );
    return roomMembers;
}
/**
 * Updates the import spreadsheet data according to the result of the import
 */
/**
 * Picks the right translation key for an import result. The four cases (neither, added only, updated
 * only, both) live here rather than in the translation files so each key carries a single `count` and
 * can be pluralized per locale -- a translation function receiving two independent counts cannot be.
 */
function getImportMembersFinalModal(addedMembersLength: number, updatedMembersLength: number, shouldShowMemberRolePermissionWarning = false): ImportFinalModal {
    const titleKey = 'spreadsheet.importSuccessfulTitle' as const;
    const warning = shouldShowMemberRolePermissionWarning ? ({pendingMessageKey: 'spreadsheet.importMembersRolePermissionWarning'} as const) : {};

    if (!addedMembersLength && !updatedMembersLength) {
        return {titleKey, promptKey: 'spreadsheet.importMembersNoneAddedOrUpdated', ...warning};
    }

    if (addedMembersLength && updatedMembersLength) {
        return {titleKey, promptKey: 'spreadsheet.importMembersAddedAndUpdated', promptKeyParams: {added: addedMembersLength, updated: updatedMembersLength}, ...warning};
    }

    if (addedMembersLength) {
        return {titleKey, promptKey: 'spreadsheet.importMembersAdded', promptKeyParams: {count: addedMembersLength}, ...warning};
    }

    return {titleKey, promptKey: 'spreadsheet.importMembersUpdated', promptKeyParams: {count: updatedMembersLength}, ...warning};
}

/**
 * Build optimistic data for removing users from the announcement/admins room
 */
function removeOptimisticRoomMembers(
    roomType: typeof CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE | typeof CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
    policyID: string | undefined,
    accountIDs: number[],
): OnyxData<typeof ONYXKEYS.COLLECTION.REPORT_METADATA> {
    const roomMembers: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT_METADATA> = {
        optimisticData: [],
        failureData: [],
        successData: [],
    };

    if (!policyID) {
        return roomMembers;
    }

    const report = ReportUtils.getRoom(roomType, policyID);
    const reportMetadata = ReportUtils.getReportMetadata(report?.reportID);

    if (!report) {
        return roomMembers;
    }

    const pendingChatMembers = ReportUtils.getPendingChatMembers(accountIDs, reportMetadata?.pendingChatMembers ?? [], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    roomMembers.optimisticData?.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`,
        value: {
            pendingChatMembers,
        },
    });
    roomMembers.failureData?.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`,
        value: {
            pendingChatMembers: reportMetadata?.pendingChatMembers ?? null,
        },
    });
    roomMembers.successData?.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`,
        value: {
            pendingChatMembers: reportMetadata?.pendingChatMembers ?? null,
        },
    });

    return roomMembers;
}
/**
 * This function will reset the preferred exporter to the owner of the workspace
 * if the current preferred exporter is removed from the admin role.
 * @param [policyID] The id of the policy.
 * @param [loginList] The logins of the users whose roles are being updated to non-admin role or are removed from a workspace
 */
function resetAccountingPreferredExporter(policy: OnyxEntry<Policy>, loginList: string[]): OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    if (!policy?.id) {
        return {optimisticData, successData, failureData};
    }
    const owner = policy?.owner ?? ReportUtils.getPersonalDetailsForAccountID(policy?.ownerAccountID).login ?? '';
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;

    const adminLoginList = loginList.filter((login) => isPolicyAdmin(policy, login, false));
    const connections = [CONST.POLICY.CONNECTIONS.NAME.XERO, CONST.POLICY.CONNECTIONS.NAME.QBO, CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, CONST.POLICY.CONNECTIONS.NAME.QBD];

    if (!adminLoginList.length) {
        return {optimisticData, successData, failureData};
    }
    for (const connection of connections) {
        const exporter = policy?.connections?.[connection]?.config?.export?.exporter;
        if (!exporter || !adminLoginList.includes(exporter)) {
            continue;
        }

        const pendingFieldKey = connection === CONST.POLICY.CONNECTIONS.NAME.QBO ? CONST.QUICKBOOKS_CONFIG.EXPORT : CONST.QUICKBOOKS_CONFIG.EXPORTER;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [connection]: {
                        config: {
                            export: {exporter: owner},
                            pendingFields: {[pendingFieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        },
                    },
                },
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {[connection]: {config: {pendingFields: {[pendingFieldKey]: null}}}},
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [connection]: {
                        config: {
                            export: {exporter},
                            pendingFields: {[pendingFieldKey]: null},
                        },
                    },
                },
            },
        });
    }

    const exporter = policy?.connections?.netsuite?.options?.config?.exporter;
    if (exporter && adminLoginList.includes(exporter)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {netsuite: {options: {config: {exporter: owner, pendingFields: {exporter: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}}}},
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {netsuite: {options: {config: {pendingFields: {exporter: null}}}}},
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {connections: {netsuite: {options: {config: {exporter, pendingFields: {exporter: null}}}}}},
        });
    }

    return {optimisticData, successData, failureData};
}

/**
 * Walk the forwardsTo chain starting from the current default approver
 * and return the first approver that is not in the removal set.
 * Falls back to the policy owner if no valid approver is found.
 */
function findNextApproverInChain(policy: OnyxEntry<Policy>, selectedMemberEmails: ReadonlySet<string>): string | undefined {
    const employeeList = policy?.employeeList ?? {};
    const visited = new Set<string>();
    let current = employeeList[policy?.approver ?? '']?.forwardsTo;

    while (current && !visited.has(current)) {
        if (!selectedMemberEmails.has(current)) {
            return current;
        }
        visited.add(current);
        current = employeeList[current]?.forwardsTo;
    }

    return policy?.owner;
}

/**
 * Remove the passed members from the policy employeeList
 * Please see https://github.com/Expensify/App/blob/main/README.md#Security for more details
 *
 * @param shouldSubmitExpensifyCardReports - submits the members' outstanding Expensify Card expenses first, so they don't block the removal
 */
function removeMembers(policy: OnyxEntry<Policy>, selectedMemberEmails: string[], policyMemberEmailsToAccountIDs: Record<string, number>, shouldSubmitExpensifyCardReports = false) {
    if (!policy?.id || selectedMemberEmails.length === 0) {
        return;
    }

    const policyID = policy.id;

    const accountIDs = selectedMemberEmails.map((email) => policyMemberEmailsToAccountIDs[email]).filter((id) => id !== undefined);

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    const workspaceChats = ReportUtils.getWorkspaceChats(policyID, accountIDs);
    // comment out for time this issue would be resolved https://github.com/Expensify/App/issues/35952
    // const optimisticClosedReportActions = workspaceChats.map(() =>
    //     ReportUtils.buildOptimisticClosedReportAction(currentUserEmail, policy?.name ?? '', CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY),
    // );

    const announceRoomMembers = removeOptimisticRoomMembers(CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE, policy?.id, accountIDs);
    const adminRoomMembers = removeOptimisticRoomMembers(
        CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
        policy?.id,
        selectedMemberEmails
            .filter((login) => {
                const role = login ? policy?.employeeList?.[login]?.role : '';
                return hasPolicyAdminsRoomsAccess(role);
            })
            .map((login) => policyMemberEmailsToAccountIDs[login]),
    );
    const preferredExporterOnyxData = resetAccountingPreferredExporter(policy, selectedMemberEmails);

    const optimisticMembersState: Record<string, NullishDeep<PolicyEmployee>> = {};
    const successMembersState: OnyxCollectionInputValue<PolicyEmployee> = {};
    const failureMembersState: OnyxCollectionInputValue<PolicyEmployee> = {};
    // Handles the case when there are multiple logins for the same account.
    // Currently, the only known case where this happens is when a user gets invited
    // with their secondary login. This happens because we only have the secondary login
    // when we're inviting the user, but the backend always returns the primary login,
    // so we end up with both stored in Onyx.
    // policy.primaryLoginsInvited records that secondary -> primary mapping, so we only expand
    // to the login paired with a selected member. We must NOT use "missing personal details" as the
    // signal, because that would sweep in every other member whose details aren't loaded and delete them too.
    const selectedMemberEmailsWithDuplicates: string[] = [...selectedMemberEmails];
    // These Sets are looked up once per invited login, approval rule and employee below, and the second one is kept in
    // sync with selectedMemberEmailsWithDuplicates as logins are added to it.
    const selectedMemberEmailSet = new Set(selectedMemberEmails);
    const selectedMemberEmailWithDuplicatesSet = new Set(selectedMemberEmails);
    const primaryLoginsInvited = policy?.primaryLoginsInvited ?? {};
    const employeeList = policy?.employeeList ?? {};
    for (const [secondaryLogin, primaryLogin] of Object.entries(primaryLoginsInvited)) {
        // If the selected member is the secondary login, also remove its primary login (and vice versa),
        // but only when the paired login actually exists in the employeeList.
        if (selectedMemberEmailSet.has(secondaryLogin) && primaryLogin in employeeList && !selectedMemberEmailWithDuplicatesSet.has(primaryLogin)) {
            selectedMemberEmailsWithDuplicates.push(primaryLogin);
            selectedMemberEmailWithDuplicatesSet.add(primaryLogin);
        }
        if (selectedMemberEmailSet.has(primaryLogin) && secondaryLogin in employeeList && !selectedMemberEmailWithDuplicatesSet.has(secondaryLogin)) {
            selectedMemberEmailsWithDuplicates.push(secondaryLogin);
            selectedMemberEmailWithDuplicatesSet.add(secondaryLogin);
        }
    }

    for (const email of selectedMemberEmailsWithDuplicates) {
        optimisticMembersState[email] = {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null};
        successMembersState[email] = null;
        failureMembersState[email] = {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericRemove'),
        };
    }

    const approvalRules: ApprovalRule[] = policy?.rules?.approvalRules ?? [];
    const optimisticApprovalRules = approvalRules.filter((rule) => !selectedMemberEmailSet.has(rule?.approver ?? ''));

    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                employeeList: optimisticMembersState,
                approver: selectedMemberEmailSet.has(policy?.approver ?? '') ? findNextApproverInChain(policy, selectedMemberEmailWithDuplicatesSet) : policy?.approver,
                rules: {
                    ...(policy?.rules ?? {}),
                    approvalRules: optimisticApprovalRules,
                },
            },
        },
    ];
    optimisticData.push(...(announceRoomMembers.optimisticData ?? []), ...(adminRoomMembers.optimisticData ?? []), ...(preferredExporterOnyxData.optimisticData ?? []));

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: successMembersState},
        },
    ];
    successData.push(...(announceRoomMembers.successData ?? []), ...(adminRoomMembers.successData ?? []), ...(preferredExporterOnyxData.successData ?? []));

    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: failureMembersState, approver: policy?.approver, rules: policy?.rules},
        },
    ];
    failureData.push(...(announceRoomMembers.failureData ?? []), ...(adminRoomMembers.failureData ?? []), ...(preferredExporterOnyxData.failureData ?? []));

    const pendingChatMembers = ReportUtils.getPendingChatMembers(accountIDs, [], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    for (const report of workspaceChats) {
        const currentTime = DateUtils.getDBTime();
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${report?.reportID}`,
                value: {
                    statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    oldPolicyName: policy?.name,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
                value: {
                    pendingChatMembers,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`,
                value: {
                    private_isArchived: currentTime,
                },
            },
        );
        const reportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`] ?? {};
        for (const action of Object.values(reportActions)) {
            if (action.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                continue;
            }
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${action.childReportID}`,
                value: {
                    private_isArchived: currentTime,
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${action.childReportID}`,
                value: {
                    private_isArchived: null,
                },
            });
        }
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
            value: {
                pendingChatMembers: null,
            },
        });
        failureData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${report?.reportID}`,
                value: {
                    pendingChatMembers: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`,
                value: {
                    private_isArchived: null,
                },
            },
        );
    }
    // comment out for time this issue would be resolved https://github.com/Expensify/App/issues/35952
    // optimisticClosedReportActions.forEach((reportAction, index) => {
    //     optimisticData.push({
    //         onyxMethod: Onyx.METHOD.MERGE,
    //         key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChats?.[index]?.reportID}`,
    //         value: {[reportAction.reportActionID]: reportAction as ReportAction},
    //     });
    // });

    // If the policy has primaryLoginsInvited, then it displays informative messages on the members page about which primary logins were added by secondary logins.
    // If we delete all these logins then we should clear the informative messages since they are no longer relevant.
    if (!isEmptyObject(policy?.primaryLoginsInvited ?? {})) {
        // Take the current policy members and remove them optimistically
        const employeeListEmails = Object.keys(policy?.employeeList ?? {});
        const remainingLogins = employeeListEmails.filter((email) => !selectedMemberEmailSet.has(email));
        const invitedPrimaryToSecondaryLogins: Record<string, string> = {};

        if (policy?.primaryLoginsInvited) {
            for (const key of Object.keys(policy.primaryLoginsInvited)) {
                invitedPrimaryToSecondaryLogins[policy.primaryLoginsInvited?.[key] ?? ''] = key;
            }
        }

        // Then, if no remaining members exist that were invited by a secondary login, clear the informative messages
        if (!remainingLogins.some((remainingLogin) => !!invitedPrimaryToSecondaryLogins[remainingLogin])) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    primaryLoginsInvited: null,
                },
            });
        }
    }

    const filteredWorkspaceChats = workspaceChats.filter((report): report is Report => report !== null);

    for (const {reportID, stateNum, statusNum, oldPolicyName = null} of filteredWorkspaceChats) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                stateNum,
                statusNum,
                oldPolicyName,
            },
        });
    }
    // comment out for time this issue would be resolved https://github.com/Expensify/App/issues/35952
    // for (const [index, reportAction] of optimisticClosedReportActions.entries()) {
    //     failureData.push({
    //         onyxMethod: Onyx.METHOD.MERGE,
    //         key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceChats?.at(index)?.reportID}`,
    //         value: {[reportAction.reportActionID]: null},
    //     });
    // }

    const params: DeleteMembersFromWorkspaceParams = {
        emailList: selectedMemberEmails.join(','),
        policyID,
        shouldSubmitExpensifyCardReports,
    };

    const canRemovalBeBlocked = !!policy.areExpensifyCardsEnabled;

    // Outstanding Expensify Card expenses can block members from being removed, so we need to wait for the response if
    // cards are enabled, unless we're going through the flow that submits them first.
    const shouldWaitForResponse = canRemovalBeBlocked && !shouldSubmitExpensifyCardReports;

    // When cards are enabled, we don't need any failure data because a failed request could just mean some members have blocking expenses,
    // while the rest were removed.
    const onyxData = canRemovalBeBlocked
        ? {
              optimisticData: [
                  {onyxMethod: Onyx.METHOD.MERGE, key: policyKey, value: {employeeList: optimisticMembersState}},
                  ...(shouldWaitForResponse
                      ? [
                            {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, value: true},
                            // An earlier removal's blocked members would otherwise be mistaken for this one's
                            {onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.BLOCKED_MEMBER_REMOVAL, value: null},
                        ]
                      : []),
              ],
              successData: [...optimisticData, ...successData],
              finallyData: shouldWaitForResponse ? [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS, value: false}] : [],
          }
        : {optimisticData, successData, failureData};

    API.write(WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE, params, onyxData);
}

function buildUpdateWorkspaceMembersRoleOnyxData(policy: OnyxEntry<Policy>, selectedMemberEmails: string[], selectedMemberAccountIDs: number[], newRole: ValueOf<typeof CONST.POLICY.ROLE>) {
    if (!policy?.id) {
        return {optimisticData: [], successData: [], failureData: [], memberRoles: []};
    }
    const policyID = policy?.id;
    const previousEmployeeList = {...policy?.employeeList};
    const memberRoles: WorkspaceMembersRoleData[] = selectedMemberEmails.map((login: string) => {
        return {
            email: login,
            role: newRole,
        };
    });

    const optimisticEmployeeList: PolicyEmployeeList = {};
    const successEmployeeList: PolicyEmployeeList = {};
    const failureEmployeeList: PolicyEmployeeList = {};
    // Roles that cannot create expenses show a dedicated modal on refusal, so skip inline row errors.
    const canCreateExpenses = canRoleCreateExpenses(newRole);
    for (const memberRole of memberRoles) {
        if (!memberRole) {
            continue;
        }
        const {email, role} = memberRole;
        optimisticEmployeeList[email] = {
            role,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {role: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errorFields: {role: null},
        };
        successEmployeeList[email] = {role, pendingAction: null, pendingFields: {role: null}};
        const error = ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage');
        // An earlier change that is still pending restores the role the server last accepted if it fails, so this one must not restore its unconfirmed role
        failureEmployeeList[email] = {
            ...(!previousEmployeeList[email]?.pendingFields?.role && {role: previousEmployeeList[email]?.role}),
            pendingAction: canCreateExpenses ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : null,
            pendingFields: {role: null},
            ...(canCreateExpenses && {errors: error, errorFields: {role: error}}),
        };
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                employeeList: optimisticEmployeeList,
                errors: null,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                employeeList: successEmployeeList,
                errors: null,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                employeeList: failureEmployeeList,
            },
        },
    ];

    if (newRole !== CONST.POLICY.ROLE.ADMIN) {
        const preferredExporterOnyxData = resetAccountingPreferredExporter(
            policy,
            memberRoles.map((member) => member.email),
        );
        optimisticData.push(...(preferredExporterOnyxData.optimisticData ?? []));
        successData.push(...(preferredExporterOnyxData.successData ?? []));
        failureData.push(...(preferredExporterOnyxData.failureData ?? []));
    }

    const adminRoom = ReportUtils.getAllPolicyReports(policyID).find(ReportUtils.isAdminRoom);
    if (adminRoom) {
        const failureDataParticipants: Record<number, Participant | null> = {...adminRoom.participants};
        const optimisticParticipants: Record<number, Participant | null> = {};
        if (hasPolicyAdminsRoomsAccess(newRole)) {
            for (const accountID of selectedMemberAccountIDs) {
                if (adminRoom?.participants?.[accountID]) {
                    continue;
                }
                optimisticParticipants[accountID] = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};
                failureDataParticipants[accountID] = null;
            }
        } else {
            for (const accountID of selectedMemberAccountIDs) {
                if (!adminRoom?.participants?.[accountID]) {
                    continue;
                }
                optimisticParticipants[accountID] = null;
            }
        }
        if (!isEmptyObject(optimisticParticipants)) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoom.reportID}`,
                value: {
                    participants: optimisticParticipants,
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoom.reportID}`,
                value: {
                    participants: failureDataParticipants,
                },
            });
        }
    }

    return {optimisticData, successData, failureData, memberRoles};
}

function updateWorkspaceMembersRole(policy: OnyxEntry<Policy>, selectedMemberEmails: string[], selectedMemberAccountIDs: number[], newRole: ValueOf<typeof CONST.POLICY.ROLE>) {
    if (!policy?.id) {
        return;
    }
    // Submit workspaces lock everyone to the Editor role, so role changes are not allowed.
    if (isSubmitPolicy(policy)) {
        return;
    }
    const {optimisticData, successData, failureData, memberRoles} = buildUpdateWorkspaceMembersRoleOnyxData(policy, selectedMemberEmails, selectedMemberAccountIDs, newRole);

    const params: UpdateWorkspaceMembersRoleParams = {
        policyID: policy.id,
        employees: JSON.stringify(memberRoles.map((item) => ({email: item.email, role: item.role}))),
    };

    API.write(WRITE_COMMANDS.UPDATE_WORKSPACE_MEMBERS_ROLE, params, {optimisticData, successData, failureData});
}

/**
 * Clears a field's error on the member profile. The members list shows the same error from the member's errors, so it is removed there too.
 */
function clearMemberFieldError(policyID: string, memberLogin: string, member: OnyxEntry<PolicyEmployee>, field: 'role' | 'hasOfficeWorkArrangement' | 'officeID') {
    const fieldErrorKeys = Object.keys(member?.errorFields?.[field] ?? {});
    const hasOtherErrors = Object.keys(member?.errors ?? {}).some((key) => !fieldErrorKeys.includes(key));
    const hasPendingFieldEdit = !!member?.pendingFields?.role || !!member?.pendingFields?.hasOfficeWorkArrangement || !!member?.pendingFields?.officeID;
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        employeeList: {
            [memberLogin]: {
                errorFields: {[field]: null},
                errors: hasOtherErrors ? Object.fromEntries(fieldErrorKeys.map((key) => [key, null])) : null,
                ...(!hasOtherErrors && !hasPendingFieldEdit && member?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE && {pendingAction: null}),
            },
        },
    });
}

function requestWorkspaceOwnerChange(policy: OnyxEntry<Policy>, currentUserAccountID: number, currentUserAccountLogin: string) {
    if (!policy?.id) {
        return;
    }

    const policyID = policy.id;
    const ownershipChecks = {...policyOwnershipChecks?.[policyID]};

    const changeOwnerErrors = Object.keys(policy?.errorFields?.changeOwner ?? {});

    if (changeOwnerErrors && changeOwnerErrors.length > 0) {
        const currentError = changeOwnerErrors.at(0);
        if (currentError === CONST.POLICY.OWNERSHIP_ERRORS.AMOUNT_OWED) {
            ownershipChecks.shouldClearOutstandingBalance = true;
        }

        if (currentError === CONST.POLICY.OWNERSHIP_ERRORS.OWNER_OWES_AMOUNT) {
            ownershipChecks.shouldTransferAmountOwed = true;
        }

        if (currentError === CONST.POLICY.OWNERSHIP_ERRORS.SUBSCRIPTION) {
            ownershipChecks.shouldTransferSubscription = true;
        }

        if (currentError === CONST.POLICY.OWNERSHIP_ERRORS.DUPLICATE_SUBSCRIPTION) {
            ownershipChecks.shouldTransferSingleSubscription = true;
        }

        Onyx.merge(ONYXKEYS.POLICY_OWNERSHIP_CHANGE_CHECKS, {
            [policyID]: ownershipChecks,
        });
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                errorFields: null,
                isLoading: true,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: true,
                isChangeOwnerFailed: false,
                owner: currentUserAccountLogin,
                ownerAccountID: currentUserAccountID,
                ...getOwnerChangePayerSuccessData(policy, currentUserAccountLogin),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: true,
            },
        },
    ];

    const params: RequestWorkspaceOwnerChangeParams = {
        policyID,
        ...ownershipChecks,
    };

    API.write(WRITE_COMMANDS.REQUEST_WORKSPACE_OWNER_CHANGE, params, {optimisticData, successData, failureData});
}

/**
 * Saves in billingTakeoverPolicies which of the listed workspaces the user can take over billing for together.
 */
function checkBulkTransferPolicyBillingOwner(policyIDs: string[], checkID: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.BILLING_TAKEOVER_POLICIES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.BILLING_TAKEOVER_POLICIES,
            value: {checkID, isLoading: true},
        },
    ];

    // The server sets the answer without the checkID, so it's added back here.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.BILLING_TAKEOVER_POLICIES>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.BILLING_TAKEOVER_POLICIES,
            value: {checkID, isLoading: false},
        },
    ];

    // Without an answer the transfer continues with this workspace only.
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.BILLING_TAKEOVER_POLICIES>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.BILLING_TAKEOVER_POLICIES,
            value: {checkID, policyIDs: [], isLoading: false},
        },
    ];

    const params: CheckBulkTransferPolicyBillingOwnerParams = {policyIDList: policyIDs.join(',')};

    API.read(READ_COMMANDS.CHECK_BULK_TRANSFER_POLICY_BILLING_OWNER, params, {optimisticData, successData, failureData});
}

/**
 * Takes over billing for every listed workspace from the transfer flow of policyID.
 */
function queueBulkTransferPolicyBillingOwner(policyID: string, policyIDs: string[], shouldTransferSubscription: boolean) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                errorFields: null,
                isLoading: true,
                isChangeOwnerSuccessful: false,
                isChangeOwnerFailed: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerSuccessful: true,
                changeOwnerPolicyCount: policyIDs.length,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                isLoading: false,
                isChangeOwnerFailed: true,
            },
        },
    ];

    const params: QueueBulkTransferPolicyBillingOwnerParams = {policyIDList: policyIDs.join(','), shouldTransferSubscription};

    API.write(WRITE_COMMANDS.QUEUE_BULK_TRANSFER_POLICY_BILLING_OWNER, params, {optimisticData, successData, failureData});
}

function clearWorkspaceOwnerChangeFlow(policyID: string | undefined) {
    if (!policyID) {
        return;
    }

    Onyx.merge(ONYXKEYS.POLICY_OWNERSHIP_CHANGE_CHECKS, null);
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        errorFields: null,
        isLoading: false,
        isChangeOwnerSuccessful: false,
        isChangeOwnerFailed: false,
        changeOwnerPolicyCount: null,
    });
}

/**
 * Sets the invited members' category visibility before the backend sends visibleTo, and offline. Without categoryNames a
 * new member has no restriction, so they're added to each category limited to some members. With categoryNames they can
 * use only those categories, which changes visibleTo the same way restricting an existing member does.
 * An invitee without personal details gets a temporary accountID that the backend replaces with the real one, so that
 * temporary ID is removed again once the invite succeeds.
 */
function buildInvitedMembersCategoryVisibilityOnyxData(
    policyID: string,
    policyCategories: OnyxEntry<PolicyCategories>,
    accountIDs: number[],
    temporaryAccountIDs: Set<number>,
    categoryNames: string[] | undefined,
    policyMemberAccountIDs: number[],
) {
    let visibleToPatches: Record<string, CategoryVisibleToPatches> = {};
    if (categoryNames) {
        visibleToPatches = getMemberCategoryVisibilityPatches(policyCategories, accountIDs, categoryNames, policyMemberAccountIDs);
    } else {
        for (const [categoryName, category] of Object.entries(policyCategories ?? {})) {
            const visibleTo = category.visibleTo;
            if (!visibleTo) {
                continue;
            }
            const hiddenAccountIDs = accountIDs.filter((accountID) => !visibleTo[accountID]);
            if (hiddenAccountIDs.length === 0) {
                continue;
            }
            visibleToPatches[categoryName] = {
                optimisticVisibleTo: Object.fromEntries(hiddenAccountIDs.map((accountID) => [accountID, true])),
                failureVisibleTo: Object.fromEntries(hiddenAccountIDs.map((accountID) => [accountID, null])),
            };
        }
    }

    const optimisticCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    const successCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    const failureCategories: Record<string, NullishDeep<PolicyCategory>> = {};
    for (const [categoryName, {optimisticVisibleTo, failureVisibleTo}] of Object.entries(visibleToPatches)) {
        // The pending field lets the category's Visible to row show the change as pending while offline
        optimisticCategories[categoryName] = {visibleTo: optimisticVisibleTo, pendingFields: {visibleTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};
        failureCategories[categoryName] = {visibleTo: failureVisibleTo, pendingFields: {visibleTo: null}};

        const addedTemporaryAccountIDs = accountIDs.filter((accountID) => temporaryAccountIDs.has(accountID) && optimisticVisibleTo?.[accountID] === true);
        successCategories[categoryName] = {
            pendingFields: {visibleTo: null},
            ...(addedTemporaryAccountIDs.length > 0 && {visibleTo: Object.fromEntries(addedTemporaryAccountIDs.map((accountID) => [accountID, null]))}),
        };
    }

    const key = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}` as const;
    const buildUpdates = (categories: Record<string, NullishDeep<PolicyCategory>>): Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES>> =>
        isEmptyObject(categories) ? [] : [{onyxMethod: Onyx.METHOD.MERGE, key, value: categories}];
    return {optimisticData: buildUpdates(optimisticCategories), successData: buildUpdates(successCategories), failureData: buildUpdates(failureCategories)};
}

function buildAddMembersToWorkspaceOnyxData(
    invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs,
    newPersonalDetailsOnyxData: OnyxData<typeof ONYXKEYS.PERSONAL_DETAILS_LIST>,
    policy: Policy,
    policyMemberAccountIDs: number[],
    role: string,
    currentUser: CurrentUser,
    reportActionsList: OnyxCollection<ReportActions> | undefined,
    {
        approverEmail,
        policyExpenseChatNotificationPreference,
        hasOfficeWorkArrangement,
        policyCategories,
        categoryNames,
        categoryVisibilityMemberAccountIDs,
    }: AddMembersToWorkspaceOptions = {},
) {
    const policyID = policy.id;
    const logins = Object.keys(invitedEmailsToAccountIDs).map((memberLogin) => PhoneNumber.addSMSDomainIfPhoneNumber(memberLogin));
    const accountIDs = Object.values(invitedEmailsToAccountIDs);

    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    // Submit workspaces enforce the editor role for all invited members regardless of the requested role.
    const effectiveRole = isSubmitPolicy(policy) ? CONST.POLICY.ROLE.EDITOR : role;

    const announceRoomMembers = buildRoomMembersOnyxData(CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE, policyID, accountIDs);
    const adminRoomMembers = buildRoomMembersOnyxData(CONST.REPORT.CHAT_TYPE.POLICY_ADMINS, policyID, hasPolicyAdminsRoomsAccess(effectiveRole) ? accountIDs : []);
    const optimisticAnnounceChat = ReportUtils.buildOptimisticAnnounceChat(policyID, [...policyMemberAccountIDs, ...accountIDs], currentUser.accountID);
    const announceRoomChat = optimisticAnnounceChat.announceChatData;

    const doesPersonalDetailExistByAccountID: Record<number, boolean> = {};
    const newPersonalDetailAccountIDs = new Set<number>();
    for (const update of newPersonalDetailsOnyxData.optimisticData ?? []) {
        if (update.key !== ONYXKEYS.PERSONAL_DETAILS_LIST) {
            continue;
        }

        for (const accountID of Object.keys(update.value ?? {})) {
            newPersonalDetailAccountIDs.add(Number(accountID));
        }
    }

    for (const accountID of accountIDs) {
        doesPersonalDetailExistByAccountID[accountID] = !newPersonalDetailAccountIDs.has(accountID);
    }
    const categoryVisibilityOnyxData = buildInvitedMembersCategoryVisibilityOnyxData(
        policyID,
        policyCategories,
        accountIDs,
        newPersonalDetailAccountIDs,
        categoryNames,
        categoryVisibilityMemberAccountIDs ?? policyMemberAccountIDs,
    );

    // Roles that cannot create expenses don't get a workspace chat, so don't build an optimistic one.
    const membersChats = canRoleCreateExpenses(effectiveRole)
        ? createPolicyExpenseChats({
              policyID,
              invitedEmailsToAccountIDs,
              currentUser,
              reportActionsList,
              notificationPreference: policyExpenseChatNotificationPreference,
              doesPersonalDetailExistByAccountID,
          })
        : {onyxSuccessData: [], onyxOptimisticData: [], onyxFailureData: [], reportCreationData: {}};

    const optimisticMembersState: OnyxCollectionInputValue<PolicyEmployee> = {};
    const successMembersState: OnyxCollectionInputValue<PolicyEmployee> = {};
    const failureMembersState: OnyxCollectionInputValue<PolicyEmployee> = {};
    for (const email of logins) {
        optimisticMembersState[email] = {
            email,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            role: effectiveRole,
            submitsTo: approverEmail ?? getDefaultApprover(policy),
            ...(hasOfficeWorkArrangement !== undefined ? {hasOfficeWorkArrangement} : {}),
        };
        successMembersState[email] = {pendingAction: null};
        failureMembersState[email] = {
            pendingAction: null,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericAdd'),
        };
    }

    const optimisticData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_DRAFT
              | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
          >
        | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,

            // Convert to object with each key containing {pendingAction: 'add'}
            value: {
                employeeList: optimisticMembersState,
            },
        },
    ];
    optimisticData.push(
        ...(newPersonalDetailsOnyxData.optimisticData ?? []),
        ...membersChats.onyxOptimisticData,
        ...announceRoomChat.onyxOptimisticData,
        ...(announceRoomMembers.optimisticData ?? []),
        ...(adminRoomMembers.optimisticData ?? []),
        ...categoryVisibilityOnyxData.optimisticData,
    );

    const successData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
          >
        | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                employeeList: successMembersState,
            },
        },
    ];
    successData.push(
        ...(newPersonalDetailsOnyxData.finallyData ?? []),
        ...membersChats.onyxSuccessData,
        ...announceRoomChat.onyxSuccessData,
        ...(announceRoomMembers.successData ?? []),
        ...(adminRoomMembers.successData ?? []),
        ...categoryVisibilityOnyxData.successData,
    );

    const failureData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
          >
        | PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,

            // Convert to object with each key containing the error. We don't
            // need to remove the members since that is handled by onClose of OfflineWithFeedback.
            value: {
                employeeList: failureMembersState,
            },
        },
    ];
    failureData.push(
        ...membersChats.onyxFailureData,
        ...announceRoomChat.onyxFailureData,
        ...(announceRoomMembers.failureData ?? []),
        ...(adminRoomMembers.failureData ?? []),
        ...categoryVisibilityOnyxData.failureData,
    );

    return {optimisticData, successData, failureData, optimisticAnnounceChat, membersChats, logins, effectiveRole};
}

/**
 * Adds members to the specified workspace/policyID
 * Please see https://github.com/Expensify/App/blob/main/README.md#Security for more details
 */
function addMembersToWorkspace(
    invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs,
    newPersonalDetailsOnyxData: OnyxData<typeof ONYXKEYS.PERSONAL_DETAILS_LIST>,
    welcomeNote: string,
    policy: OnyxEntry<Policy>,
    policyMemberAccountIDs: number[],
    role: string,
    currentUser: CurrentUser,
    reportActionsList: OnyxCollection<ReportActions>,
    {
        approverEmail,
        hasOfficeWorkArrangement,
        policyCategories,
        categoryNames,
        categoryVisibilityMemberAccountIDs,
    }: Omit<AddMembersToWorkspaceOptions, 'policyExpenseChatNotificationPreference'> = {},
) {
    if (!policy?.id) {
        Log.warn('addMembersToWorkspace: Policy ID is undefined');
        return;
    }
    // buildAddMembersToWorkspaceOnyxData overrides the role to Editor on Submit workspaces and returns
    // the effective role so the optimistic data and API params stay in sync.
    const {effectiveRole, optimisticData, successData, failureData, optimisticAnnounceChat, membersChats, logins} = buildAddMembersToWorkspaceOnyxData(
        invitedEmailsToAccountIDs,
        newPersonalDetailsOnyxData,
        policy,
        policyMemberAccountIDs,
        role,
        currentUser,
        reportActionsList,
        {approverEmail, hasOfficeWorkArrangement, policyCategories, categoryNames, categoryVisibilityMemberAccountIDs},
    );

    const params: AddMembersToWorkspaceParams = {
        employees: JSON.stringify(logins.map((login) => ({email: login, role: effectiveRole, ...(approverEmail ? {submitsTo: approverEmail} : {})}))),
        ...(optimisticAnnounceChat.announceChatReportID ? {announceChatReportID: optimisticAnnounceChat.announceChatReportID} : {}),
        ...(optimisticAnnounceChat.announceChatReportActionID ? {announceCreatedReportActionID: optimisticAnnounceChat.announceChatReportActionID} : {}),
        welcomeNote: Parser.replace(welcomeNote, {
            shouldEscapeText: false,
        }),
        policyID: policy.id,
        ...(hasOfficeWorkArrangement !== undefined ? {hasOfficeWorkArrangement} : {}),
        ...(categoryNames ? {categoryNames: JSON.stringify(categoryNames)} : {}),
    };
    if (!isEmptyObject(membersChats.reportCreationData)) {
        params.reportCreationData = JSON.stringify(membersChats.reportCreationData);
    }
    API.write(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE, params, {optimisticData, successData, failureData});
}

type PolicyMember = {
    email: string;
    role: string;
    submitsTo?: string;
    forwardsTo?: string;
    customField1?: string;
    customField2?: string;
    approvalLimit?: string;
    overLimitForwardsTo?: string;

    /** The approvers of this member's workflow, in order, which replace the ones they have */
    approvers?: ImportedSpreadsheetApprover[];
};

async function importPolicyMembers(
    policy: OnyxEntry<Policy>,
    members: PolicyMember[],
    shouldShowMemberRolePermissionWarning = false,
    rules?: OnyxCollection<Rule>,
    currentUserLogin?: string,
): Promise<ImportFinalModal> {
    if (!policy?.id) {
        Log.warn('importPolicyMembers called without a valid policy');
        return getImportFailedFinalModal();
    }
    const approvalWorkflowRules = getApprovalWorkflowRulesForPolicy(rules, policy.id);
    const hasApproversChange = (member: PolicyMember) => {
        if (!member.approvers) {
            return false;
        }

        // A repeated approver ends the chain, the way imported approvers are read
        const currentApprovers = buildApproverChainFromRules({
            submitter: member.email,
            rules: approvalWorkflowRules,
            employees: policy.employeeList ?? {},
            personalDetailsByEmail: {},
        }).filter((approver) => !approver.isCircularReference);
        return getApproverChainKey(currentApprovers) !== getApproverChainKey(getApproversFromImportedApprovers(member.approvers));
    };
    const {added, updated} = members.reduce(
        (acc, curr) => {
            const employee = policy?.employeeList?.[curr.email];
            if (employee) {
                const existingCustomField1 = employee.employeeUserID;
                const existingCustomField2 = employee.employeePayrollID;
                if (
                    curr.role !== employee.role ||
                    (curr.submitsTo !== undefined && curr.submitsTo !== (employee.submitsTo ?? '')) ||
                    (curr.forwardsTo !== undefined && curr.forwardsTo !== (employee.forwardsTo ?? '')) ||
                    (curr.customField1 !== undefined && curr.customField1 !== (existingCustomField1 ?? '')) ||
                    (curr.customField2 !== undefined && curr.customField2 !== (existingCustomField2 ?? '')) ||
                    (curr.approvalLimit !== undefined && curr.approvalLimit !== String(employee.approvalLimit ?? '')) ||
                    (curr.overLimitForwardsTo !== undefined && curr.overLimitForwardsTo !== (employee.overLimitForwardsTo ?? '')) ||
                    hasApproversChange(curr)
                ) {
                    acc.updated++;
                }
            } else {
                acc.added++;
            }
            return acc;
        },
        {added: 0, updated: 0},
    );
    const importFinalModal = getImportMembersFinalModal(added, updated, shouldShowMemberRolePermissionWarning);

    // Dynamic External Workflow policies are skipped because the backend keeps them on DYNAMIC_EXTERNAL, and successData would override that with ADVANCED
    const shouldUpdateApprovalMode =
        members.some((member) => !!member.submitsTo || !!member.forwardsTo || !!member.overLimitForwardsTo || !!member.approvalLimit) &&
        isControlPolicy(policy) &&
        !hasDynamicExternalWorkflow(policy);

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [];
    if (shouldUpdateApprovalMode) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`,
            value: {
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            },
        });
    }

    const parameters = {
        policyID: policy.id,
        employees: JSON.stringify(
            members.map((member) => ({
                email: member.email,
                role: member.role,
                submitsTo: member.submitsTo,
                forwardsTo: member.forwardsTo,
                ...(member.customField1 !== undefined && {customField1: member.customField1}),
                ...(member.customField2 !== undefined && {customField2: member.customField2}),
                ...(member.approvalLimit !== undefined && {approvalLimit: member.approvalLimit}),
                ...(member.overLimitForwardsTo !== undefined && {overLimitForwardsTo: member.overLimitForwardsTo}),
            })),
        ),
    };

    try {
        // We need the server result immediately so the initiating page can show the final confirmation modal
        // without storing transient modal state in Onyx.
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_MEMBERS_SPREADSHEET, parameters, {successData});
        if (response?.jsonCode !== CONST.JSON_CODE.SUCCESS) {
            return getImportFailedFinalModal();
        }

        // The backend puts the members it adds in the default workflow, so they can only be moved to their own workflows once they're in.
        // Members whose approvers are unchanged are left out: rewriting them would take them out of their workflow's rules first, which
        // deletes those rules once every member is out, the default workflow's included.
        importApprovalWorkflowRules({
            policy,
            rules,
            members: members.flatMap((member) => (member.approvers && hasApproversChange(member) ? [{email: member.email, approvers: member.approvers}] : [])),
            addedMemberEmails: members.filter((member) => !policy.employeeList?.[member.email]).map((member) => member.email),
            currentUserLogin,
        });
        return importFinalModal;
    } catch {
        return getImportFailedFinalModal();
    }
}

/**
 * Invite member to the specified policyID
 * Please see https://github.com/Expensify/App/blob/main/README.md#Security for more details
 */
function inviteMemberToWorkspace(policyID: string, inviterEmail?: string) {
    const memberJoinKey = `${ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER}${policyID}` as const;

    const optimisticMembersState = {policyID, inviterEmail};
    const failureMembersState = {policyID, inviterEmail};

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: memberJoinKey,
            value: optimisticMembersState,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: memberJoinKey,
            value: {...failureMembersState, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage')},
        },
    ];

    const params = {policyID, inviterEmail};

    API.write(WRITE_COMMANDS.JOIN_POLICY_VIA_INVITE_LINK, params, {optimisticData, failureData});
}

/**
 * Add member to the selected private domain workspace based on policyID.
 *
 * The optimistic merge is intentionally limited to `isLoading: true`. We can't
 * tell the policy's real type/role from the joinable-policy payload (it's not
 * exposed on `JoinablePolicy`), so writing speculative `type: SUBMIT` /
 * `role: EDITOR` would corrupt Team/Corporate policies joined via the same
 * private-domain flow. The `isLoading` flag is enough to suppress the brief
 * NotFoundPage flash in `WorkspaceInitialPage` / `AccessOrNotFoundWrapper`
 * until the backend response hydrates the policy with its actual shape.
 */
function joinAccessiblePolicy(
    policyID: string,
    joinWorkspaceTaskReport?: OnyxEntry<Report>,
    joinWorkspaceTaskParentReport?: OnyxEntry<Report>,
    isJoinWorkspaceTaskParentReportArchived?: boolean,
    joinWorkspaceTaskHasOutstandingChildTask?: boolean,
    joinWorkspaceTaskParentReportAction?: OnyxEntry<ReportAction>,
    currentUserAccountID?: number,
) {
    const memberJoinKey = `${ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER}${policyID}` as const;
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER | typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: memberJoinKey,
            value: {policyID},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {isLoading: true},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {isLoading: false},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER | typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: memberJoinKey,
            value: {policyID, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericAdd')},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {isLoading: false},
        },
    ];

    // Auth auto-completes the join workspace task as part of JoinAccessiblePolicy via a forwarded CompleteTask, but
    // ticking it here too avoids waiting on that command's Pusher update to reach the client. The tick rides the
    // command's successData so a failed join leaves the task open - see getOnboardingTaskCompletionOnSuccessData.
    let completedTaskReportActionID: string | undefined;
    if (joinWorkspaceTaskReport && currentUserAccountID) {
        const joinWorkspaceTaskCompletion = getOnboardingTaskCompletionOnSuccessData(
            joinWorkspaceTaskReport,
            joinWorkspaceTaskParentReport,
            isJoinWorkspaceTaskParentReportArchived ?? false,
            currentUserAccountID,
            joinWorkspaceTaskHasOutstandingChildTask ?? false,
            joinWorkspaceTaskParentReportAction,
        );
        successData.push(...joinWorkspaceTaskCompletion.successData);
        completedTaskReportActionID = joinWorkspaceTaskCompletion.completedTaskReportActionID;
    }

    API.write(WRITE_COMMANDS.JOIN_ACCESSIBLE_POLICY, {policyID, completedTaskReportActionID}, {optimisticData, successData, failureData});
}

/**
 * Ask the policy admin to add member to the selected private domain workspace based on policyID
 */
function askToJoinPolicy(policyID: string) {
    const memberJoinKey = `${ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER}${policyID}` as const;

    const optimisticData: Array<OnyxUpdate<typeof memberJoinKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: memberJoinKey,
            value: {policyID},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof memberJoinKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: memberJoinKey,
            value: {policyID, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericAdd')},
        },
    ];

    API.write(WRITE_COMMANDS.ASK_TO_JOIN_POLICY, {policyID}, {optimisticData, failureData});
}

/**
 * Removes an error after trying to delete a member
 */
function clearDeleteMemberError(policyID: string, login: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        employeeList: {
            [login]: {
                pendingAction: null,
                errors: null,
            },
        },
    });
}

/**
 * Removes an error after trying to add a member
 */
function clearAddMemberError(policyID: string, login: string, accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        employeeList: {
            [login]: null,
        },
    });
    Onyx.update([buildPersonalDetailsUpdate({[accountID]: null})]);
}

/**
 * Removes an error after trying to update a member role
 */
function clearUpdateMemberRoleError(policyID: string, login: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        employeeList: {
            [login]: {
                pendingAction: null,
                errors: null,
                errorFields: {role: null, hasOfficeWorkArrangement: null, officeID: null},
            },
        },
    });
}

function clearBlockedRoleChange() {
    Onyx.set(ONYXKEYS.BLOCKED_ROLE_CHANGE, null);
}

function clearBlockedMemberRemoval() {
    Onyx.set(ONYXKEYS.BLOCKED_MEMBER_REMOVAL, null);
}

function openWorkspaceMembersPage(policyID: string, clientMemberEmails: string[]) {
    if (!policyID || !clientMemberEmails) {
        Log.warn('openWorkspaceMembersPage invalid params', {policyID, clientMemberEmails});
        return;
    }

    const params: OpenWorkspaceMembersPageParams = {
        policyID,
        clientMemberEmails: JSON.stringify(clientMemberEmails),
    };

    API.read(READ_COMMANDS.OPEN_WORKSPACE_MEMBERS_PAGE, params, {
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}`, value: {hasOnceLoaded: true}}],
    });
}

function openPolicyMemberProfilePage(policyID: string, accountID: number) {
    const params: OpenPolicyMemberProfilePageParams = {
        policyID,
        accountID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_MEMBER_PROFILE_PAGE, params);
}

function setWorkspaceInviteMembersDraft(policyID: string, invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`, invitedEmailsToAccountIDs);
    // A changed invitee selection starts a new invite draft. Do not carry a previous invite's
    // arrangement choice into this one, including when the new flow is open in another tab.
    clearWorkspaceInviteWorkArrangementDraft(policyID);
}

function setMembersSelectedForRoleChange(policyID: string, memberLogins: string[]) {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE, {policyID, logins: memberLogins});
}

/**
 * Empties the selection in place, which is how the members table learns the change was saved and drops the rows it
 * still has selected.
 */
function clearMembersSelectedForRoleChange(policyID: string) {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE, {policyID, logins: []});
}

/**
 * Drops the selection entirely, for leaving the role screen without saving. The members table keeps its rows selected,
 * since an empty selection is reserved for a saved change.
 */
function discardMembersSelectedForRoleChange() {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE, null);
}

function setWorkspaceInviteRoleDraft(policyID: string, role: ValueOf<typeof CONST.POLICY.ROLE>) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${policyID}`, role);
}

function clearWorkspaceInviteRoleDraft(policyID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${policyID}`, null);
}

function setWorkspaceInviteWorkArrangementDraft(policyID: string, hasOfficeWorkArrangement: boolean) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT}${policyID}`, hasOfficeWorkArrangement);
}

function clearWorkspaceInviteWorkArrangementDraft(policyID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT}${policyID}`, null);
}

function setWorkspaceInviteApproverDraft(policyID: string, approverEmail: string) {
    if (!approverEmail) {
        return;
    }
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`, approverEmail);
}

function clearWorkspaceInviteApproverDraft(policyID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`, null);
}

/** Saves the only categories the members being invited can use. No draft means they can use every category. */
function setWorkspaceInviteCategoryVisibilityDraft(policyID: string, categoryNames: string[]) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT}${policyID}`, categoryNames);
}

function clearWorkspaceInviteCategoryVisibilityDraft(policyID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT}${policyID}`, null);
}

/**
 * Accept user join request to a workspace
 */
function acceptJoinRequest(reportID: string | undefined, reportAction: OnyxEntry<ReportAction>) {
    if (!reportAction || !reportID) {
        Log.warn('acceptJoinRequest missing reportID or reportAction', {reportAction, reportID});
        return;
    }
    const choice = CONST.REPORT.ACTIONABLE_MENTION_JOIN_WORKSPACE_RESOLUTION.ACCEPT;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {choice},
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {choice},
                    pendingAction: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {choice: '' as JoinWorkspaceResolution},
                    pendingAction: null,
                },
            },
        },
    ];
    const accountIDToApprove = ReportActionsUtils.isActionableJoinRequest(reportAction)
        ? (ReportActionsUtils.getOriginalMessage(reportAction)?.accountID ?? reportAction?.actorAccountID)
        : CONST.DEFAULT_NUMBER_ID;
    const parameters = {
        requests: JSON.stringify({
            [ReportActionsUtils.isActionableJoinRequest(reportAction) ? (ReportActionsUtils.getOriginalMessage(reportAction)?.policyID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID]:
                {
                    requests: [{accountID: accountIDToApprove, adminsRoomMessageReportActionID: reportAction.reportActionID}],
                },
        }),
    };

    API.write(WRITE_COMMANDS.ACCEPT_JOIN_REQUEST, parameters, {optimisticData, failureData, successData});
}

/**
 * Decline user join request to a workspace
 */
function declineJoinRequest(reportID: string | undefined, reportAction: OnyxEntry<ReportAction>) {
    if (!reportAction || !reportID) {
        Log.warn('declineJoinRequest missing reportID or reportAction', {reportAction, reportID});
        return;
    }
    const choice = CONST.REPORT.ACTIONABLE_MENTION_JOIN_WORKSPACE_RESOLUTION.DECLINE;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {choice},
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {choice},
                    pendingAction: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {choice: '' as JoinWorkspaceResolution},
                    pendingAction: null,
                },
            },
        },
    ];
    const accountIDToApprove = ReportActionsUtils.isActionableJoinRequest(reportAction)
        ? (ReportActionsUtils.getOriginalMessage(reportAction)?.accountID ?? reportAction?.actorAccountID)
        : CONST.DEFAULT_NUMBER_ID;
    const parameters = {
        requests: JSON.stringify({
            [ReportActionsUtils.isActionableJoinRequest(reportAction) ? (ReportActionsUtils.getOriginalMessage(reportAction)?.policyID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID]:
                {
                    requests: [{accountID: accountIDToApprove, adminsRoomMessageReportActionID: reportAction.reportActionID}],
                },
        }),
    };

    API.write(WRITE_COMMANDS.DECLINE_JOIN_REQUEST, parameters, {optimisticData, failureData, successData});
}

/**
 * @param shouldIncludeApprovers - Whether each row lists the member's approvers in order, each with their approval type and limit, instead of the
 * member's own submitsTo, approvesTo and approval limit
 */
function downloadMembersCSV(policyID: string, shouldIncludeApprovers: boolean, onDownloadFailed: () => void, translate: LocalizedTranslate) {
    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_MEMBERS_CSV, {
        policyID,
        shouldIncludeApprovers,
    });

    const fileName = 'Members.csv';

    const formData = new FormData();
    for (const [key, value] of Object.entries(finalParameters)) {
        formData.append(key, String(value));
    }

    fileDownload(translate, ApiUtils.getCommandURL({command: WRITE_COMMANDS.EXPORT_MEMBERS_CSV}), fileName, '', false, formData, CONST.NETWORK.METHOD.POST, onDownloadFailed);
}

function queueBulkExportPolicyMembers(policyIDs: string[]): string {
    const exportID = rand64();
    const onyxKey = `${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}` as const;

    const optimisticData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: onyxKey,
            value: {
                state: CONST.EXPORT_DOWNLOAD.STATE.PREPARING,
                exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
            },
        },
    ];

    const failureData: AnyOnyxUpdate[] = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: onyxKey,
            value: {
                state: CONST.EXPORT_DOWNLOAD.STATE.FAILED,
                exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
            },
        },
    ];

    const params: QueueBulkExportPolicyMembersParams = {
        policyIDList: policyIDs.join(','),
        exportID,
    };

    markExportInitiatedLocally(exportID);

    API.write(WRITE_COMMANDS.QUEUE_BULK_EXPORT_POLICY_MEMBERS, params, {optimisticData, failureData});

    return exportID;
}

function clearInviteDraft(policyID: string) {
    setWorkspaceInviteMembersDraft(policyID, {});
    clearWorkspaceInviteRoleDraft(policyID);
    clearWorkspaceInviteApproverDraft(policyID);
    clearWorkspaceInviteCategoryVisibilityDraft(policyID);
    FormActions.clearDraftValues(ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM);
}

function setImportedSpreadsheetMemberData(memberData: ImportedSpreadsheetMemberData[], shouldShowMemberRolePermissionWarning = false) {
    return Promise.all([Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_DATA, memberData), Onyx.merge(ONYXKEYS.IMPORTED_SPREADSHEET, {shouldShowMemberRolePermissionWarning})]);
}

function setImportedSpreadsheetMemberRole(role: ValueOf<typeof CONST.POLICY.ROLE>) {
    Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE, role);
}

/**
 * Set the display name of a workspace member who doesn't have one. The name is stored on their account,
 * so it applies on every workspace they belong to.
 */
function updatePolicyMemberDisplayName(
    policyID: string,
    firstName: string,
    lastName: string,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    memberPersonalDetails: DisplayNamePersonalDetails,
) {
    if (!memberPersonalDetails.accountID || !memberPersonalDetails.email) {
        return;
    }

    const optimisticDetails = buildOptimisticDisplayNameDetails(firstName, lastName, formatPhoneNumber, memberPersonalDetails);
    const parameters: UpdatePolicyMemberDisplayNameParams = {policyID, email: memberPersonalDetails.email, firstName, lastName};

    API.write(WRITE_COMMANDS.UPDATE_POLICY_MEMBER_DISPLAY_NAME, parameters, {
        optimisticData: [
            buildPersonalDetailsUpdate({
                [memberPersonalDetails.accountID]: {
                    ...optimisticDetails,
                    pendingFields: {displayName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                },
            }),
        ],
        successData: [
            buildPersonalDetailsUpdate({
                [memberPersonalDetails.accountID]: {pendingFields: {displayName: null}},
            }),
        ],
        failureData: [
            buildPersonalDetailsUpdate({
                [memberPersonalDetails.accountID]: {
                    firstName: memberPersonalDetails.firstName ?? null,
                    lastName: memberPersonalDetails.lastName ?? null,
                    displayName: memberPersonalDetails.displayName ?? null,
                    ...(optimisticDetails.avatar && {avatar: memberPersonalDetails.avatar}),
                    pendingFields: {displayName: null},
                },
            }),
        ],
    });
}

function clearImportedSpreadsheetMemberData() {
    Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_DATA, null);
    Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE, null);
}

function setWorkspaceMembersSelectedForBulkEdit(policyID: string, accountIDs: number[]) {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT, {policyID, accountIDs});
}

function clearWorkspaceMembersSelectedForBulkEdit() {
    Onyx.set(ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT, null);
}

export {
    removeMembers,
    buildUpdateWorkspaceMembersRoleOnyxData,
    updateWorkspaceMembersRole,
    clearMemberFieldError,
    requestWorkspaceOwnerChange,
    checkBulkTransferPolicyBillingOwner,
    queueBulkTransferPolicyBillingOwner,
    clearWorkspaceOwnerChangeFlow,
    buildAddMembersToWorkspaceOnyxData,
    addMembersToWorkspace,
    clearDeleteMemberError,
    clearAddMemberError,
    clearUpdateMemberRoleError,
    clearBlockedRoleChange,
    clearBlockedMemberRemoval,
    openWorkspaceMembersPage,
    setWorkspaceInviteMembersDraft,
    inviteMemberToWorkspace,
    joinAccessiblePolicy,
    askToJoinPolicy,
    acceptJoinRequest,
    declineJoinRequest,
    importPolicyMembers,
    downloadMembersCSV,
    queueBulkExportPolicyMembers,
    clearInviteDraft,
    buildRoomMembersOnyxData,
    openPolicyMemberProfilePage,
    setWorkspaceInviteRoleDraft,
    setMembersSelectedForRoleChange,
    clearMembersSelectedForRoleChange,
    discardMembersSelectedForRoleChange,
    clearWorkspaceInviteRoleDraft,
    setWorkspaceInviteWorkArrangementDraft,
    clearWorkspaceInviteWorkArrangementDraft,
    setWorkspaceInviteApproverDraft,
    clearWorkspaceInviteApproverDraft,
    setWorkspaceInviteCategoryVisibilityDraft,
    clearWorkspaceInviteCategoryVisibilityDraft,
    setImportedSpreadsheetMemberData,
    setImportedSpreadsheetMemberRole,
    clearImportedSpreadsheetMemberData,
    setWorkspaceMembersSelectedForBulkEdit,
    clearWorkspaceMembersSelectedForBulkEdit,
    updatePolicyMemberDisplayName,
};
