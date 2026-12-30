/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import {act, renderHook} from '@testing-library/react-native';

import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import useParentReport from '@hooks/useParentReport';
import useReportIsArchived from '@hooks/useReportIsArchived';

import * as ReportModule from '@libs/actions/Report';
import {
    canActionTask,
    canDeleteTaskAsPolicyAdmin,
    canModifyTask,
    completeTask,
    completeTestDriveTask,
    createTaskAndNavigate,
    createTaskFromMarkdown,
    editTask,
    editTaskAssignee,
    getAssignee,
    getFinishOnboardingTaskOnyxData,
    getShareDestination,
} from '@libs/actions/Task';
import {deleteTask, getNavigationUrlOnTaskDelete} from '@libs/actions/TaskDeletion';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getReportName} from '@libs/ReportNameUtils';
import * as ReportUtils from '@libs/ReportUtils';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Policy, Report, ReportAction} from '@src/types/onyx';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {getFakeReport, getFakeReportAction} from '../utils/LHNTestUtils';
import {formatPhoneNumber, getGlobalFetchMock, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Mock API and Navigation
jest.mock('@libs/API');
jest.mock('@libs/Navigation/Navigation');
jest.mock('@libs/Sound');
jest.mock('@libs/ErrorUtils');
jest.mock('@libs/actions/Welcome');
// Keep OnyxDerived real initialization below
jest.mock('@components/LocaleContextProvider');

const mockWrite = jest.mocked(API.write);

type ReportActionsKey = `${typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS}${string}`;

type ReportKey = `${typeof ONYXKEYS.COLLECTION.REPORT}${string}`;

function getRequiredWriteOnyxData(callIndex = 0): OnyxData<OnyxKey> {
    const onyxData = mockWrite.mock.calls.at(callIndex)?.[2];
    if (!onyxData) {
        throw new Error(`API.write call ${callIndex} did not include Onyx data`);
    }
    return onyxData;
}

function getRequiredOnyxUpdate(onyxData: OnyxData<OnyxKey>, dataType: 'optimisticData' | 'failureData', key: ReportActionsKey): OnyxUpdate<ReportActionsKey>;
function getRequiredOnyxUpdate(onyxData: OnyxData<OnyxKey>, dataType: 'optimisticData' | 'failureData', key: ReportKey): OnyxUpdate<ReportKey>;
function getRequiredOnyxUpdate(onyxData: OnyxData<OnyxKey>, dataType: 'optimisticData' | 'failureData', key: OnyxKey): OnyxUpdate<OnyxKey> {
    const updates = onyxData[dataType];
    if (!updates) {
        throw new Error(`API.write Onyx data did not include ${dataType}`);
    }

    const update = updates.find((candidate) => candidate.key === key);
    if (!update) {
        throw new Error(`API.write ${dataType} did not include ${key}`);
    }
    return update;
}

function getRequiredReportAction(update: OnyxUpdate<ReportActionsKey>, actionName: ReportAction['actionName']) {
    if (update.onyxMethod !== Onyx.METHOD.MERGE || !update.value) {
        throw new Error(`Expected a report actions MERGE update for ${update.key}`);
    }

    const reportAction = Object.values(update.value).find((action) => action?.actionName === actionName);
    if (!reportAction) {
        throw new Error(`Expected ${actionName} report action in ${update.key}`);
    }
    return reportAction;
}

// ReportUtils spies used in createTaskAndNavigate tests
const mockBuildOptimisticTaskReport = jest.fn();
const mockBuildOptimisticCreatedReportAction = jest.fn();
const mockBuildOptimisticTaskCommentReportAction = jest.fn();
const mockGetTaskAssigneeChatOnyxData = jest.fn();
const mockIsHiddenForCurrentUser = jest.fn();
const mockFormatReportLastMessageText = jest.fn();
jest.spyOn(ReportUtils, 'buildOptimisticTaskReport').mockImplementation(mockBuildOptimisticTaskReport);
jest.spyOn(ReportUtils, 'buildOptimisticCreatedReportAction').mockImplementation(mockBuildOptimisticCreatedReportAction);
jest.spyOn(ReportUtils, 'buildOptimisticTaskCommentReportAction').mockImplementation(mockBuildOptimisticTaskCommentReportAction);
jest.spyOn(ReportUtils, 'getTaskAssigneeChatOnyxData').mockImplementation(mockGetTaskAssigneeChatOnyxData);
jest.spyOn(ReportUtils, 'isHiddenForCurrentUser').mockImplementation(mockIsHiddenForCurrentUser);
jest.spyOn(ReportUtils, 'formatReportLastMessageText').mockImplementation(mockFormatReportLastMessageText);

// Spy on API.write but allow calls to go through
const writeSpy = jest.spyOn(API, 'write');

// A report actions map containing a single visible comment — used to exercise the real
// doesReportHaveVisibleActions instead of mocking it.
const REPORT_ACTIONS_WITH_VISIBLE_COMMENT: Record<string, ReportAction> = {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    '1': {
        reportActionID: '1',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        created: '2025-01-01 00:00:00.000',
        message: [{type: 'COMMENT', html: 'hello', text: 'hello'}],
    },
};

OnyxUpdateManager();
describe('actions/Task', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        initOnyxDerivedValues();
        await waitForBatchedUpdatesWithAct();
    });

    describe('canModify and canAction task', () => {
        const managerAccountID = 1;
        const employeeAccountID = 2;
        const taskAssigneeAccountID = 3;

        // TaskReport with a non-archived parent
        const taskReport = {...getFakeReport([managerAccountID, employeeAccountID]), type: CONST.REPORT.TYPE.TASK};
        const taskReportParent = getFakeReport([managerAccountID, employeeAccountID]);

        // Cancelled Task report with a non-archived parent
        const taskReportCancelled = {...getFakeReport([managerAccountID, employeeAccountID]), type: CONST.REPORT.TYPE.TASK};
        const taskReportCancelledParent = getFakeReport([managerAccountID, employeeAccountID]);

        // Task report with an archived parent
        const taskReportArchived = {...getFakeReport([managerAccountID, employeeAccountID]), type: CONST.REPORT.TYPE.TASK};
        const taskReportArchivedParent = getFakeReport([managerAccountID, employeeAccountID]);

        // This report has no parent
        const taskReportWithNoParent = {...getFakeReport([managerAccountID, employeeAccountID]), type: CONST.REPORT.TYPE.TASK};

        // Set the manager as the owner of each report
        taskReport.ownerAccountID = managerAccountID;
        taskReportCancelled.ownerAccountID = managerAccountID;
        taskReportArchived.ownerAccountID = managerAccountID;
        taskReportWithNoParent.ownerAccountID = managerAccountID;

        // Set the parent report ID of each report
        taskReport.parentReportID = taskReportParent.reportID;
        taskReportCancelled.parentReportID = taskReportCancelledParent.reportID;
        taskReportArchived.parentReportID = taskReportArchivedParent.reportID;

        // This is what indicates that the report is a cancelled task report (see ReportUtils.isCanceledTaskReport())
        taskReportCancelled.isDeletedParentAction = true;

        beforeAll(async () => {
            Onyx.init({
                keys: ONYXKEYS,
            });
            initOnyxDerivedValues();

            // Store all the necessary data in Onyx
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportWithNoParent.reportID}`, taskReportWithNoParent);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReport.reportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportParent.reportID}`, taskReportParent);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportCancelled.reportID}`, taskReportCancelled);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportCancelledParent.reportID}`, taskReportCancelledParent);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportArchived.reportID}`, taskReportArchived);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportArchivedParent.reportID}`, taskReportArchivedParent);

                // This is what indicates that a report is archived (see ReportUtils.isArchivedReport())
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${taskReportArchivedParent.reportID}`, {
                    private_isArchived: new Date().toString(),
                });
            });

            await waitForBatchedUpdatesWithAct();
        });

        describe('canModifyTask', () => {
            it('returns false if the user modifying the task is not the author', () => {
                // Simulate how components call canModifyTask() by using the hook useReportIsArchived() to see if the report is archived
                const {result: isReportArchived} = renderHook(() => useReportIsArchived(taskReport?.parentReportID));
                expect(canModifyTask(taskReport, employeeAccountID, isReportArchived.current)).toBe(false);
            });
            it('returns false if the parent report is archived', () => {
                const {result: isReportArchived} = renderHook(() => useReportIsArchived(taskReportArchived?.parentReportID));
                expect(canModifyTask(taskReportArchived, managerAccountID, isReportArchived.current)).toBe(false);
            });
            it('returns false if the report is a cancelled task report', () => {
                const {result: isReportArchived} = renderHook(() => useReportIsArchived(taskReportCancelled?.parentReportID));
                expect(canModifyTask(taskReportCancelled, managerAccountID, isReportArchived.current)).toBe(false);
            });
            it('returns true if the user modifying the task is the author and the parent report is not archived or cancelled', () => {
                const {result: isReportArchived} = renderHook(() => useReportIsArchived(taskReport?.parentReportID));
                expect(canModifyTask(taskReport, managerAccountID, isReportArchived.current)).toBe(true);
            });
        });

        describe('canActionTask', () => {
            it('returns false if there is no logged in user', () => {
                expect(canActionTask(taskReportCancelled, undefined)).toBe(false);
            });

            it('returns false if parentReport is undefined and taskReport has no parentReportID', () => {
                const task = {
                    ...taskReport,
                    parentReportID: undefined,
                };

                expect(canActionTask(task, undefined, taskAssigneeAccountID, undefined, false)).toBe(false);
            });

            it('returns false if the report is a cancelled task report', () => {
                // The accountID doesn't matter here because the code will do an early return for the cancelled report
                expect(canActionTask(taskReportCancelled, undefined, 0)).toBe(false);
            });

            it('returns false if the report has an archived parent report', () => {
                // The accountID doesn't matter here because the code will do an early return for the archived report
                expect(canActionTask(taskReportArchived, undefined, 0)).toBe(false);
            });

            it('returns true if the user is the author (no assignee)', () => {
                const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                expect(canActionTask(taskReport, undefined, managerAccountID, parentReport.current, isParentReportArchived.current)).toBe(true);
            });

            it('returns true if the user is a participant of the parent report and the task has no assignee', () => {
                const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                expect(canActionTask(taskReport, undefined, employeeAccountID, parentReport.current, isParentReportArchived.current)).toBe(true);
            });

            it('returns false if the user is not a participant of the parent report and the task has no assignee', () => {
                const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                const nonParticipantAccountID = 999;
                expect(canActionTask(taskReport, undefined, nonParticipantAccountID, parentReport.current, isParentReportArchived.current)).toBe(false);
            });

            // Looking up the task assignee is usually based on the report action
            describe('testing with report action', () => {
                beforeAll(async () => {
                    taskReport.parentReportActionID = 'a1';
                    await act(async () => {
                        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReport.reportID}`, taskReport);

                        // Given that the task is assigned to a user who is not the author of the task
                        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${taskReport.parentReportID}`, {
                            a1: {
                                ...getFakeReportAction(),
                                reportID: taskReport.parentReportID,
                                childManagerAccountID: taskAssigneeAccountID,
                            },
                        });
                    });

                    await waitForBatchedUpdatesWithAct();
                });

                it('returns false if the logged in user is not the author or the one assigned to the task', () => {
                    const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                    const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                    const parentReportAction = {
                        ...getFakeReportAction(),
                        reportID: taskReport.parentReportID,
                        childManagerAccountID: taskAssigneeAccountID,
                    };
                    expect(canActionTask(taskReport, parentReportAction, employeeAccountID, parentReport.current, isParentReportArchived.current)).toBe(false);
                });

                it('returns true if the logged in user is the one assigned to the task', () => {
                    const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                    const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                    const parentReportAction = {
                        ...getFakeReportAction(),
                        reportID: taskReport.parentReportID,
                        childManagerAccountID: taskAssigneeAccountID,
                    };
                    expect(canActionTask(taskReport, parentReportAction, taskAssigneeAccountID, parentReport.current, isParentReportArchived.current)).toBe(true);
                });
            });

            // Some old reports might only have report.managerID so be sure it's still supported
            describe('testing with report.managerID', () => {
                beforeAll(async () => {
                    taskReport.managerID = taskAssigneeAccountID;
                    await act(async () => {
                        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReport.reportID}`, taskReport);
                    });
                });

                it('returns false if the logged in user is not the author or the one assigned to the task', () => {
                    const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                    const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                    expect(canActionTask(taskReport, undefined, employeeAccountID, parentReport.current, isParentReportArchived.current)).toBe(false);
                });

                it('returns true if the logged in user is the one assigned to the task', () => {
                    const {result: parentReport} = renderHook(() => useParentReport(taskReport.reportID));
                    const {result: isParentReportArchived} = renderHook(() => useReportIsArchived(parentReport.current?.reportID));
                    expect(canActionTask(taskReport, undefined, taskAssigneeAccountID, parentReport.current, isParentReportArchived.current)).toBe(true);
                });
            });
        });
    });

    describe('canDeleteTaskAsPolicyAdmin', () => {
        const adminAccountID = 1;
        const employeeAccountID = 2;
        const guideAccountID = 3;
        const adminPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), role: CONST.POLICY.ROLE.ADMIN};
        const policyRoom: Report = {...getFakeReport([adminAccountID, employeeAccountID]), chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM};
        const adminsRoom: Report = {...getFakeReport([adminAccountID, employeeAccountID]), chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS};
        const employeeTask: Report = {...getFakeReport([adminAccountID, employeeAccountID]), type: CONST.REPORT.TYPE.TASK, ownerAccountID: employeeAccountID};

        it('lets an admin delete a task someone else created in a workspace room', () => {
            expect(canDeleteTaskAsPolicyAdmin(employeeTask, policyRoom, adminPolicy, [])).toBe(true);
            expect(canDeleteTaskAsPolicyAdmin(employeeTask, adminsRoom, adminPolicy, [])).toBe(true);
        });

        it('does not let a non-admin delete the task', () => {
            expect(canDeleteTaskAsPolicyAdmin(employeeTask, policyRoom, {...adminPolicy, role: CONST.POLICY.ROLE.USER}, [])).toBe(false);
        });

        it('does not apply to personal workspaces or to chats that are not workspace rooms', () => {
            expect(canDeleteTaskAsPolicyAdmin(employeeTask, policyRoom, {...adminPolicy, type: CONST.POLICY.TYPE.PERSONAL}, [])).toBe(false);
            expect(canDeleteTaskAsPolicyAdmin(employeeTask, getFakeReport([adminAccountID, employeeAccountID]), adminPolicy, [])).toBe(false);
        });

        it('does not let an admin delete a task in an archived room', () => {
            expect(canDeleteTaskAsPolicyAdmin(employeeTask, policyRoom, adminPolicy, [], true)).toBe(false);
        });

        it('does not let an admin delete a Guide or Concierge setup task in #admins', () => {
            expect(canDeleteTaskAsPolicyAdmin({...employeeTask, ownerAccountID: CONST.ACCOUNT_ID.CONCIERGE}, adminsRoom, adminPolicy, [])).toBe(false);
            expect(canDeleteTaskAsPolicyAdmin({...employeeTask, ownerAccountID: guideAccountID}, adminsRoom, adminPolicy, [guideAccountID])).toBe(false);
        });
    });

    describe('completeTestDriveTask', () => {
        const accountID = 2;
        const conciergeChatReport: Report = getFakeReport([accountID, CONST.ACCOUNT_ID.CONCIERGE]);
        const testDriveTaskReport: Report = {...getFakeReport(), ownerAccountID: accountID};
        it('Completes test drive task', () => {
            completeTestDriveTask(testDriveTaskReport, conciergeChatReport, false, accountID, false, undefined, undefined);
            expect(Object.values(getFinishOnboardingTaskOnyxData(testDriveTaskReport, conciergeChatReport, false, 0, false, undefined, undefined)).length).toBe(0);
        });
    });

    describe('getFinishOnboardingTaskOnyxData', () => {
        const DELEGATE_ACCOUNT_ID = 999;
        const parentReport: Report = getFakeReport();
        const taskReport: Report = {...getFakeReport(), type: CONST.REPORT.TYPE.TASK, ownerAccountID: 1, managerID: 2, parentReportID: parentReport.reportID};
        beforeEach(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.SESSION, {email: 'user1@gmail.com', accountID: 2});
            await waitForBatchedUpdates();
        });
        it('Return not empty object', () => {
            expect(Object.values(getFinishOnboardingTaskOnyxData(taskReport, parentReport, false, 2, false, undefined, undefined)).length).toBeGreaterThan(0);
        });
        it('Return empty object', () => {
            expect(Object.values(getFinishOnboardingTaskOnyxData(taskReport, parentReport, true, 2, false, undefined, undefined)).length).toBe(0);
        });
        it('forwards delegateAccountID when delegateAccountID is provided', () => {
            // Given an onboarding task and no personal details for the copilot, so only the passed accountID can identify them
            // When the copilot finishes the onboarding task
            const onyxData = getFinishOnboardingTaskOnyxData(taskReport, parentReport, false, 2, false, undefined, DELEGATE_ACCOUNT_ID);
            // Then the optimistic TASK_COMPLETED action carries the copilot's accountID
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${taskReport.reportID}`);
            const completedAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED);
            expect(completedAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });
        it('does not set delegateAccountID when delegateAccountID is undefined', () => {
            // Given an onboarding task and no copilot
            // When the user finishes the onboarding task
            const onyxData = getFinishOnboardingTaskOnyxData(taskReport, parentReport, false, 2, false, undefined, undefined);
            // Then the optimistic TASK_COMPLETED action has no copilot
            const reportActionsUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${taskReport.reportID}`);
            const completedAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED);
            expect(completedAction.delegateAccountID).toBeUndefined();
        });
    });

    describe('createTaskAndNavigate', () => {
        const mockParentReportID = 'parent_report_123';
        const mockTitle = 'Test Task';
        const mockDescription = 'This is a test task description';
        const mockAssigneeEmail = 'assignee@example.com';
        const mockAssigneeAccountID = 456;
        const mockPolicyID = 'policy_123';
        const mockCurrentUserAccountID = 123;
        const mockCurrentUserEmail = 'creator@example.com';
        const mockCurrentUserDisplayName = 'Creator User';
        const mockCurrentUserAvatar = 'https://example.com/avatar.png';

        beforeEach(async () => {
            jest.clearAllMocks();
            writeSpy.mockClear();

            global.fetch = getGlobalFetchMock();

            // Setup ReportUtils mocks
            mockBuildOptimisticTaskReport.mockImplementation((...args: unknown[]) => {
                const parentChatType = args.at(7);

                return {
                    reportID: 'task_report_123',
                    reportName: mockTitle,
                    description: mockDescription,
                    managerID: mockAssigneeAccountID,
                    type: CONST.REPORT.TYPE.TASK,
                    parentReportID: mockParentReportID,
                    ...(parentChatType === CONST.REPORT.CHAT_TYPE.POLICY_ADMINS && {chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS}),
                };
            });

            mockBuildOptimisticCreatedReportAction.mockReturnValue({
                reportActionID: 'created_action_123',
                reportAction: {
                    reportActionID: 'created_action_123',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    created: DateUtils.getDBTime(),
                },
            });

            mockBuildOptimisticTaskCommentReportAction.mockReturnValue({
                reportAction: {
                    reportActionID: 'comment_action_123',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    created: DateUtils.getDBTime(),
                    message: [{type: 'text', text: `task for ${mockTitle}`}],
                },
            });

            mockGetTaskAssigneeChatOnyxData.mockReturnValue({
                optimisticData: [],
                successData: [],
                failureData: [],
                optimisticAssigneeAddComment: {
                    reportAction: {
                        reportActionID: 'assignee_comment_123',
                    },
                },
                optimisticChatCreatedReportAction: {
                    reportActionID: 'chat_created_123',
                },
            });

            mockIsHiddenForCurrentUser.mockReturnValue(false);
            mockFormatReportLastMessageText.mockReturnValue('Last message text');

            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {
                    email: mockCurrentUserEmail,
                    accountID: mockCurrentUserAccountID,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockParentReportID}`, {
                    reportID: mockParentReportID,
                    type: CONST.REPORT.TYPE.CHAT,
                    participants: {
                        [mockCurrentUserAccountID]: {
                            role: CONST.REPORT.ROLE.MEMBER,
                            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        },
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('should create task and navigate successfully with basic parameters', () => {
            // Given: Basic task creation parameters
            const mockAssigneeChatReport = {
                reportID: 'assignee_chat_123',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [mockAssigneeAccountID]: {
                        accountID: mockAssigneeAccountID,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };

            // When: Call createTaskAndNavigate
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                assigneeChatReport: mockAssigneeChatReport,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });
            // Then: Verify API.write called with expected arguments
            const calls = mockWrite.mock.calls;
            expect(calls.length).toBe(1);
            const call = calls.at(0);
            if (!call) {
                throw new Error('CreateTask write was not called');
            }
            const [command, params] = call;
            expect(command).toBe('CreateTask');
            expect(params).toEqual(
                expect.objectContaining({
                    parentReportID: mockParentReportID,
                    htmlTitle: mockTitle,
                    description: mockDescription,
                    assignee: mockAssigneeEmail,
                    assigneeAccountID: mockAssigneeAccountID,
                    assigneeChatReportID: mockAssigneeChatReport.reportID,
                }),
            );
            expect(getRequiredWriteOnyxData()).toEqual(
                expect.objectContaining({
                    optimisticData: expect.any(Array),
                    successData: expect.any(Array),
                    failureData: expect.any(Array),
                }),
            );
        });

        it('should set optimistic task chatType to policyAdmins for tasks created in admins rooms', async () => {
            // Given a task created in a parent report with policyAdmins chatType
            createTaskAndNavigate({
                parentReport: {
                    reportID: mockParentReportID,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
                },
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            // Then the optimistic task report should include policyAdmins chatType
            const optimisticTaskReportUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}task_report_123`);
            if (optimisticTaskReportUpdate.onyxMethod !== Onyx.METHOD.SET || !optimisticTaskReportUpdate.value) {
                throw new Error('Expected an optimistic task report SET update');
            }
            expect(optimisticTaskReportUpdate.value.chatType).toBe(CONST.REPORT.CHAT_TYPE.POLICY_ADMINS);
        });

        it('should not set optimistic task chatType for tasks created in policy expense chats', async () => {
            // Given a task created in a parent report with policyExpenseChat chatType
            createTaskAndNavigate({
                parentReport: {
                    reportID: mockParentReportID,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                },
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            // Then the optimistic task report should keep chatType unset
            const optimisticTaskReportUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}task_report_123`);
            if (optimisticTaskReportUpdate.onyxMethod !== Onyx.METHOD.SET || !optimisticTaskReportUpdate.value) {
                throw new Error('Expected an optimistic task report SET update');
            }
            expect(optimisticTaskReportUpdate.value.chatType).toBeUndefined();
        });

        it('should handle task creation without assignee chat report', async () => {
            // Given: Task creation without assignee chat report
            const mockQuickAction = {
                action: CONST.QUICK_ACTIONS.ASSIGN_TASK,
                chatReportID: 'quick_action_chat_123',
                targetAccountID: 789,
            };

            // When: Call createTaskAndNavigate without assignee chat report
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                assigneeChatReport: undefined,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: mockQuickAction,
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            expect(API.write).toHaveBeenCalledWith(
                'CreateTask',
                expect.objectContaining({
                    parentReportID: mockParentReportID,
                    htmlTitle: mockTitle,
                    description: mockDescription,
                    assignee: mockAssigneeEmail,
                    assigneeAccountID: mockAssigneeAccountID,
                    assigneeChatReportID: undefined,
                    assigneeChatReportActionID: undefined,
                    assigneeChatCreatedReportActionID: undefined,
                }),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                            value: expect.objectContaining({
                                action: CONST.QUICK_ACTIONS.ASSIGN_TASK,
                                chatReportID: mockParentReportID,
                                isFirstQuickAction: false,
                                targetAccountID: mockAssigneeAccountID,
                            }),
                        }),
                    ]),
                }),
            );
        });

        it('should handle task creation with markdown', async () => {
            // Given: Task creation with markdown flag
            const mockAssigneeChatReport = {
                reportID: 'assignee_chat_456',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [mockAssigneeAccountID]: {
                        accountID: mockAssigneeAccountID,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };

            // When: Call createTaskAndNavigate with markdown flag
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                assigneeChatReport: mockAssigneeChatReport,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: true,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith('CreateTask', expect.any(Object), expect.any(Object));

            // Verify that Navigation.dismissModalWithReport was NOT called (since isCreatedUsingMarkdown is true)
            expect(Navigation.dismissModalWithReport).not.toHaveBeenCalled();
        });

        it('should handle task creation with default policy ID', async () => {
            // Given: Task creation with default policy ID
            const mockAssigneeChatReport = {
                reportID: 'assignee_chat_789',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [mockAssigneeAccountID]: {
                        accountID: mockAssigneeAccountID,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };

            // When: Call createTaskAndNavigate with default policy ID
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                assigneeChatReport: mockAssigneeChatReport,
                policyID: CONST.POLICY.OWNER_EMAIL_FAKE,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith(
                'CreateTask',
                expect.objectContaining({
                    parentReportID: mockParentReportID,
                    htmlTitle: mockTitle,
                    description: mockDescription,
                    assignee: mockAssigneeEmail,
                    assigneeAccountID: mockAssigneeAccountID,
                }),
                expect.any(Object),
            );
        });

        it('should handle task creation with assignee as current user', async () => {
            // Given: Task creation where assignee is the current user
            const mockAssigneeChatReport = {
                reportID: 'assignee_chat_self',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [mockCurrentUserAccountID]: {
                        accountID: mockCurrentUserAccountID,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };

            // When: Call createTaskAndNavigate with assignee as current user
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockCurrentUserEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockCurrentUserAccountID, // assignee is current user
                assigneeChatReport: mockAssigneeChatReport,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            const calls = mockWrite.mock.calls;
            expect(calls.length).toBe(1);
            const call = calls.at(0);
            if (!call) {
                throw new Error('CreateTask write was not called');
            }
            const [command, params] = call;
            expect(command).toBe('CreateTask');
            expect(params).toEqual(
                expect.objectContaining({
                    parentReportID: mockParentReportID,
                    htmlTitle: mockTitle,
                    description: mockDescription,
                    assignee: mockCurrentUserEmail,
                    assigneeAccountID: mockCurrentUserAccountID,
                }),
            );
            expect(getRequiredWriteOnyxData().optimisticData).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.REPORT}${mockParentReportID}`,
                        value: expect.objectContaining({hasOutstandingChildTask: true}),
                    }),
                ]),
            );
        });

        it('should return early when parentReportID is undefined', async () => {
            // Given: Undefined parent report ID
            const mockAssigneeChatReport = {
                reportID: 'assignee_chat_undefined',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [mockAssigneeAccountID]: {
                        accountID: mockAssigneeAccountID,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };

            // When: Call createTaskAndNavigate with undefined parent report ID
            createTaskAndNavigate({
                parentReport: undefined,
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                assigneeChatReport: mockAssigneeChatReport,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).not.toHaveBeenCalled();
        });

        it('should handle task creation with first quick action', async () => {
            // Given: Task creation with empty quick action (first quick action)
            const mockAssigneeChatReport = {
                reportID: 'assignee_chat_first',
                type: CONST.REPORT.TYPE.CHAT,
                participants: {
                    [mockAssigneeAccountID]: {
                        accountID: mockAssigneeAccountID,
                        role: CONST.REPORT.ROLE.MEMBER,
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                    },
                },
            };

            // When: Call createTaskAndNavigate with empty quick action
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                assigneeChatReport: mockAssigneeChatReport,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined, // quickAction is empty
            });

            await waitForBatchedUpdatesWithAct();

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith(
                'CreateTask',
                expect.any(Object),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                            value: expect.objectContaining({
                                action: CONST.QUICK_ACTIONS.ASSIGN_TASK,
                                chatReportID: mockParentReportID,
                                isFirstQuickAction: true, // Should be true for empty quick action
                                targetAccountID: mockAssigneeAccountID,
                            }),
                        }),
                    ]),
                }),
            );
        });

        it('should forward currentUserAccountID, currentUserEmail, currentUserDisplayName and currentUserAvatar to buildOptimisticCreatedReportAction when all are provided', () => {
            // Given: All current user identity fields are provided as defined values
            // When: createTaskAndNavigate is called
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            // Then: buildOptimisticCreatedReportAction receives the exact identity values that were passed in
            expect(mockBuildOptimisticCreatedReportAction).toHaveBeenCalledWith({
                emailCreatingAction: mockCurrentUserEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserEmail: mockCurrentUserEmail,
                currentUserAvatar: mockCurrentUserAvatar,
            });
        });

        it('should forward undefined currentUserDisplayName and currentUserAvatar to buildOptimisticCreatedReportAction without substituting fallbacks', () => {
            // Given: currentUserDisplayName and currentUserAvatar are explicitly undefined
            // When: createTaskAndNavigate is called
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: undefined,
                currentUserAvatar: undefined,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            // Then: buildOptimisticCreatedReportAction is invoked with the same undefined values
            expect(mockBuildOptimisticCreatedReportAction).toHaveBeenCalledWith({
                emailCreatingAction: mockCurrentUserEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserDisplayName: undefined,
                currentUserEmail: mockCurrentUserEmail,
                currentUserAvatar: undefined,
            });
        });

        it('should forward an empty currentUserEmail to buildOptimisticCreatedReportAction so emailCreatingAction is also empty', () => {
            // Given: currentUserEmail is provided as an empty string (caller bypassing missing data)
            // When: createTaskAndNavigate is called
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: '',
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            // Then: emailCreatingAction is the empty string we provided (no fallback to a session value)
            expect(mockBuildOptimisticCreatedReportAction).toHaveBeenCalledWith({
                emailCreatingAction: '',
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserEmail: '',
                currentUserAvatar: mockCurrentUserAvatar,
            });
        });

        it('should use the provided currentUserAccountID as actorAccountID and lastActorAccountID instead of reading from session', async () => {
            // Given: a currentUserAccountID different from the session account that overrides what session says
            const overrideUserAccountID = 999;

            // When: createTaskAndNavigate is called with that override
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: overrideUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            await waitForBatchedUpdatesWithAct();

            // Then: the optimistic parent report update uses the provided account ID, proving the function does not read the session
            const parentReportUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${mockParentReportID}`);
            if (parentReportUpdate.onyxMethod !== Onyx.METHOD.MERGE || !parentReportUpdate.value) {
                throw new Error('Expected an optimistic parent report MERGE update');
            }
            expect(parentReportUpdate.value.lastActorAccountID).toBe(overrideUserAccountID);
            expect(mockBuildOptimisticCreatedReportAction).toHaveBeenCalledWith(
                expect.objectContaining({
                    currentUserAccountID: overrideUserAccountID,
                }),
            );
        });

        it('should set the passed delegateAccountID on the optimistic task comment in the parent report', () => {
            const DELEGATE_ACCOUNT_ID = 999;

            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            // `buildOptimisticTaskCommentReportAction` is spied on in this suite, so assert on the forwarded argument
            // rather than the emitted action. The builder itself is covered in ReportUtilsTest.
            expect(mockBuildOptimisticTaskCommentReportAction).toHaveBeenCalledWith(
                'task_report_123',
                mockTitle,
                mockAssigneeAccountID,
                `task for ${mockTitle}`,
                mockParentReportID,
                DELEGATE_ACCOUNT_ID,
            );
        });

        it('should leave delegateAccountID unset on the optimistic task comment when no delegate is passed', () => {
            createTaskAndNavigate({
                parentReport: {reportID: mockParentReportID},
                title: mockTitle,
                description: mockDescription,
                assigneeEmail: mockAssigneeEmail,
                currentUserAccountID: mockCurrentUserAccountID,
                currentUserEmail: mockCurrentUserEmail,
                currentUserDisplayName: mockCurrentUserDisplayName,
                currentUserAvatar: mockCurrentUserAvatar,
                delegateAccountID: undefined,
                assigneeAccountID: mockAssigneeAccountID,
                policyID: mockPolicyID,
                isCreatedUsingMarkdown: false,
                quickAction: {},
                taskCreatorAndAssigneeDetails: undefined,
            });

            expect(mockBuildOptimisticTaskCommentReportAction).toHaveBeenCalledWith(
                'task_report_123',
                mockTitle,
                mockAssigneeAccountID,
                `task for ${mockTitle}`,
                mockParentReportID,
                undefined,
            );
        });
    });

    describe('createTaskFromMarkdown', () => {
        const parentReportID = 'markdown_parent_report';
        const currentUserAccountID = 1;
        const coworkerAccountID = 2;
        const currentUserPersonalDetails = {
            accountID: currentUserAccountID,
            login: 'user@domain.com',
            email: 'user@domain.com',
            displayName: 'User',
            avatar: 'https://example.com/avatar.png',
        } as CurrentUserPersonalDetails;
        const parentReport = {reportID: parentReportID, type: CONST.REPORT.TYPE.CHAT} as Report;

        beforeEach(async () => {
            jest.clearAllMocks();
            writeSpy.mockClear();
            global.fetch = getGlobalFetchMock();

            mockBuildOptimisticTaskReport.mockImplementation((...args: unknown[]) => ({
                reportID: 'markdown_task_report',
                reportName: args.at(3),
                type: CONST.REPORT.TYPE.TASK,
                parentReportID,
            }));
            mockBuildOptimisticCreatedReportAction.mockReturnValue({
                reportActionID: 'created_action_1',
                reportAction: {reportActionID: 'created_action_1', actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, created: DateUtils.getDBTime()},
            });
            mockBuildOptimisticTaskCommentReportAction.mockReturnValue({
                reportAction: {reportActionID: 'comment_action_1', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: DateUtils.getDBTime()},
            });
            mockGetTaskAssigneeChatOnyxData.mockReturnValue({optimisticData: [], successData: [], failureData: []});
            mockIsHiddenForCurrentUser.mockReturnValue(false);
            mockFormatReportLastMessageText.mockReturnValue('Last message text');

            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {email: currentUserPersonalDetails.login, accountID: currentUserAccountID});
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [currentUserAccountID]: {accountID: currentUserAccountID, login: 'user@domain.com', displayName: 'User'},
                    [coworkerAccountID]: {accountID: coworkerAccountID, login: 'mat@domain.com', displayName: 'Mat'},
                } as PersonalDetailsList);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('does not create a task from text that is not the markdown shorthand', () => {
            expect(createTaskFromMarkdown({text: 'Buy milk', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(false);
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('does not create a task when the shorthand has no title', () => {
            expect(createTaskFromMarkdown({text: '[]', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(false);
            expect(createTaskFromMarkdown({text: '[] ', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(false);
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('does not create a task when the title exceeds the title character limit', () => {
            // Given a shorthand whose title is one character over the limit the composer enforces
            const overLimitTitle = 'a'.repeat(CONST.TITLE_CHARACTER_LIMIT + 1);

            // Then it is refused, so the caller falls back to sending it as a plain comment
            expect(createTaskFromMarkdown({text: `[] ${overLimitTitle}`, parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(false);
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('creates a task from a title that is exactly at the title character limit', () => {
            // Given a shorthand whose title is exactly at the limit
            const maxLengthTitle = 'a'.repeat(CONST.TITLE_CHARACTER_LIMIT);

            // Then the task is still created
            expect(createTaskFromMarkdown({text: `[] ${maxLengthTitle}`, parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(true);
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_TASK, expect.anything(), expect.anything());
        });

        it('does not create a task when there is no parent report', () => {
            expect(createTaskFromMarkdown({text: '[] Buy milk', parentReport: undefined, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(false);
            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('creates an unassigned task from the shorthand', () => {
            // When the shorthand is sent without a mention
            expect(createTaskFromMarkdown({text: '[] Buy milk', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(true);

            // Then the task is created with the remaining text as its title and nobody assigned
            expect(mockBuildOptimisticTaskReport).toHaveBeenCalledWith(currentUserAccountID, parentReportID, 0, 'Buy milk', '', CONST.POLICY.OWNER_EMAIL_FAKE, expect.anything(), undefined);
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_TASK, expect.objectContaining({assignee: '', assigneeAccountID: 0}), expect.anything());
        });

        it('assigns the task to the user resolved from a same-private-domain short mention', () => {
            // When the shorthand mentions a coworker by their short login
            expect(createTaskFromMarkdown({text: '[] @mat Buy milk', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(true);

            // Then the mention is resolved to the full login and dropped from the title
            expect(mockBuildOptimisticTaskReport).toHaveBeenCalledWith(
                currentUserAccountID,
                parentReportID,
                coworkerAccountID,
                'Buy milk',
                '',
                CONST.POLICY.OWNER_EMAIL_FAKE,
                expect.anything(),
                undefined,
            );
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CREATE_TASK, expect.objectContaining({assignee: 'mat@domain.com', assigneeAccountID: coworkerAccountID}), expect.anything());
        });

        it('keeps an unresolvable mention in the title instead of assigning it', () => {
            // When the mention cannot be resolved to a known login
            expect(createTaskFromMarkdown({text: '[] @nobody Buy milk', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined})).toBe(true);

            // Then it stays part of the title and the task is left unassigned
            expect(mockBuildOptimisticTaskReport).toHaveBeenCalledWith(
                currentUserAccountID,
                parentReportID,
                0,
                '@nobody Buy milk',
                '',
                CONST.POLICY.OWNER_EMAIL_FAKE,
                expect.anything(),
                undefined,
            );
        });

        it('does not navigate, so it is safe to call from outside a modal flow', () => {
            createTaskFromMarkdown({text: '[] Buy milk', parentReport, currentUserPersonalDetails, quickAction: undefined, delegateAccountID: undefined});

            expect(Navigation.dismissModalWithReport).not.toHaveBeenCalled();
        });
    });

    describe('completeTask', () => {
        const mockTaskReportID = 'task_report_456';
        const mockParentReportID = 'parent_report_789';
        const mockParentReportActionID = 'parent_action_123';
        const DELEGATE_ACCOUNT_ID = 999;
        const CURRENT_USER_ACCOUNT_ID = 123;

        beforeEach(async () => {
            jest.clearAllMocks();
            writeSpy.mockClear();

            global.fetch = getGlobalFetchMock();

            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {
                    email: 'user@example.com',
                    accountID: CURRENT_USER_ACCOUNT_ID,
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('should update childStateNum and childStatusNum to APPROVED when completing a task with parent report action', async () => {
            // Given: A task report with a parent report and parent report action
            const taskReport = {
                reportID: mockTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                parentReportID: mockParentReportID,
                parentReportActionID: mockParentReportActionID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: 123,
                managerID: 456,
            };

            const parentReport = {
                reportID: mockParentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const parentReportAction = createMock<OnyxEntry<ReportAction>>({
                reportActionID: mockParentReportActionID,
                reportID: mockParentReportID,
                childReportID: mockTaskReportID,
                childType: CONST.REPORT.TYPE.TASK,
                childStateNum: CONST.REPORT.STATE_NUM.OPEN,
                childStatusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockTaskReportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockParentReportID}`, parentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mockParentReportID}`, {
                    [mockParentReportActionID]: parentReportAction,
                });
            });

            await waitForBatchedUpdatesWithAct();

            // When: Call completeTask
            completeTask(taskReport, false, false, parentReportAction, undefined);

            await waitForBatchedUpdatesWithAct();

            // Then: Verify API.write was called with correct parameters
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith(
                'CompleteTask',
                expect.objectContaining({
                    taskReportID: mockTaskReportID,
                }),
                expect.objectContaining({
                    optimisticData: expect.any(Array),
                    successData: expect.any(Array),
                    failureData: expect.any(Array),
                }),
            );

            // Verify optimisticData contains childStateNum and childStatusNum updates
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);
            const onyxData = getRequiredWriteOnyxData();

            // Find the optimistic update for parent report action
            const parentReportActionUpdate = getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mockParentReportID}`);

            expect(parentReportActionUpdate).toBeDefined();
            expect(parentReportActionUpdate?.value).toEqual({
                [mockParentReportActionID]: {
                    childStateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    childStatusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                },
            });

            // Verify failureData contains rollback to OPEN state
            const parentReportActionFailure = getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mockParentReportID}`);

            expect(parentReportActionFailure).toBeDefined();
            expect(parentReportActionFailure?.value).toEqual({
                [mockParentReportActionID]: {
                    childStateNum: CONST.REPORT.STATE_NUM.OPEN,
                    childStatusNum: CONST.REPORT.STATUS_NUM.OPEN,
                },
            });
        });

        it('should not update childStateNum and childStatusNum when task has no parent report action', async () => {
            // Given: A task report without a parent report action
            const taskReport = {
                reportID: mockTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: 123,
                managerID: 456,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${mockTaskReportID}`, taskReport);
            });

            await waitForBatchedUpdatesWithAct();

            // When: Call completeTask
            completeTask(taskReport, false, false, undefined, undefined);

            await waitForBatchedUpdatesWithAct();

            // Then: Verify API.write was called
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith(
                'CompleteTask',
                expect.objectContaining({
                    taskReportID: mockTaskReportID,
                }),
                expect.any(Object),
            );

            // Verify optimisticData does NOT contain parent report action updates
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);
            const {optimisticData} = getRequiredWriteOnyxData();
            if (!optimisticData) {
                throw new Error('CompleteTask write did not include optimistic data');
            }

            // Should not have any parent report action updates
            const parentReportActionUpdate = optimisticData.find(
                (update: {key: string}) => update.key?.includes('reportActions_') && update.key !== `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${mockTaskReportID}`,
            );

            expect(parentReportActionUpdate).toBeUndefined();
        });

        it('should include delegateAccountID in optimistic report action when delegateAccountID is provided', () => {
            // Given an open task and no personal details for the copilot
            const reportID = 'task_report_complete_delegate_1';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            };

            // When the copilot completes the task
            completeTask(taskReport, false, false, undefined, DELEGATE_ACCOUNT_ID);

            // Then the optimistic TASK_COMPLETED action carries the copilot's accountID
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('should set delegateAccountID to undefined when delegateAccountID is undefined', () => {
            // Given an open task and no copilot
            const reportID = 'task_report_complete_delegate_2';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            };

            // When the owner completes the task
            completeTask(taskReport, false, false, undefined, undefined);

            // Then the optimistic TASK_COMPLETED action has no copilot
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED);
            expect(reportAction.delegateAccountID).toBeUndefined();
        });
    });

    describe('getNavigationUrlOnTaskDelete', () => {
        let getMostRecentReportIDSpy: jest.SpyInstance;

        beforeEach(() => {
            getMostRecentReportIDSpy = jest.spyOn(ReportModule, 'getMostRecentReportID');
        });

        afterEach(() => {
            getMostRecentReportIDSpy.mockRestore();
        });

        it('should return undefined when report is undefined', () => {
            expect(getNavigationUrlOnTaskDelete(undefined, 'concierge_123', undefined)).toBeUndefined();
        });

        it('should return undefined when report has visible actions (should not delete)', () => {
            const taskReport = getFakeReport();

            expect(getNavigationUrlOnTaskDelete(taskReport, 'concierge_123', REPORT_ACTIONS_WITH_VISIBLE_COMMENT)).toBeUndefined();
        });

        it('should return parent report route when report has parentReportID and no visible actions', () => {
            const parentReportID = 'parent_123';
            const taskReport = {...getFakeReport(), parentReportID};

            const result = getNavigationUrlOnTaskDelete(taskReport, 'concierge_123', undefined);
            expect(result).toBe(`r/${parentReportID}`);
        });

        it('should return most recent report route when no parentReportID and getMostRecentReportID returns a value', () => {
            const taskReport = {...getFakeReport(), parentReportID: undefined};
            const mostRecentReportID = 'recent_456';
            getMostRecentReportIDSpy.mockReturnValue(mostRecentReportID);

            const result = getNavigationUrlOnTaskDelete(taskReport, 'concierge_123', undefined, mostRecentReportID);
            expect(result).toBe(`r/${mostRecentReportID}`);
            expect(getMostRecentReportIDSpy).toHaveBeenCalledWith('concierge_123', mostRecentReportID);
        });

        it('should pass conciergeReportID to getMostRecentReportID as fallback', () => {
            const taskReport = {...getFakeReport(), parentReportID: undefined};
            const conciergeReportID = 'concierge_789';
            getMostRecentReportIDSpy.mockReturnValue(conciergeReportID);

            const result = getNavigationUrlOnTaskDelete(taskReport, conciergeReportID, undefined);
            expect(result).toBe(`r/${conciergeReportID}`);
            expect(getMostRecentReportIDSpy).toHaveBeenCalledWith(conciergeReportID, undefined);
        });

        it('should return undefined when no parentReportID, no most recent report, and conciergeReportID is undefined', () => {
            const taskReport = {...getFakeReport(), parentReportID: undefined};
            getMostRecentReportIDSpy.mockReturnValue(undefined);

            expect(getNavigationUrlOnTaskDelete(taskReport, undefined, undefined)).toBeUndefined();
        });
    });

    describe('editTask', () => {
        const DELEGATE_ACCOUNT_ID = 999;
        const CURRENT_USER_ACCOUNT_ID = 123;

        beforeEach(async () => {
            jest.clearAllMocks();
            writeSpy.mockClear();

            global.fetch = getGlobalFetchMock();

            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {
                    email: 'user@example.com',
                    accountID: CURRENT_USER_ACCOUNT_ID,
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('should include delegateAccountID in optimistic report action when delegateAccountID is provided', () => {
            // Given a task and no personal details for the copilot
            const reportID = 'task_report_edit_1';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Original Task Title',
            };

            // When the copilot edits the task title
            editTask(taskReport, {title: 'Updated Title'}, DELEGATE_ACCOUNT_ID);

            // Then the optimistic TASK_EDITED action carries the copilot's accountID
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_EDITED);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('should set delegateAccountID to undefined when delegateAccountID is undefined', () => {
            // Given a task and no copilot
            const reportID = 'task_report_edit_2';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Original Task Title',
            };

            // When the owner edits the task title
            editTask(taskReport, {title: 'Updated Title'}, undefined);

            // Then the optimistic TASK_EDITED action has no copilot
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_EDITED);
            expect(reportAction.delegateAccountID).toBeUndefined();
        });
    });

    describe('editTaskAssignee', () => {
        const DELEGATE_ACCOUNT_ID = 999;
        const CURRENT_USER_ACCOUNT_ID = 123;
        const ASSIGNEE_ACCOUNT_ID = 456;

        beforeEach(async () => {
            jest.clearAllMocks();
            writeSpy.mockClear();

            global.fetch = getGlobalFetchMock();

            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {
                    email: 'user@example.com',
                    accountID: CURRENT_USER_ACCOUNT_ID,
                });
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                    [ASSIGNEE_ACCOUNT_ID]: {
                        accountID: ASSIGNEE_ACCOUNT_ID,
                        login: 'assignee@example.com',
                        displayName: 'Assignee User',
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('should include delegateAccountID in optimistic report action when delegateAccountID is provided', () => {
            // Given a task and no personal details for the copilot
            const reportID = 'task_report_assignee_1';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Task with assignee',
            };

            // When the copilot changes the assignee
            editTaskAssignee({
                report: taskReport,
                parentReport: undefined,
                sessionAccountID: CURRENT_USER_ACCOUNT_ID,
                assigneeEmail: 'assignee@example.com',
                currentUserEmail: 'user@example.com',
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasOutstandingChildTask: false,
                delegateAccountID: DELEGATE_ACCOUNT_ID,
                assigneeAccountID: ASSIGNEE_ACCOUNT_ID,
                formatPhoneNumber,
            });

            // Then the optimistic TASK_EDITED action carries the copilot's accountID
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_EDITED);
            expect(reportAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('should set delegateAccountID to undefined when delegateAccountID is undefined', () => {
            // Given a task and no copilot
            const reportID = 'task_report_assignee_2';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Task with assignee',
            };

            // When the owner changes the assignee
            editTaskAssignee({
                report: taskReport,
                parentReport: undefined,
                sessionAccountID: CURRENT_USER_ACCOUNT_ID,
                assigneeEmail: 'assignee@example.com',
                currentUserEmail: 'user@example.com',
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                hasOutstandingChildTask: false,
                delegateAccountID: undefined,
                assigneeAccountID: ASSIGNEE_ACCOUNT_ID,
                formatPhoneNumber,
            });

            // Then the optimistic TASK_EDITED action has no copilot
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const reportAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_EDITED);
            expect(reportAction.delegateAccountID).toBeUndefined();
        });
    });

    describe('deleteTask', () => {
        let getMostRecentReportIDSpy: jest.SpyInstance;
        const mockCurrentUserAccountID = 123;
        const DELEGATE_ACCOUNT_ID = 999;

        beforeEach(async () => {
            jest.clearAllMocks();
            writeSpy.mockClear();

            global.fetch = getGlobalFetchMock();

            getMostRecentReportIDSpy = jest.spyOn(ReportModule, 'getMostRecentReportID');

            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {
                    email: 'user@example.com',
                    accountID: mockCurrentUserAccountID,
                });
            });
            await waitForBatchedUpdatesWithAct();
        });

        afterEach(() => {
            getMostRecentReportIDSpy.mockRestore();
        });

        it('should return early when report is undefined', () => {
            deleteTask(undefined, undefined, false, mockCurrentUserAccountID, false, undefined, 'concierge_123', undefined, undefined);

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).not.toHaveBeenCalled();
        });

        it('should call API.write with CancelTask and pass conciergeReportID through to navigation', async () => {
            const taskReportID = 'task_report_delete_1';
            const parentReportID = 'parent_report_delete_1';
            const parentReportActionID = 'parent_action_delete_1';

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Test Task',
                parentReportID,
                parentReportActionID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            const parentReport = {
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const parentReportAction = createMock<OnyxEntry<ReportAction>>({
                reportActionID: parentReportActionID,
                reportID: parentReportID,
                childReportID: taskReportID,
            });

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            });
            await waitForBatchedUpdatesWithAct();

            deleteTask(taskReport, parentReport, false, mockCurrentUserAccountID, false, parentReportAction, 'concierge_123', undefined, REPORT_ACTIONS_WITH_VISIBLE_COMMENT);

            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith(
                'CancelTask',
                expect.objectContaining({
                    taskReportID,
                }),
                expect.objectContaining({
                    optimisticData: expect.any(Array),
                    successData: expect.any(Array),
                    failureData: expect.any(Array),
                }),
            );
        });

        it('should return navigation URL when task report has no visible actions and has parentReportID', async () => {
            const taskReportID = 'task_report_delete_2';
            const parentReportID = 'parent_report_delete_2';

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Test Task To Delete',
                parentReportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            const parentReport = {
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            });
            await waitForBatchedUpdatesWithAct();

            // No visible actions means the task report should be deleted

            const result = deleteTask(taskReport, parentReport, false, mockCurrentUserAccountID, false, undefined, 'concierge_123', undefined, undefined);

            expect(result).toBe(`r/${parentReportID}`);
            expect(Navigation.goBack).toHaveBeenCalled();
        });

        it('should skip fallback navigation when task delete navigation was already handled', async () => {
            const taskReportID = 'task_report_delete_skip_navigation';
            const parentReportID = 'parent_report_delete_skip_navigation';

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Test Task To Delete Without Fallback Navigation',
                parentReportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            const parentReport = {
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            });
            await waitForBatchedUpdatesWithAct();

            const result = deleteTask(taskReport, parentReport, false, mockCurrentUserAccountID, false, undefined, 'concierge_123', undefined, undefined, {shouldNavigateBack: false});

            expect(result).toBeUndefined();
            expect(Navigation.goBack).not.toHaveBeenCalled();
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith('CancelTask', expect.objectContaining({taskReportID}), expect.any(Object));
        });

        it('should return conciergeReportID-based URL when no parentReportID and no recent report', async () => {
            const taskReportID = 'task_report_delete_3';
            const conciergeReportID = 'concierge_456';

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Orphan Task',
                parentReportID: undefined,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
            });
            await waitForBatchedUpdatesWithAct();

            getMostRecentReportIDSpy.mockReturnValue(conciergeReportID);

            const result = deleteTask(taskReport, undefined, false, mockCurrentUserAccountID, false, undefined, conciergeReportID, undefined, undefined);

            expect(result).toBe(`r/${conciergeReportID}`);
            expect(getMostRecentReportIDSpy).toHaveBeenCalledWith(conciergeReportID, undefined);
            expect(Navigation.goBack).toHaveBeenCalled();
        });

        it('should not return navigation URL when task report has visible actions', async () => {
            const taskReportID = 'task_report_delete_4';
            const parentReportID = 'parent_report_delete_4';

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Task With Visible Actions',
                parentReportID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            const parentReport = {
                reportID: parentReportID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
            });
            await waitForBatchedUpdatesWithAct();

            // Has visible actions, so should not navigate away

            const result = deleteTask(taskReport, parentReport, false, mockCurrentUserAccountID, false, undefined, 'concierge_123', undefined, REPORT_ACTIONS_WITH_VISIBLE_COMMENT);

            expect(result).toBeUndefined();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        });

        it('should return undefined when no parentReportID, no recent report, and conciergeReportID is undefined', async () => {
            const taskReportID = 'task_report_delete_5';

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Orphan Task No Fallback',
                parentReportID: undefined,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
            });
            await waitForBatchedUpdatesWithAct();

            getMostRecentReportIDSpy.mockReturnValue(undefined);

            const result = deleteTask(taskReport, undefined, false, mockCurrentUserAccountID, false, undefined, undefined, undefined, undefined);

            // API.write should still be called
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            expect(API.write).toHaveBeenCalledWith('CancelTask', expect.any(Object), expect.any(Object));

            // But no navigation should happen
            expect(result).toBeUndefined();
            expect(Navigation.goBack).not.toHaveBeenCalled();
        });

        it('should include delegateAccountID in optimistic report action when delegateAccountID is provided', async () => {
            // Given an open task stored in Onyx and no personal details for the copilot
            const reportID = 'task_report_delete_delegate_1';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Delegate Delete Task',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, taskReport);
            });
            await waitForBatchedUpdatesWithAct();

            // When the copilot deletes the task
            deleteTask(taskReport, undefined, false, mockCurrentUserAccountID, false, undefined, undefined, DELEGATE_ACCOUNT_ID, undefined);

            // Then the optimistic TASK_CANCELLED action carries the copilot's accountID
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const cancelAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_CANCELLED);
            expect(cancelAction.delegateAccountID).toBe(DELEGATE_ACCOUNT_ID);
        });

        it('should set delegateAccountID to undefined when delegateAccountID is undefined', async () => {
            // Given an open task stored in Onyx and no copilot
            const reportID = 'task_report_delete_delegate_2';
            const taskReport = {
                reportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'No Delegate Delete Task',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, taskReport);
            });
            await waitForBatchedUpdatesWithAct();

            // When the owner deletes the task
            deleteTask(taskReport, undefined, false, mockCurrentUserAccountID, false, undefined, undefined, undefined, undefined);

            // Then the optimistic TASK_CANCELLED action has no copilot
            const calls = mockWrite.mock.calls;
            expect(calls).toHaveLength(1);

            const reportActionsUpdate = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
            expect(reportActionsUpdate).toBeDefined();

            const cancelAction = getRequiredReportAction(reportActionsUpdate, CONST.REPORT.ACTIONS.TYPE.TASK_CANCELLED);
            expect(cancelAction.delegateAccountID).toBeUndefined();
        });

        it("should resolve the parent report's last visible action from the acting user's own visibility", async () => {
            const parentReportID = 'parent_report_delete_whisper';
            const taskReportID = 'task_report_delete_whisper';
            const WHISPER_TARGET_ACCOUNT_ID = 909;

            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Whisper visibility task',
                parentReportID,
                parentReportActionID: '90001',
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };
            const parentReport = {reportID: parentReportID, type: CONST.REPORT.TYPE.CHAT};
            const parentReportAction = createMock<OnyxEntry<ReportAction>>({reportActionID: '90001', reportID: parentReportID, childReportID: taskReportID});

            const olderComment = createMock<ReportAction>({
                reportActionID: '90002',
                reportID: parentReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2027-03-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
            });
            /** Newer than `olderComment`, and only the whispered-to account can see it. */
            const whisper = createMock<ReportAction>({
                reportActionID: '90003',
                reportID: parentReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
                created: '2027-03-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
            });

            // Given a parent report whose newest action is a whisper aimed at one account
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${taskReportID}`, taskReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, parentReport);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {
                    [olderComment.reportActionID]: olderComment,
                    [whisper.reportActionID]: whisper,
                });
            });
            await waitForBatchedUpdatesWithAct();

            const deleteAsAndReadParentUpdate = async (currentUserAccountID: number) => {
                mockWrite.mockClear();
                deleteTask(taskReport, parentReport, false, currentUserAccountID, false, parentReportAction, 'concierge_123', undefined, undefined);
                await waitForBatchedUpdatesWithAct();

                const update = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT}${parentReportID}` as const);
                return 'value' in update && update.value && typeof update.value === 'object' && 'lastVisibleActionCreated' in update.value
                    ? update.value.lastVisibleActionCreated
                    : undefined;
            };

            // When the whispered-to account deletes the task, the whisper is the newest action they can see
            expect(await deleteAsAndReadParentUpdate(WHISPER_TARGET_ACCOUNT_ID)).toBe(whisper.created);

            // When somebody the whisper does not target deletes it, the older comment is tracked instead
            expect(await deleteAsAndReadParentUpdate(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe(olderComment.created);
        });

        it('deletes the task row only for an account that cannot see the expense whispered in the task', async () => {
            const WHISPER_TARGET_ACCOUNT_ID = 959;
            const taskReportID = 'task_report_whispered_expense';
            const parentReportID = 'parent_report_whispered_expense';
            const parentReportActionID = 'parent_action_whispered_expense';
            const taskReport = {
                reportID: taskReportID,
                type: CONST.REPORT.TYPE.TASK,
                reportName: 'Task with a whispered expense',
                parentReportID,
                parentReportActionID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: mockCurrentUserAccountID,
            };
            const parentReport = {reportID: parentReportID, type: CONST.REPORT.TYPE.CHAT};
            const parentReportAction = createMock<OnyxEntry<ReportAction>>({reportActionID: parentReportActionID, reportID: parentReportID, childReportID: taskReportID});
            const whisperedExpense: ReportAction = {
                reportActionID: 'whispered_expense',
                reportID: taskReportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                created: '2027-03-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'expense', text: 'expense', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            };

            // Given a task whose only action is an expense whispered to one account
            const taskReportActions = {[whisperedExpense.reportActionID]: whisperedExpense};

            const deleteAsAndReadTaskRowPendingAction = async (currentUserAccountID: number) => {
                mockWrite.mockClear();
                deleteTask(taskReport, parentReport, false, currentUserAccountID, false, parentReportAction, 'concierge_123', undefined, taskReportActions, {shouldNavigateBack: false});
                await waitForBatchedUpdatesWithAct();

                const update = getRequiredOnyxUpdate(getRequiredWriteOnyxData(), 'optimisticData', `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}` as const);
                if (!('value' in update) || !update.value || typeof update.value !== 'object') {
                    return undefined;
                }
                const taskRow = Object.entries(update.value).find(([reportActionID]) => reportActionID === parentReportActionID)?.[1];
                return taskRow && typeof taskRow === 'object' && 'pendingAction' in taskRow ? taskRow.pendingAction : undefined;
            };

            // When the whisper's target deletes the task
            const targetTaskRowPendingAction = await deleteAsAndReadTaskRowPendingAction(WHISPER_TARGET_ACCOUNT_ID);

            // Then the task row is kept and updated, because the task still has an action they can see
            expect(targetTaskRowPendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When anyone else deletes the task
            const otherTaskRowPendingAction = await deleteAsAndReadTaskRowPendingAction(WHISPER_TARGET_ACCOUNT_ID + 1);

            // Then the task row is deleted, because the task has no action they can see
            expect(otherTaskRowPendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        });
    });

    describe('getShareDestination', () => {
        const CURRENT_USER_ACCOUNT_ID = 1;
        const OTHER_ACCOUNT_ID = 2;
        const OTHER_LOGIN = 'other@example.com';
        const localeCompare = (a: string, b: string) => a.localeCompare(b);
        const personalDetails: PersonalDetailsList = {
            [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: 'current@example.com', displayName: 'Current User'},
            [OTHER_ACCOUNT_ID]: {accountID: OTHER_ACCOUNT_ID, login: OTHER_LOGIN, displayName: 'Other User'},
        };
        const policy: Policy = {...createRandomPolicy(0), id: 'policy_share_destination', name: 'Test Workspace'};

        beforeEach(async () => {
            await act(async () => {
                await Onyx.clear();
                await Onyx.set(ONYXKEYS.SESSION, {email: 'current@example.com', accountID: CURRENT_USER_ACCOUNT_ID});
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('uses the other participant login as the subtitle for a one-on-one chat', () => {
            // Given a one-on-one chat between the current user and another participant
            const report = getFakeReport([CURRENT_USER_ACCOUNT_ID, OTHER_ACCOUNT_ID]);

            // When the share destination is built
            const result = getShareDestination(report, personalDetails, localeCompare, formatPhoneNumber, undefined, undefined, translateLocal, undefined);

            // Then the subtitle is the other participant's login and the display name matches getReportName
            expect(result.subtitle).toBe(OTHER_LOGIN);
            expect(result.displayName).toBe(getReportName(report));
            expect(result.shouldUseFullTitleToDisplay).toBe(ReportUtils.shouldUseFullTitleToDisplay(report));
        });

        it('uses the chat room subtitle (workspace name) for a non one-on-one chat', () => {
            // Given an admin room tied to a workspace
            const report = {
                ...getFakeReport([CURRENT_USER_ACCOUNT_ID, OTHER_ACCOUNT_ID]),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
                policyID: policy.id,
            };

            // When the share destination is built
            const result = getShareDestination(report, personalDetails, localeCompare, formatPhoneNumber, policy, undefined, translateLocal, undefined);

            // Then the subtitle falls back to the workspace name resolved by getChatRoomSubtitle
            expect(result.subtitle).toBe(policy.name);
            expect(result.displayName).toBe(getReportName(report));
        });

        it('returns icons and display names with tooltips for the destination report', () => {
            // Given a one-on-one chat
            const report = getFakeReport([CURRENT_USER_ACCOUNT_ID, OTHER_ACCOUNT_ID]);

            // When the share destination is built
            const result = getShareDestination(report, personalDetails, localeCompare, formatPhoneNumber, undefined, undefined, translateLocal, undefined);

            // Then it includes the icons and tooltip metadata used to render the destination
            expect(Array.isArray(result.icons)).toBe(true);
            expect(result.icons.length).toBeGreaterThan(0);
            expect(Array.isArray(result.displayNamesWithTooltips)).toBe(true);
        });
    });

    describe('getAssignee', () => {
        const assigneeAccountID = 987654;

        it('returns the assignee display name from personal details', () => {
            const personalDetails: PersonalDetailsList = {
                [assigneeAccountID]: {accountID: assigneeAccountID, displayName: 'Assignee', login: 'assignee@test.com', avatar: ''},
            };

            const assignee = getAssignee(assigneeAccountID, personalDetails, translateLocal, formatPhoneNumber);

            expect(assignee?.displayName).toBe('Assignee');
            expect(assignee?.subtitle).toBe('assignee@test.com');
        });

        it('resolves the fallback display name through the provided translate function', () => {
            const personalDetails: PersonalDetailsList = {
                [assigneeAccountID]: {accountID: assigneeAccountID, avatar: ''},
            };
            const translateWithHiddenMarker: LocalizedTranslate = (path, ...parameters) => (path === 'common.hidden' ? 'HiddenMarker' : translateLocal(path, ...parameters));

            const assignee = getAssignee(assigneeAccountID, personalDetails, translateWithHiddenMarker, formatPhoneNumber);

            expect(assignee?.displayName).toBe('HiddenMarker');
        });
    });
});
