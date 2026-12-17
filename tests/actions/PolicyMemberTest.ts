import type {ApiCommand} from '@libs/API/types';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getPersonalDetailsOnyxDataForOptimisticUsers} from '@libs/PersonalDetailsUtils';
import {toIndexMap} from '@libs/RuleUtils';
import {buildApprovalWorkflowRules} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import * as Member from '@src/libs/actions/Policy/Member';
import * as Policy from '@src/libs/actions/Policy/Policy';
import * as ReportActionsUtils from '@src/libs/ReportActionsUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InvitedEmailsToAccountIDs, PolicyEmployeeList, Policy as PolicyType, Report, ReportAction, ReportMetadata} from '@src/types/onyx';
import type {NetSuiteConnection, NetSuiteConnectionConfig, NetSuiteConnectionData} from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import createPersonalDetails from '../utils/collections/personalDetails';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();

/** Reads a JSON-encoded parameter of the first request sent for `command` */
function getJSONRequestParameter(command: ApiCommand, parameter: string): unknown {
    const body = TestHelper.getFetchMockCalls(command).at(0)?.[1]?.body;
    const value = body instanceof FormData ? body.get(parameter) : null;
    return typeof value === 'string' ? JSON.parse(value) : undefined;
}

describe('actions/PolicyMember', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('acceptJoinRequest', () => {
        it('Accept user join request to a workspace', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeReport: Report = {
                ...createRandomReport(0, undefined),
                policyID: fakePolicy.id,
            };
            const fakeReportAction = createRandomReportAction(0);
            fakeReportAction.actionName = CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST;

            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);
            Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${fakeReport.reportID}`, {
                [fakeReportAction.reportActionID]: fakeReportAction,
            });
            Member.acceptJoinRequest(fakeReport.reportID, fakeReportAction);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${fakeReport.reportID}`,
                    callback: (reportActions) => {
                        connection.unsubscribe();

                        const reportAction = reportActions?.[fakeReportAction.reportActionID];

                        if (!reportAction) {
                            throw new Error('Expected the optimistic report action to exist');
                        }
                        if (isEmptyObject(reportAction)) {
                            throw new Error('Expected the optimistic report action to be populated');
                        }
                        if (!ReportActionsUtils.isActionableJoinRequest(reportAction)) {
                            throw new Error('Expected the optimistic report action to be an actionable join request');
                        }
                        expect(ReportActionsUtils.getOriginalMessage(reportAction)?.choice).toBe(CONST.REPORT.ACTIONABLE_MENTION_JOIN_WORKSPACE_RESOLUTION.ACCEPT);
                        expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${fakeReport.reportID}`,
                    callback: (reportActions) => {
                        connection.unsubscribe();

                        const reportAction = reportActions?.[fakeReportAction.reportActionID];

                        if (!isEmptyObject(reportAction)) {
                            expect(reportAction?.pendingAction).toBeFalsy();
                        }
                        resolve();
                    },
                });
            });
        });
    });
    describe('updateWorkspaceMembersRole', () => {
        it('updates a member to Guest optimistically', async () => {
            const member = createPersonalDetails(2);
            const memberLogin = member.login ?? '';
            const policy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                employeeList: {
                    [memberLogin]: {
                        email: memberLogin,
                        role: CONST.POLICY.ROLE.USER,
                    },
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch?.pause?.();
            Member.updateWorkspaceMembersRole(policy, [memberLogin], [member.accountID], CONST.POLICY.ROLE.GUEST);
            await waitForBatchedUpdates();

            const optimisticPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(optimisticPolicy?.employeeList?.[memberLogin]?.role).toBe(CONST.POLICY.ROLE.GUEST);
            expect(optimisticPolicy?.employeeList?.[memberLogin]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            await mockFetch?.resume?.();
        });

        it('Update member to admin role', async () => {
            const fakeUser2 = createPersonalDetails(2);
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                employeeList: {
                    [fakeUser2.login ?? '']: {
                        email: fakeUser2.login,
                        role: CONST.POLICY.ROLE.USER,
                    },
                },
            };
            const adminRoom: Report = {...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_ADMINS), policyID: fakePolicy.id};

            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminRoom.reportID}`, adminRoom);
            Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {[fakeUser2.accountID]: fakeUser2});
            await waitForBatchedUpdates();
            // When a user's role is set as admin on a policy
            Member.updateWorkspaceMembersRole(fakePolicy, [fakeUser2.login ?? ''], [fakeUser2.accountID], CONST.POLICY.ROLE.ADMIN);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        const employee = policy?.employeeList?.[fakeUser2?.login ?? ''];
                        // Then the policy employee role of the user should be set to admin.
                        expect(employee?.role).toBe(CONST.POLICY.ROLE.ADMIN);

                        resolve();
                    },
                });
            });
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoom.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve();
                        // Then the user's notification preference on the admin room should be set to always.
                        expect(report?.participants?.[fakeUser2.accountID].notificationPreference).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS);
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        const employee = policy?.employeeList?.[fakeUser2?.login ?? ''];
                        expect(employee?.pendingAction).toBeFalsy();
                        resolve();
                    },
                });
            });
            await waitForBatchedUpdates();
            // When an admin is demoted from their admin role to a user role
            Member.updateWorkspaceMembersRole(fakePolicy, [fakeUser2.login ?? ''], [fakeUser2.accountID], CONST.POLICY.ROLE.USER);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        resolve();
                        const employee = policy?.employeeList?.[fakeUser2?.login ?? ''];
                        // Then the policy employee role of the user should be set to user.
                        expect(employee?.role).toBe(CONST.POLICY.ROLE.USER);
                    },
                });
            });
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoom.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve();
                        // Then the user should be removed from the admin room participants list of the policy.
                        expect(report?.participants?.[fakeUser2.accountID]).toBeUndefined();
                    },
                });
            });
        });

        it('restores each selected member’s previous role when a bulk role change fails', async () => {
            // Given selected members with different roles and a member outside the selection
            const editorEmail = 'editor@example.com';
            const guestEmail = 'guest@example.com';
            const otherEmail = 'other@example.com';
            const employeeList = {
                [editorEmail]: {role: CONST.POLICY.ROLE.USER},
                [guestEmail]: {role: CONST.POLICY.ROLE.GUEST},
                [otherEmail]: {role: CONST.POLICY.ROLE.USER},
            };
            const policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), employeeList};
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            await Onyx.set(policyKey, policy);

            // When both members are promoted together and the server rejects the change
            mockFetch.pause();
            Member.updateWorkspaceMembersRole(policy, [editorEmail, guestEmail], [1, 2], CONST.POLICY.ROLE.ADMIN);
            await waitForBatchedUpdates();

            const optimisticPolicy = await getOnyxValue(policyKey);
            const pendingAdmin = {
                role: CONST.POLICY.ROLE.ADMIN,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                pendingFields: {role: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errorFields: {},
            };
            expect(optimisticPolicy?.employeeList).toEqual({
                [editorEmail]: pendingAdmin,
                [guestEmail]: pendingAdmin,
                [otherEmail]: employeeList[otherEmail],
            });

            mockFetch.fail();
            await mockFetch.resume();

            // Then each selected member gets their own role back and an inline error, also kept on the role field for the member profile,
            // while the unselected member stays unchanged
            const updatedPolicy = await getOnyxValue(policyKey);
            const failureMessage = TestHelper.translateLocal('workspace.editor.genericFailureMessage');
            const failedMember = {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, pendingFields: {}, errors: TestHelper.anyObject, errorFields: {role: TestHelper.anyObject}};
            expect(updatedPolicy?.employeeList).toEqual({
                [editorEmail]: {...employeeList[editorEmail], ...failedMember},
                [guestEmail]: {...employeeList[guestEmail], ...failedMember},
                [otherEmail]: employeeList[otherEmail],
            });
            expect(Object.values(updatedPolicy?.employeeList?.[editorEmail]?.errors ?? {})).toEqual([failureMessage]);
            expect(Object.values(updatedPolicy?.employeeList?.[guestEmail]?.errorFields?.role ?? {})).toEqual([failureMessage]);
        });

        it('restores only the role when a role change fails, so another field edited offline keeps its own rollback', async () => {
            // Given a role change made while a custom field edit was still unconfirmed, and that custom field edit already rolled back to the server value
            const memberEmail = 'member@example.com';
            const policy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                employeeList: {[memberEmail]: {email: memberEmail, role: CONST.POLICY.ROLE.USER, employeeUserID: 'Rejected'}},
            };
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            const {failureData} = Member.buildUpdateWorkspaceMembersRoleOnyxData(policy, [memberEmail], [1], CONST.POLICY.ROLE.ADMIN);
            await Onyx.set(policyKey, {...policy, employeeList: {[memberEmail]: {email: memberEmail, role: CONST.POLICY.ROLE.ADMIN, employeeUserID: 'Accepted'}}});

            // When the role change fails too
            await Onyx.update(failureData);

            // Then the role goes back, the custom field keeps the value the server accepted, and the members list and the role field share one error
            const failedMember = (await getOnyxValue(policyKey))?.employeeList?.[memberEmail];
            expect(failedMember?.role).toBe(CONST.POLICY.ROLE.USER);
            expect(failedMember?.employeeUserID).toBe('Accepted');
            expect(failedMember?.errorFields?.role).toEqual(failedMember?.errors);
        });

        it('restores the role the server last accepted when two changes of it both fail', async () => {
            // Given a member
            const memberEmail = 'member@example.com';
            const policy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                employeeList: {[memberEmail]: {email: memberEmail, role: CONST.POLICY.ROLE.USER}},
            };
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            await Onyx.set(policyKey, policy);

            // When the role is changed to admin and back before the first change is saved, and the server rejects both
            const firstChange = Member.buildUpdateWorkspaceMembersRoleOnyxData(policy, [memberEmail], [1], CONST.POLICY.ROLE.ADMIN);
            await Onyx.update(firstChange.optimisticData);
            const secondChange = Member.buildUpdateWorkspaceMembersRoleOnyxData(await getOnyxValue(policyKey), [memberEmail], [1], CONST.POLICY.ROLE.USER);
            await Onyx.update(secondChange.optimisticData);
            await Onyx.update(firstChange.failureData);
            await Onyx.update(secondChange.failureData);

            // Then the member keeps their member role, not the admin role the server never accepted
            const updatedMember = (await getOnyxValue(policyKey))?.employeeList?.[memberEmail];
            expect(updatedMember?.role).toBe(CONST.POLICY.ROLE.USER);
        });

        it('still includes members after an empty slot in the role update data', () => {
            // Given a selection with a gap between two members
            const firstEmail = 'first@example.com';
            const secondEmail = 'second@example.com';
            const selectedMemberEmails = [firstEmail];
            selectedMemberEmails[2] = secondEmail;
            const policy = createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE);

            // When building the policy updates for that selection
            const {optimisticData, successData, failureData} = Member.buildUpdateWorkspaceMembersRoleOnyxData(policy, selectedMemberEmails, [1, 2], CONST.POLICY.ROLE.ADMIN);

            // Then all three outcomes update both selected members, without adding an entry for the gap
            for (const updates of [optimisticData, successData, failureData]) {
                const update = updates.find(({key}) => key === `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                expect(update?.value).toEqual(
                    expect.objectContaining({
                        employeeList: {[firstEmail]: TestHelper.anyObject, [secondEmail]: TestHelper.anyObject},
                    }),
                );
            }
        });

        it('does not set errors in failureData when changing role to approve-only', () => {
            const member1 = 'member1@test.com';
            const member2 = 'member2@test.com';
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                employeeList: {
                    [member1]: {
                        email: member1,
                        role: CONST.POLICY.ROLE.USER,
                    },
                    [member2]: {
                        email: member2,
                        role: CONST.POLICY.ROLE.USER,
                    },
                },
            };

            const approveOnlyData = Member.buildUpdateWorkspaceMembersRoleOnyxData(fakePolicy, [member1, member2], [1, 2], CONST.POLICY.ROLE.APPROVE_ONLY);
            expect(approveOnlyData.failureData).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                        value: expect.objectContaining({
                            employeeList: {
                                [member1]: {
                                    role: CONST.POLICY.ROLE.USER,
                                    pendingAction: null,
                                    pendingFields: {role: null},
                                },
                                [member2]: {
                                    role: CONST.POLICY.ROLE.USER,
                                    pendingAction: null,
                                    pendingFields: {role: null},
                                },
                            },
                        }),
                    }),
                ]),
            );

            const adminData = Member.buildUpdateWorkspaceMembersRoleOnyxData(fakePolicy, [member1], [1], CONST.POLICY.ROLE.ADMIN);
            expect(adminData.failureData).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                        value: expect.objectContaining({
                            employeeList: expect.objectContaining({
                                [member1]: expect.objectContaining({
                                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                    errors: TestHelper.anyObject,
                                }),
                            }),
                        }),
                    }),
                ]),
            );
        });
    });
    describe('clearMemberFieldError', () => {
        it('keeps another field’s error in the members list when one field’s error is dismissed on the profile', async () => {
            // Given a member whose role change and office change both failed
            const memberEmail = 'member@example.com';
            const member = {
                role: CONST.POLICY.ROLE.USER,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: {roleError: 'Role failed', officeError: 'Office failed'},
                errorFields: {role: {roleError: 'Role failed'}, officeID: {officeError: 'Office failed'}},
            };
            const policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), employeeList: {[memberEmail]: member}};
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            await Onyx.set(policyKey, policy);

            // When the role error is dismissed on the member profile
            Member.clearMemberFieldError(policy.id, memberEmail, member, 'role');
            await waitForBatchedUpdates();

            // Then only the role error is gone, and the members list still shows the office error
            const updatedMember = (await getOnyxValue(policyKey))?.employeeList?.[memberEmail];
            expect(updatedMember?.errorFields?.role).toBeUndefined();
            expect(updatedMember?.errorFields?.officeID).toEqual({officeError: 'Office failed'});
            expect(updatedMember?.errors).toEqual({officeError: 'Office failed'});
            expect(updatedMember?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        });

        it('keeps the member pending when an error is dismissed while another field change is still saving', async () => {
            // Given a member whose office change failed while a role change is still waiting to be saved
            const memberEmail = 'member@example.com';
            const member = {
                role: CONST.POLICY.ROLE.USER,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                pendingFields: {role: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                errors: {officeError: 'Office failed'},
                errorFields: {officeID: {officeError: 'Office failed'}},
            };
            const policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), employeeList: {[memberEmail]: member}};
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            await Onyx.set(policyKey, policy);

            // When the office error is dismissed on the member profile
            Member.clearMemberFieldError(policy.id, memberEmail, member, 'officeID');
            await waitForBatchedUpdates();

            // Then the error is gone, but the members list still shows the member as saving
            const updatedMember = (await getOnyxValue(policyKey))?.employeeList?.[memberEmail];
            expect(updatedMember?.errors).toBeUndefined();
            expect(updatedMember?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        });

        it('clears the field errors on the profile when the error is dismissed in the members list', async () => {
            // Given a member whose role change and work arrangement change both failed
            const memberEmail = 'member@example.com';
            const policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                employeeList: {
                    [memberEmail]: {
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        errors: {roleError: 'Role failed', workError: 'Work arrangement failed'},
                        errorFields: {role: {roleError: 'Role failed'}, hasOfficeWorkArrangement: {workError: 'Work arrangement failed'}},
                    },
                },
            };
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            await Onyx.set(policyKey, policy);

            // When the admin dismisses the row's error in the members list
            Member.clearUpdateMemberRoleError(policy.id, memberEmail);
            await waitForBatchedUpdates();

            // Then the profile no longer shows either field error
            const updatedMember = (await getOnyxValue(policyKey))?.employeeList?.[memberEmail];
            expect(updatedMember?.errors).toBeUndefined();
            expect(updatedMember?.errorFields?.role).toBeUndefined();
            expect(updatedMember?.errorFields?.hasOfficeWorkArrangement).toBeUndefined();
        });
    });

    describe('requestWorkspaceOwnerChange', () => {
        it('Change the workspace`s owner', async () => {
            const fakePolicy: PolicyType = createRandomPolicy(0);
            const fakeEmail = 'fake@gmail.com';
            const fakeAccountID = 1;

            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Member.requestWorkspaceOwnerChange(fakePolicy, fakeAccountID, fakeEmail);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.errorFields).toBeFalsy();
                        expect(policy?.isLoading).toBeTruthy();
                        expect(policy?.isChangeOwnerSuccessful).toBeFalsy();
                        expect(policy?.isChangeOwnerFailed).toBeFalsy();
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.isLoading).toBeFalsy();
                        expect(policy?.isChangeOwnerSuccessful).toBeTruthy();
                        expect(policy?.isChangeOwnerFailed)?.toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('Reassign the payer to the new owner when the outgoing owner was the payer', async () => {
            const fakeEmail = 'fake@gmail.com';
            const fakeAccountID = 1;
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                owner: 'owner@gmail.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburser: 'owner@gmail.com',
                achAccount: undefined,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Member.requestWorkspaceOwnerChange(fakePolicy, fakeAccountID, fakeEmail);
            await waitForBatchedUpdates();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.owner).toBe(fakeEmail);
            expect(policy?.reimburser).toBe(fakeEmail);
        });

        it('Keep the existing payer when the workspace has a bank account', async () => {
            const fakeEmail = 'fake@gmail.com';
            const fakeAccountID = 1;
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                owner: 'owner@gmail.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburser: 'owner@gmail.com',
                achAccount: createMock<PolicyType['achAccount']>({bankAccountID: 1234, reimburser: 'owner@gmail.com'}),
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Member.requestWorkspaceOwnerChange(fakePolicy, fakeAccountID, fakeEmail);
            await waitForBatchedUpdates();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.owner).toBe(fakeEmail);
            expect(policy?.reimburser).toBe('owner@gmail.com');
        });
    });

    describe('checkBulkTransferPolicyBillingOwner', () => {
        it('saves the workspaces the server says can be taken over together', async () => {
            // Given the server can take over billing for two of the three listed workspaces
            mockFetch?.mockAPICommand?.(READ_COMMANDS.CHECK_BULK_TRANSFER_POLICY_BILLING_OWNER, () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.BILLING_TAKEOVER_POLICIES, value: {policyIDs: ['1', '2'], subscriptionTransfers: {}}}],
            }));
            mockFetch?.pause?.();

            // When the transfer flow checks all three
            Member.checkBulkTransferPolicyBillingOwner(['1', '2', '3'], 'check1');
            await waitForBatchedUpdates();

            // Then the check shows as loading until the server answers
            expect(await getOnyxValue(ONYXKEYS.BILLING_TAKEOVER_POLICIES)).toEqual({checkID: 'check1', isLoading: true});

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // And it sends them as one list and saves the two the server returned
            const body = TestHelper.getFetchMockCalls(READ_COMMANDS.CHECK_BULK_TRANSFER_POLICY_BILLING_OWNER).at(0)?.[1]?.body;
            expect(body instanceof FormData ? body.get('policyIDList') : undefined).toBe('1,2,3');
            expect(await getOnyxValue(ONYXKEYS.BILLING_TAKEOVER_POLICIES)).toEqual({checkID: 'check1', isLoading: false, policyIDs: ['1', '2'], subscriptionTransfers: {}});
        });

        it('saves no workspaces when the check fails', async () => {
            // Given the server refuses the check, for example because the user owes money
            mockFetch?.fail?.();

            // When the transfer flow checks the workspaces
            Member.checkBulkTransferPolicyBillingOwner(['1', '2'], 'check1');
            await waitForBatchedUpdates();

            // Then nothing is offered, so the flow continues with the single workspace and shows that step's error
            expect(await getOnyxValue(ONYXKEYS.BILLING_TAKEOVER_POLICIES)).toEqual({checkID: 'check1', policyIDs: [], isLoading: false});
        });
    });

    describe('queueBulkTransferPolicyBillingOwner', () => {
        it('takes over billing for every listed workspace from the transfer flow', async () => {
            // Given the workspace whose transfer flow is open
            const fakePolicy: PolicyType = createRandomPolicy(0);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            mockFetch?.pause?.();

            // When the user takes over all three of the owner's workspaces, the last one with its annual subscription
            Member.queueBulkTransferPolicyBillingOwner(fakePolicy.id, [fakePolicy.id, '2', '3'], true);
            await waitForBatchedUpdates();

            // Then the page shows it's loading until the server queues the transfer
            let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.isLoading).toBe(true);
            expect(policy?.isChangeOwnerSuccessful).toBe(false);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // And once it does, the success page can say how many workspaces are moving
            const body = TestHelper.getFetchMockCalls(WRITE_COMMANDS.QUEUE_BULK_TRANSFER_POLICY_BILLING_OWNER).at(0)?.[1]?.body;
            expect(body instanceof FormData ? body.get('policyIDList') : undefined).toBe(`${fakePolicy.id},2,3`);
            expect(body instanceof FormData ? body.get('shouldTransferSubscription') : undefined).toBe('true');
            policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.isLoading).toBe(false);
            expect(policy?.isChangeOwnerSuccessful).toBe(true);
            expect(policy?.changeOwnerPolicyCount).toBe(3);
        });

        it('shows the error page when the server refuses the transfer', async () => {
            // Given the server refuses to queue the transfer
            const fakePolicy: PolicyType = createRandomPolicy(0);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            mockFetch?.fail?.();

            // When the user takes over all of the owner's workspaces
            Member.queueBulkTransferPolicyBillingOwner(fakePolicy.id, [fakePolicy.id, '2'], false);
            await waitForBatchedUpdates();

            // Then the flow is marked failed, which sends the user to the error page
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.isLoading).toBe(false);
            expect(policy?.isChangeOwnerSuccessful).toBe(false);
            expect(policy?.isChangeOwnerFailed).toBe(true);
            expect(policy?.changeOwnerPolicyCount).toBeUndefined();
        });
    });
    describe('addBillingCardAndRequestPolicyOwnerChange', () => {
        it('Add billing card and change the workspace`s owner', async () => {
            const fakePolicy: PolicyType = createRandomPolicy(0);
            const fakeEmail = 'fake@gmail.com';
            const fakeCard = {
                cardNumber: '1234567890123456',
                cardYear: '2023',
                cardMonth: '05',
                cardCVV: '123',
                addressName: 'John Doe',
                addressZip: '12345',
                currency: CONST.PAYMENT_CARD_CURRENCY.USD,
            };
            const fakeAccountID = 1;

            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.merge(ONYXKEYS.SESSION, {email: fakeEmail, accountID: fakeAccountID});
            Policy.addBillingCardAndRequestPolicyOwnerChange(fakePolicy, fakeAccountID, fakeEmail, fakeCard);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.errorFields).toBeFalsy();
                        expect(policy?.isLoading).toBeTruthy();
                        expect(policy?.isChangeOwnerSuccessful).toBeFalsy();
                        expect(policy?.isChangeOwnerFailed).toBeFalsy();
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.isLoading).toBeFalsy();
                        expect(policy?.isChangeOwnerSuccessful).toBeTruthy();
                        expect(policy?.isChangeOwnerFailed)?.toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('sets the payment card form loading state while requesting an SCA authentication link', async () => {
            // Given a workspace owner change that needs a billing card added first
            const fakePolicy: PolicyType = createRandomPolicy(0);
            const fakeCard = {
                cardNumber: '1234567890123456',
                cardYear: '2023',
                cardMonth: '05',
                cardCVV: '123',
                addressName: 'John Doe',
                addressZip: '12345',
                currency: CONST.PAYMENT_CARD_CURRENCY.GBP,
            };

            // When the card is submitted and the request is still in flight
            mockFetch?.pause?.();
            Policy.addBillingCardAndRequestPolicyOwnerChange(fakePolicy, 1, 'fake@gmail.com', fakeCard);
            await waitForBatchedUpdates();

            // Then the form is loading, so the user sees a spinner and can't send the card a second time while waiting for the 3DS link
            const optimisticFormState = await getOnyxValue(ONYXKEYS.FORMS.ADD_PAYMENT_CARD_FORM);
            expect(optimisticFormState?.isLoading).toBe(true);

            // When the response arrives
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the form stops loading, so the spinner never outlives the request
            const settledFormState = await getOnyxValue(ONYXKEYS.FORMS.ADD_PAYMENT_CARD_FORM);
            expect(settledFormState?.isLoading).toBe(false);
        });

        it('should set owner and ownerAccountID from explicit parameters on success', async () => {
            const fakePolicy: PolicyType = createRandomPolicy(0);
            const fakeEmail = 'newowner@gmail.com';
            const fakeAccountID = 42;
            const fakeCard = {
                cardNumber: '1234567890123456',
                cardYear: '2023',
                cardMonth: '05',
                cardCVV: '123',
                addressName: 'John Doe',
                addressZip: '12345',
                currency: CONST.PAYMENT_CARD_CURRENCY.USD,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.addBillingCardAndRequestPolicyOwnerChange(fakePolicy, fakeAccountID, fakeEmail, fakeCard);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.isLoading).toBeFalsy();
                        expect(policy?.isChangeOwnerSuccessful).toBeTruthy();
                        expect(policy?.owner).toBe(fakeEmail);
                        expect(policy?.ownerAccountID).toBe(fakeAccountID);
                        resolve();
                    },
                });
            });
        });

        it('Reassign the payer to the new owner when the outgoing owner was the payer', async () => {
            const fakeEmail = 'fake@gmail.com';
            const fakeAccountID = 1;
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                owner: 'owner@gmail.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburser: 'owner@gmail.com',
                achAccount: undefined,
            };
            const fakeCard = {
                cardNumber: '1234567890123456',
                cardYear: '2023',
                cardMonth: '05',
                cardCVV: '123',
                addressName: 'John Doe',
                addressZip: '123456',
                currency: CONST.PAYMENT_CARD_CURRENCY.USD,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.addBillingCardAndRequestPolicyOwnerChange(fakePolicy, fakeAccountID, fakeEmail, fakeCard);
            await waitForBatchedUpdates();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.owner).toBe(fakeEmail);
            expect(policy?.reimburser).toBe(fakeEmail);
        });
    });

    describe('verifySetupIntentAndRequestPolicyOwnerChange', () => {
        it('should set optimistic loading state', async () => {
            const fakePolicy: PolicyType = createRandomPolicy(0);
            const fakeEmail = 'newowner@gmail.com';
            const fakeAccountID = 42;

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.verifySetupIntentAndRequestPolicyOwnerChange(fakePolicy, fakeAccountID, fakeEmail);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.errorFields).toBeFalsy();
                        expect(policy?.isLoading).toBeTruthy();
                        expect(policy?.isChangeOwnerSuccessful).toBeFalsy();
                        expect(policy?.isChangeOwnerFailed).toBeFalsy();
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
        });

        it('should set owner and ownerAccountID from explicit parameters on success', async () => {
            const fakePolicy: PolicyType = createRandomPolicy(0);
            const fakeEmail = 'newowner@gmail.com';
            const fakeAccountID = 42;

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.verifySetupIntentAndRequestPolicyOwnerChange(fakePolicy, fakeAccountID, fakeEmail);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.isLoading).toBeFalsy();
                        expect(policy?.isChangeOwnerSuccessful).toBeTruthy();
                        expect(policy?.isChangeOwnerFailed).toBeFalsy();
                        expect(policy?.owner).toBe(fakeEmail);
                        expect(policy?.ownerAccountID).toBe(fakeAccountID);
                        resolve();
                    },
                });
            });
        });

        it('Reassign the payer to the new owner when the outgoing owner was the payer', async () => {
            const fakeEmail = 'fake@gmail.com';
            const fakeAccountID = 1;
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0),
                owner: 'owner@gmail.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburser: 'owner@gmail.com',
                achAccount: undefined,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.verifySetupIntentAndRequestPolicyOwnerChange(fakePolicy, fakeAccountID, fakeEmail);
            await waitForBatchedUpdates();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.owner).toBe(fakeEmail);
            expect(policy?.reimburser).toBe(fakeEmail);
        });
    });

    describe('addMembersToWorkspace', () => {
        const currentUser = {accountID: 1, displayName: 'Current User', email: 'current@example.com'};

        it('Add a new member to a workspace', async () => {
            const policyID = '1';
            const defaultApprover = 'approver@gmail.com';
            const newUserEmail = 'user@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                approver: defaultApprover,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            mockFetch?.pause?.();
            Member.addMembersToWorkspace({[newUserEmail]: 1234}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, {});

            await waitForBatchedUpdates();

            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyResult) => {
                        connection.unsubscribe();
                        const newEmployee = policyResult?.employeeList?.[newUserEmail];
                        expect(newEmployee).not.toBeUndefined();
                        expect(newEmployee?.email).toBe(newUserEmail);
                        expect(newEmployee?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                        expect(newEmployee?.role).toBe(CONST.POLICY.ROLE.USER);
                        expect(newEmployee?.submitsTo).toBe(defaultApprover);
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
        });

        it('lets an invited member use every category while some categories are limited to other members', async () => {
            // Given a workspace where Fuel is limited to one member, Meals to a member being invited back with a stale entry, and Travel is open to everyone
            const policyID = '1';
            const existingAccountID = 1111;
            const newAccountID = 1234;
            const returningAccountID = 5678;
            const newEmail = 'new@gmail.com';
            const returningEmail = 'returning@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {
                Fuel: {name: 'Fuel', enabled: true, visibleTo: {[existingAccountID]: true}},
                Meals: {name: 'Meals', enabled: true, visibleTo: {[existingAccountID]: true, [returningAccountID]: true}},
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When a new member and a previously restricted member are invited, before the backend responds
            mockFetch?.pause?.();
            Member.addMembersToWorkspace(
                {[newEmail]: newAccountID, [returningEmail]: returningAccountID},
                {},
                'Welcome',
                policy,
                [existingAccountID],
                CONST.POLICY.ROLE.USER,
                currentUser,
                {},
                {
                    policyCategories,
                },
            );
            await waitForBatchedUpdates();

            // Then both are added to every limited category, since a new member has no restriction, and Travel stays open to everyone
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(categories?.Fuel?.visibleTo).toEqual({[existingAccountID]: true, [newAccountID]: true, [returningAccountID]: true});
            expect(categories?.Meals?.visibleTo).toEqual({[existingAccountID]: true, [newAccountID]: true, [returningAccountID]: true});
            expect(categories?.Travel?.visibleTo).toBeFalsy();
            await mockFetch?.resume?.();
        });

        it('removes invited members from limited categories when the invite fails', async () => {
            // Given a workspace where Fuel is limited to one member
            const policyID = '1';
            const existingAccountID = 1111;
            const newAccountID = 1234;
            const newEmail = 'new@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {Fuel: {name: 'Fuel', enabled: true, visibleTo: {[existingAccountID]: true}}};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When inviting a new member fails
            mockFetch?.fail?.();
            Member.addMembersToWorkspace({[newEmail]: newAccountID}, {}, 'Welcome', policy, [existingAccountID], CONST.POLICY.ROLE.USER, currentUser, {}, {policyCategories});
            await waitForBatchedUpdates();

            // Then Fuel is limited to the existing member again, since the new member never joined, and no longer shows as pending
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(categories?.Fuel?.visibleTo).toEqual({[existingAccountID]: true});
            expect(categories?.Fuel?.pendingFields?.visibleTo).toBeFalsy();
        });

        it('removes the temporary accountID of an invitee without personal details from limited categories once the invite succeeds', async () => {
            // Given a workspace where Fuel is limited to one member, and two invitees: one with personal details and one without, who gets a temporary accountID
            const policyID = '1';
            const existingAccountID = 1111;
            const knownAccountID = 1234;
            const temporaryAccountID = 9999;
            const knownEmail = 'known@gmail.com';
            const unknownEmail = 'unknown@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {Fuel: {name: 'Fuel', enabled: true, visibleTo: {[existingAccountID]: true}}};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When both are invited and the request succeeds
            Member.addMembersToWorkspace(
                {[knownEmail]: knownAccountID, [unknownEmail]: temporaryAccountID},
                getPersonalDetailsOnyxDataForOptimisticUsers([unknownEmail], [temporaryAccountID], TestHelper.formatPhoneNumber),
                'Welcome',
                policy,
                [existingAccountID],
                CONST.POLICY.ROLE.USER,
                currentUser,
                {},
                {policyCategories},
            );
            await waitForBatchedUpdates();

            // Then the temporary accountID is gone, since the backend sends the real one, while the known invitee keeps access,
            // and Fuel no longer shows as pending
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(categories?.Fuel?.visibleTo).toEqual({[existingAccountID]: true, [knownAccountID]: true});
            expect(categories?.Fuel?.pendingFields?.visibleTo).toBeFalsy();
        });

        it('limits invited members to the chosen categories and sends them to the backend', async () => {
            // Given Fuel limited to an existing member, and Meals and Travel open to everyone
            const policyID = '1';
            const existingAccountID = 1111;
            const newAccountID = 1234;
            const newEmail = 'new@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {
                Fuel: {name: 'Fuel', enabled: true, visibleTo: {[existingAccountID]: true}},
                Meals: {name: 'Meals', enabled: true, visibleTo: null},
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When a new member is invited with only Fuel and Meals, before the backend responds
            mockFetch?.pause?.();
            Member.addMembersToWorkspace(
                {[newEmail]: newAccountID},
                {},
                'Welcome',
                policy,
                [existingAccountID],
                CONST.POLICY.ROLE.USER,
                currentUser,
                {},
                {
                    policyCategories,
                    categoryNames: ['Fuel', 'Meals'],
                },
            );
            await waitForBatchedUpdates();

            // Then the new member is added to Fuel, Meals stays open, and Travel is limited to everyone else, the same way restricting an existing member works
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(categories?.Fuel?.visibleTo).toEqual({[existingAccountID]: true, [newAccountID]: true});
            expect(categories?.Meals?.visibleTo).toBeFalsy();
            expect(categories?.Travel?.visibleTo).toEqual({[existingAccountID]: true});

            // And the changed categories show the change as pending while offline, but Meals, which didn't change, doesn't
            expect(categories?.Fuel?.pendingFields?.visibleTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(categories?.Travel?.pendingFields?.visibleTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(categories?.Meals?.pendingFields?.visibleTo).toBeUndefined();

            // And the chosen categories go to the backend, which saves the restriction
            expect(getJSONRequestParameter(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE, 'categoryNames')).toEqual(['Fuel', 'Meals']);
            await mockFetch?.resume?.();
        });

        it('limits a category open to everyone to every current member, including ones left out of the announce room', async () => {
            // Given Travel open to everyone, and an existing member whose last change failed, so the announce room leaves them out
            const policyID = '1';
            const existingAccountID = 1111;
            const erroredAccountID = 2222;
            const newAccountID = 1234;
            const newEmail = 'new@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {
                Fuel: {name: 'Fuel', enabled: true, visibleTo: null},
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When a new member is invited with only Fuel, before the backend responds
            mockFetch?.pause?.();
            Member.addMembersToWorkspace(
                {[newEmail]: newAccountID},
                {},
                'Welcome',
                policy,
                [existingAccountID],
                CONST.POLICY.ROLE.USER,
                currentUser,
                {},
                {
                    policyCategories,
                    categoryNames: ['Fuel'],
                    categoryVisibilityMemberAccountIDs: [existingAccountID, erroredAccountID],
                },
            );
            await waitForBatchedUpdates();

            // Then Travel stays visible to the member with errors too, since only the new member was limited
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(categories?.Travel?.visibleTo).toEqual({[existingAccountID]: true, [erroredAccountID]: true});
            await mockFetch?.resume?.();
        });

        it('opens categories back up when an invite with chosen categories fails', async () => {
            // Given Fuel limited to an existing member and Travel open to everyone
            const policyID = '1';
            const existingAccountID = 1111;
            const newAccountID = 1234;
            const newEmail = 'new@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {
                Fuel: {name: 'Fuel', enabled: true, visibleTo: {[existingAccountID]: true}},
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When inviting a new member with only Fuel fails
            mockFetch?.fail?.();
            Member.addMembersToWorkspace(
                {[newEmail]: newAccountID},
                {},
                'Welcome',
                policy,
                [existingAccountID],
                CONST.POLICY.ROLE.USER,
                currentUser,
                {},
                {
                    policyCategories,
                    categoryNames: ['Fuel'],
                },
            );
            await waitForBatchedUpdates();

            // Then both categories are back to how they were, since the new member never joined
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(categories?.Fuel?.visibleTo).toEqual({[existingAccountID]: true});
            expect(categories?.Travel?.visibleTo).toBeFalsy();
        });

        it('sends no categories when the invited members can use every category', async () => {
            // Given a workspace with categories
            const policyID = '1';
            const existingAccountID = 1111;
            const newAccountID = 1234;
            const newEmail = 'new@gmail.com';
            const policy = createRandomPolicy(Number(policyID));
            const policyCategories = {Fuel: {name: 'Fuel', enabled: true, visibleTo: null}};

            // When a member is invited without choosing categories
            Member.addMembersToWorkspace({[newEmail]: newAccountID}, {}, 'Welcome', policy, [existingAccountID], CONST.POLICY.ROLE.USER, currentUser, {}, {policyCategories});
            await waitForBatchedUpdates();

            // Then no categoryNames are sent, so the backend leaves the new member unrestricted
            expect(getJSONRequestParameter(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE, 'categoryNames')).toBeUndefined();
        });

        it('uses new personal details onyx data to decide new-member success-data participants instead of the deprecated copy', () => {
            const policyID = '1';
            const policy = {...createRandomPolicy(Number(policyID))};

            const presentMemberEmail = 'present@example.com';
            const presentMemberAccountID = 4321;
            const absentMemberEmail = 'absent@example.com';
            const absentMemberAccountID = 8765;

            const newPersonalDetailsOnyxData = getPersonalDetailsOnyxDataForOptimisticUsers([absentMemberEmail], [absentMemberAccountID], TestHelper.formatPhoneNumber);

            const {membersChats} = Member.buildAddMembersToWorkspaceOnyxData(
                {[presentMemberEmail]: presentMemberAccountID, [absentMemberEmail]: absentMemberAccountID},
                newPersonalDetailsOnyxData,
                policy,
                [],
                CONST.POLICY.ROLE.USER,
                currentUser,
                undefined,
            );

            const findSuccessReportUpdate = (email: string) => {
                const reportID = membersChats.reportCreationData[email]?.reportID;
                return membersChats.onyxSuccessData.find((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
            };

            // The known member keeps their optimistic participant ({}); the unknown member's participant is removed (null).
            expect(findSuccessReportUpdate(presentMemberEmail)).toHaveProperty(['value', 'participants', `${presentMemberAccountID}`], {});
            expect(findSuccessReportUpdate(absentMemberEmail)).toHaveProperty(['value', 'participants', `${absentMemberAccountID}`], null);
        });

        it('Add new members with admin/scoped admin role to the #admins room', async () => {
            // Given a policy and an #admins room
            const policyID = '1';
            const adminRoomID = '1';
            const defaultApprover = 'approver@gmail.com';
            const ownerAccountID = 1;
            const adminAccountID = 1234;
            const adminEmail = 'admin@example.com';
            const cardAdminAccountID = 1235;
            const cardAdminEmail = 'card-admin@example.com';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                approver: defaultApprover,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminRoomID}`, {
                ...createRandomReport(Number(adminRoomID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
                policyID,
                participants: {
                    [ownerAccountID]: {notificationPreference: 'always'},
                },
            });
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [cardAdminAccountID]: {login: cardAdminEmail},
            });

            // When adding a new admin, scoped admin, and user members
            mockFetch?.pause?.();
            Member.addMembersToWorkspace({[adminEmail]: adminAccountID}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.ADMIN, currentUser, {});
            Member.addMembersToWorkspace({[cardAdminEmail]: cardAdminAccountID}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.CARD_ADMIN, currentUser, {});
            Member.addMembersToWorkspace({[userEmail]: userAccountID}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, {});

            await waitForBatchedUpdates();

            // Then only the admin and scoped admin should be added to the #admins room optimistically
            const adminRoom = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoomID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(adminRoom?.participants?.[adminAccountID]).toBeTruthy();
            expect(adminRoom?.participants?.[cardAdminAccountID]).toBeTruthy();
            expect(adminRoom?.participants?.[userAccountID]).toBeUndefined();

            // and removed if the account is optimistic
            await mockFetch?.resume?.();
            const adminRoomSuccess = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoomID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(adminRoomSuccess?.participants?.[adminAccountID]).toBeUndefined();
            expect(adminRoomSuccess?.participants?.[cardAdminAccountID]).toBeTruthy();
        });

        it('overrides the invited role to Editor on Submit workspaces, regardless of what the caller passes', async () => {
            // Given a Submit (submit2026) workspace
            const policyID = '1';
            const newUserEmail = 'editor@example.com';
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.SUBMIT),
                approver: 'approver@example.com',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            mockFetch?.pause?.();
            // When the caller passes ROLE.USER for a Submit workspace
            Member.addMembersToWorkspace({[newUserEmail]: 1234}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, {});

            await waitForBatchedUpdates();

            // Then the optimistic employee entry is created with the Editor role
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyResult) => {
                        connection.unsubscribe();
                        const newEmployee = policyResult?.employeeList?.[newUserEmail];
                        expect(newEmployee?.role).toBe(CONST.POLICY.ROLE.EDITOR);
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
        });

        it('does NOT override the role on non-Submit (paid) workspaces', async () => {
            // Given a Collect (team) workspace
            const policyID = '1';
            const newUserEmail = 'user@example.com';
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.TEAM),
                approver: 'approver@example.com',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            mockFetch?.pause?.();
            // When the caller passes ROLE.USER on a non-Submit workspace
            Member.addMembersToWorkspace({[newUserEmail]: 1234}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, {});

            await waitForBatchedUpdates();

            // Then the role stays as the caller-provided value (no Editor override)
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyResult) => {
                        connection.unsubscribe();
                        const newEmployee = policyResult?.employeeList?.[newUserEmail];
                        expect(newEmployee?.role).toBe(CONST.POLICY.ROLE.USER);
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
        });

        it('adds new editors on Submit workspaces to the #admins room', async () => {
            // Given a Submit workspace with an #admins room
            const policyID = '1';
            const adminRoomID = '1';
            const ownerAccountID = 1;
            const editorAccountID = 4321;
            const editorEmail = 'editor@example.com';
            const policy = {
                ...createRandomPolicy(Number(policyID), CONST.POLICY.TYPE.SUBMIT),
                approver: 'approver@example.com',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminRoomID}`, {
                ...createRandomReport(Number(adminRoomID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
                policyID,
                participants: {
                    [ownerAccountID]: {notificationPreference: 'always'},
                },
            });

            // When inviting a new member on a Submit workspace (role is forced to Editor)
            mockFetch?.pause?.();
            Member.addMembersToWorkspace({[editorEmail]: editorAccountID}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, {});

            await waitForBatchedUpdates();

            // Then the new editor is added to the #admins room optimistically
            const adminRoom = await new Promise<OnyxEntry<Report>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${adminRoomID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        resolve(report);
                    },
                });
            });
            expect(adminRoom?.participants?.[editorAccountID]).toBeTruthy();

            await mockFetch?.resume?.();
        });

        it('should unarchive existing workspace expense chat and expense report when adding back a member', async () => {
            // Given an archived workspace expense chat and expense report
            const policyID = '1';
            const workspaceReportID = '1';
            const expenseReportID = '2';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';
            const policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {
                ...createRandomReport(Number(workspaceReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID,
                ownerAccountID: userAccountID,
            });
            const expenseAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: expenseReportID,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceReportID}`, {
                [expenseAction.reportActionID]: expenseAction,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${workspaceReportID}`, {
                private_isArchived: DateUtils.getDBTime(),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReportID}`, {
                private_isArchived: DateUtils.getDBTime(),
            });

            // When adding the user to the workspace
            Member.addMembersToWorkspace({[userEmail]: userAccountID}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, {});

            await waitForBatchedUpdates();

            // Then the member workspace expense chat and expense report should be unarchive optimistically
            const isWorkspaceChatArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${workspaceReportID}`,
                    callback: (nvp) => {
                        connection.unsubscribe();
                        resolve(!!nvp?.private_isArchived);
                    },
                });
            });
            const isExpenseReportArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReportID}`,
                    callback: (nvp) => {
                        connection.unsubscribe();
                        resolve(!!nvp?.private_isArchived);
                    },
                });
            });
            expect(isWorkspaceChatArchived && isExpenseReportArchived).toBe(false);
        });

        it('should unarchive existing expense report via the explicit reportActionsList param (not the deprecated onyx fallback)', async () => {
            // Given an archived workspace expense chat + expense report AND no REPORT_ACTIONS seeded in Onyx
            const policyID = '1';
            const workspaceReportID = '1';
            const expenseReportID = '2';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';
            const policy = createRandomPolicy(Number(policyID));

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {
                ...createRandomReport(Number(workspaceReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID,
                ownerAccountID: userAccountID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${workspaceReportID}`, {
                private_isArchived: DateUtils.getDBTime(),
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReportID}`, {
                private_isArchived: DateUtils.getDBTime(),
            });

            // Build the REPORT_PREVIEW action outside Onyx and pass it explicitly
            const expenseAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: expenseReportID,
            };
            const reportActionsList = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceReportID}`]: {
                    [expenseAction.reportActionID]: expenseAction,
                },
            };

            // When adding the user with the explicit reportActionsList argument
            Member.addMembersToWorkspace({[userEmail]: userAccountID}, {}, 'Welcome', policy, [], CONST.POLICY.ROLE.USER, currentUser, reportActionsList);

            await waitForBatchedUpdates();

            const isExpenseReportArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReportID}`,
                    callback: (nvp) => {
                        connection.unsubscribe();
                        resolve(!!nvp?.private_isArchived);
                    },
                });
            });
            expect(isExpenseReportArchived).toBe(false);
        });

        describe('buildAddMembersToWorkspaceOnyxData currentUser dependency', () => {
            const buildForCurrentUser = (currentUserInput: {accountID: number; displayName?: string; email?: string; avatar?: string}) =>
                Member.buildAddMembersToWorkspaceOnyxData(
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    {'new-member@example.com': 9001},
                    {},
                    createRandomPolicy(101),
                    [],
                    CONST.POLICY.ROLE.USER,
                    currentUserInput,
                    undefined,
                );

            type BuildResult = ReturnType<typeof buildForCurrentUser>;
            type ReportActionsUpdate = OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>;
            type ReportActionsValueUpdate = Extract<ReportActionsUpdate, {onyxMethod: typeof Onyx.METHOD.SET | typeof Onyx.METHOD.MERGE}>;
            type ReportActionsValue = NonNullable<ReportActionsValueUpdate['value']>;
            type ReportActionUpdateEntry = NonNullable<ReportActionsValue[string]>;

            const findOptimisticCreatedAction = (optimisticData: BuildResult['optimisticData']): ReportActionUpdateEntry | undefined => {
                const reportActionsUpdates = optimisticData.filter(
                    (update): update is ReportActionsValueUpdate =>
                        (update.onyxMethod === Onyx.METHOD.SET || update.onyxMethod === Onyx.METHOD.MERGE) && update.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS),
                );
                for (const update of reportActionsUpdates) {
                    const createdAction = Object.values(update.value ?? {}).find((action) => action?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
                    if (createdAction) {
                        return createdAction;
                    }
                }
                return undefined;
            };

            it('actorAccountID on the optimistic CREATED action equals currentUser.accountID', () => {
                const {optimisticData: dataForA} = buildForCurrentUser({accountID: 42, displayName: 'A', email: 'a@example.com'});
                const {optimisticData: dataForB} = buildForCurrentUser({accountID: 99, displayName: 'B', email: 'b@example.com'});

                expect(findOptimisticCreatedAction(dataForA)?.actorAccountID).toBe(42);
                expect(findOptimisticCreatedAction(dataForB)?.actorAccountID).toBe(99);
            });

            it('person text on the optimistic CREATED action equals currentUser.displayName when defined', () => {
                const {optimisticData} = buildForCurrentUser({accountID: 1, displayName: 'Alice Smith', email: 'alice@example.com'});
                expect(findOptimisticCreatedAction(optimisticData)?.person?.at(0)?.text).toBe('Alice Smith');
            });

            it('person text on the optimistic CREATED action falls back to currentUser.email when displayName is undefined', () => {
                const {optimisticData} = buildForCurrentUser({accountID: 1, email: 'fallback@example.com'});
                expect(findOptimisticCreatedAction(optimisticData)?.person?.at(0)?.text).toBe('fallback@example.com');
            });

            it('avatar on the optimistic CREATED action equals currentUser.avatar when defined', () => {
                const avatar = 'https://avatar.example/me.png';
                const {optimisticData} = buildForCurrentUser({accountID: 1, displayName: 'Alice', email: 'alice@example.com', avatar});
                expect(findOptimisticCreatedAction(optimisticData)?.avatar).toBe(avatar);
            });
        });
    });

    describe('removeMembers', () => {
        it('Remove members with admin role from the #admins room', async () => {
            // Given a policy and an #admins room
            const policyID = '1';
            const adminRoomID = '1';
            const defaultApprover = 'approver@gmail.com';
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const adminAccountID = 1234;
            const adminEmail = 'admin@example.com';
            const auditorAccountID = 1235;
            const auditorEmail = 'auditor@example.com';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';

            await Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [adminAccountID]: {login: adminEmail},
                [auditorAccountID]: {login: auditorEmail},
                [userAccountID]: {login: userEmail},
            });
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                approver: defaultApprover,
                employeeList: {
                    [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [adminEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [auditorEmail]: {role: CONST.POLICY.ROLE.AUDITOR},
                    [userEmail]: {role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminRoomID}`, {
                ...createRandomReport(Number(adminRoomID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
                policyID,
                participants: {
                    [ownerAccountID]: {notificationPreference: 'always'},
                    [adminAccountID]: {notificationPreference: 'always'},
                    [auditorAccountID]: {notificationPreference: 'always'},
                    [userAccountID]: {notificationPreference: 'always'},
                },
            });

            // When removing an admin, auditor, and user members
            mockFetch?.pause?.();
            const memberEmailsToAccountIDs = {
                [adminEmail]: adminAccountID,
                [auditorEmail]: auditorAccountID,
                [userEmail]: userAccountID,
            };
            Member.removeMembers(policy, [adminEmail, auditorEmail, userEmail], memberEmailsToAccountIDs);

            await waitForBatchedUpdates();

            // Then only the admin should be removed from the #admins room
            const optimisticAdminRoomMetadata = await new Promise<OnyxEntry<ReportMetadata>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminRoomID}`,
                    callback: (reportMetadata) => {
                        connection.unsubscribe();
                        resolve(reportMetadata);
                    },
                });
            });
            expect(optimisticAdminRoomMetadata?.pendingChatMembers?.length).toBe(1);
            expect(optimisticAdminRoomMetadata?.pendingChatMembers?.find((pendingMember) => pendingMember.accountID === String(adminAccountID))?.pendingAction).toBe(
                CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            );
            expect(optimisticAdminRoomMetadata?.pendingChatMembers?.find((pendingMember) => pendingMember.accountID === String(auditorAccountID))).toBeUndefined();
            await mockFetch?.resume?.();

            const successAdminRoomMetadata = await new Promise<OnyxEntry<ReportMetadata>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${adminRoomID}`,
                    callback: (reportMetadata) => {
                        connection.unsubscribe();
                        resolve(reportMetadata);
                    },
                });
            });
            expect(successAdminRoomMetadata?.pendingChatMembers).toBeUndefined();
        });

        it('Change preferred accounting exporter to owner if the members include current preferred exporter', async () => {
            // Given a policy
            const policyID = '1';
            const defaultApprover = 'approver@gmail.com';
            const ownerAccountID = 1;
            const ownerEmail = 'owner@gmail.com';
            const adminAccountID = 1234;
            const adminEmail = 'admin@example.com';
            const auditorAccountID = 1235;
            const auditorEmail = 'auditor@example.com';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';

            await Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [adminAccountID]: {login: adminEmail},
                [auditorAccountID]: {login: auditorEmail},
                [userAccountID]: {login: userEmail},
            });
            const policy: PolicyType = {
                ...createRandomPolicy(Number(policyID)),
                approver: defaultApprover,
                owner: ownerEmail,
                ownerAccountID,
                employeeList: {
                    [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [adminEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [auditorEmail]: {role: CONST.POLICY.ROLE.AUDITOR},
                    [userEmail]: {role: CONST.POLICY.ROLE.USER},
                },
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: createMock<NetSuiteConnection>({
                        verified: true,
                        accountID: '123456',
                        options: {
                            data: createMock<NetSuiteConnectionData>({}),
                            config: createMock<NetSuiteConnectionConfig>({
                                exporter: adminEmail,
                            }),
                        },
                        lastSync: {
                            errorDate: '',
                            errorMessage: '',
                            isAuthenticationError: false,
                            isConnected: true,
                            isSuccessful: true,
                            source: 'NEWEXPENSIFY',
                            successfulDate: '',
                        },
                    }),
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When removing an admin, auditor, and user members
            mockFetch?.pause?.();
            const memberEmailsToAccountIDs = {
                [adminEmail]: adminAccountID,
                [auditorEmail]: auditorAccountID,
                [userEmail]: userAccountID,
            };
            Member.removeMembers(policy, [adminEmail, auditorEmail, userEmail], memberEmailsToAccountIDs);

            await waitForBatchedUpdates();

            const policyConnectionPreferredExporter = await new Promise<string | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyResult) => {
                        connection.unsubscribe();
                        resolve(policyResult?.connections?.[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]?.options?.config?.exporter);
                    },
                });
            });

            // Then the preferred exporter is the workspace owner
            expect(policyConnectionPreferredExporter).toBe(ownerEmail);

            await mockFetch?.resume?.();
        });

        it('should archive the member expense chat and expense report', async () => {
            // Given a workspace expense chat and expense report
            const policyID = '1';
            const workspaceReportID = '1';
            const expenseReportID = '2';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';
            const ownerEmail = 'owner@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {role: CONST.POLICY.ROLE.USER},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${workspaceReportID}`, {
                ...createRandomReport(Number(workspaceReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID,
                ownerAccountID: userAccountID,
            });
            const expenseAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: expenseReportID,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${workspaceReportID}`, {
                [expenseAction.reportActionID]: expenseAction,
            });

            // When removing a member from the workspace
            mockFetch?.pause?.();
            Member.removeMembers(policy, [userEmail], {[userEmail]: userAccountID});

            await waitForBatchedUpdates();

            // Then the member workspace expense chat and expense report should be archived optimistically
            const isWorkspaceChatArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${workspaceReportID}`,
                    callback: (nvp) => {
                        connection.unsubscribe();
                        resolve(!!nvp?.private_isArchived);
                    },
                });
            });
            const isExpenseReportArchived = await new Promise<boolean>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${expenseReportID}`,
                    callback: (nvp) => {
                        connection.unsubscribe();
                        resolve(!!nvp?.private_isArchived);
                    },
                });
            });
            expect(isWorkspaceChatArchived && isExpenseReportArchived).toBe(true);
            await mockFetch?.resume?.();
        });

        it('should preserve pendingAction DELETE when member removal fails', async () => {
            // Given a workspace with a member
            const policyID = '123';
            const userAccountID = 1236;
            const userEmail = 'user@example.com';
            const ownerEmail = 'owner@gmail.com';

            await Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [userAccountID]: {login: userEmail},
            });
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {role: CONST.POLICY.ROLE.USER},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When removing a member and the request fails
            mockFetch?.fail?.();
            Member.removeMembers(policy, [userEmail], {[userEmail]: userAccountID});

            await waitForBatchedUpdates();

            // Then the member should have pendingAction DELETE and errors
            const policyResult = await new Promise<OnyxEntry<PolicyType>>((resolve, reject) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyData) => {
                        connection.unsubscribe();
                        if (policyData) {
                            resolve(policyData);
                        } else {
                            reject(new Error('Policy not found'));
                        }
                    },
                });
            });

            const failedMember = policyResult?.employeeList?.[userEmail];
            expect(failedMember?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(failedMember?.errors).toBeTruthy();
            expect(Object.keys(failedMember?.errors ?? {}).length).toBeGreaterThan(0);
        });

        // For more details on what a detached member is, see https://github.com/Expensify/App/issues/75514#issuecomment-3568453686
        it('should not remove unrelated members that only lack personal details', async () => {
            const policyID = '23456';
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            // Two members whose personal details aren't loaded, unrelated to the member being removed.
            const missingDetailsEmail1 = 'missing1@gmail.com';
            const missingDetailsEmail2 = 'missing2@gmail.com';
            const ownerAccountID = 1;
            const userAccountID = 4321;

            await Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [ownerAccountID]: {login: ownerEmail},
                [userAccountID]: {login: userEmail},
            });

            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {role: CONST.POLICY.ROLE.USER},
                    [missingDetailsEmail1]: {role: CONST.POLICY.ROLE.USER},
                    [missingDetailsEmail2]: {role: CONST.POLICY.ROLE.USER},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            Member.removeMembers(policy, [userEmail], {[userEmail]: userAccountID});

            await waitForBatchedUpdates();

            const employeeList = await new Promise<PolicyEmployeeList | undefined>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyResult) => {
                        connection.unsubscribe();
                        resolve(policyResult?.employeeList);
                    },
                });
            });

            // Only the selected member is removed; the other missing-details members stay.
            expect(employeeList?.[userEmail]).toBeUndefined();
            expect(employeeList?.[missingDetailsEmail1]).toBeDefined();
            expect(employeeList?.[missingDetailsEmail2]).toBeDefined();
            expect(employeeList?.[ownerEmail]).toBeDefined();
        });

        it('should also remove the paired login of a member invited by a secondary login', async () => {
            const policyID = '23456';
            const ownerEmail = 'owner@gmail.com';
            const primaryEmail = 'primary@gmail.com';
            const secondaryEmail = 'secondary@gmail.com';
            const ownerAccountID = 1;
            const primaryAccountID = 4321;

            await Onyx.set(`${ONYXKEYS.PERSONAL_DETAILS_LIST}`, {
                [ownerAccountID]: {login: ownerEmail},
                [primaryAccountID]: {login: primaryEmail},
            });

            const policy = {
                ...createRandomPolicy(Number(policyID)),
                // primaryLoginsInvited maps the secondary login used at invite time to the primary login the backend returns.
                primaryLoginsInvited: {[secondaryEmail]: primaryEmail},
                employeeList: {
                    [ownerEmail]: {role: CONST.POLICY.ROLE.ADMIN},
                    [primaryEmail]: {role: CONST.POLICY.ROLE.USER},
                    [secondaryEmail]: {role: CONST.POLICY.ROLE.USER},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // Remove the primary (rendered) login; the paired secondary entry should be cleared as well.
            Member.removeMembers(policy, [primaryEmail], {[primaryEmail]: primaryAccountID});

            await waitForBatchedUpdates();

            const employeeList = await new Promise<PolicyEmployeeList | undefined>((resolve) => {
                const connection = Onyx.connectWithoutView({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (policyResult) => {
                        connection.unsubscribe();
                        resolve(policyResult?.employeeList);
                    },
                });
            });

            expect(employeeList?.[primaryEmail]).toBeUndefined();
            expect(employeeList?.[secondaryEmail]).toBeUndefined();
            expect(employeeList?.[ownerEmail]).toBeDefined();
        });

        it('should skip removed members and their paired logins when picking the new default approver and drop their approval rules', async () => {
            // Given a default approver who forwards to the secondary login of a member being removed, who forwards to a member who stays
            const policyID = '34567';
            const ownerEmail = 'owner@gmail.com';
            const approverEmail = 'approver@gmail.com';
            const primaryEmail = 'primary@gmail.com';
            const secondaryEmail = 'secondary@gmail.com';
            const nextApproverEmail = 'next@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                owner: ownerEmail,
                approver: approverEmail,
                primaryLoginsInvited: {[secondaryEmail]: primaryEmail},
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [approverEmail]: {email: approverEmail, role: CONST.POLICY.ROLE.USER, forwardsTo: secondaryEmail},
                    [primaryEmail]: {email: primaryEmail, role: CONST.POLICY.ROLE.USER},
                    [secondaryEmail]: {email: secondaryEmail, role: CONST.POLICY.ROLE.USER, forwardsTo: nextApproverEmail},
                    [nextApproverEmail]: {email: nextApproverEmail, role: CONST.POLICY.ROLE.USER},
                },
                rules: {
                    approvalRules: [
                        {approver: approverEmail, applyWhen: [{condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, field: CONST.POLICY.FIELDS.CATEGORY, value: 'Travel'}]},
                        {approver: nextApproverEmail, applyWhen: [{condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, field: CONST.POLICY.FIELDS.CATEGORY, value: 'Meals'}]},
                    ],
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When the default approver and the primary login are removed while the request is still pending
            mockFetch?.pause?.();
            Member.removeMembers(policy, [approverEmail, primaryEmail], {[approverEmail]: 2, [primaryEmail]: 3});
            await waitForBatchedUpdates();

            // Then the paired secondary login is skipped too, so the default approver moves to the next member who stays,
            // and only the rule of the removed approver is dropped
            const policyResult = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policyResult?.approver).toBe(nextApproverEmail);
            expect(policyResult?.rules?.approvalRules?.map((rule) => rule.approver)).toEqual([nextApproverEmail]);
            expect(policyResult?.employeeList?.[secondaryEmail]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(policyResult?.employeeList?.[nextApproverEmail]?.pendingAction).toBeUndefined();
            await mockFetch?.resume?.();
        });

        it('should wait for the response before removing members from a workspace with Expensify Cards', async () => {
            // Given a workspace with Expensify Cards and a member
            const policyID = '45678';
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                areExpensifyCardsEnabled: true,
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When the member is removed and the request is still pending
            mockFetch?.pause?.();
            Member.removeMembers(policy, [userEmail], {[userEmail]: 2});
            await waitForBatchedUpdates();

            // Then the member is crossed out but stays in the list while the request is pending, because the server may block their removal
            let policyResult = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policyResult?.employeeList?.[userEmail]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            // And we're marked as waiting for the server
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS)).toBe(true);

            // When the request succeeds
            await mockFetch?.resume?.();

            // Then the member is removed and we're no longer marked as waiting
            policyResult = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policyResult?.employeeList?.[userEmail]).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS)).toBe(false);
        });

        it('should clear an earlier blocked removal when removing members from a workspace with Expensify Cards', async () => {
            // Given a workspace with Expensify Cards and a member, and an earlier removal that was blocked
            const policyID = '45679';
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                areExpensifyCardsEnabled: true,
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await Onyx.set(ONYXKEYS.BLOCKED_MEMBER_REMOVAL, {policyID, emails: ['other@gmail.com']});

            // When the member is removed
            mockFetch?.pause?.();
            Member.removeMembers(policy, [userEmail], {[userEmail]: 2});
            await waitForBatchedUpdates();

            // Then the earlier blocked removal is cleared, so it isn't mistaken for this one's result
            expect(await getOnyxValue(ONYXKEYS.BLOCKED_MEMBER_REMOVAL)).toBeUndefined();
            await mockFetch?.resume?.();
        });

        it('should keep only the members blocked by the server when a removal from a workspace with Expensify Cards partly fails', async () => {
            // Given a workspace with Expensify Cards and two members, one of whom has outstanding Expensify Card expenses
            const policyID = '56789';
            const ownerEmail = 'owner@gmail.com';
            const removedEmail = 'removed@gmail.com';
            const blockedEmail = 'blocked@gmail.com';
            const errorMessage = 'Has outstanding Expensify Card expenses';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                areExpensifyCardsEnabled: true,
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [removedEmail]: {email: removedEmail, role: CONST.POLICY.ROLE.USER},
                    [blockedEmail]: {email: blockedEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When both are removed and the server removes one but returns an error for the other
            mockFetch?.mockAPICommand?.(WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE, () => ({
                jsonCode: 666,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                        value: {employeeList: {[removedEmail]: null, [blockedEmail]: {errors: {[DateUtils.getMicroseconds()]: errorMessage}}}},
                    },
                    {
                        onyxMethod: Onyx.METHOD.SET,
                        key: ONYXKEYS.BLOCKED_MEMBER_REMOVAL,
                        value: {policyID, emails: [blockedEmail]},
                    },
                ],
            }));
            Member.removeMembers(policy, [removedEmail, blockedEmail], {[removedEmail]: 2, [blockedEmail]: 3});
            await waitForBatchedUpdates();

            // Then the removed member stays gone, because the server already removed them, and the blocked member stays crossed out with only the server's error
            const policyResult = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policyResult?.employeeList?.[removedEmail]).toBeUndefined();
            expect(policyResult?.employeeList?.[blockedEmail]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(Object.values(policyResult?.employeeList?.[blockedEmail]?.errors ?? {})).toEqual([errorMessage]);
            expect(await getOnyxValue(ONYXKEYS.BLOCKED_MEMBER_REMOVAL)).toEqual({policyID, emails: [blockedEmail]});
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_IS_REMOVING_WORKSPACE_MEMBERS)).toBe(false);
        });

        it('should keep only the members the server failed to remove when submitting their Expensify Card expenses partly fails', async () => {
            // Given a workspace with Expensify Cards and two members whose removal was blocked by their Expensify Card expenses
            const policyID = '56790';
            const ownerEmail = 'owner@gmail.com';
            const removedEmail = 'removed@gmail.com';
            const failedEmail = 'failed@gmail.com';
            const errorMessage = "Couldn't submit report 123";
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                areExpensifyCardsEnabled: true,
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [removedEmail]: {email: removedEmail, role: CONST.POLICY.ROLE.USER},
                    [failedEmail]: {email: failedEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When we choose to submit their expenses and remove them, and the server removes one but can't submit the other's expenses
            mockFetch?.mockAPICommand?.(WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE, () => ({
                jsonCode: 666,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                        value: {employeeList: {[removedEmail]: null, [failedEmail]: {errors: {[DateUtils.getMicroseconds()]: errorMessage}}}},
                    },
                ],
            }));
            Member.removeMembers(policy, [removedEmail, failedEmail], {[removedEmail]: 2, [failedEmail]: 3}, true);
            await waitForBatchedUpdates();

            // Then the removed member stays gone instead of coming back, and the other member keeps only the server's error
            const policyResult = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policyResult?.employeeList?.[removedEmail]).toBeUndefined();
            expect(Object.values(policyResult?.employeeList?.[failedEmail]?.errors ?? {})).toEqual([errorMessage]);
        });

        it('should ask the server to submit the Expensify Card expenses when told to', async () => {
            // Given a workspace with a member who has blocking Expensify Card expenses
            const policyID = '67890';
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            let sentShouldSubmitExpensifyCardReports: unknown;
            mockFetch?.mockAPICommand?.(WRITE_COMMANDS.DELETE_MEMBERS_FROM_WORKSPACE, (params) => {
                sentShouldSubmitExpensifyCardReports = params.shouldSubmitExpensifyCardReports;
                return {};
            });

            // When we choose to submit the member's blocking expenses and remove them
            Member.removeMembers(policy, [userEmail], {[userEmail]: 2}, true);
            await waitForBatchedUpdates();

            // Then the request asks Web to submit them
            expect(sentShouldSubmitExpensifyCardReports).toBe('true');
        });

        it('should clear the error of a member whose removal was blocked when removing them again', async () => {
            // Given a workspace with a member whose removal was blocked, so they have an error
            const policyID = '78901';
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                owner: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [userEmail]: {
                        email: userEmail,
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        errors: {[DateUtils.getMicroseconds()]: 'Has outstanding Expensify Card expenses'},
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);

            // When we choose to submit the member's blocking expenses
            mockFetch?.pause?.();
            Member.removeMembers(policy, [userEmail], {[userEmail]: 2}, true);
            await waitForBatchedUpdates();

            // Then the old error is gone before the request finishes, because it no longer applies to this removal
            const policyResult = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policyResult?.employeeList?.[userEmail]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(policyResult?.employeeList?.[userEmail]?.errors).toBeUndefined();
            await mockFetch?.resume?.();
        });
    });

    describe('importPolicyMembers', () => {
        it('should show a "single member added message" when a new member is added', async () => {
            // Given a workspace
            const policyID = '1';
            const policy = createRandomPolicy(Number(policyID));

            // When importing 1 new member to the workspace
            const importFinalModal = await Member.importPolicyMembers(policy, [{email: 'user@gmail.com', role: 'user'}]);

            // Then it should show the singular member added success message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersAdded');
            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 1});
            expect(importFinalModal.pendingMessageKey).toBeUndefined();
        });

        it('should include a role permission warning when restricted roles are replaced', async () => {
            const policy = createRandomPolicy(1);

            const importFinalModal = await Member.importPolicyMembers(policy, [{email: 'user@gmail.com', role: CONST.POLICY.ROLE.USER}], true);

            expect(importFinalModal.pendingMessageKey).toBe('spreadsheet.importMembersRolePermissionWarning');
        });

        it('should show a "multiple members added message" when multiple new members are added', async () => {
            // Given a workspace
            const policyID = '1';
            const policy = createRandomPolicy(Number(policyID));

            // When importing multiple new members to the workspace
            const importFinalModal = await Member.importPolicyMembers(policy, [
                {email: 'user@gmail.com', role: 'user'},
                {email: 'user2@gmail.com', role: 'user'},
            ]);

            // Then it should show the plural member added success message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersAdded');
            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 2});
        });

        it('should show a "no members added/updated message" when no new members are added or updated', async () => {
            // Given a workspace
            const policyID = '1';
            const userEmail = 'user@gmail.com';
            const userRole = 'user';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [userEmail]: {
                        role: userRole,
                    },
                },
            };

            // When importing 1 existing member to the workspace with the same role
            const importFinalModal = await Member.importPolicyMembers(policy, [{email: userEmail, role: userRole}]);

            // Then it should show the no member added/updated message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersNoneAddedOrUpdated');
            expect(importFinalModal.promptKeyParams).toStrictEqual(undefined);
        });

        it('should show a "single member updated message" when a member is updated', async () => {
            // Given a workspace
            const policyID = '1';
            const userEmail = 'user@gmail.com';
            const userRole = 'user';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [userEmail]: {
                        role: userRole,
                    },
                },
            };

            // When importing 1 existing member with a different role
            const importFinalModal = await Member.importPolicyMembers(policy, [{email: userEmail, role: 'admin'}]);

            // Then it should show the singular member updated success message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersUpdated');
            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 1});
        });

        it('should show a "multiple members updated message" when multiple members are updated', async () => {
            // Given a workspace
            const policyID = '1';
            const userEmail = 'user@gmail.com';
            const userRole = 'user';
            const userEmail2 = 'user2@gmail.com';
            const userRole2 = 'user';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [userEmail]: {
                        role: userRole,
                    },
                    [userEmail2]: {
                        role: userRole2,
                    },
                },
            };

            // When importing multiple existing members with a different role
            const importFinalModal = await Member.importPolicyMembers(policy, [
                {email: userEmail, role: 'admin'},
                {email: userEmail2, role: 'admin'},
            ]);

            // Then it should show the plural member updated success message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersUpdated');
            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 2});
        });

        it('should show a "single member added and updated message" when a member is both added and updated', async () => {
            // Given a workspace
            const policyID = '1';
            const userEmail = 'user@gmail.com';
            const userRole = 'user';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [userEmail]: {
                        role: userRole,
                    },
                },
            };

            // When importing 1 new member and 1 existing member with a different role
            const importFinalModal = await Member.importPolicyMembers(policy, [
                {email: 'new_user@gmail.com', role: 'user'},
                {email: userEmail, role: 'admin'},
            ]);

            // Then it should show the singular member added and updated success message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersAddedAndUpdated');
            expect(importFinalModal.promptKeyParams).toStrictEqual({added: 1, updated: 1});
        });

        it('should show a "multiple members added and updated message" when multiple members are both added and updated', async () => {
            // Given a workspace
            const policyID = '1';
            const userEmail = 'user@gmail.com';
            const userRole = 'user';
            const userEmail2 = 'user2@gmail.com';
            const userRole2 = 'user';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                employeeList: {
                    [userEmail]: {
                        role: userRole,
                    },
                    [userEmail2]: {
                        role: userRole2,
                    },
                },
            };

            // When importing multiple new members and multiple existing members with a different role
            const importFinalModal = await Member.importPolicyMembers(policy, [
                {email: 'new_user@gmail.com', role: 'user'},
                {email: 'new_user2@gmail.com', role: 'user'},
                {email: userEmail, role: 'admin'},
                {email: userEmail2, role: 'admin'},
            ]);

            // Then it should show the plural member added and updated success message
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersAddedAndUpdated');
            expect(importFinalModal.promptKeyParams).toStrictEqual({added: 2, updated: 2});
        });

        it('should keep DYNAMIC_EXTERNAL approval mode when importing members with approval fields into a Dynamic External Workflow policy', async () => {
            // Given a Control workspace that uses a Dynamic External Workflow
            const policyID = '1';
            const approverEmail = 'approver@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                employeeList: {
                    [approverEmail]: {
                        email: approverEmail,
                        role: CONST.POLICY.ROLE.USER,
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            // When importing a member who submits to another member, which would switch a non-DEW Control policy to ADVANCED
            await Member.importPolicyMembers(policy, [{email: 'user@gmail.com', role: CONST.POLICY.ROLE.USER, submitsTo: approverEmail}]);
            await waitForBatchedUpdates();

            // Then approvalMode stays DYNAMIC_EXTERNAL because the backend keeps the policy on DEW
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL);
        });

        it('should switch a non-DEW Control policy to ADVANCED approval mode when importing members with approval fields', async () => {
            // Given a Control workspace on BASIC approvals
            const policyID = '1';
            const approverEmail = 'approver@gmail.com';
            const policy = {
                ...createRandomPolicy(Number(policyID)),
                type: CONST.POLICY.TYPE.CORPORATE,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                employeeList: {
                    [approverEmail]: {
                        email: approverEmail,
                        role: CONST.POLICY.ROLE.USER,
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            // When importing a member who submits to another member
            await Member.importPolicyMembers(policy, [{email: 'user@gmail.com', role: CONST.POLICY.ROLE.USER, submitsTo: approverEmail}]);
            await waitForBatchedUpdates();

            // Then approvalMode becomes ADVANCED because custom submitsTo values need advanced approvals
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
        });

        it('moves members into the workflows of their imported approvers once they are imported', async () => {
            // Given a member who submits to the owner
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            const managerEmail = 'manager@gmail.com';
            const policy = {
                ...createRandomPolicy(1),
                owner: ownerEmail,
                approver: ownerEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            };

            // When the spreadsheet lists a manager as their only approver
            const importFinalModal = await Member.importPolicyMembers(policy, [{email: userEmail, role: CONST.POLICY.ROLE.USER, approvers: [{email: managerEmail}]}], false, {});
            await waitForBatchedUpdates();

            // Then the import leaves their employeeList approval fields alone
            expect(getJSONRequestParameter(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_MEMBERS_SPREADSHEET, 'employees')).toEqual([{email: userEmail, role: CONST.POLICY.ROLE.USER}]);

            // And the approval workflow rules route their reports to the manager
            const rules = getJSONRequestParameter(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW, 'rules');
            expect(Object.values(rules ?? {})).toContainEqual(
                expect.objectContaining({
                    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [userEmail]},
                    actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: managerEmail}]),
                }),
            );

            // And the new approvers count as an update
            expect(importFinalModal.promptKey).toBe('spreadsheet.importMembersUpdated');
        });

        it('leaves the approval workflow rules alone when the exported approvers are imported back unchanged', async () => {
            // Given a rule-based default workflow where everyone submits to the owner, and a custom workflow for one member
            const ownerEmail = 'owner@gmail.com';
            const userEmail = 'user@gmail.com';
            const customMemberEmail = 'custom@gmail.com';
            const managerEmail = 'manager@gmail.com';
            const policy = {
                ...createRandomPolicy(1),
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    [userEmail]: {email: userEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [customMemberEmail]: {email: customMemberEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                    [managerEmail]: {email: managerEmail, role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            };
            const defaultWorkflowRules = buildApprovalWorkflowRules({
                members: [ownerEmail, userEmail, managerEmail].map((email) => ({email, displayName: email})),
                approvers: [{email: ownerEmail, displayName: ownerEmail}],
                isDefault: true,
            });
            const customWorkflowRules = buildApprovalWorkflowRules({
                members: [{email: customMemberEmail, displayName: customMemberEmail}],
                approvers: [{email: managerEmail, displayName: managerEmail}],
                isDefault: false,
            });
            const rules = Object.fromEntries(
                [...defaultWorkflowRules, ...customWorkflowRules].map((rule, index) => [
                    `${ONYXKEYS.COLLECTION.RULE}${index + 1}`,
                    {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policy.id},
                ]),
            );

            // When the spreadsheet exported from them is imported back without changes
            await Member.importPolicyMembers(
                policy,
                [
                    {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, approvers: [{email: ownerEmail}]},
                    {email: userEmail, role: CONST.POLICY.ROLE.USER, approvers: [{email: ownerEmail}]},
                    {email: managerEmail, role: CONST.POLICY.ROLE.USER, approvers: [{email: ownerEmail}]},
                    {email: customMemberEmail, role: CONST.POLICY.ROLE.USER, approvers: [{email: managerEmail}]},
                ],
                false,
                rules,
            );
            await waitForBatchedUpdates();

            // Then no rule is rewritten, because rewriting would take everyone out of the default workflow's rules and delete them
            expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_APPROVAL_WORKFLOW)).toHaveLength(0);
        });
    });

    describe('setWorkspaceInviteMembersDraft', () => {
        it('should save member selections to draft storage', async () => {
            // Given a policy ID and member selections
            const policyID = '1';
            const user1Email = 'user1@example.com';
            const user1AccountID = 1234;
            const user2Email = 'user2@example.com';
            const user2AccountID = 1235;
            const invitedEmailsToAccountIDs = {
                [user1Email]: user1AccountID,
                [user2Email]: user2AccountID,
            };

            // When setWorkspaceInviteMembersDraft is called
            Member.setWorkspaceInviteMembersDraft(policyID, invitedEmailsToAccountIDs);
            await waitForBatchedUpdates();

            // Then the draft should be saved to the correct Onyx key
            const draft = await new Promise<InvitedEmailsToAccountIDs | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(draft).toBeDefined();
            expect(draft?.[user1Email]).toBe(user1AccountID);
            expect(draft?.[user2Email]).toBe(user2AccountID);
        });

        it('should clear the previous arrangement choice when starting a new invite selection', async () => {
            // Given a work-arrangement selection left by a previous invite for this workspace
            const policyID = '1';
            // The type for this collection key is represented by the collection prefix, not its generated member keys.
            const arrangementDraftKey = `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT}${policyID}` as OnyxKey;
            const inviteeEmail = 'new-user@example.com';
            await Onyx.set(arrangementDraftKey, true);
            await waitForBatchedUpdates();

            // When a new set of invitees is selected
            Member.setWorkspaceInviteMembersDraft(policyID, {[inviteeEmail]: 1234});
            await waitForBatchedUpdates();

            // Then the new invite falls back to the workspace arrangement default
            expect(await getOnyxValue(arrangementDraftKey)).toBeFalsy();
        });

        it('should update existing draft with new selections', async () => {
            // Given an existing draft
            const policyID = '1';
            const user1Email = 'user1@example.com';
            const user1AccountID = 1234;
            const initialDraft = {
                [user1Email]: user1AccountID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`, initialDraft);
            await waitForBatchedUpdates();

            // When new selections are saved
            const user2Email = 'user2@example.com';
            const user2AccountID = 1235;
            const user3Email = 'user3@example.com';
            const user3AccountID = 1236;
            const newSelections = {
                [user2Email]: user2AccountID,
                [user3Email]: user3AccountID,
            };

            Member.setWorkspaceInviteMembersDraft(policyID, newSelections);
            await waitForBatchedUpdates();

            // Then the draft should be updated (not merged)
            const draft = await new Promise<Record<string, number> | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(draft).toBeDefined();
            expect(draft?.[user2Email]).toBe(user2AccountID);
            expect(draft?.[user3Email]).toBe(user3AccountID);
            // Old user1 should be replaced (not merged)
            expect(draft?.[user1Email]).toBeUndefined();
        });

        it('should handle empty selections', async () => {
            // Given an existing draft
            const policyID = '1';
            const user1Email = 'user1@example.com';
            const user1AccountID = 1234;
            const initialDraft = {
                [user1Email]: user1AccountID,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`, initialDraft);
            await waitForBatchedUpdates();

            // When empty selections are saved
            const emptySelections = {};

            Member.setWorkspaceInviteMembersDraft(policyID, emptySelections);
            await waitForBatchedUpdates();

            // Then the draft should be set to empty object
            const draft = await new Promise<Record<string, number> | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(draft).toBeDefined();
            expect(Object.keys(draft ?? {}).length).toBe(0);
        });

        it('should save draft for multiple different workspaces independently', async () => {
            // Given two different workspace IDs
            const policyID1 = '1';
            const policyID2 = '2';
            const user1Email = 'user1@example.com';
            const user1AccountID = 1234;
            const user2Email = 'user2@example.com';
            const user2AccountID = 1235;

            const draft1 = {[user1Email]: user1AccountID};
            const draft2 = {[user2Email]: user2AccountID};

            // When drafts are saved for both workspaces
            Member.setWorkspaceInviteMembersDraft(policyID1, draft1);
            Member.setWorkspaceInviteMembersDraft(policyID2, draft2);
            await waitForBatchedUpdates();

            // Then each workspace should have its own independent draft
            const savedDraft1 = await new Promise<Record<string, number> | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID1}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            const savedDraft2 = await new Promise<Record<string, number> | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID2}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(savedDraft1?.[user1Email]).toBe(user1AccountID);
            expect(savedDraft1?.[user2Email]).toBeUndefined();

            expect(savedDraft2?.[user2Email]).toBe(user2AccountID);
            expect(savedDraft2?.[user1Email]).toBeUndefined();
        });

        it('should handle large number of selected members', async () => {
            // Given a large selection of members
            const policyID = '1';
            const largeSelection: Record<string, number> = {};

            // Create 100 members
            for (let i = 1; i <= 100; i++) {
                largeSelection[`user${i}@example.com`] = 1000 + i;
            }

            // When the large selection is saved
            Member.setWorkspaceInviteMembersDraft(policyID, largeSelection);
            await waitForBatchedUpdates();

            // Then all members should be saved correctly
            const draft = await new Promise<Record<string, number> | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(draft).toBeDefined();
            expect(Object.keys(draft ?? {}).length).toBe(100);
            expect(draft?.['user1@example.com']).toBe(1001);
            expect(draft?.['user50@example.com']).toBe(1050);
            expect(draft?.['user100@example.com']).toBe(1100);
        });

        it('should preserve accountID as number type in draft', async () => {
            // Given member selections with number accountIDs
            const policyID = '1';
            const userEmail = 'user@example.com';
            const userAccountID = 1234;
            const invitedEmailsToAccountIDs = {
                [userEmail]: userAccountID,
            };

            // When the draft is saved
            Member.setWorkspaceInviteMembersDraft(policyID, invitedEmailsToAccountIDs);
            await waitForBatchedUpdates();

            // Then the accountID should remain as a number (not string)
            const draft = await new Promise<Record<string, number> | null | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(draft).toBeDefined();
            expect(typeof draft?.[userEmail]).toBe('number');
            expect(draft?.[userEmail]).toBe(1234);
            expect(draft?.[userEmail]).not.toBe('1234');
        });
    });

    describe('setWorkspaceInviteApproverDraft', () => {
        it('should save approver email to draft storage', async () => {
            // Given a policy ID and approver email
            const policyID = '1';
            const approverEmail = 'approver@example.com';

            // When setWorkspaceInviteApproverDraft is called
            Member.setWorkspaceInviteApproverDraft(policyID, approverEmail);
            await waitForBatchedUpdates();

            // Then the draft should be saved to the correct Onyx key
            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);
            expect(draft).toBe(approverEmail);
        });

        it('should update existing draft with new approver', async () => {
            // Given an existing approver draft
            const policyID = '1';
            const initialApprover = 'initial@example.com';

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`, initialApprover);
            await waitForBatchedUpdates();

            // When a new approver is saved
            const newApprover = 'newapprover@example.com';
            Member.setWorkspaceInviteApproverDraft(policyID, newApprover);
            await waitForBatchedUpdates();

            // Then the draft should be updated
            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);
            expect(draft).toBe(newApprover);
        });

        it('should save draft for multiple different workspaces independently', async () => {
            // Given two different workspace IDs
            const policyID1 = '1';
            const policyID2 = '2';
            const approver1 = 'approver1@example.com';
            const approver2 = 'approver2@example.com';

            // When drafts are saved for both workspaces
            Member.setWorkspaceInviteApproverDraft(policyID1, approver1);
            Member.setWorkspaceInviteApproverDraft(policyID2, approver2);
            await waitForBatchedUpdates();

            // Then each workspace should have its own independent draft
            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID1}`);
            const draft2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID2}`);
            expect(draft1).toBe(approver1);
            expect(draft2).toBe(approver2);
        });

        it('should not save draft when approver email is empty string', async () => {
            // Given a policy ID with an existing approver draft
            const policyID = '1';
            const existingApprover = 'existing@example.com';

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`, existingApprover);
            await waitForBatchedUpdates();

            // When setWorkspaceInviteApproverDraft is called with empty string
            Member.setWorkspaceInviteApproverDraft(policyID, '');
            await waitForBatchedUpdates();

            // Then the existing draft should remain unchanged
            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);
            expect(draft).toBe(existingApprover);
        });
    });

    describe('clearWorkspaceInviteApproverDraft', () => {
        it('should clear the approver draft', async () => {
            // Given an existing approver draft
            const policyID = '1';
            const approverEmail = 'approver@example.com';

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`, approverEmail);
            await waitForBatchedUpdates();

            const initialDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);
            expect(initialDraft).toBe(approverEmail);

            // When clearWorkspaceInviteApproverDraft is called
            Member.clearWorkspaceInviteApproverDraft(policyID);
            await waitForBatchedUpdates();

            // Then the draft should be cleared
            const clearedDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);
            expect(clearedDraft).toBeFalsy();
        });

        it('should only clear draft for specified workspace', async () => {
            // Given approver drafts for two workspaces
            const policyID1 = '1';
            const policyID2 = '2';
            const approver1 = 'approver1@example.com';
            const approver2 = 'approver2@example.com';

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID1}`, approver1);
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID2}`, approver2);
            await waitForBatchedUpdates();

            // When clearing draft for only one workspace
            Member.clearWorkspaceInviteApproverDraft(policyID1);
            await waitForBatchedUpdates();

            // Then only that workspace's draft should be cleared
            const draft1 = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID1}`);
            const draft2 = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID2}`);
            expect(draft1).toBeFalsy();
            expect(draft2).toBe(approver2);
        });
    });

    describe('clearInviteDraft', () => {
        it('should clear all invite drafts including members, role, and approver', async () => {
            // Given existing drafts for members, role, and approver
            const policyID = '1';
            const memberEmail = 'member@example.com';
            const membersDraft = {[memberEmail]: 123};
            const roleDraft = CONST.POLICY.ROLE.ADMIN;
            const approverDraft = 'approver@example.com';

            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`, membersDraft);
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${policyID}`, roleDraft);
            await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`, approverDraft);
            await waitForBatchedUpdates();

            // When clearInviteDraft is called
            Member.clearInviteDraft(policyID);
            await waitForBatchedUpdates();

            // Then all drafts should be cleared
            const clearedMembersDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`);
            const clearedRoleDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${policyID}`);
            const clearedApproverDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);

            // Members draft is set to empty object, role and approver drafts are cleared (null/undefined)
            expect(clearedMembersDraft).toEqual({});
            expect(clearedRoleDraft).toBeFalsy();
            expect(clearedApproverDraft).toBeFalsy();
        });
    });

    describe('imported spreadsheet member role (migrated @react-navigation role picker, #90855)', () => {
        it('setImportedSpreadsheetMemberRole stores the selected role in Onyx', async () => {
            Member.setImportedSpreadsheetMemberRole(CONST.POLICY.ROLE.ADMIN);
            await waitForBatchedUpdates();

            const role = await getOnyxValue(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE);

            // The role is now lifted into Onyx (previously it lived only in the parent's useState)
            expect(role).toBe(CONST.POLICY.ROLE.ADMIN);
        });

        it('setImportedSpreadsheetMemberData stores the imported member data in Onyx', async () => {
            const memberData = [{email: 'importtest@example.com', role: '', submitsTo: '', forwardsTo: ''}];
            Member.setImportedSpreadsheetMemberData(memberData);
            await waitForBatchedUpdates();

            const storedData = await getOnyxValue(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_DATA);

            expect(storedData).toEqual(memberData);
        });

        it('clearImportedSpreadsheetMemberData clears BOTH the member data and the lifted role, so re-entering the import flow resets the role to its default', async () => {
            // Simulate an in-progress import where a non-default role (Admin) was picked
            Member.setImportedSpreadsheetMemberData([{email: 'importtest@example.com', role: '', submitsTo: '', forwardsTo: ''}]);
            Member.setImportedSpreadsheetMemberRole(CONST.POLICY.ROLE.ADMIN);
            await waitForBatchedUpdates();
            expect(await getOnyxValue(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE)).toBe(CONST.POLICY.ROLE.ADMIN);

            // The unmount cleanup (ImportedMembersConfirmationPage) / re-entering the flow must clear both keys
            Member.clearImportedSpreadsheetMemberData();
            await waitForBatchedUpdates();

            expect(await getOnyxValue(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_DATA)).toBeFalsy();
            expect(await getOnyxValue(ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE)).toBeFalsy();
        });
    });
});
