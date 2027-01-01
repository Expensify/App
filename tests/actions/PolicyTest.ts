import type {GuidedSetupTask} from '@libs/actions/Report';
import * as APIModule from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import GoogleTagManager from '@libs/GoogleTagManager';
import * as SequentialQueue from '@libs/Network/SequentialQueue';
import * as NetworkState from '@libs/NetworkState';
import {isPolicyPayer, shouldShowUKFuelRateTaxError} from '@libs/PolicyUtils';
// eslint-disable-next-line no-restricted-imports -- Namespace import is required to spy on ReportUtils without replacing the production module.
import * as ReportUtils from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import type {Part} from '@src/libs/actions/Policy/CopyPolicySettings';
import {setWorkspaceDistanceAutoUpdate} from '@src/libs/actions/Policy/DistanceRate';
import {askToJoinPolicy, joinAccessiblePolicy, openWorkspaceMembersPage} from '@src/libs/actions/Policy/Member';
import * as Policy from '@src/libs/actions/Policy/Policy';
import {getDefaultOnboardingFeaturesMap} from '@src/libs/actions/Welcome/OnboardingFeatures';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    BankAccountList,
    GovernmentMileageRate,
    Onboarding,
    PolicyJoinMember,
    PolicyReportField,
    Policy as PolicyType,
    Report,
    ReportAction,
    ReportActions,
    Transaction,
    TransactionViolations,
} from '@src/types/onyx';
import type {Rate} from '@src/types/onyx/Policy';
import type {Participant, ReportNextStep} from '@src/types/onyx/Report';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import createUKFuelRateTaxPolicy from '../utils/createUKFuelRateTaxPolicy';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import {
    getOptionalNumberProperty,
    isGuidedSetupTask,
    parseJSONArray,
    parseJSONRecord,
    readProperty,
    requireRecord,
    requireRecordArrayProperty,
    requireStringProperty,
} from '../utils/typeGuards';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ESH_EMAIL = 'eshgupta1217@gmail.com';
const ESH_ACCOUNT_ID = 1;
const ESH_PARTICIPANT_ADMINS_ROOM: Participant = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};
const ESH_PARTICIPANT_EXPENSE_CHAT = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};
const WORKSPACE_NAME = "Esh's Workspace";
const EMPLOYEE_EMAIL = 'employee@example.com';
const TEST_EMAIL = 'esh@gmail.com';
const TEST_EMAIL_2 = 'eshofficial@gmail.com';
const TEST_DISPLAY_NAME = 'Esh Gupta';
const TEST_NON_PUBLIC_DOMAIN_EMAIL = 'esh@example.com';
const TEST_SMS_DOMAIN_EMAIL = 'esh@expensify.sms';

const emptyIOUExpenseData = {
    policyCategories: undefined,
    policyTagList: undefined,
    transactionViolations: undefined,
    reportActions: undefined,
    getCurrencySymbol: TestHelper.getCurrencySymbolLocal,
    getCurrencyDecimals: TestHelper.getCurrencyDecimalsLocal,
    isVendorMatchingBetaEnabled: false,
};

function requireCallArgument(call: unknown, index: number): unknown {
    if (!Array.isArray(call) || !(index in call)) {
        throw new Error(`Expected API call argument ${index}`);
    }
    return call.at(index);
}

jest.mock('@libs/GoogleTagManager');

OnyxUpdateManager();
/** Build the index-keyed object shape the rules API uses for lists */
function indexMap<T>(...values: T[]): Record<string, T> {
    return Object.fromEntries(values.map((value, index) => [String(index + 1), value]));
}

async function getRulesCollection(): Promise<OnyxCollection<Rule>> {
    let collection: OnyxCollection<Rule> = {};
    await TestHelper.getOnyxData({
        key: ONYXKEYS.COLLECTION.RULE,
        callback: (value) => {
            collection = value ?? {};
        },
    });
    return collection;
}

describe('actions/Policy', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: ReturnType<typeof TestHelper.createGlobalFetchMock>;
    beforeEach(() => {
        mockFetch = TestHelper.createGlobalFetchMock();
        global.fetch = mockFetch;
        IntlStore.load(CONST.LOCALES.EN);
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe.each([
        [READ_COMMANDS.OPEN_POLICY_INITIAL_PAGE, (policyID: string) => Policy.openPolicyInitialPage(policyID)],
        [READ_COMMANDS.OPEN_POLICY_WORKFLOWS_PAGE, (policyID: string) => Policy.openPolicyWorkflowsPage(policyID)],
        [READ_COMMANDS.OPEN_WORKSPACE, (policyID: string) => Policy.openWorkspace(policyID, [])],
        [READ_COMMANDS.OPEN_WORKSPACE_MEMBERS_PAGE, (policyID: string) => openWorkspaceMembersPage(policyID, [])],
        [READ_COMMANDS.OPEN_WORKSPACE_INVITE_PAGE, (policyID: string) => Policy.openWorkspaceInvitePage(policyID, [])],
    ] as const)('member hydration through %s', (command, openPage) => {
        it('certifies membership only after a successful response supplies the full list', async () => {
            // Given an inactive policy initially contains only the current user
            const policyID = '1';
            const key = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}` as const;
            await Onyx.set(key, createMock<PolicyType>({id: policyID, employeeList: {[TEST_EMAIL]: {email: TEST_EMAIL}}}));
            mockFetch.mockAPICommand(command, () => ({
                jsonCode: 200,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key, value: {employeeList: {[TEST_EMAIL_2]: {email: TEST_EMAIL_2}}}}],
            }));
            mockFetch.pause();

            // When a full member read is in flight
            openPage(policyID);
            await waitForBatchedUpdates();

            // Then the partial list is not treated as complete yet
            expect((await getOnyxValue(loadingStateKey))?.hasOnceLoaded).toBeFalsy();

            // When the read succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then membership validation is available with the returned employees
            expect((await getOnyxValue(loadingStateKey))?.hasOnceLoaded).toBe(true);
            expect((await getOnyxValue(key))?.employeeList?.[TEST_EMAIL_2]?.email).toBe(TEST_EMAIL_2);
        });

        it.each([false, true])('does not certify a failed read or discard previously loaded members (%s)', async (hasOnceLoaded) => {
            // Given a policy either has never loaded members or has loaded them earlier in the session
            const policyID = '1';
            const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}` as const;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, createMock<PolicyType>({id: policyID}));
            await Onyx.set(loadingStateKey, {hasOnceLoaded});
            mockFetch.mockAPICommand(command, () => ({jsonCode: 400}));

            // When the member request fails
            openPage(policyID);
            await waitForBatchedUpdates();

            // Then failure neither claims completeness nor invalidates previously loaded data
            expect((await getOnyxValue(loadingStateKey))?.hasOnceLoaded).toBe(hasOnceLoaded);
        });
    });

    describe.each([
        [READ_COMMANDS.OPEN_POLICY_INITIAL_PAGE, (policyID: string) => Policy.openPolicyInitialPage(policyID)],
        [READ_COMMANDS.OPEN_WORKSPACE, (policyID: string) => Policy.openWorkspace(policyID, [])],
        [READ_COMMANDS.OPEN_WORKSPACE_MEMBERS_PAGE, (policyID: string) => openWorkspaceMembersPage(policyID, [])],
        [READ_COMMANDS.OPEN_WORKSPACE_INVITE_PAGE, (policyID: string) => Policy.openWorkspaceInvitePage(policyID, [])],
    ] as const)('member hydration through %s on a deleted policy', (command, openPage) => {
        it('does not recreate a policy the response deleted', async () => {
            // Given the server answers the read for a deleted policy by clearing it
            const policyID = '1';
            const key = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
            await Onyx.set(key, createMock<PolicyType>({id: policyID}));
            mockFetch.mockAPICommand(command, () => ({jsonCode: 200, onyxData: [{onyxMethod: Onyx.METHOD.SET, key, value: null}]}));

            // When the read succeeds
            openPage(policyID);
            await waitForBatchedUpdates();

            // Then the success data leaves the policy deleted instead of writing a stub back into it
            expect(await getOnyxValue(key)).toBeUndefined();
        });
    });

    describe('createWorkspace', () => {
        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('forwards the user-reported integration name to CreateWorkspace', async () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID: Policy.generatePolicyID(),
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: CONST.CURRENCY.USD,
                userReportedIntegration: 'other',
                userReportedIntegrationName: 'Acme Books',
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_WORKSPACE,
                expect.objectContaining({
                    userReportedIntegration: 'other',
                    userReportedIntegrationName: 'Acme Books',
                }),
                expect.anything(),
            );

            apiWriteSpy.mockRestore();
        });

        it('omits the user-reported integration name from CreateWorkspace when it is undefined', async () => {
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID: Policy.generatePolicyID(),
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: CONST.CURRENCY.USD,
                userReportedIntegration: 'other',
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(calls.length).toBeGreaterThan(0);
            const body = calls.at(-1)?.[1]?.body;
            expect(body).toBeInstanceOf(FormData);
            const formEntries = body instanceof FormData ? Object.fromEntries(body) : {};
            expect(formEntries.userReportedIntegrationName).toBeUndefined();
        });

        it('creates a new Control workspace with Rules on, since it requires categories', async () => {
            mockFetch?.pause?.();
            const policyID = Policy.generatePolicyID();

            // When a Control (corporate) workspace is created
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: CONST.CURRENCY.USD,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then Control workspaces require categories, so Rules must be enabled
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policy?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
            expect(policy?.requiresCategory).toBe(true);
            expect(policy?.areRulesEnabled).toBe(true);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it.each([
            {type: CONST.POLICY.TYPE.CORPORATE, currency: CONST.CURRENCY.USD, shouldCreateControlPolicy: false, expectedEReceipts: true},
            {type: undefined, currency: CONST.CURRENCY.USD, shouldCreateControlPolicy: true, expectedEReceipts: true},
            {type: CONST.POLICY.TYPE.CORPORATE, currency: CONST.CURRENCY.GBP, shouldCreateControlPolicy: false, expectedEReceipts: undefined},
            {type: CONST.POLICY.TYPE.TEAM, currency: CONST.CURRENCY.USD, shouldCreateControlPolicy: false, expectedEReceipts: undefined},
            {type: CONST.POLICY.TYPE.SUBMIT, currency: CONST.CURRENCY.USD, shouldCreateControlPolicy: false, expectedEReceipts: undefined},
        ])(
            'initializes optimistic eReceipts to $expectedEReceipts for type=$type, currency=$currency, shouldCreateControlPolicy=$shouldCreateControlPolicy',
            async ({type, currency, shouldCreateControlPolicy, expectedEReceipts}) => {
                // Given the creation response cannot arrive, only optimistic defaults can enable eReceipts.
                mockFetch?.pause?.();
                const policyID = Policy.generatePolicyID();

                // When creating a workspace with the selected plan and currency.
                Policy.createWorkspace({
                    conciergeChat: undefined,
                    policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                    makeMeAdmin: true,
                    policyName: WORKSPACE_NAME,
                    policyID,
                    type,
                    shouldCreateControlPolicy,
                    engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    currentUserAccountIDParam: ESH_ACCOUNT_ID,
                    currentUserEmailParam: ESH_EMAIL,
                    currency,
                    isSelfTourViewed: false,
                    hasActiveAdminPolicies: false,
                    hasOwnedPaidPolicy: false,
                    activePolicy: undefined,
                    delegateAccountID: undefined,
                });
                await waitForBatchedUpdates();

                // Then USD Control enables eReceipts without a response, leaving other defaults unchanged.
                const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
                expect(policy?.type).toBe(type ?? CONST.POLICY.TYPE.CORPORATE);
                expect(policy?.eReceipts).toBe(expectedEReceipts);
            },
        );

        it('creates a new workspace', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const fakePolicy = createRandomPolicy(0, CONST.POLICY.TYPE.PERSONAL);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.NVP_ACTIVE_POLICY_ID}`, fakePolicy.id);
            await Onyx.set(`${ONYXKEYS.NVP_INTRO_SELECTED}`, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await waitForBatchedUpdates();

            let adminReportID;
            let expenseReportID;
            const policyID = Policy.generatePolicyID();

            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: CONST.CURRENCY.USD,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> | OnyxCollection<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            const activePolicyID: OnyxEntry<string> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.NVP_ACTIVE_POLICY_ID}`,
                    callback: (id) => {
                        connection.unsubscribe();
                        resolve(id);
                    },
                });
            });

            // check if NVP_ACTIVE_POLICY_ID is updated to created policy id
            expect(activePolicyID).toBe(policyID);

            // check if policy was created with correct values
            expect(policy?.id).toBe(policyID);
            expect(policy?.name).toBe(WORKSPACE_NAME);
            expect(policy?.type).toBe(CONST.POLICY.TYPE.TEAM);
            expect(policy?.role).toBe(CONST.POLICY.ROLE.ADMIN);
            expect(policy?.owner).toBe(ESH_EMAIL);
            expect(policy?.areWorkflowsEnabled).toBe(true);
            expect(policy?.areDistanceRatesEnabled).toBe(false);
            expect(policy?.areReportFieldsEnabled).toBe(false);
            expect(policy?.areConnectionsEnabled).toBe(false);
            expect(policy?.areExpensifyCardsEnabled).toBe(false);
            expect(policy?.areInvoicesEnabled).toBe(false);
            expect(policy?.areRulesEnabled).toBe(true);
            expect(policy?.arePerDiemRatesEnabled).toBe(false);
            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(policy?.approver).toBe(ESH_EMAIL);
            expect(policy?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(policy?.employeeList).toEqual({[ESH_EMAIL]: {email: ESH_EMAIL, submitsTo: ESH_EMAIL, errors: {}, role: CONST.POLICY.ROLE.ADMIN}});
            expect(policy?.mccGroup).toBeDefined();
            expect(policy?.requiresCategory).toBe(true);
            expect(policy?.outputCurrency).toBe(CONST.CURRENCY.USD);

            let allReports: OnyxCollection<Report> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            // These reports should be created: #admins and expense report + task reports of manage team (default) intent
            const workspaceReports = Object.values(allReports ?? {})
                .filter((report) => report?.policyID === policyID)
                .filter((report) => report?.type !== 'task');
            expect(workspaceReports.length).toBe(2);
            for (const report of workspaceReports) {
                expect(report?.pendingFields?.addWorkspaceRoom).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                switch (report?.chatType) {
                    case CONST.REPORT.CHAT_TYPE.POLICY_ADMINS: {
                        expect(report?.participants).toEqual({[ESH_ACCOUNT_ID]: ESH_PARTICIPANT_ADMINS_ROOM});
                        adminReportID = report.reportID;
                        break;
                    }
                    case CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT: {
                        expect(report?.participants).toEqual({[ESH_ACCOUNT_ID]: ESH_PARTICIPANT_EXPENSE_CHAT});
                        expenseReportID = report.reportID;
                        break;
                    }
                    default:
                        break;
                }
            }

            let reportActions: OnyxCollection<ReportActions> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            // Each of the three reports should have a `CREATED` action.
            let adminReportActions: ReportAction[] = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminReportID}`] ?? {});
            let expenseReportActions: ReportAction[] = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`] ?? {});
            let workspaceReportActions: ReportAction[] = adminReportActions.concat(expenseReportActions);
            expect(expenseReportActions.length).toBe(1);
            for (const reportAction of expenseReportActions) {
                expect(reportAction.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.CREATED);
                expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                expect(reportAction.actorAccountID).toBe(ESH_ACCOUNT_ID);
            }

            // We do not pass tasks to `#admins` channel in favour of backed generated followup-list
            const expectedManageTeamDefaultTasksCount = 0;

            // The user has already completed onboarding (introSelected.choice is set), so the onboarding-tasks block
            // in buildPolicyData is skipped — no signoff message is attached to the new workspace's #admins room.
            // Only the default CREATED action remains.
            const expectedReportActionsOfTypeCreatedCount = 1;
            const expectedSignOffMessagesCount = 0;
            expect(adminReportActions.length).toBe(expectedManageTeamDefaultTasksCount + expectedReportActionsOfTypeCreatedCount + expectedSignOffMessagesCount);

            let reportActionsOfTypeCreatedCount = 0;
            let signOffMessagesCount = 0;
            let manageTeamTasksCount = 0;
            for (const reportAction of adminReportActions) {
                if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
                    reportActionsOfTypeCreatedCount++;
                    expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                    expect(reportAction.actorAccountID).toBe(ESH_ACCOUNT_ID);
                    continue;
                }
                if (reportAction.childType === CONST.REPORT.TYPE.TASK) {
                    manageTeamTasksCount++;
                    expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                    // we dont check actorAccountID as it will be a random account id for the guide
                    continue;
                }
                signOffMessagesCount++;
            }
            expect(reportActionsOfTypeCreatedCount).toBe(expectedReportActionsOfTypeCreatedCount);
            expect(signOffMessagesCount).toBe(expectedSignOffMessagesCount);
            expect(manageTeamTasksCount).toBe(expectedManageTeamDefaultTasksCount);

            // Check for success data
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.POLICY,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Check if the policy pending action was cleared
            expect(policy?.pendingAction).toBeFalsy();

            allReports = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            // Check if the report pending action and fields were cleared
            for (const report of Object.values(allReports ?? {})) {
                expect(report?.pendingAction).toBeFalsy();
                expect(report?.pendingFields?.addWorkspaceRoom).toBeFalsy();
            }

            reportActions = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            // Check if the report action pending action was cleared
            adminReportActions = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminReportID}`] ?? {});
            expenseReportActions = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`] ?? {});
            workspaceReportActions = adminReportActions.concat(expenseReportActions);
            for (const reportAction of workspaceReportActions) {
                expect(reportAction.pendingAction).toBeFalsy();
            }
        });

        it('duplicate workspace', async () => {
            // Given source settings that must stay independent from the new workspace.
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const fakePolicy = {
                ...createRandomPolicy(10, CONST.POLICY.TYPE.PERSONAL),
                employeeList: {},
                areWorkflowsEnabled: true,
                areDistanceRatesEnabled: true,
                arePerDiemRatesEnabled: true,
                areInvoicesEnabled: true,
                invoice: {
                    companyName: 'Source company',
                    companyWebsite: 'https://source.company',
                    bankAccount: {stripeConnectAccountID: 'acct_123'},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.NVP_ACTIVE_POLICY_ID}`, fakePolicy.id);
            await Onyx.set(`${ONYXKEYS.NVP_INTRO_SELECTED}`, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await waitForBatchedUpdates();

            let adminReportID;
            let expenseReportID;
            const POLICY_NAME = 'Duplicate Workspace';
            const policyID = Policy.generatePolicyID();

            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: POLICY_NAME,
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: ['members', 'reports', 'accounting', 'categories', 'tags', 'taxes', 'perDiem', 'rules', 'distanceRates', 'invoices', 'workflows'] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins: {},
            };

            // When the selected settings are duplicated.
            Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the duplicate reflects the selected settings without changing its source.
            expect(policy?.id).toBe(policyID);

            // check if policy was created with correct values
            expect(policy?.id).toBe(policyID);
            expect(policy?.name).toBe(POLICY_NAME);
            expect(policy?.type).toBe(fakePolicy.type);
            expect(policy?.role).toBe(CONST.POLICY.ROLE.ADMIN);
            expect(policy?.owner).toBe(ESH_EMAIL);
            expect(policy?.areWorkflowsEnabled).toBe(true);
            expect(policy?.areDistanceRatesEnabled).toBe(true);
            expect(policy?.areInvoicesEnabled).toBe(true);
            // The invoicing details are provisioned per workspace, so they must not be copied from the source policy
            expect(policy?.invoice?.companyName).toBeUndefined();
            expect(policy?.invoice?.bankAccount).toBeUndefined();
            expect(policy?.arePerDiemRatesEnabled).toBe(true);
            expect(policy?.approvalMode).toBe(fakePolicy.approvalMode);
            expect(policy?.approver).toBe(fakePolicy.approver);
            expect(policy?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(policy?.employeeList).toEqual(expect.objectContaining({[ESH_EMAIL]: expect.objectContaining({role: CONST.POLICY.ROLE.ADMIN})}));
            expect(policy?.mccGroup).toBe(fakePolicy.mccGroup);
            expect(policy?.requiresCategory).toBe(fakePolicy.requiresCategory);

            let allReports: OnyxCollection<Report> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            // These reports should be created: #admins and expense report + task reports of manage team (default) intent
            const workspaceReports = Object.values(allReports ?? {})
                .filter((report) => report?.policyID === policyID)
                .filter((report) => report?.type !== 'task');
            expect(workspaceReports.length).toBe(2);
            for (const report of workspaceReports) {
                expect(report?.pendingFields?.addWorkspaceRoom).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                switch (report?.chatType) {
                    case CONST.REPORT.CHAT_TYPE.POLICY_ADMINS: {
                        expect(report?.participants).toEqual({[ESH_ACCOUNT_ID]: ESH_PARTICIPANT_ADMINS_ROOM});
                        adminReportID = report.reportID;
                        break;
                    }
                    case CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT: {
                        expect(report?.participants).toEqual({[ESH_ACCOUNT_ID]: ESH_PARTICIPANT_EXPENSE_CHAT});
                        expenseReportID = report.reportID;
                        break;
                    }
                    default:
                        break;
                }
            }

            let reportActions: OnyxCollection<ReportActions> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            // Each of the three reports should have a `CREATED` action.
            let adminReportActions: ReportAction[] = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminReportID}`] ?? {});
            let expenseReportActions: ReportAction[] = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`] ?? {});
            let workspaceReportActions: ReportAction[] = adminReportActions.concat(expenseReportActions);
            expect(expenseReportActions.length).toBe(1);
            for (const reportAction of expenseReportActions) {
                expect(reportAction.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.CREATED);
                expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                expect(reportAction.actorAccountID).toBe(ESH_ACCOUNT_ID);
            }

            // After filtering, two actions are added to the list =- signoff message (+1) and default create action (+1)
            const expectedReportActionsOfTypeCreatedCount = 1;
            expect(adminReportActions.length).toBe(1);

            let reportActionsOfTypeCreatedCount = 0;
            for (const reportAction of adminReportActions) {
                if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
                    reportActionsOfTypeCreatedCount++;
                    expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                    expect(reportAction.actorAccountID).toBe(ESH_ACCOUNT_ID);
                    continue;
                }
                if (reportAction.childType === CONST.REPORT.TYPE.TASK) {
                    expect(reportAction.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                }
            }
            expect(reportActionsOfTypeCreatedCount).toBe(expectedReportActionsOfTypeCreatedCount);

            // Check for success data
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Check if the policy pending action was cleared
            expect(policy?.pendingAction).toBeFalsy();

            allReports = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            // Check if the report pending action and fields were cleared
            for (const report of Object.values(allReports ?? {})) {
                expect(report?.pendingAction).toBeFalsy();
                expect(report?.pendingFields?.addWorkspaceRoom).toBeFalsy();
            }

            reportActions = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            // Check if the report action pending action was cleared
            adminReportActions = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminReportID}`] ?? {});
            expenseReportActions = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`] ?? {});
            workspaceReportActions = adminReportActions.concat(expenseReportActions);
            for (const reportAction of workspaceReportActions) {
                expect(reportAction.pendingAction).toBeFalsy();
            }
        });

        it('duplicate workspace keeps copied categories after success without recreating defaults', async () => {
            // Given a source whose categories replace every creation default.
            const source = createRandomPolicy(30, CONST.POLICY.TYPE.TEAM);
            const categories = {
                Custom: {
                    name: 'Custom',
                    enabled: true,
                    errors: {sourceError: 'Source edit failed'},
                    pendingFields: {enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            };
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When Categories is copied and the request succeeds.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Copied categories',
                localCurrency: 'USD',
                parts: ['categories'],
                policyCategories: categories,
                personalDetailsByLogins: {},
            });
            await waitForBatchedUpdates();
            const pendingCategories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyID}`);
            expect(pendingCategories?.Custom?.errors).toBeFalsy();
            expect(pendingCategories?.Custom?.pendingFields).toBeUndefined();
            expect(pendingCategories?.Custom?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(categories.Custom.errors).toEqual({sourceError: 'Source edit failed'});
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then only the duplicate's pending markers clear, without restoring defaults or source errors.
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyID}`)).toEqual({Custom: {name: 'Custom', enabled: true}});
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`))?.pendingFields?.name).toBeUndefined();
        });

        it('duplicate workspace applies matching category rules to creation defaults while offline', async () => {
            // Given a source rule on a category that exists in a new workspace.
            const source = createRandomPolicy(31, CONST.POLICY.TYPE.TEAM);
            const categoryName = CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING;
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When Rules is copied without replacing Categories.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Copied category rules',
                localCurrency: 'USD',
                parts: ['rules'],
                policyCategories: {
                    [categoryName]: {name: categoryName, enabled: true, areCommentsRequired: true, maxExpenseAmount: 5000},
                    [CONST.POLICY.DEFAULT_CATEGORIES.BENEFITS]: {
                        name: CONST.POLICY.DEFAULT_CATEGORIES.BENEFITS,
                        enabled: true,
                        areCommentsRequired: true,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        pendingFields: {areCommentsRequired: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    },
                },
                personalDetailsByLogins: {},
            });
            await waitForBatchedUpdates();

            // Then matching rules are visible before the server responds.
            const categories = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyID}`);
            expect(categories?.[categoryName]).toEqual(expect.objectContaining({name: categoryName, enabled: true, areCommentsRequired: true, maxExpenseAmount: 5000}));
            expect(categories?.[CONST.POLICY.DEFAULT_CATEGORIES.BENEFITS]?.areCommentsRequired).toBeFalsy();
        });

        it('duplicate workspace omits pending deletions from copied settings while offline', async () => {
            // Given source settings already removed locally but still queued for deletion.
            const pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
            const source: PolicyType = {
                ...createRandomPolicy(32, CONST.POLICY.TYPE.TEAM),
                employeeList: {[EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER, pendingAction}},
                fieldList: {
                    deleted: {
                        fieldID: 'deleted',
                        name: 'Deleted',
                        type: 'text',
                        target: 'expense',
                        pendingAction,
                        defaultValue: '',
                        orderWeight: 0,
                        deletable: true,
                        values: [],
                        keys: [],
                        externalIDs: [],
                        disabledOptions: [],
                        isTax: false,
                    },
                },
                taxRates: {name: 'Tax', defaultExternalID: '', defaultValue: '', foreignTaxDefault: '', taxes: {deleted: {name: 'Deleted', value: '10%', pendingAction}}},
            };
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When those setting groups are copied to a new workspace.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Filtered settings',
                localCurrency: 'USD',
                parts: ['members', 'reports', 'accounting', 'taxes', 'categories', 'tags'],
                policyCategories: {Deleted: {name: 'Deleted', enabled: true, pendingAction}, Kept: {name: 'Kept', enabled: true}},
                policyTags: {
                    Deleted: {name: 'Deleted', required: false, orderWeight: 0, tags: {}, pendingAction},
                    Kept: {
                        name: 'Kept',
                        required: false,
                        orderWeight: 1,
                        errors: {sourceError: 'Tag list edit failed'},
                        errorFields: {name: {sourceError: 'Tag list name edit failed'}},
                        pendingFields: {name: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                        tags: {
                            Deleted: {name: 'Deleted', enabled: true, pendingAction},
                            Kept: {
                                name: 'Kept',
                                enabled: true,
                                errors: {sourceError: 'Tag edit failed'},
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                pendingFields: {enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            },
                        },
                    },
                },
                personalDetailsByLogins: {},
            });
            await waitForBatchedUpdates();

            // Then only surviving records appear, and the source remains unchanged.
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`);
            expect(duplicate?.employeeList?.[EMPLOYEE_EMAIL]).toBeUndefined();
            expect(duplicate?.employeeList?.[ESH_EMAIL]).toBeDefined();
            expect(duplicate?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.defaultValue).toBe(CONST.POLICY.DEFAULT_REPORT_NAME_PATTERN);
            expect(duplicate?.taxRates?.taxes).toEqual({});
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyID}`)).toEqual({
                Kept: {name: 'Kept', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${targetPolicyID}`)).toEqual({
                Kept: {name: 'Kept', required: false, orderWeight: 1, tags: {Kept: {name: 'Kept', enabled: true}}},
            });
            expect(source.employeeList?.[EMPLOYEE_EMAIL]?.pendingAction).toBe(pendingAction);
        });

        it.each([true, false])('duplicate workspace retains human members with personal details loaded: %s', async (hasMemberDetails) => {
            // Given an identified RuleBot and a human approver whose details may not have loaded yet.
            const sourceBotEmail = 'source-bot@example.com';
            const source: PolicyType = {
                ...createRandomPolicy(36, CONST.POLICY.TYPE.CORPORATE),
                ruleBotAccountID: 999,
                employeeList: {
                    [sourceBotEmail]: {email: sourceBotEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: {old: 'Source member error'}},
                },
                rules: {approvalRules: [{approver: EMPLOYEE_EMAIL, applyWhen: []}]},
            };
            const categories = {Kept: {name: 'Kept', enabled: true}};
            Object.defineProperty(categories, 'deleted', {value: null, enumerable: true});
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When Members, Merchant rules and Categories are duplicated before the server response.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Clean duplicate',
                localCurrency: 'USD',
                parts: ['members', 'categories', 'codingRules'],
                policyCategories: categories,
                personalDetailsByLogins: {
                    [sourceBotEmail]: {accountID: 999, login: sourceBotEmail},
                    ...(hasMemberDetails ? {[EMPLOYEE_EMAIL]: {accountID: 123, login: EMPLOYEE_EMAIL}} : {}),
                },
            });
            await waitForBatchedUpdates();

            // Then the human and their approval rule survive without inheriting the identified source bot.
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`);
            expect(duplicate?.employeeList?.[sourceBotEmail]).toBeUndefined();
            expect(duplicate?.ruleBotAccountID).toBeUndefined();
            expect(duplicate?.employeeList?.[EMPLOYEE_EMAIL]).toEqual({email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER});
            expect(duplicate?.rules?.approvalRules).toEqual([{approver: EMPLOYEE_EMAIL, applyWhen: []}]);
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${targetPolicyID}`)).toEqual({
                Kept: {name: 'Kept', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
            });
        });

        it.each([false, true])('duplicate workspace preserves source card toggles when settings are copied: %s', async (shouldCopySettings) => {
            // Given source card toggles that differ from fresh workspace defaults.
            const source: PolicyType = {...createRandomPolicy(37, CONST.POLICY.TYPE.TEAM), areExpensifyCardsEnabled: true, areCompanyCardsEnabled: false};
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When duplication either copies Overview through Auth or keeps creation defaults without calling Auth.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Card settings duplicate',
                localCurrency: 'USD',
                parts: shouldCopySettings ? ['overview'] : [],
                personalDetailsByLogins: {},
            });
            await waitForBatchedUpdates();

            // Then the optimistic toggles match the corresponding backend path.
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`);
            expect(duplicate?.areExpensifyCardsEnabled).toBe(shouldCopySettings);
            expect(duplicate?.areCompanyCardsEnabled).toBe(!shouldCopySettings);
        });

        it.each<{parts: Array<'members'>; isHidden: boolean}>([
            {parts: [], isHidden: true},
            {parts: ['members'], isHidden: false},
        ])('duplicate Submit workspace hides #admins only when members are not copied: $parts', async ({parts, isHidden}) => {
            // Given a Submit workspace, whose new copies Auth creates with #admins hidden and unpinned until a second admin joins
            const source: PolicyType = createRandomPolicy(38, CONST.POLICY.TYPE.SUBMIT);
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When it is duplicated with or without its members
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Submit duplicate',
                localCurrency: 'USD',
                parts,
                personalDetailsByLogins: {},
            });
            await waitForBatchedUpdates();

            // Then a copy without members, where the duplicator is the only admin, starts with #admins hidden and unpinned like Auth makes it,
            // while a copy with members keeps the default because copied admins make the room visible
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`);
            const adminsChat = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${duplicate?.chatReportIDAdmins}`);
            expect(adminsChat?.participants?.[ESH_ACCOUNT_ID]?.notificationPreference === CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN).toBe(isHidden);
            if (isHidden) {
                expect(adminsChat?.isPinned).toBe(false);
            }
        });

        it('duplicate workspace retains backend creation defaults before the response', () => {
            // Given a source with defaults that must not leak into an empty selection.
            const source = {...createRandomPolicy(33, CONST.POLICY.TYPE.TEAM), requiresCategory: false, defaultBillable: true, defaultReimbursable: false};
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When no setting groups are copied.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Default workspace',
                localCurrency: 'USD',
                parts: [],
                personalDetailsByLogins: {},
            });
            return waitForBatchedUpdates().then(() => {
                // Then the destination has its own admins room, title formula, and backend defaults offline.
                return getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`).then((duplicate) => {
                    expect(duplicate).toEqual(
                        expect.objectContaining({
                            requiresCategory: true,
                            defaultBillable: false,
                            defaultReimbursable: true,
                            disabledFields: {defaultBillable: true, reimbursable: false},
                            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                            reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                        }),
                    );
                    expect(typeof duplicate?.created).toBe('string');
                    expect(duplicate?.mccGroup).toBeDefined();
                    expect(duplicate?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.defaultValue).toBe(CONST.POLICY.DEFAULT_REPORT_NAME_PATTERN);
                    expect(duplicate?.chatReportIDAdmins).toBeTruthy();
                    return getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${duplicate?.chatReportIDAdmins}`).then((adminsChat) => {
                        expect(adminsChat?.policyID).toBe(targetPolicyID);
                    });
                });
            });
        });

        it.each([true, false])('clears duplicate loading indicators after success with Overview selected: %s', async (shouldCopyOverview) => {
            // Given a source with a rules PDF while the duplicate request is held offline.
            const source = {...createRandomPolicy(35, CONST.POLICY.TYPE.TEAM), rulesDocumentURL: 'https://example.com/source-rules.pdf'};
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When the duplicate is created with or without Overview.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Pending duplicate',
                localCurrency: 'USD',
                parts: shouldCopyOverview ? ['overview'] : [],
                personalDetailsByLogins: {},
            });
            await waitForBatchedUpdates();

            // Then loading indicators remain until the response, and the source PDF cannot be opened from the duplicate.
            const duplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`);
            expect(duplicate?.pendingFields?.autoReporting).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(duplicate?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(duplicate?.rulesDocumentURL).toBeUndefined();
            expect(duplicate?.pendingFields?.rulesDocumentURL).toBe(shouldCopyOverview ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : undefined);

            await mockFetch.resume?.();
            await waitForBatchedUpdates();
            const completedDuplicate = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`);
            expect(completedDuplicate?.pendingAction).toBeUndefined();
            expect(Object.values(completedDuplicate?.pendingFields ?? {}).filter(Boolean)).toEqual([]);
        });

        it('duplicate workspace preserves the creator approval chain when copying members and workflows', () => {
            // Given a creator whose source approval chain points at other members.
            const source = {
                ...createRandomPolicy(34, CONST.POLICY.TYPE.TEAM),
                employeeList: {
                    [ESH_EMAIL]: {email: ESH_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: EMPLOYEE_EMAIL, forwardsTo: TEST_EMAIL},
                    [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                    [TEST_EMAIL]: {email: TEST_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
                },
            };
            const targetPolicyID = Policy.generatePolicyID();
            mockFetch.pause();

            // When members and workflows are copied together.
            Policy.duplicateWorkspace(source, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyID: source.id,
                targetPolicyID,
                policyName: 'Approval chain',
                localCurrency: 'USD',
                parts: ['members', 'workflows'],
                personalDetailsByLogins: {},
            });
            return waitForBatchedUpdates().then(() => {
                // Then Auth's owner rule is mirrored: retain the approval chain and keep the creator an admin.
                return getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${targetPolicyID}`).then((duplicate) => {
                    expect(duplicate?.employeeList?.[ESH_EMAIL]).toEqual(expect.objectContaining({role: CONST.POLICY.ROLE.ADMIN, submitsTo: EMPLOYEE_EMAIL, forwardsTo: TEST_EMAIL}));
                });
            });
        });

        it('duplicate workspace disabled options', async () => {
            // Given source settings that must stay independent from the new workspace.
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const fakePolicy = {
                ...createRandomPolicy(12, CONST.POLICY.TYPE.TEAM),
                customRules: 'Source rules',
                autoApproval: {limit: 12345},
                achAccount: {bankAccountID: 123, accountNumber: '1234', routingNumber: '123456789', addressName: 'Test', bankName: 'Test bank', reimburser: 'test@example.com'},
                receiptPartners: {enabled: true},
                units: {time: {enabled: true, rate: 90}},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();

            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Distance Disabled Workspace',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: ['members'] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins: {},
            };

            // When the selected settings are duplicated.
            Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the duplicate reflects the selected settings without changing its source.
            expect(policy?.areWorkflowsEnabled).toBe(false);
            expect(policy?.areDistanceRatesEnabled).toBe(false);
            expect(policy?.areInvoicesEnabled).toBe(false);
            expect(policy?.arePerDiemRatesEnabled).toBe(false);
            expect(policy?.customRules).toBeUndefined();
            expect(policy?.autoApproval).toBeUndefined();
            expect(policy?.achAccount).toBeUndefined();
            expect(policy?.receiptPartners).toBeUndefined();
            expect(policy?.units?.time).toEqual({enabled: false, rate: 50});
        });

        it('duplicate workspace with overview, travel, and codingRules options', async () => {
            // Given source settings that must stay independent from the new workspace.
            const basePolicy = createRandomPolicy(15, CONST.POLICY.TYPE.TEAM);
            const fakePolicy: PolicyType = {
                ...basePolicy,
                outputCurrency: 'EUR',
                address: {addressStreet: '1 Main Street', city: 'Paris', country: 'FR', state: '', zipCode: '75001'},
                isTravelEnabled: true,
                travelSettings: {spotnanaEntityID: 'source-entity', spotnanaCompanyID: 'source-company', hasAcceptedTerms: true, autoAddTripName: false},
                units: {time: {enabled: true, rate: 75}},
                receiptPartners: {enabled: true, uber: {enabled: true, organizationID: 'source-org', organizationName: 'Source org'}},
                areInvoicesEnabled: true,
                invoice: {markUp: 20, companyName: 'Source company', bankAccount: {stripeConnectAccountID: 'source-stripe'}},
                tax: {trackingEnabled: true},
            };
            const sourceRule: Rule = {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: fakePolicy.id,
                triggers: indexMap(CONST.RULES.TRIGGERS.CREATE_TRANSACTION),
                filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Acme'},
                actions: indexMap({name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Travel'}),
            };
            // Keep optimistic rules visible until assertions finish.
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();

            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Overview Travel CodingRules Workspace',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: ['taxes', 'overview', 'currency', 'travel', 'codingRules', 'timeTracking', 'receiptPartners', 'invoices'] satisfies Part[],
                localCurrency: 'USD',
                rules: {[`${ONYXKEYS.COLLECTION.RULE}sourceRule`]: sourceRule},
                personalDetailsByLogins: {},
            };

            // When the selected settings are duplicated with explicit Travel consent.
            const params = Policy.duplicateWorkspace(fakePolicy, {...options, hasAcceptedTravelTerms: true});
            // Then the duplicate reflects the selected settings without changing its source.
            expect(params.hasAcceptedTravelTerms).toBe(true);
            expect(params.currency).toBe('USD');
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.outputCurrency).toBe('EUR');
            expect(policy?.address).toEqual(fakePolicy.address);
            expect(policy?.isTravelEnabled).toBe(true);
            expect(policy?.tax).toEqual(fakePolicy.tax);
            expect(policy?.travelSettings).toEqual({autoAddTripName: false});
            expect(policy?.units?.time).toEqual({enabled: true, rate: 75});
            expect(policy?.receiptPartners?.uber?.organizationID).toBe('source-org');
            expect(policy?.invoice).toEqual({markUp: 20});

            const duplicatedRules = Object.values((await getRulesCollection()) ?? {}).filter((rule) => rule?.scopeID === policyID);
            expect(duplicatedRules).toHaveLength(1);
            expect(duplicatedRules.at(0)).toMatchObject({
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: policyID,
                triggers: sourceRule.triggers,
                filters: sourceRule.filters,
                actions: sourceRule.actions,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('duplicate workspace without the rules and codingRules options copies no merchant rules', async () => {
            // Given source settings that must stay independent from the new workspace.
            const fakePolicy = createRandomPolicy(16, CONST.POLICY.TYPE.CORPORATE);
            const sourceRule: Rule = {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: fakePolicy.id,
                triggers: indexMap(CONST.RULES.TRIGGERS.CREATE_TRANSACTION),
                filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Acme'},
                actions: indexMap({name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Travel'}),
            };
            // The request stays paused so the assertions read the optimistic data, which is where a wrongly copied rule would appear.
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();

            // When the selected settings are duplicated.
            Policy.duplicateWorkspace(fakePolicy, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'No Rules Workspace',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                personalDetailsByLogins: {},
                parts: [] satisfies Part[],
                localCurrency: 'USD',
                rules: {[`${ONYXKEYS.COLLECTION.RULE}sourceRule`]: sourceRule},
            });
            await waitForBatchedUpdates();

            const duplicatedRules = Object.values((await getRulesCollection()) ?? {}).filter((rule) => rule?.scopeID === policyID);
            // Then the duplicate reflects the selected settings without changing its source.
            expect(duplicatedRules).toHaveLength(0);

            // And the Rules feature is on, because a new Control workspace requires categories when they aren't copied, and required categories are a rule
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policy?.areRulesEnabled).toBe(true);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('duplicate workspace preserves the server Rules flag when the source changes before the request completes', async () => {
            // Given a request built while Rules is on, before another client turns it off on the source.
            const fakePolicy: PolicyType = {...createRandomPolicy(20, CONST.POLICY.TYPE.CORPORATE), areRulesEnabled: true};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();
            const policyID = Policy.generatePolicyID();
            mockFetch.mockAPICommand('DuplicatePolicyWithSettings', () => ({
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`, value: {areRulesEnabled: false}}],
            }));
            mockFetch.pause();

            // When the server copies the latest source settings and returns Rules off.
            Policy.duplicateWorkspace(fakePolicy, {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Server Rules Setting',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                personalDetailsByLogins: {},
                parts: ['rules'],
                localCurrency: 'USD',
            });
            await waitForBatchedUpdates();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`))?.areRulesEnabled).toBe(true);
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then success cleanup preserves the server's value rather than restoring the stale source snapshot.
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(policy?.areRulesEnabled).toBe(false);
        });

        it('duplicate workspace with 3+ members creates optimistic announce chat using currentUserAccountID', async () => {
            // Given source settings that must stay independent from the new workspace.
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const basePolicy = createRandomPolicy(16, CONST.POLICY.TYPE.TEAM);
            const memberAEmail = 'member-a@expensifail.com';
            const memberBEmail = 'member-b@expensifail.com';
            const memberCEmail = 'member-c@expensifail.com';
            const fakePolicy: PolicyType = {
                ...basePolicy,
                employeeList: {
                    [memberAEmail]: {email: memberAEmail, role: CONST.POLICY.ROLE.ADMIN},
                    [memberBEmail]: {email: memberBEmail, role: CONST.POLICY.ROLE.USER},
                    [memberCEmail]: {email: memberCEmail, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            const memberAID = 200;
            const memberBID = 201;
            const memberCID = 202;
            const personalDetailsByLogins = {
                [memberAEmail]: {accountID: memberAID, login: memberAEmail},
                [memberBEmail]: {accountID: memberBID, login: memberBEmail},
                [memberCEmail]: {accountID: memberCID, login: memberCEmail},
            };
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Workspace With Members',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: ['members'] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins,
            };

            mockFetch.pause();
            // When Members is copied by the caller creating the new workspace.
            const params = Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            const allReports: OnyxCollection<Report> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            // With 3 employees copied to the duplicate policy, the optimistic #announce room should be created
            const announceChat = Object.values(allReports ?? {}).find((report) => report?.policyID === policyID && report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE);
            // Then the duplicate reflects the selected settings without changing its source.
            expect(announceChat).toBeTruthy();
            const announceActions = await new Promise<Record<string, ReportAction> | undefined>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${params.announceChatReportID}`,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });
            expect(announceActions?.[params.announceCreatedReportActionID]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.CREATED);
            expect(announceChat?.writeCapability).toBe(CONST.REPORT.WRITE_CAPABILITIES.ADMINS);
            // Participants of the optimistic announce room should include every duplicated employee
            expect(Object.keys(announceChat?.participants ?? {}).length).toBe(3);
            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('duplicate workspace with a file uses its uri and name on the policy avatar', async () => {
            // Given source settings that must stay independent from the new workspace.
            const fakePolicy = createRandomPolicy(17, CONST.POLICY.TYPE.TEAM);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const file = createMock<File>({uri: 'file://tmp/avatar.png', name: 'avatar.png', type: 'image/png'});
            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Workspace With Avatar',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                file,
                parts: [] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins: {},
            };

            // When the selected settings are duplicated.
            Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the duplicate reflects the selected settings without changing its source.
            expect(policy?.avatarURL).toBe(file.uri);
            expect(policy?.originalFileName).toBe(file.name);
        });

        it('duplicate workspace does not copy isCollectDepositAccountsEnabled when workflows are not selected', async () => {
            // Given a source workspace that collects employee bank details
            const fakePolicy = {...createRandomPolicy(19, CONST.POLICY.TYPE.TEAM), isCollectDepositAccountsEnabled: true};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Workspace Without Workflows',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: [] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins: {},
            };

            // When the workspace is duplicated without the Workflows feature
            Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the duplicate should not collect employee bank details, because that setting belongs to Workflows
            expect(policy?.isCollectDepositAccountsEnabled).toBe(false);
        });

        it('duplicate workspace propagates the caller currentUserEmail to the expense chat CREATED report action message', async () => {
            // Given source settings that must stay independent from the new workspace.
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const fakePolicy = createRandomPolicy(18, CONST.POLICY.TYPE.TEAM);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const callerEmail = 'explicit-caller@expensifail.com';
            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: callerEmail,
                policyName: 'Workspace Propagating Caller Email',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: [] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins: {},
            };

            // When the selected settings are duplicated.
            Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            const allReports: OnyxCollection<Report> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT,
                    callback: (reports) => {
                        connection.unsubscribe();
                        resolve(reports);
                    },
                });
            });

            const expenseChat = Object.values(allReports ?? {}).find((report) => report?.policyID === policyID && report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            // Then the duplicate reflects the selected settings without changing its source.
            expect(expenseChat).toBeTruthy();

            const reportActions: OnyxCollection<ReportActions> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
                    callback: (actions) => {
                        connection.unsubscribe();
                        resolve(actions);
                    },
                });
            });

            const expenseChatActions: ReportAction[] = Object.values(reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseChat?.reportID}`] ?? {});
            const createdAction = expenseChatActions.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
            expect(createdAction).toBeTruthy();
            const messages = Array.isArray(createdAction?.message) ? createdAction?.message : [];
            expect(messages?.at(0)?.text).toBe(callerEmail);
        });

        it('duplicate workspace with distance rates gives every rate a new ID and sends the map to the server', async () => {
            // Given source settings that must stay independent from the new workspace.
            const apiWriteSpy = jest.spyOn(APIModule, 'write');
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const sourceDistanceUnitID = 'srcDistUnit';
            const sourceDefaultRateID = 'srcDefaultRate';
            const sourceExtraRateID = 'srcExtraRate';
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(19, CONST.POLICY.TYPE.TEAM),
                areDistanceRatesEnabled: true,
                customUnits: {
                    [sourceDistanceUnitID]: {
                        customUnitID: sourceDistanceUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        enabled: true,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {
                            [sourceDefaultRateID]: {
                                customUnitRateID: sourceDefaultRateID,
                                name: 'Default Rate',
                                rate: 72.5,
                                currency: 'USD',
                                enabled: true,
                                index: 0,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                errors: {old: 'Source rate error'},
                            },
                            deleted: {customUnitRateID: 'deleted', name: 'Deleted', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                            [sourceExtraRateID]: {customUnitRateID: sourceExtraRateID, name: 'Extra Rate', rate: 100, currency: 'USD', enabled: true, index: 1},
                        },
                    },
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const options = {
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyName: 'Distance Rates Duplicate',
                policyID: fakePolicy.id,
                targetPolicyID: policyID,
                parts: ['distanceRates'] satisfies Part[],
                localCurrency: 'USD',
                personalDetailsByLogins: {},
            };

            // Inspect optimistic rates before the server response.
            mockFetch.pause();

            const params = Policy.duplicateWorkspace(fakePolicy, options);
            await waitForBatchedUpdates();

            const duplicatePolicy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the duplicate reflects the selected settings without changing its source.
            expect(apiWriteSpy).toHaveBeenCalledWith(
                'DuplicatePolicyWithSettings',
                expect.objectContaining({parts: JSON.stringify(['distanceRates']), optimisticRateIDs: params.optimisticRateIDs}),
                expect.any(Object),
            );
            expect(duplicatePolicy?.areDistanceRatesEnabled).toBe(true);
            const distanceUnit = Object.values(duplicatePolicy?.customUnits ?? {}).find((unit) => unit.name === CONST.CUSTOM_UNITS.NAME_DISTANCE);
            if (!distanceUnit) {
                throw new Error('Expected duplicated distance unit');
            }

            expect(distanceUnit.customUnitID).not.toBe(sourceDistanceUnitID);

            const rates = Object.values(distanceUnit.rates);
            const newDefaultRateID = rates.find((rate) => rate.name === 'Default Rate')?.customUnitRateID;
            const newExtraRateID = rates.find((rate) => rate.name === 'Extra Rate')?.customUnitRateID;
            expect(rates).toHaveLength(2);
            expect(rates.every((rate) => !rate.pendingAction && !rate.errors)).toBe(true);
            expect(newDefaultRateID).not.toBe(sourceDefaultRateID);
            expect(params.customUnitRateID).toBe(newDefaultRateID);
            expect(newExtraRateID).not.toBe(sourceExtraRateID);
            if (!params.optimisticRateIDs) {
                throw new Error('Expected duplicated distance rate IDs');
            }
            expect(JSON.parse(params.optimisticRateIDs)).toEqual({[sourceDefaultRateID]: newDefaultRateID, [sourceExtraRateID]: newExtraRateID});

            await mockFetch.resume?.();
            await waitForBatchedUpdates();
            apiWriteSpy.mockRestore();
        });

        it('creates a new workspace with BASIC approval mode if the introSelected is MANAGE_TEAM', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to MANAGE_TEAM
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> | OnyxCollection<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the policy should have approval mode set to BASIC
            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
        });

        it('creates a new workspace with OPTIONAL approval mode if the introSelected is TRACK_WORKSPACE', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to TRACK_WORKSPACE
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: CONST.CURRENCY.EUR,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> | OnyxCollection<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the policy should have approval mode set to OPTIONAL
            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            // And the explicit currency should be honored
            expect(policy?.outputCurrency).toBe(CONST.CURRENCY.EUR);
        });

        it('does not reset NVP_INTRO_SELECTED.choice when a TRACK_WORKSPACE user creates a subsequent workspace', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.set(`${ONYXKEYS.NVP_INTRO_SELECTED}`, {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE});
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true, chatReportID: '12345'});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: true,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const introSelected = await getOnyxValue(ONYXKEYS.NVP_INTRO_SELECTED);
            expect(introSelected?.choice).toBe(CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);
        });

        it('create a new workspace fails will reset hasCompletedGuidedSetupFlow to the correct value', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true, chatReportID: '12345'});
            await waitForBatchedUpdates();

            mockFetch?.fail?.();
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID: undefined,
                engagementChoice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            let onboarding: OnyxEntry<Onboarding>;
            await TestHelper.getOnyxData({
                key: ONYXKEYS.NVP_ONBOARDING,
                callback: (val) => {
                    onboarding = val;
                },
            });
            expect(onboarding?.hasCompletedGuidedSetupFlow).toBeTruthy();
        });

        it('create a new workspace with delayed submission set to manually if the onboarding choice is newDotManageTeam or newDotLookingAround', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to MANAGE_TEAM
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then the autoReportingFrequency should be set to manually
                    expect(policy?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
                    expect(policy?.areWorkflowsEnabled).toBeTruthy();
                    expect(policy?.harvesting?.enabled).toBe(false);
                },
            });
        });

        it('create a new workspace with delayed submission set to manually if the onboarding choice is not selected', async () => {
            const policyID = Policy.generatePolicyID();
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: undefined,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then the autoReportingFrequency should be set to manually
                    expect(policy?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
                    expect(policy?.areWorkflowsEnabled).toBeTruthy();
                    expect(policy?.harvesting?.enabled).toBe(false);
                },
            });
        });

        it('create a new workspace with enabled workflows if the onboarding choice is newDotManageTeam', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to MANAGE_TEAM
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then the workflows feature is enabled
                    expect(policy?.areWorkflowsEnabled).toBeTruthy();
                },
            });
        });

        it('create a new workspace with enabled workflows if the onboarding choice is newDotLookingAround', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to LOOKING_AROUND
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then the workflows feature is enabled
                    expect(policy?.areWorkflowsEnabled).toBeTruthy();
                },
            });
        });

        it('create a new workspace with disabled workflows if the onboarding choice is newDotTrackWorkspace', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to TRACK_WORKSPACE
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows is disabled.
                    expect(policy?.areWorkflowsEnabled).toBeFalsy();
                },
            });
        });

        it('create a new workspace with disabled workflows if the onboarding choice is newDotEmployer', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to EMPLOYER
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.EMPLOYER},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are not enabled.
                    expect(policy?.areWorkflowsEnabled).toBeFalsy();
                },
            });
        });

        it('create a new workspace with disabled workflows if the onboarding choice is newDotSplitChat', async () => {
            const policyID = Policy.generatePolicyID();
            // When a new workspace is created with introSelected set to CHAT_SPLIT
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are not enabled
                    expect(policy?.areWorkflowsEnabled).toBeFalsy();
                },
            });
        });

        it('create a Control workspace with disabled workflows if the account onboarding choice is newDotSubmit', async () => {
            // Given an invited employee whose account onboarding choice is newDotSubmit
            const policyID = Policy.generatePolicyID();

            // When they create a Control workspace from Workspaces > New workspace, which sends newDotManageTeam for this creation
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.SUBMIT},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
                shouldCreateControlPolicy: true,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are off, as the server only turns them on for a Control workspace when the account's choice is manage team, looking around or empty
                    expect(policy?.areWorkflowsEnabled).toBe(false);
                },
            });
        });

        it('create a Control workspace with enabled workflows if the account onboarding choice is newDotManageTeam', async () => {
            // Given an account whose onboarding choice is newDotManageTeam
            const policyID = Policy.generatePolicyID();

            // When it creates a Control workspace
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
                shouldCreateControlPolicy: true,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are on, since the server turns them on for that account choice whatever the workspace type
                    expect(policy?.areWorkflowsEnabled).toBe(true);
                },
            });
        });

        it('create a Collect workspace with disabled workflows if no engagement choice is passed and the account onboarding choice is newDotTrackWorkspace', async () => {
            // Given an account whose onboarding choice is newDotTrackWorkspace
            const policyID = Policy.generatePolicyID();

            // When it creates a Collect workspace without its own engagement choice, as the Travel flow does
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: undefined,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are off, because the server applies the account's track defaults when the creation passes no choice
                    expect(policy?.areWorkflowsEnabled).toBe(false);
                },
            });
        });

        it('create a Collect workspace with enabled workflows if the engagement choice is newDotSplitChat and the account onboarding choice is newDotManageTeam', async () => {
            // Given an account whose onboarding choice is newDotManageTeam
            const policyID = Policy.generatePolicyID();

            // When it creates a Collect workspace passing newDotSplitChat for this creation
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are on, since the account's manage team choice turns them on after the split chat choice turned them off
                    expect(policy?.areWorkflowsEnabled).toBe(true);
                },
            });
        });

        it('create a workspace with disabled workflows if the feature map turns workflows off', async () => {
            // Given an account whose onboarding choice is newDotManageTeam, which would otherwise turn workflows on
            const policyID = Policy.generatePolicyID();

            // When it creates a workspace with Workflows turned off in the feature map
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
                featuresMap: [{id: CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED, enabled: false}],
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    // Then workflows are off, because an explicit feature pick always wins on the server
                    expect(policy?.areWorkflowsEnabled).toBe(false);
                },
            });
        });

        it('creates a Submit workspace with ADVANCED approval mode and correct feature flags', async () => {
            const policyID = Policy.generatePolicyID();
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.EMPLOYER},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
                type: CONST.POLICY.TYPE.SUBMIT,
                currency: 'USD',
            });
            await waitForBatchedUpdates();

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                callback: (policy) => {
                    expect(policy?.type).toBe(CONST.POLICY.TYPE.SUBMIT);
                    expect(policy?.role).toBe(CONST.POLICY.ROLE.EDITOR);
                    expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
                    expect(policy?.areWorkflowsEnabled).toBe(true);
                    expect(policy?.areTagsEnabled).toBe(true);
                    expect(policy?.areDistanceRatesEnabled).toBe(true);
                    expect(policy?.areCompanyCardsEnabled).toBe(false);
                    expect(policy?.harvesting?.enabled).toBe(false);
                    expect(policy?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
                    expect(policy?.employeeList?.[ESH_EMAIL]?.role).toBe(CONST.POLICY.ROLE.EDITOR);
                },
            });
        });

        it('should pass areDistanceRatesEnabled as true when creating workspace with distance rates feature enabled', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace with distance rates feature enabled
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: false,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                currency: 'USD',
                featuresMap: [
                    {
                        id: CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED,
                        enabled: true,
                    },
                ],
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then API.write should be called with CREATE_WORKSPACE command and areDistanceRatesEnabled set to true
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_WORKSPACE,
                expect.objectContaining({
                    areDistanceRatesEnabled: true,
                }),
                expect.anything(),
            );

            apiWriteSpy.mockRestore();
        });

        it.each([
            {selection: 'selected', isHRSelected: true, expectedType: CONST.POLICY.TYPE.CORPORATE},
            {selection: 'not selected', isHRSelected: false, expectedType: CONST.POLICY.TYPE.TEAM},
        ])('should send isHREnabled $isHRSelected and create a $expectedType workspace when HR is $selection in onboarding', async ({isHRSelected, expectedType}) => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            // Given the onboarding features map, built from the onboarding feature list, with HR selected or left alone
            const featuresMap = getDefaultOnboardingFeaturesMap().map((feature) => (feature.id === CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED ? {...feature, enabled: isHRSelected} : feature));

            try {
                // When onboarding creates the workspace with that map
                Policy.createWorkspace({
                    conciergeChat: undefined,
                    policyOwner: undefined,
                    makeMeAdmin: true,
                    policyName: WORKSPACE_NAME,
                    policyID: Policy.generatePolicyID(),
                    engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                    currency: 'USD',
                    featuresMap,
                    introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                    currentUserAccountIDParam: ESH_ACCOUNT_ID,
                    currentUserEmailParam: ESH_EMAIL,
                    isSelfTourViewed: false,
                    hasActiveAdminPolicies: false,
                    hasOwnedPaidPolicy: false,
                    activePolicy: undefined,
                    delegateAccountID: undefined,
                });
                await waitForBatchedUpdates();

                // Then HR is sent to the backend in the features list, and only selecting it creates a Control workspace, because HR is Control-only
                const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
                const params = requireRecord(requireCallArgument(apiCallArgs, 1));
                expect(params.type).toBe(expectedType);
                expect(parseJSONRecord(params.features, 'features')[CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED]).toBe(isHRSelected);
            } finally {
                apiWriteSpy.mockRestore();
            }
        });

        it('should pass isSelfTourViewed as true when creating workspace with selfTourViewed flag', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace with isSelfTourViewed set to true
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: true,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then API.write should be called with CREATE_WORKSPACE command
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_WORKSPACE,
                expect.objectContaining({
                    policyID,
                }),
                expect.anything(),
            );

            apiWriteSpy.mockRestore();
        });

        it('should pass isSelfTourViewed as false when creating workspace without selfTourViewed flag', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace with isSelfTourViewed set to false
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then API.write should be called with CREATE_WORKSPACE command
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_WORKSPACE,
                expect.objectContaining({
                    policyID,
                }),
                expect.anything(),
            );

            apiWriteSpy.mockRestore();
        });

        it('should mark VIEW_TOUR task as completed in guidedSetupData when isSelfTourViewed is true', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            // EMPLOYER posts onboarding tasks to the Concierge chat (not #admins), so the concierge
            // chat is passed below and prepareOnboardingOnyxData does not early-return.
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace with isSelfTourViewed set to true.
            // introSelected.choice is left undefined to simulate a user who hasn't completed onboarding yet —
            // that's the only state in which the onboarding-tasks block runs (see buildPolicyData guard).
            // EMPLOYER is used because it has a VIEW_TOUR task (testDriveEmployeeTask); MANAGE_TEAM now uses
            // the bespoke followups path (no tasks) so it no longer exercises this code path.
            Policy.createWorkspace({
                conciergeChat: {reportID: 'concierge-report-1', type: CONST.REPORT.TYPE.CHAT},
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                introSelected: {},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: true,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Extract the guidedSetupData from the API call
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.guidedSetupData).toBeDefined();

            // Parse the guidedSetupData and find the VIEW_TOUR task
            const guidedSetupData = parseJSONArray(params.guidedSetupData, 'guidedSetupData');
            const viewTourTask = guidedSetupData.find((item): item is GuidedSetupTask => isGuidedSetupTask(item) && item.task === CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR);

            // VIEW_TOUR task should have completedTaskReportActionID set when isSelfTourViewed is true
            expect(viewTourTask).toBeDefined();
            expect(viewTourTask?.completedTaskReportActionID).toBeDefined();

            apiWriteSpy.mockRestore();
        });

        it('should not mark VIEW_TOUR task as completed in guidedSetupData when isSelfTourViewed is false', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            // EMPLOYER posts onboarding tasks to the Concierge chat (not #admins), so the concierge
            // chat is passed below and prepareOnboardingOnyxData does not early-return.
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace with isSelfTourViewed set to false.
            // introSelected.choice is left undefined to simulate a user who hasn't completed onboarding yet —
            // that's the only state in which the onboarding-tasks block runs (see buildPolicyData guard).
            // EMPLOYER is used because it has a VIEW_TOUR task (testDriveEmployeeTask); MANAGE_TEAM now uses
            // the bespoke followups path (no tasks) so it no longer exercises this code path.
            Policy.createWorkspace({
                conciergeChat: {reportID: 'concierge-report-1', type: CONST.REPORT.TYPE.CHAT},
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                introSelected: {},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Extract the guidedSetupData from the API call
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.guidedSetupData).toBeDefined();

            // Parse the guidedSetupData and find the VIEW_TOUR task
            const guidedSetupData = parseJSONArray(params.guidedSetupData, 'guidedSetupData');
            const viewTourTask = guidedSetupData.find((item): item is GuidedSetupTask => isGuidedSetupTask(item) && item.task === CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR);

            // VIEW_TOUR task should NOT have completedTaskReportActionID set when isSelfTourViewed is false
            expect(viewTourTask).toBeDefined();
            expect(viewTourTask?.completedTaskReportActionID).toBeUndefined();

            apiWriteSpy.mockRestore();
        });

        it('should post onboarding tasks to the threaded conciergeChat instead of the deprecated CONCIERGE_REPORT_ID fallback', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'deprecated-fallback-report');
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const threadedConciergeChat: Report = {
                ...createRandomReport(1, undefined),
                reportID: 'threaded-concierge-report',
            };

            // When creating a workspace with an explicitly threaded conciergeChat (EMPLOYER posts tasks to Concierge)
            Policy.createWorkspace({
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                introSelected: {},
                conciergeChat: threadedConciergeChat,
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then the onboarding task actions are written optimistically to the threaded report, never the fallback report
            const threadedReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}threaded-concierge-report`);
            expect(Object.keys(threadedReportActions ?? {}).length).toBeGreaterThan(0);

            const fallbackReportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}deprecated-fallback-report`);
            expect(fallbackReportActions).toBeUndefined();
        });

        it('should include memberData when adminParticipant is provided', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();
            const adminEmail = 'admin@example.com';
            const adminAccountID = 999;

            // When creating a workspace with an adminParticipant
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
                adminParticipant: {participant: {login: adminEmail, accountID: adminAccountID}, doesPersonalDetailExist: true},
            });
            await waitForBatchedUpdates();

            // Then API.write should be called with CREATE_WORKSPACE command
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.policyID).toBe(policyID);
            expect(params.memberData).toBeDefined();
            const memberData = parseJSONRecord(params.memberData);
            expect(memberData.accountID).toBe(adminAccountID);
            expect(memberData.email).toBe(adminEmail);
            expect(memberData.role).toBe(CONST.POLICY.ROLE.ADMIN);

            apiWriteSpy.mockRestore();
        });

        it('should handle TEST_DRIVE_RECEIVER intro choice with createWorkspace task', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();
            const createWorkspaceTaskReportID = 'testTaskReportID123';

            // When creating a workspace with TEST_DRIVE_RECEIVER choice and createWorkspace task
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER, createWorkspace: createWorkspaceTaskReportID},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then API.write should be called with CREATE_WORKSPACE command
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_WORKSPACE,
                expect.objectContaining({
                    policyID,
                }),
                expect.anything(),
            );

            apiWriteSpy.mockRestore();
        });

        // The guard in buildPolicyData decides whether to attach onboarding tasks (guidedSetupData)
        // to the new workspace. Users who already finished a Concierge-based onboarding flow
        // (TRACK_WORKSPACE / EMPLOYER / SUBMIT / CHAT_SPLIT / LOOKING_AROUND / PERSONAL_SPEND)
        // never have introSelected.createWorkspace set, so the previous `!introSelected?.createWorkspace`
        // check evaluated truthy and leaked the tasks into the new workspace's #admins room.
        // The fix swaps that for `!introSelected?.choice`, which is populated by every completeOnboarding call.
        const onboardedChoices = [
            CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
            CONST.ONBOARDING_CHOICES.EMPLOYER,
            CONST.ONBOARDING_CHOICES.SUBMIT,
            CONST.ONBOARDING_CHOICES.CHAT_SPLIT,
            CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
            CONST.ONBOARDING_CHOICES.PERSONAL_SPEND,
            CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
        ] as const;

        it.each(onboardedChoices)('should not add onboarding tasks when user already completed onboarding (choice=%s)', async (choice) => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace and the user has already completed a guided onboarding flow,
            // introSelected.choice is populated but introSelected.createWorkspace is not (Concierge-based flows
            // never set it; MANAGE_TEAM only sets it for the *first* workspace, not subsequent ones).
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then guidedSetupData should NOT be sent, so the #admins room of the new workspace stays empty of onboarding tasks.
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.guidedSetupData).toBeUndefined();

            apiWriteSpy.mockRestore();
        });

        it('should add onboarding tasks when the user has not yet selected an onboarding choice', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // When creating a workspace before the user has gone through guided onboarding (introSelected.choice is undefined),
            // the block should run so that onboarding tasks are attached to the new workspace.
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Then guidedSetupData should be sent.
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.guidedSetupData).toBeDefined();

            apiWriteSpy.mockRestore();
        });

        it('should add onboarding tasks for TEST_DRIVE_RECEIVER even when choice is set', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            // Even when introSelected.choice is populated, TEST_DRIVE_RECEIVER must still enter the block via
            // the first disjunct so that the downstream Concierge createWorkspace task gets completed.
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.guidedSetupData).toBeDefined();

            apiWriteSpy.mockRestore();
        });

        it('should bail out of onboarding-tasks block if prepareOnboardingOnyxData returns undefined', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            // Force prepareOnboardingOnyxData to return undefined so the early-return path inside the guarded block runs.
            // This mirrors the real-world case where the target chat (Concierge for non-MANAGE_TEAM flows) cannot be resolved.
            const prepareSpy = jest.spyOn(ReportUtils, 'prepareOnboardingOnyxData').mockReturnValue(undefined);
            const policyID = Policy.generatePolicyID();

            // introSelected.choice is undefined so the block enters; engagementChoice is non-MANAGE_TEAM
            // so prepareOnboardingOnyxData would normally route to Concierge — and since the mock returns undefined,
            // buildPolicyData should return early without setting guidedSetupData.
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                introSelected: {},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            expect(prepareSpy).toHaveBeenCalled();
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            // Early-return path should not populate the onboarding fields.
            expect(params.guidedSetupData).toBeUndefined();
            expect(params.bespokeWelcomeMessage).toBeUndefined();

            prepareSpy.mockRestore();
            apiWriteSpy.mockRestore();
        });

        it('should publish a workspace created event if this is their first policy', () => {
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID: '1',
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });

            expect(GoogleTagManager.publishEvent).toHaveBeenCalledTimes(1);
            expect(GoogleTagManager.publishEvent).toHaveBeenCalledWith(CONST.ANALYTICS.EVENT.WORKSPACE_CREATED.NAME, ESH_ACCOUNT_ID, ESH_EMAIL);
        });

        it('should not publish a workspace created event if this is not their first policy', () => {
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID: '1',
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: true,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });

            expect(GoogleTagManager.publishEvent).not.toHaveBeenCalled();
        });

        it('should not include memberData when adminParticipant is not provided', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(apiCallArgs).toBeDefined();
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.memberData).toBeUndefined();

            apiWriteSpy.mockRestore();
        });

        it('should generate optimistic expense chat report when adminParticipant is provided', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();
            const adminEmail = 'admin@example.com';
            const adminAccountID = 555;

            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                adminParticipant: {participant: {login: adminEmail, accountID: adminAccountID}, doesPersonalDetailExist: true},
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Verify memberData contains the workspaceChatReportID (created by createPolicyExpenseChats)
            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            const memberData = parseJSONRecord(params.memberData);
            expect(memberData.workspaceChatReportID).toBeTruthy();
            expect(memberData.workspaceChatCreatedReportActionID).toBeTruthy();

            // Verify that optimistic data includes the expense chat report
            const onyxData = requireRecord(requireCallArgument(apiCallArgs, 2));
            const expenseChatOptimisticData = requireRecordArrayProperty(onyxData, 'optimisticData').find(
                (data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${requireStringProperty(memberData, 'workspaceChatReportID')}`,
            );
            expect(expenseChatOptimisticData).toBeTruthy();

            apiWriteSpy.mockRestore();
        });

        it('should always create a new expense chat for adminParticipant since policyID is freshly generated', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const adminEmail = 'admin@example.com';
            const adminAccountID = 555;

            // Create two workspaces with the same adminParticipant — each should get a unique expense chat
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: 'Workspace 1',
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                adminParticipant: {participant: {login: adminEmail, accountID: adminAccountID}, doesPersonalDetailExist: true},
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: 'Workspace 2',
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                currency: undefined,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                adminParticipant: {participant: {login: adminEmail, accountID: adminAccountID}, doesPersonalDetailExist: true},
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            // Both calls should produce different workspaceChatReportIDs
            const calls = apiWriteSpy.mock.calls.filter((call) => call.at(0) === WRITE_COMMANDS.CREATE_WORKSPACE);
            expect(calls).toHaveLength(2);

            const memberData1 = parseJSONRecord(readProperty(requireCallArgument(calls.at(0), 1), 'memberData'));
            const memberData2 = parseJSONRecord(readProperty(requireCallArgument(calls.at(1), 1), 'memberData'));
            expect(memberData1.workspaceChatReportID).toBeTruthy();
            expect(memberData2.workspaceChatReportID).toBeTruthy();
            expect(memberData1.workspaceChatReportID).not.toBe(memberData2.workspaceChatReportID);

            apiWriteSpy.mockRestore();
        });

        it('should use the explicit currency argument and not fall back to the deprecated session user localCurrencyCode', async () => {
            // Set Onyx session + personal details so localCurrencyCode would be EUR if the fallback were used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ESH_ACCOUNT_ID]: {accountID: ESH_ACCOUNT_ID, login: ESH_EMAIL, localCurrencyCode: CONST.CURRENCY.EUR},
            });
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            // Pass explicit GBP currency — this should win over the session user's EUR localCurrencyCode
            Policy.createWorkspace({
                conciergeChat: undefined,
                policyOwner: {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID},
                makeMeAdmin: true,
                policyName: WORKSPACE_NAME,
                policyID,
                currency: 'GBP',
                engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                currentUserAccountIDParam: ESH_ACCOUNT_ID,
                currentUserEmailParam: ESH_EMAIL,
                isSelfTourViewed: false,
                hasActiveAdminPolicies: false,
                hasOwnedPaidPolicy: false,
                activePolicy: undefined,
                delegateAccountID: undefined,
            });
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);

            expect(policy?.outputCurrency).toBe('GBP');
            expect(policy?.outputCurrency).not.toBe(CONST.CURRENCY.EUR);
        });
    });

    describe('updateWorkspaceAvatar', () => {
        it('should update workspace avatar optimistically and succeed', async () => {
            // Given a workspace with no avatar
            const policy = {
                ...createRandomPolicy(0),
                avatarURL: '',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting the workspace avatar
            const file = createMock<File>({
                uri: 'file://path/to/avatar.png',
                name: 'avatar.png',
                type: 'image/png',
            });
            Policy.updateWorkspaceAvatar(policy.id, '', file);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.avatarURL).toBe(file.uri);
            expect(updatedPolicy?.originalFileName).toBe(file.name);
            expect(updatedPolicy?.errorFields?.avatarURL).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.avatarURL).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.avatarURL).toBeUndefined();
        });

        it('should revert workspace avatar when fail', async () => {
            // Given a workspace with an avatar
            const policy = {
                ...createRandomPolicy(0),
                avatarURL: 'https://example.com/avatar.png',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the workspace avatar but fail
            mockFetch.fail();
            const file = createMock<File>({
                uri: 'file://path/to/avatar.png',
                name: 'avatar.png',
                type: 'image/png',
            });
            Policy.updateWorkspaceAvatar(policy.id, policy.avatarURL, file);
            await waitForBatchedUpdates();

            // Then the avatar should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.avatarURL).toBe(policy.avatarURL);
            expect(updatedPolicy?.pendingFields?.avatarURL).toBeUndefined();
        });
    });

    describe('deleteWorkspaceAvatar', () => {
        it('should delete workspace avatar optimistically and succeed', async () => {
            // Given a workspace with an avatar
            const policy = {
                ...createRandomPolicy(0),
                avatarURL: 'https://example.com/avatar.png',
                originalFileName: 'old_avatar.png',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When deleting the workspace avatar
            Policy.deleteWorkspaceAvatar(policy.id, policy.avatarURL, policy.originalFileName);
            await waitForBatchedUpdates();

            // Then optimistic data should be set
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.avatarURL).toBe('');
            expect(updatedPolicy?.originalFileName).toBeUndefined();
            expect(updatedPolicy?.errorFields?.avatarURL).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.avatarURL).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.avatarURL).toBeUndefined();
        });

        it('should revert workspace avatar deletion when fail', async () => {
            // Given a workspace with an avatar
            const policy = {
                ...createRandomPolicy(0),
                avatarURL: 'https://example.com/avatar.png',
                originalFileName: 'old_avatar.png',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When deleting the workspace avatar but fail
            mockFetch.fail();
            Policy.deleteWorkspaceAvatar(policy.id, policy.avatarURL, policy.originalFileName);
            await waitForBatchedUpdates();

            // Then the avatar should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.avatarURL).toBe(policy.avatarURL);
            expect(updatedPolicy?.originalFileName).toBe('old_avatar.png');
            expect(updatedPolicy?.pendingFields?.avatarURL).toBeUndefined();
            expect(updatedPolicy?.errorFields?.avatarURL).not.toBeUndefined();
        });
    });

    describe('unarchivePolicy', () => {
        const archivedDate = '2026-08-01 00:00:00';

        it('should call UnarchivePolicy with the policyID', async () => {
            // Given an archived workspace
            const policy = {...createRandomPolicy(0), archivedDate};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            // When unarchiving the workspace
            Policy.unarchivePolicy({policyID: policy.id, policyName: policy.name, archivedDate});

            // Then the UnarchivePolicy command should be called with only the policyID, since the backend does the rest
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UNARCHIVE_POLICY, {policyID: policy.id}, expect.anything());
            apiWriteSpy.mockRestore();
        });

        it('should clear archivedDate optimistically and succeed', async () => {
            // Given an archived workspace
            const policy = {...createRandomPolicy(0), archivedDate};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When unarchiving the workspace
            Policy.unarchivePolicy({policyID: policy.id, policyName: policy.name, archivedDate});
            await waitForBatchedUpdates();

            // Then archivedDate should be cleared right away so the workspace shows as active and editable, with a pending update
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.archivedDate).toBeUndefined();
            expect(updatedPolicy?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the request succeeds
            await mockFetch.resume();

            // Then the pending action should be cleared and the workspace stays unarchived
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingAction).toBeUndefined();
            expect(updatedPolicy?.archivedDate).toBeUndefined();
        });

        it('should restore archivedDate when the request fails', async () => {
            // Given an archived workspace
            const policy = {...createRandomPolicy(0), archivedDate};
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When unarchiving the workspace fails
            mockFetch.fail();
            Policy.unarchivePolicy({policyID: policy.id, policyName: policy.name, archivedDate});
            await waitForBatchedUpdates();

            // Then the workspace should be archived again with its original archivedDate, and an error shown to the user
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.archivedDate).toBe(archivedDate);
            expect(updatedPolicy?.pendingAction).toBeUndefined();
            expect(updatedPolicy?.errors).not.toBeUndefined();
        });
    });

    describe('updateGeneralSettings', () => {
        const NEW_NAME = 'New Workspace Name';
        const NEW_CURRENCY = CONST.CURRENCY.EUR;
        const deRate: GovernmentMileageRate = {sourceRateID: 'DE_2026-01-01', currency: 'EUR', name: '2026 Germany', rate: 30, startDate: '2026-01-01', enabled: true};

        it('should update workspace name optimistically and succeed', async () => {
            // Given a workspace and a paused fetch
            const policy = {
                ...createRandomPolicy(0),
                name: 'Old Name',
                outputCurrency: CONST.CURRENCY.USD,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the workspace name
            mockFetch.pause();
            Policy.updateGeneralSettings(policy, NEW_NAME, policy.outputCurrency);
            await waitForBatchedUpdates();

            // Then optimistic data should be set
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.name).toBe(NEW_NAME);
            expect(updatedPolicy?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.errorFields?.name).toBeUndefined();

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.name).toBeUndefined();
        });

        it('should revert workspace name update when fail', async () => {
            // Given a workspace
            const policy = {
                ...createRandomPolicy(0),
                name: 'Old Name',
                outputCurrency: CONST.CURRENCY.USD,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the workspace name but fail
            mockFetch.fail();
            Policy.updateGeneralSettings(policy, NEW_NAME, policy.outputCurrency);
            await waitForBatchedUpdates();

            // Then the name should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.name).toBe(policy.name);
            expect(updatedPolicy?.pendingFields?.name).toBeUndefined();
            expect(updatedPolicy?.errorFields?.name).not.toBeUndefined();
        });

        it('should update workspace currency and distance rates optimistically and succeed', async () => {
            // Given a workspace with distance rates
            const customUnitID = 'unit_123';
            const rateID = 'rate_456';
            const policy = {
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {
                            [rateID]: {
                                customUnitRateID: rateID,
                                name: 'Default Rate',
                                rate: 50,
                                currency: CONST.CURRENCY.USD,
                            },
                        },
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the workspace currency
            mockFetch.pause();
            Policy.updateGeneralSettings(policy, policy.name, NEW_CURRENCY);
            await waitForBatchedUpdates();

            // Then optimistic data should be set
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.outputCurrency).toBe(NEW_CURRENCY);
            expect(updatedPolicy?.pendingFields?.outputCurrency).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.errorFields?.outputCurrency).toBeUndefined();

            let updatedRate = updatedPolicy?.customUnits?.[customUnitID]?.rates?.[rateID];
            expect(updatedRate?.currency).toBe(NEW_CURRENCY);
            expect(updatedRate?.pendingFields?.currency).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.outputCurrency).toBeUndefined();

            updatedRate = updatedPolicy?.customUnits?.[customUnitID]?.rates?.[rateID];
            expect(updatedRate?.pendingFields?.currency).toBeUndefined();
        });

        it('should revert workspace currency update when fail', async () => {
            // Given a workspace with distance rates
            const customUnitID = 'unit_123';
            const rateID = 'rate_456';
            const policy = {
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {
                            [rateID]: {
                                customUnitRateID: rateID,
                                name: 'Default Rate',
                                rate: 50,
                                currency: CONST.CURRENCY.USD,
                            },
                        },
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the workspace currency but fail
            mockFetch.fail();
            Policy.updateGeneralSettings(policy, policy.name, NEW_CURRENCY);
            await waitForBatchedUpdates();

            // Then the currency should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.outputCurrency).toBe(policy.outputCurrency);
            expect(updatedPolicy?.pendingFields?.outputCurrency).toBeUndefined();
            expect(updatedPolicy?.errorFields?.outputCurrency).not.toBeUndefined();

            const updatedRate = updatedPolicy?.customUnits?.[customUnitID]?.rates?.[rateID];
            expect(updatedRate?.currency).toBe(policy.outputCurrency);
            expect(updatedRate?.pendingFields?.currency).toBeUndefined();
            expect(updatedRate?.errorFields?.currency).not.toBeUndefined();
        });

        it('sends the government rate country and the optimistic rate IDs when switching to a shared currency', async () => {
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const customUnitID = 'unit_123';
            const policy = {
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {},
                    },
                },
            };

            Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.EUR, {}, {governmentRateCountry: 'DE', governmentMileageRates: [deRate]});

            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.UPDATE_WORKSPACE_GENERAL_SETTINGS);
            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.governmentRateCountry).toBe('DE');
            expect(Object.keys(parseJSONRecord(params.optimisticRateIDs))).toEqual(['DE_2026-01-01']);

            apiWriteSpy.mockRestore();
        });

        it('sets the government rate country and copies its reference rates optimistically when switching to a shared currency', async () => {
            const customUnitID = 'unit_123';
            const policy = {
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
                        rates: {},
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            mockFetch.pause();
            Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.EUR, {}, {governmentRateCountry: 'DE', governmentMileageRates: [deRate]});
            await waitForBatchedUpdates();

            // Then the flag turns on, the country is stored and Germany's rates are copied with the unit corrected
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.shouldAutoUpdateGovernmentDistanceRates).toBe(true);
            expect(updatedPolicy?.autoUpdateGovernmentRateCountry).toBe('DE');
            const copiedRates = Object.values(updatedPolicy?.customUnits?.[customUnitID]?.rates ?? {});
            expect(copiedRates).toHaveLength(1);
            expect(copiedRates.at(0)?.attributes?.governmentRate?.sourceRateID).toBe('DE_2026-01-01');
            expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);

            await mockFetch.resume();

            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.shouldAutoUpdateGovernmentDistanceRates).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.autoUpdateGovernmentRateCountry).toBeUndefined();
            expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
        });

        it('clears the stored government rate country when the currency changes without a new country', async () => {
            const policy = {
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.EUR,
                autoUpdateGovernmentRateCountry: 'DE',
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            mockFetch.pause();
            Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.USD);
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoUpdateGovernmentRateCountry ?? null).toBeNull();

            // Release the paused request so it does not block the queue for the tests that follow
            await mockFetch.resume();
        });

        it('restores the previous flag and country when the currency change with a country fails', async () => {
            const policy = {
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                shouldAutoUpdateGovernmentDistanceRates: true,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            mockFetch.fail();
            Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.EUR, {}, {governmentRateCountry: 'DE', governmentMileageRates: [deRate]});
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.outputCurrency).toBe(CONST.CURRENCY.USD);
            expect(updatedPolicy?.shouldAutoUpdateGovernmentDistanceRates).toBe(true);
            expect(updatedPolicy?.autoUpdateGovernmentRateCountry ?? null).toBeNull();
        });

        describe('UK fuel-band rates', () => {
            const customUnitID = 'unit_123';
            const ukStandardRate: GovernmentMileageRate = {sourceRateID: 'GB_2011-04-06', currency: 'GBP', name: 'United Kingdom', rate: 45, startDate: '2011-04-06', enabled: true};
            const petrolBand: GovernmentMileageRate = {
                sourceRateID: 'GB_PETROL_UP_TO_1400_2026-09-01',
                currency: 'GBP',
                name: 'Cars & Vans (Petrol/Hybrid) - Up to 1400cc',
                rate: 45,
                startDate: '2026-09-01',
                enabled: true,
                taxClaimablePercentage: 13 / 45,
            };

            // A workspace tracking tax with distance tax on, which gets the fuel bands instead of the standard UK rate
            const buildEligiblePolicy = () => ({
                ...createRandomPolicy(0),
                name: 'Workspace',
                outputCurrency: CONST.CURRENCY.USD,
                shouldAutoUpdateGovernmentDistanceRates: true,
                tax: {trackingEnabled: true},
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true},
                        rates: {},
                    },
                },
            });

            it('copies only the fuel bands, without a government rate country, when the currency changes to GBP', () => {
                // Given an eligible workspace
                const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
                const policy = buildEligiblePolicy();

                // When the currency changes to GBP the way the currency page does it, since GBP maps to one country
                Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.GBP, {}, {governmentMileageRates: [ukStandardRate, petrolBand]});

                // Then only the fuel band is copied optimistically, matching what the server copies, and no country is sent because it only applies to EUR
                const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.UPDATE_WORKSPACE_GENERAL_SETTINGS);
                const params = requireRecord(requireCallArgument(apiCallArgs, 1));
                expect(Object.keys(parseJSONRecord(params.optimisticRateIDs))).toEqual(['GB_PETROL_UP_TO_1400_2026-09-01']);
                expect(params.governmentRateCountry).toBeUndefined();

                apiWriteSpy.mockRestore();
            });

            it('copies only the standard rate when the currency changes to GBP on a workspace that does not track tax', () => {
                // Given a workspace with auto-update on but tax tracking off
                const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
                const policy = {...buildEligiblePolicy(), tax: {trackingEnabled: false}};

                // When the currency changes to GBP
                Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.GBP, {}, {governmentMileageRates: [ukStandardRate, petrolBand]});

                // Then only the standard rate is copied optimistically, since only workspaces tracking distance tax get the fuel bands
                const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.UPDATE_WORKSPACE_GENERAL_SETTINGS);
                const params = requireRecord(requireCallArgument(apiCallArgs, 1));
                expect(Object.keys(parseJSONRecord(params.optimisticRateIDs))).toEqual(['GB_2011-04-06']);

                apiWriteSpy.mockRestore();
            });

            it('copies no rates when the currency changes to GBP with auto-update off', () => {
                // Given a workspace with auto-update off
                const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
                const policy = {...buildEligiblePolicy(), shouldAutoUpdateGovernmentDistanceRates: false};

                // When the currency changes to GBP
                Policy.updateGeneralSettings(policy, policy.name, CONST.CURRENCY.GBP, {}, {governmentMileageRates: [ukStandardRate, petrolBand]});

                // Then no rates are copied, because the server only copies government rates for workspaces that auto-update them
                const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.UPDATE_WORKSPACE_GENERAL_SETTINGS);
                const params = requireRecord(requireCallArgument(apiCallArgs, 1));
                expect(params.optimisticRateIDs).toBeUndefined();

                apiWriteSpy.mockRestore();
            });
        });
    });

    describe('updateAddress', () => {
        it('should send discrete address fields with UPDATE_POLICY_ADDRESS', async () => {
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            Policy.updateAddress(policyID, {
                addressStreet: '123 Main St',
                addressStreet2: 'Suite 200',
                city: 'San Francisco',
                state: 'CA',
                zipCode: '94102',
                country: 'US',
            });
            await waitForBatchedUpdates();

            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.UPDATE_POLICY_ADDRESS);
            expect(apiCallArgs).toBeDefined();

            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params).toEqual(
                expect.objectContaining({
                    policyID,
                    addressStreet: '123 Main St',
                    addressStreet2: 'Suite 200',
                    city: 'San Francisco',
                    state: 'CA',
                    zipCode: '94102',
                    country: 'US',
                }),
            );
            expect(params).not.toHaveProperty('data[addressStreet]');
            expect(params).not.toHaveProperty('data[city]');
            expect(params).not.toHaveProperty('data[state]');
            expect(params).not.toHaveProperty('data[zipCode]');
            expect(params).not.toHaveProperty('data[country]');

            apiWriteSpy.mockRestore();
        });

        it('should send an empty second line when addressStreet2 is missing', async () => {
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();

            Policy.updateAddress(policyID, {
                addressStreet: '123 Main St',
                city: 'San Francisco',
                state: 'CA',
                zipCode: '94102',
                country: 'US',
            });
            await waitForBatchedUpdates();

            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.UPDATE_POLICY_ADDRESS);
            expect(apiCallArgs).toBeDefined();

            const params = requireRecord(requireCallArgument(apiCallArgs, 1));
            expect(params.addressStreet2).toBe('');

            apiWriteSpy.mockRestore();
        });
    });

    describe('getCashExpenseReimbursableMode', () => {
        // The Rules page and the expense creation path both read `defaultReimbursable`. When they disagree
        // about an ABSENT value the page advertises a rule that new expenses never apply, so these cases
        // pin the absent value to "reimbursable" on both sides.
        it('reads an absent defaultReimbursable as reimbursable when the field is not locked', () => {
            // Given a workspace whose policy blob has no defaultReimbursable and no lock
            const policy = {...createRandomPolicy(0), defaultReimbursable: undefined, disabledFields: {reimbursable: false}};

            // When resolving the cash expense mode
            const mode = Policy.getCashExpenseReimbursableMode(policy);

            // Then it shows "reimbursable by default" rather than claiming the non-reimbursable rule is on
            expect(mode).toBe(CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.REIMBURSABLE_DEFAULT);
        });

        it('reads an absent defaultReimbursable as reimbursable when the field is locked', () => {
            // Given a workspace with a locked reimbursable field but no stored defaultReimbursable
            const policy = {...createRandomPolicy(0), defaultReimbursable: undefined, disabledFields: {reimbursable: true}};

            // When resolving the cash expense mode
            const mode = Policy.getCashExpenseReimbursableMode(policy);

            // Then it shows "always reimbursable", matching the value new expenses are actually created with
            expect(mode).toBe(CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_REIMBURSABLE);
        });

        it('reports always non-reimbursable only when defaultReimbursable is explicitly false and locked', () => {
            // Given a workspace explicitly set to "cash expenses are always non-reimbursable"
            const policy = {...createRandomPolicy(0), defaultReimbursable: false, disabledFields: {reimbursable: true}};

            // When resolving the cash expense mode
            const mode = Policy.getCashExpenseReimbursableMode(policy);

            // Then it shows the always non-reimbursable rule
            expect(mode).toBe(CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_NON_REIMBURSABLE);
        });

        it('reports non-reimbursable by default when defaultReimbursable is explicitly false and unlocked', () => {
            // Given a workspace defaulting to non-reimbursable without locking the field
            const policy = {...createRandomPolicy(0), defaultReimbursable: false, disabledFields: {reimbursable: false}};

            // When resolving the cash expense mode
            const mode = Policy.getCashExpenseReimbursableMode(policy);

            // Then it shows the non-reimbursable default
            expect(mode).toBe(CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.NON_REIMBURSABLE_DEFAULT);
        });

        it('returns undefined when there is no policy', () => {
            // Given no policy
            // When resolving the cash expense mode
            const mode = Policy.getCashExpenseReimbursableMode(undefined);

            // Then there is no mode to show
            expect(mode).toBeUndefined();
        });
    });

    describe('setPolicyReimbursableMode', () => {
        it('should update reimbursable mode to REIMBURSABLE_DEFAULT optimistically and succeed', async () => {
            // Given a workspace with default reimbursable as false and disabled as true
            const policy = {
                ...createRandomPolicy(0),
                defaultReimbursable: false,
                disabledFields: {
                    reimbursable: true,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the reimbursable mode to REIMBURSABLE_DEFAULT
            mockFetch.pause();
            Policy.setPolicyReimbursableMode(policy.id, CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.REIMBURSABLE_DEFAULT, policy.defaultReimbursable, policy.disabledFields.reimbursable);
            await waitForBatchedUpdates();

            // Then defaultReimbursable is updated to true and disabledFields.reimbursable is updated to false
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.defaultReimbursable).toBe(true);
            expect(updatedPolicy?.disabledFields?.reimbursable).toBe(false);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
            expect(updatedPolicy?.errorFields).toBeUndefined();
        });

        it('should update reimbursable mode to NON_REIMBURSABLE_DEFAULT optimistically and succeed', async () => {
            // Given a workspace with default reimbursable as true and disabled as true
            const policy = {
                ...createRandomPolicy(0),
                defaultReimbursable: true,
                disabledFields: {
                    reimbursable: true,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the reimbursable mode to NON_REIMBURSABLE_DEFAULT
            mockFetch.pause();
            Policy.setPolicyReimbursableMode(
                policy.id,
                CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.NON_REIMBURSABLE_DEFAULT,
                policy.defaultReimbursable,
                policy.disabledFields.reimbursable,
            );
            await waitForBatchedUpdates();

            // Then defaultReimbursable is updated to false and disabledFields.reimbursable is updated to false
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.defaultReimbursable).toBe(false);
            expect(updatedPolicy?.disabledFields?.reimbursable).toBe(false);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
            expect(updatedPolicy?.errorFields).toBeUndefined();
        });

        it('should update reimbursable mode to ALWAYS_REIMBURSABLE optimistically and succeed', async () => {
            // Given a workspace with default reimbursable as false and disabled as false
            const policy = {
                ...createRandomPolicy(0),
                defaultReimbursable: false,
                disabledFields: {
                    reimbursable: false,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the reimbursable mode to ALWAYS_REIMBURSABLE
            mockFetch.pause();
            Policy.setPolicyReimbursableMode(policy.id, CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_REIMBURSABLE, policy.defaultReimbursable, policy.disabledFields.reimbursable);
            await waitForBatchedUpdates();

            // Then defaultReimbursable is updated to true and disabledFields.reimbursable is updated to true
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.defaultReimbursable).toBe(true);
            expect(updatedPolicy?.disabledFields?.reimbursable).toBe(true);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
            expect(updatedPolicy?.errorFields).toBeUndefined();
        });

        it('should update reimbursable mode to ALWAYS_NON_REIMBURSABLE optimistically and succeed', async () => {
            // Given a workspace with default reimbursable as true and disabled as false
            const policy = {
                ...createRandomPolicy(0),
                defaultReimbursable: true,
                disabledFields: {
                    reimbursable: false,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the reimbursable mode to ALWAYS_NON_REIMBURSABLE
            mockFetch.pause();
            Policy.setPolicyReimbursableMode(
                policy.id,
                CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.ALWAYS_NON_REIMBURSABLE,
                policy.defaultReimbursable,
                policy.disabledFields.reimbursable,
            );
            await waitForBatchedUpdates();

            // Then defaultReimbursable is updated to false and disabledFields.reimbursable is updated to true
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.defaultReimbursable).toBe(false);
            expect(updatedPolicy?.disabledFields?.reimbursable).toBe(true);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
            expect(updatedPolicy?.errorFields).toBeUndefined();
        });

        it('should revert reimbursable mode update when fail', async () => {
            // Given a workspace with default reimbursable as true
            const policy = {
                ...createRandomPolicy(0),
                defaultReimbursable: true,
                disabledFields: {
                    reimbursable: false,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When updating the reimbursable mode and fails
            mockFetch.fail();
            Policy.setPolicyReimbursableMode(
                policy.id,
                CONST.POLICY.CASH_EXPENSE_REIMBURSEMENT_CHOICES.NON_REIMBURSABLE_DEFAULT,
                policy.defaultReimbursable,
                policy.disabledFields.reimbursable,
            );
            await waitForBatchedUpdates();

            // Then defaultReimbursable is reverted to true and disabledFields.reimbursable is reverted to false
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.defaultReimbursable).toBe(true);
            expect(updatedPolicy?.disabledFields?.reimbursable).toBe(false);
            expect(updatedPolicy?.pendingFields?.defaultReimbursable).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
            expect(updatedPolicy?.errorFields?.defaultReimbursable).not.toBeUndefined();
        });
    });

    describe('leaveWorkspace', () => {
        it("should remove all non-owned workspace chats and keep the user's own workspace chat when leaving a workspace", async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const policyID = Policy.generatePolicyID();
            const policy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                name: WORKSPACE_NAME,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            const ownWorkspaceChat: Report = {
                ...createRandomReport(100, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '100',
                policyID,
                ownerAccountID: ESH_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const nonOwnedWorkspaceChat1: Report = {
                ...createRandomReport(101, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '101',
                policyID,
                ownerAccountID: ESH_ACCOUNT_ID + 1,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const nonOwnedWorkspaceChat2: Report = {
                ...createRandomReport(102, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                reportID: '102',
                policyID,
                ownerAccountID: ESH_ACCOUNT_ID + 2,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const nonOwnedWorkspaceChats = [nonOwnedWorkspaceChat1, nonOwnedWorkspaceChat2];

            const getAllWorkspaceReportsSpy = jest.spyOn(ReportUtils, 'getAllWorkspaceReports').mockReturnValue([ownWorkspaceChat, ...nonOwnedWorkspaceChats]);
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            Policy.leaveWorkspace(ESH_ACCOUNT_ID, ESH_EMAIL, policy);
            await waitForBatchedUpdates();

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.LEAVE_POLICY,
                expect.objectContaining({
                    policyID,
                    email: ESH_EMAIL,
                }),
                expect.anything(),
            );

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));

            expect(writeOptions?.optimisticData).toEqual(
                expect.arrayContaining(
                    nonOwnedWorkspaceChats.map((workspaceChat) =>
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceChat.reportID}`,
                            value: expect.objectContaining({
                                reportID: null,
                                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                                participants: {
                                    [ESH_ACCOUNT_ID]: {
                                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                                    },
                                },
                            }),
                        }),
                    ),
                ),
            );

            const removedWorkspaceChatUpdates = requireRecordArrayProperty(writeOptions, 'optimisticData').filter(
                (update) => readProperty(readProperty(update, 'value'), 'reportID') === null,
            );
            expect(removedWorkspaceChatUpdates).toHaveLength(nonOwnedWorkspaceChats.length);

            expect(writeOptions?.optimisticData).not.toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.REPORT}${ownWorkspaceChat.reportID}`,
                        value: expect.objectContaining({
                            reportID: null,
                        }),
                    }),
                ]),
            );

            const archivedWorkspaceChatUpdate = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (update) => requireStringProperty(update, 'key') === `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${ownWorkspaceChat.reportID}`,
            );
            expect(archivedWorkspaceChatUpdate).toBeDefined();
            expect(typeof readProperty(readProperty(archivedWorkspaceChatUpdate, 'value'), 'private_isArchived')).toBe('string');

            expect(writeOptions?.successData).toEqual(
                expect.arrayContaining(
                    nonOwnedWorkspaceChats.map((workspaceChat) =>
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceChat.reportID}`,
                            value: null,
                        }),
                    ),
                ),
            );
            expect(writeOptions?.failureData).toEqual(
                expect.arrayContaining(
                    nonOwnedWorkspaceChats.map((workspaceChat) =>
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.REPORT}${workspaceChat.reportID}`,
                            value: workspaceChat,
                        }),
                    ),
                ),
            );

            apiWriteSpy.mockRestore();
            getAllWorkspaceReportsSpy.mockRestore();
        });

        it('should use explicit currentUserAccountID for pendingChatMembers instead of Onyx session', async () => {
            // Set Onyx session to a DIFFERENT accountID to verify the explicit parameter is used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const policy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                name: WORKSPACE_NAME,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
            await waitForBatchedUpdates();

            // Use a non-expense-chat report so it goes through the else branch where pendingChatMembers is set
            const workspaceChat: Report = {
                ...createRandomReport(100, undefined),
                reportID: '100',
                policyID,
                type: CONST.REPORT.TYPE.CHAT,
            };

            const getAllWorkspaceReportsSpy = jest.spyOn(ReportUtils, 'getAllWorkspaceReports').mockReturnValue([workspaceChat]);
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            const customAccountID = 999;
            const customEmail = 'custom@example.com';

            Policy.leaveWorkspace(customAccountID, customEmail, policy);
            await waitForBatchedUpdates();

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));

            // Verify pendingChatMembers uses the explicit customAccountID, not the Onyx session accountID
            const metadataUpdate = requireRecordArrayProperty(writeOptions, 'optimisticData').find((update) =>
                requireStringProperty(update, 'key').startsWith(ONYXKEYS.COLLECTION.REPORT_METADATA),
            );
            const pendingMembers = requireRecordArrayProperty(readProperty(metadataUpdate, 'value'), 'pendingChatMembers');

            expect(pendingMembers).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        accountID: String(customAccountID),
                    }),
                ]),
            );

            // Verify that the Onyx session accountID is NOT used
            const usesOnyxSessionAccountID = pendingMembers.some((member) => requireStringProperty(member, 'accountID') === String(ESH_ACCOUNT_ID));
            expect(usesOnyxSessionAccountID).toBe(false);

            apiWriteSpy.mockRestore();
            getAllWorkspaceReportsSpy.mockRestore();
        });
    });

    describe('createDraftInitialWorkspace', () => {
        it('creates a policy draft with disabled workflows when onboarding choice does not enable workflows', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();

            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: CONST.CURRENCY.EUR,
                policyID,
                makeMeAdmin: false,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(draft?.areWorkflowsEnabled).toBe(false);
            expect(draft?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);
            expect(draft?.harvesting?.enabled).toBe(true);
            expect(draft?.outputCurrency).toBe(CONST.CURRENCY.EUR);
        });

        it('should set owner and ownerAccountID from explicit parameters', async () => {
            // Set Onyx session to a DIFFERENT accountID/email to verify the explicit parameters are used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const customAccountID = 999;
            const customEmail = 'custom@example.com';
            const policyID = Policy.generatePolicyID();

            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: customAccountID,
                currentUserEmail: customEmail,
                currency: undefined,
                policyID,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            // Verify owner and ownerAccountID use the explicit parameters, not the Onyx session
            expect(draft?.owner).toBe(customEmail);
            expect(draft?.ownerAccountID).toBe(customAccountID);

            // Verify that the Onyx session values are NOT used
            expect(draft?.owner).not.toBe(ESH_EMAIL);
            expect(draft?.ownerAccountID).not.toBe(ESH_ACCOUNT_ID);
        });

        it('should set approver from explicit currentUserEmail parameter', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const customAccountID = 888;
            const customEmail = 'approver@example.com';
            const policyID = Policy.generatePolicyID();

            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: customAccountID,
                currentUserEmail: customEmail,
                currency: undefined,
                policyID,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(draft?.approver).toBe(customEmail);
            expect(draft?.approver).not.toBe(ESH_EMAIL);
        });

        it('should set employeeList using explicit currentUserEmail parameter', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const customAccountID = 777;
            const customEmail = 'employee@example.com';
            const policyID = Policy.generatePolicyID();

            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: customAccountID,
                currentUserEmail: customEmail,
                currency: undefined,
                policyID,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            // Verify the employeeList uses the explicit email parameter
            expect(draft?.employeeList?.[customEmail]).toBeDefined();
            expect(draft?.employeeList?.[customEmail]?.email).toBe(customEmail);
            expect(draft?.employeeList?.[customEmail]?.submitsTo).toBe(customEmail);
            expect(draft?.employeeList?.[customEmail]?.role).toBe(CONST.POLICY.ROLE.ADMIN);

            // Verify the Onyx session email is NOT used in employeeList
            expect(draft?.employeeList?.[ESH_EMAIL]).toBeUndefined();
        });
    });

    describe('createDraftWorkspace', () => {
        it('sets key defaults and related drafts when onboarding choice enables workflows', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const params = Policy.createDraftWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyOwnerEmail: ESH_EMAIL,
                makeMeAdmin: true,
                policyID,
                currency: CONST.CURRENCY.USD,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(draft?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(draft?.areWorkflowsEnabled).toBe(true);
            expect(draft?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
            expect(draft?.outputCurrency).toBe(CONST.CURRENCY.USD);
            expect(draft?.employeeList?.[ESH_EMAIL]?.role).toBe(CONST.POLICY.ROLE.ADMIN);
            expect(draft?.chatReportIDAdmins).toBe(params.adminsChatReportID);

            // Report draft should be set for the expense chat
            const expenseReportDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${params.expenseChatReportID}`);
            expect(expenseReportDraft).toBeTruthy();

            // Default categories draft should be created and enabled
            const categoriesDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT}${policyID}`);

            expect(categoriesDraft && Object.keys(categoriesDraft).length > 0).toBe(true);
            expect(Object.values(categoriesDraft ?? {}).every((c) => c.enabled === true)).toBe(true);
        });

        it('disables workflows and sets approval to OPTIONAL when onboarding choice does not enable workflows', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyOwnerEmail: ESH_EMAIL,
                policyID,
                currency: CONST.CURRENCY.EUR,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(draft?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            expect(draft?.areWorkflowsEnabled).toBe(false);
            expect(draft?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);
            expect(draft?.harvesting?.enabled).toBe(true);
            expect(draft?.outputCurrency).toBe(CONST.CURRENCY.EUR);
        });

        it('should set owner, ownerAccountID, approver, and employeeList from explicit parameters instead of Onyx session', async () => {
            // Set Onyx session to a DIFFERENT accountID/email to verify the explicit parameters are used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const customAccountID = 999;
            const customEmail = 'custom@example.com';
            const policyID = Policy.generatePolicyID();

            Policy.createDraftWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: customAccountID,
                currentUserEmail: customEmail,
                policyOwnerEmail: customEmail,
                policyID,
                currency: undefined,
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            // Verify explicit params are used, not the Onyx session values
            expect(draft?.owner).toBe(customEmail);
            expect(draft?.ownerAccountID).toBe(customAccountID);
            expect(draft?.approver).toBe(customEmail);
            expect(draft?.employeeList?.[customEmail]).toEqual({
                submitsTo: customEmail,
                email: customEmail,
                role: CONST.POLICY.ROLE.ADMIN,
                errors: {},
            });

            // Verify the Onyx session values are NOT used
            expect(draft?.owner).not.toBe(ESH_EMAIL);
            expect(draft?.ownerAccountID).not.toBe(ESH_ACCOUNT_ID);
            expect(draft?.employeeList?.[ESH_EMAIL]).toBeUndefined();
        });

        it('should use the explicit currency argument and not fall back to the deprecated session user localCurrencyCode', async () => {
            // Set Onyx session + personal details so localCurrencyCode would be EUR if the fallback were used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [ESH_ACCOUNT_ID]: {accountID: ESH_ACCOUNT_ID, login: ESH_EMAIL, localCurrencyCode: CONST.CURRENCY.EUR},
            });
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            // Pass explicit GBP currency — this should win over the session user's EUR localCurrencyCode
            Policy.createDraftWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                policyOwnerEmail: ESH_EMAIL,
                policyID,
                currency: 'GBP',
            });
            await waitForBatchedUpdates();

            const draft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(draft?.outputCurrency).toBe('GBP');
            expect(draft?.outputCurrency).not.toBe(CONST.CURRENCY.EUR);
        });
    });

    describe('upgradeToCorporate', () => {
        it('upgradeToCorporate should not alter initial values of autoReporting and autoReportingFrequency', async () => {
            const autoReporting = true;
            const autoReportingFrequency = CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT;
            // Given that a policy has autoReporting initially set to true and autoReportingFrequency set to instant.
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                autoReporting,
                autoReportingFrequency,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When a policy is upgradeToCorporate
            Policy.upgradeToCorporate(fakePolicy);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then the policy autoReporting and autoReportingFrequency should equal the initial value.
            expect(policy?.autoReporting).toBe(autoReporting);
            expect(policy?.autoReportingFrequency).toBe(autoReportingFrequency);
        });

        it('upgradeToCorporate should set eReceipts to true when outputCurrency is USD', async () => {
            // Given a policy with USD currency
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                outputCurrency: CONST.CURRENCY.USD,
                eReceipts: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When upgrading to corporate
            Policy.upgradeToCorporate(fakePolicy);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then eReceipts should be enabled
            expect(policy?.eReceipts).toBe(true);
        });

        it('upgradeToCorporate should turn Rules on only when categories are required', async () => {
            // Given one Collect workspace that requires categories and one that doesn't, both with Rules off
            mockFetch.pause();
            const requiredCategoriesPolicy: PolicyType = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), requiresCategory: true, areRulesEnabled: false};
            const optionalCategoriesPolicy: PolicyType = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), requiresCategory: false, areRulesEnabled: false};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${requiredCategoriesPolicy.id}`, requiredCategoriesPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${optionalCategoriesPolicy.id}`, optionalCategoriesPolicy);

            // When both are upgraded to Control
            Policy.upgradeToCorporate(requiredCategoriesPolicy);
            Policy.upgradeToCorporate(optionalCategoriesPolicy);
            await waitForBatchedUpdates();

            // Then Rules is turned on only for the one that requires categories, since required categories are a rule
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${requiredCategoriesPolicy.id}`))?.areRulesEnabled).toBe(true);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${optionalCategoriesPolicy.id}`))?.areRulesEnabled).toBe(false);

            // And when the upgrade fails, Rules goes back to off
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${requiredCategoriesPolicy.id}`))?.areRulesEnabled).toBe(false);
        });

        it("upgradeToCorporate shouldn't set eReceipts to true when outputCurrency is not USD", async () => {
            // Given a policy with non-USD currency
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                outputCurrency: CONST.CURRENCY.EUR,
                eReceipts: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When upgrading to corporate
            Policy.upgradeToCorporate(fakePolicy);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.eReceipts).toBe(fakePolicy.eReceipts);
        });

        it('upgradeToCorporate should not optimistically set receipt defaults or max expense age/amount', async () => {
            // Given a Collect policy with expense limits disabled (empty in Rules UI)
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                maxExpenseAge: CONST.DISABLED_MAX_EXPENSE_VALUE,
                maxExpenseAmount: CONST.DISABLED_MAX_EXPENSE_VALUE,
                maxExpenseAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
                maxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When upgrading to corporate
            Policy.upgradeToCorporate(fakePolicy);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Then age/amount stay disabled (API leaves them empty — avoids #74401 flash),
            // and receipt thresholds stay disabled too, because the API never saves Control defaults for them (#101524)
            expect(policy?.maxExpenseAge).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
            expect(policy?.maxExpenseAmount).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
            expect(policy?.maxExpenseAmountNoReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
            expect(policy?.maxExpenseAmountNoItemizedReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
            expect(policy?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
        });

        it('upgradeToCorporate should re-apply receipt thresholds the policy already had', async () => {
            // Given a Collect policy that already requires receipts above custom amounts
            const receiptAmount = 5000;
            const itemizedAmount = 10000;
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                maxExpenseAmountNoReceipt: receiptAmount,
                maxExpenseAmountNoItemizedReceipt: itemizedAmount,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When upgrading to corporate
            Policy.upgradeToCorporate(fakePolicy);
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);

            // Then the existing thresholds are kept, so the Rules row does not flash "Don't require receipts" while the upgrade syncs
            expect(policy?.maxExpenseAmountNoReceipt).toBe(receiptAmount);
            expect(policy?.maxExpenseAmountNoItemizedReceipt).toBe(itemizedAmount);
        });
    });

    describe('upgradeSubmit', () => {
        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('should upgrade to team optimistically and clear pending state on success', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.SUBMIT),
                owner: TEST_EMAIL,
                ownerAccountID: 999,
                canDowngrade: true,
                areCompanyCardsEnabled: false,
                employeeList: {
                    [ESH_EMAIL]: {email: ESH_EMAIL, role: CONST.POLICY.ROLE.EDITOR},
                    [EMPLOYEE_EMAIL]: {email: EMPLOYEE_EMAIL, role: CONST.POLICY.ROLE.USER},
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            mockFetch.pause();
            Policy.upgradeSubmit(fakePolicy, CONST.POLICY.TYPE.TEAM, ESH_EMAIL, ESH_ACCOUNT_ID, undefined, undefined);
            await waitForBatchedUpdates();

            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(updatedPolicy?.type).toBe(CONST.POLICY.TYPE.TEAM);
            expect(updatedPolicy?.isPendingUpgrade).toBe(true);
            expect(updatedPolicy?.canDowngrade).toBe(false);
            expect(updatedPolicy?.areCompanyCardsEnabled).toBe(true);
            expect(updatedPolicy?.owner).toBe(ESH_EMAIL);
            expect(updatedPolicy?.ownerAccountID).toBe(ESH_ACCOUNT_ID);
            expect(updatedPolicy?.role).toBe(CONST.POLICY.ROLE.ADMIN);
            expect(updatedPolicy?.employeeList?.[ESH_EMAIL]?.role).toBe(CONST.POLICY.ROLE.ADMIN);
            expect(updatedPolicy?.employeeList?.[EMPLOYEE_EMAIL]?.role).toBe(CONST.POLICY.ROLE.USER);

            const firstDayFreeTrial = await getOnyxValue(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL);
            const lastDayFreeTrial = await getOnyxValue(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL);
            expect(firstDayFreeTrial).toBeTruthy();
            expect(lastDayFreeTrial).toBeTruthy();

            await mockFetch.resume();

            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(updatedPolicy?.isPendingUpgrade).toBe(false);
        });

        it('should apply corporate upgrade fields when upgrading to corporate', async () => {
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.SUBMIT),
                outputCurrency: CONST.CURRENCY.USD,
                eReceipts: false,
                autoReporting: true,
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            mockFetch.pause();
            Policy.upgradeSubmit(fakePolicy, CONST.POLICY.TYPE.CORPORATE, ESH_EMAIL, ESH_ACCOUNT_ID, undefined, undefined);
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(updatedPolicy?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
            expect(updatedPolicy?.eReceipts).toBe(true);
            expect(updatedPolicy?.autoReporting).toBe(true);
            expect(updatedPolicy?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);
        });

        it('should revert upgrade and free trial NVPs when the request fails', async () => {
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.SUBMIT),
                canDowngrade: true,
                areCompanyCardsEnabled: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, 'prior-first-day');
            await Onyx.set(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, 'prior-last-day');
            await waitForBatchedUpdates();

            mockFetch.fail();
            Policy.upgradeSubmit(fakePolicy, CONST.POLICY.TYPE.TEAM, ESH_EMAIL, ESH_ACCOUNT_ID, 'prior-first-day', 'prior-last-day');
            await waitForBatchedUpdates();

            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(updatedPolicy?.type).toBe(CONST.POLICY.TYPE.SUBMIT);
            expect(updatedPolicy?.isPendingUpgrade).toBe(false);
            expect(updatedPolicy?.canDowngrade).toBe(true);
            expect(updatedPolicy?.areCompanyCardsEnabled).toBe(false);

            expect(await getOnyxValue(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL)).toBe('prior-first-day');
            expect(await getOnyxValue(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL)).toBe('prior-last-day');
        });

        it('should not call API when policy is undefined', async () => {
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            Policy.upgradeSubmit(undefined, CONST.POLICY.TYPE.TEAM, ESH_EMAIL, ESH_ACCOUNT_ID, undefined, undefined);
            await waitForBatchedUpdates();

            expect(apiWriteSpy).not.toHaveBeenCalled();

            apiWriteSpy.mockRestore();
        });
    });

    describe('downgradeToTeam', () => {
        it('should downgrade to team optimistically and succeed', async () => {
            // Given a policy with type corporate
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                isAttendeeTrackingEnabled: true,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When downgradeToTeam is called
            mockFetch.pause();
            Policy.downgradeToTeam(policyID, fakePolicy.type, fakePolicy.isAttendeeTrackingEnabled);
            await waitForBatchedUpdates();

            // Then type should be team optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.type).toBe(CONST.POLICY.TYPE.TEAM);
            expect(updatedPolicy?.isPendingDowngrade).toBe(true);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // And the success data should clear the pending downgrade
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.isPendingDowngrade).toBe(false);
        });

        it('should revert downgrade when fail', async () => {
            // Given a policy with type corporate
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                type: CONST.POLICY.TYPE.CORPORATE,
                isAttendeeTrackingEnabled: true,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When downgradeToTeam is called and fails
            mockFetch.fail();
            Policy.downgradeToTeam(policyID, fakePolicy.type, fakePolicy.isAttendeeTrackingEnabled);
            await waitForBatchedUpdates();

            // Then type should be reverted to corporate
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
            expect(updatedPolicy?.isPendingDowngrade).toBe(false);
        });
    });

    describe('payAndDowngrade', () => {
        const declineReason = 'Your card was declined';

        it('marks the payment as failed when the server fails without sending an error', async () => {
            // Given the server fails the request with a non-200 response that has no Onyx data
            mockFetch.fail();

            // When the user pays
            Policy.payAndDowngrade();
            await waitForBatchedUpdates();

            // Then the bill is marked failed so the screen shows a fallback error instead of treating it as paid
            const billingDetails = await getOnyxValue(ONYXKEYS.BILLING_RECEIPT_DETAILS);
            expect(billingDetails?.isLoading).toBe(false);
            expect(billingDetails?.hasPaymentFailed).toBe(true);
            expect(billingDetails?.errors).toBeUndefined();
        });

        it("keeps the server's decline reason when the payment fails with one", async () => {
            // Given the server declines the card and sends the reason in its Onyx data
            mockFetch.mockAPICommand(WRITE_COMMANDS.PAY_AND_DOWNGRADE, () => ({
                jsonCode: 666,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.BILLING_RECEIPT_DETAILS, value: {errors: declineReason}}],
            }));

            // When the user pays
            Policy.payAndDowngrade();
            await waitForBatchedUpdates();

            // Then the failure data, which is applied after the server's data, doesn't replace the decline reason
            const billingDetails = await getOnyxValue(ONYXKEYS.BILLING_RECEIPT_DETAILS);
            expect(billingDetails?.errors).toBe(declineReason);
            expect(billingDetails?.hasPaymentFailed).toBe(true);
        });

        it('clears the failure from an earlier attempt when the payment succeeds', async () => {
            // Given a final bill whose earlier payment attempt failed
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {hasPaymentFailed: true, errors: declineReason});

            // When the user pays again and it succeeds
            Policy.payAndDowngrade();
            await waitForBatchedUpdates();

            // Then nothing marks the bill as failed, so the screen moves on
            const billingDetails = await getOnyxValue(ONYXKEYS.BILLING_RECEIPT_DETAILS);
            expect(billingDetails?.isLoading).toBe(false);
            expect(billingDetails?.hasPaymentFailed).toBeUndefined();
            expect(billingDetails?.errors).toBeUndefined();
        });
    });

    describe('enablePolicyRules', () => {
        it('should not auto-enable billable tracking when policy rules are enabled', async () => {
            mockFetch.pause();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                areRulesEnabled: false,
                disabledFields: {
                    defaultBillable: true,
                    reimbursable: false,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.enablePolicyRules(fakePolicy, true, false);
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.areRulesEnabled).toBe(true);
            expect(policy?.disabledFields?.defaultBillable).toBe(true);
            expect(policy?.disabledFields?.reimbursable).toBe(false);

            await mockFetch.resume();
        });

        it('should not reset preventSelfApproval when the rule feature is turned off', async () => {
            mockFetch?.pause?.();
            Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                areRulesEnabled: true,
                preventSelfApproval: true,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            // Disable the rule feature
            Policy.enablePolicyRules(fakePolicy, false, false);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // preventSelfApproval should not be reset since it's not part of Rules
            expect(policy?.preventSelfApproval).toBeTruthy();
            expect(policy?.areRulesEnabled).toBeFalsy();
            expect(policy?.pendingFields?.areRulesEnabled).toEqual(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // Check if the pending action is cleared
            expect(policy?.pendingFields?.areRulesEnabled).toBeFalsy();
        });

        it('should stop requiring categories and clear missing category violations when the rule feature is turned off', async () => {
            // Given a Control workspace with Rules on and categories required
            mockFetch.pause();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                areRulesEnabled: true,
                requiresCategory: true,
                areCategoriesEnabled: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // And expenses with no category and with the "Uncategorized" placeholder, both with a missing category violation
            const expenseReport: Report = {...createRandomReport(1, undefined), type: CONST.REPORT.TYPE.EXPENSE, policyID: fakePolicy.id};
            const transaction: Transaction = {...createRandomTransaction(1), reportID: expenseReport.reportID, category: ''};
            const uncategorizedTransaction: Transaction = {...createRandomTransaction(2), reportID: expenseReport.reportID, category: CONST.SEARCH.CATEGORY_DEFAULT_VALUE};
            const violationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}` as const;
            const uncategorizedViolationsKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${uncategorizedTransaction.transactionID}` as const;
            const missingCategoryViolations: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}];
            await Onyx.set(violationsKey, missingCategoryViolations);
            await Onyx.set(uncategorizedViolationsKey, missingCategoryViolations);
            await waitForBatchedUpdates();

            // When the rule feature is turned off
            Policy.enablePolicyRules(fakePolicy, false, false, false, {
                policy: fakePolicy,
                categories: {},
                tags: {},
                reports: [expenseReport],
                transactionsAndViolations: {
                    [expenseReport.reportID]: {
                        transactions: {[transaction.transactionID]: transaction, [uncategorizedTransaction.transactionID]: uncategorizedTransaction},
                        violations: {[violationsKey]: missingCategoryViolations, [uncategorizedViolationsKey]: missingCategoryViolations},
                    },
                },
            });
            await waitForBatchedUpdates();

            // Then categories are no longer required and the missing category violation is cleared right away
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(policy?.areRulesEnabled).toBe(false);
            expect(policy?.requiresCategory).toBe(false);
            const violations = await getOnyxValue(violationsKey);
            expect(violations?.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_CATEGORY)).toBeFalsy();
            const uncategorizedViolations = await getOnyxValue(uncategorizedViolationsKey);
            expect(uncategorizedViolations?.some((violation) => violation.name === CONST.VIOLATIONS.MISSING_CATEGORY)).toBeFalsy();

            // And when the request fails, categories are required again
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();
            const failedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(failedPolicy?.areRulesEnabled).toBe(true);
            expect(failedPolicy?.requiresCategory).toBe(true);
        });

        it('should evict bill snapshots that are not shown when disabling rules with preventSelfApproval enabled', async () => {
            // Given a policy with rules and preventSelfApproval enabled and cached bill and expense snapshots
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}401`, {search: {hash: 401, type: CONST.SEARCH.DATA_TYPES.BILL}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}402`, {search: {hash: 402, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
            await waitForBatchedUpdates();

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                areRulesEnabled: true,
                preventSelfApproval: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the policy admin disables rules on the policy
            Policy.enablePolicyRules(fakePolicy, false, false);
            await waitForBatchedUpdates();

            // Then the cached bill snapshot is cleared while the expense snapshot stays cached
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}401`)).toBeUndefined();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}402`)).toBeDefined();
        });
    });

    describe('setWorkspaceApprovalMode', () => {
        it('should delete the policy approval workflow rules but keep its expense default rules when disabling approvals', async () => {
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            const approvalRuleKey = `${ONYXKEYS.COLLECTION.RULE}approval1` as const;
            const expenseDefaultRuleKey = `${ONYXKEYS.COLLECTION.RULE}merchant1` as const;
            const rules: OnyxCollection<Rule> = {
                [approvalRuleKey]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policyID,
                    triggers: indexMap(CONST.RULES.TRIGGERS.REPORT_SUBMIT),
                    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [EMPLOYEE_EMAIL]},
                    actions: indexMap({name: CONST.RULES.ACTIONS.FORWARD_TO, approver: ESH_EMAIL}),
                },
                [expenseDefaultRuleKey]: {
                    scope: CONST.RULES.SCOPE.POLICY,
                    scopeID: policyID,
                    triggers: indexMap(CONST.RULES.TRIGGERS.CREATE_TRANSACTION),
                    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, right: 'Starbucks'},
                    actions: indexMap({name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Coffee'}),
                },
            };

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, rules);
            await waitForBatchedUpdates();

            // The approval rule is removed with the workflow, the merchant rule on the same policy is left alone.
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DISABLE_POLICY_APPROVALS,
                expect.anything(),
                expect.objectContaining({optimisticData: expect.arrayContaining([expect.objectContaining({key: approvalRuleKey, value: null})])}),
            );
            expect(apiWriteSpy).not.toHaveBeenCalledWith(
                WRITE_COMMANDS.DISABLE_POLICY_APPROVALS,
                expect.anything(),
                expect.objectContaining({optimisticData: expect.arrayContaining([expect.objectContaining({key: expenseDefaultRuleKey})])}),
            );

            apiWriteSpy.mockRestore();
        });

        it('should not change employee list when disabling approval', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const employeeList = {
                [ESH_EMAIL]: {
                    email: ESH_EMAIL,
                    submitsTo: ESH_EMAIL,
                    role: CONST.POLICY.ROLE.ADMIN,
                },
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: ESH_EMAIL,
                    role: CONST.POLICY.ROLE.USER,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                employeeList,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            expect(policy?.employeeList).toEqual(employeeList);
            expect(policy?.pendingFields?.approvalMode).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.pendingFields?.approvalMode).toBeFalsy();
            expect(policy?.employeeList).toEqual(employeeList);
            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
        });

        it('should optimistically refresh next steps for submitted expense reports when changing approval mode', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const optimisticNextStep = createMock<ReportNextStep>({messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION, icon: CONST.NEXT_STEP.ICONS.CHECKMARK});
            const buildNextStepNewSpy = jest.spyOn(require('@libs/NextStepUtils'), 'buildOptimisticNextStep').mockReturnValue(optimisticNextStep);

            const getAllPolicyReportsSpy = jest.spyOn(ReportUtils, 'getAllPolicyReports');
            const isExpenseReportSpy = jest.spyOn(ReportUtils, 'isExpenseReport');
            const hasViolationsSpy = jest.spyOn(ReportUtils, 'hasViolations');

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            const submittedExpenseReport1 = createMock<Report>({reportID: '100', policyID, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
            const submittedExpenseReport2 = createMock<Report>({reportID: '101', policyID, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
            getAllPolicyReportsSpy.mockReturnValue([submittedExpenseReport1, submittedExpenseReport2]);
            isExpenseReportSpy.mockReturnValue(true);
            hasViolationsSpy.mockReturnValue(false);

            const reportKey1 = `${ONYXKEYS.COLLECTION.REPORT}${submittedExpenseReport1.reportID}` as const;
            const reportKey2 = `${ONYXKEYS.COLLECTION.REPORT}${submittedExpenseReport2.reportID}` as const;

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined, {
                transactionViolations: {},
                isASAPSubmitBetaEnabled: false,
                personalDetailsList: {},
                personalDetailsByLogins: undefined,
            });
            await waitForBatchedUpdates();

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DISABLE_POLICY_APPROVALS,
                expect.anything(),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({onyxMethod: Onyx.METHOD.MERGE, key: reportKey1, value: {nextStep: optimisticNextStep, pendingFields: {nextStep: 'update'}}}),
                        expect.objectContaining({onyxMethod: Onyx.METHOD.MERGE, key: reportKey2, value: {nextStep: optimisticNextStep, pendingFields: {nextStep: 'update'}}}),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({onyxMethod: Onyx.METHOD.MERGE, key: reportKey1, value: {nextStep: null, pendingFields: {nextStep: null}}}),
                        expect.objectContaining({onyxMethod: Onyx.METHOD.MERGE, key: reportKey2, value: {nextStep: null, pendingFields: {nextStep: null}}}),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({onyxMethod: Onyx.METHOD.MERGE, key: reportKey1, value: {pendingFields: {nextStep: null}}}),
                        expect.objectContaining({onyxMethod: Onyx.METHOD.MERGE, key: reportKey2, value: {pendingFields: {nextStep: null}}}),
                    ]),
                }),
            );

            expect(buildNextStepNewSpy).toHaveBeenCalledTimes(2);

            apiWriteSpy.mockRestore();
            buildNextStepNewSpy.mockRestore();
            getAllPolicyReportsSpy.mockRestore();
            isExpenseReportSpy.mockRestore();
            hasViolationsSpy.mockRestore();
        });

        it('should skip refreshing next steps while the account betas have not loaded yet', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const optimisticNextStep = createMock<ReportNextStep>({messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION, icon: CONST.NEXT_STEP.ICONS.CHECKMARK});
            const buildNextStepNewSpy = jest.spyOn(require('@libs/NextStepUtils'), 'buildOptimisticNextStep').mockReturnValue(optimisticNextStep);

            const getAllPolicyReportsSpy = jest.spyOn(ReportUtils, 'getAllPolicyReports');
            const isExpenseReportSpy = jest.spyOn(ReportUtils, 'isExpenseReport');
            const hasViolationsSpy = jest.spyOn(ReportUtils, 'hasViolations');

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            const submittedExpenseReport = createMock<Report>({reportID: '100', policyID, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
            getAllPolicyReportsSpy.mockReturnValue([submittedExpenseReport]);
            isExpenseReportSpy.mockReturnValue(true);
            hasViolationsSpy.mockReturnValue(false);

            // Given the caller cannot resolve the beta yet, it passes undefined rather than guessing
            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined, {
                transactionViolations: {},
                isASAPSubmitBetaEnabled: undefined,
                personalDetailsList: {},
                personalDetailsByLogins: undefined,
            });
            await waitForBatchedUpdates();

            // Then no next step is built, because resolving the beta to off would write the wrong one
            expect(buildNextStepNewSpy).not.toHaveBeenCalled();

            apiWriteSpy.mockRestore();
            buildNextStepNewSpy.mockRestore();
            getAllPolicyReportsSpy.mockRestore();
            isExpenseReportSpy.mockRestore();
            hasViolationsSpy.mockRestore();
        });

        it('should pass currentUserAccountID and currentUserEmail to hasViolations and buildOptimisticNextStep', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const optimisticNextStep = createMock<ReportNextStep>({messageKey: CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION, icon: CONST.NEXT_STEP.ICONS.CHECKMARK});
            const buildNextStepNewSpy = jest.spyOn(require('@libs/NextStepUtils'), 'buildOptimisticNextStep').mockReturnValue(optimisticNextStep);

            const getAllPolicyReportsSpy = jest.spyOn(ReportUtils, 'getAllPolicyReports');
            const isExpenseReportSpy = jest.spyOn(ReportUtils, 'isExpenseReport');
            const hasViolationsSpy = jest.spyOn(ReportUtils, 'hasViolations').mockReturnValue(false);

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            const submittedReport = createMock<Report>({reportID: '200', policyID, statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED});
            getAllPolicyReportsSpy.mockReturnValue([submittedReport]);
            isExpenseReportSpy.mockReturnValue(true);

            const customAccountID = 999;
            const customEmail = 'custom@example.com';

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, customAccountID, customEmail, false, undefined, {
                transactionViolations: {},
                isASAPSubmitBetaEnabled: false,
                personalDetailsList: {},
                personalDetailsByLogins: undefined,
            });
            await waitForBatchedUpdates();

            // Verify hasViolations received the custom accountID and email
            expect(hasViolationsSpy).toHaveBeenCalledWith(
                submittedReport.reportID,
                expect.anything(),
                customAccountID,
                customEmail,
                undefined,
                undefined,
                expect.anything(),
                undefined,
                expect.anything(),
            );

            // Verify buildOptimisticNextStep received the custom accountID and email
            expect(buildNextStepNewSpy).toHaveBeenCalledWith(
                expect.objectContaining({
                    currentUserAccountIDParam: customAccountID,
                    currentUserEmailParam: customEmail,
                }),
            );

            apiWriteSpy.mockRestore();
            buildNextStepNewSpy.mockRestore();
            getAllPolicyReportsSpy.mockRestore();
            isExpenseReportSpy.mockRestore();
            hasViolationsSpy.mockRestore();
        });

        it('should not update next steps when additionalData is not provided', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const buildNextStepNewSpy = jest.spyOn(require('@libs/NextStepUtils'), 'buildOptimisticNextStep');
            const getAllPolicyReportsSpy = jest.spyOn(ReportUtils, 'getAllPolicyReports');

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            expect(getAllPolicyReportsSpy).not.toHaveBeenCalled();
            expect(buildNextStepNewSpy).not.toHaveBeenCalled();

            const apiCallArgs = apiWriteSpy.mock.calls.find((call) => call.at(0) === WRITE_COMMANDS.DISABLE_POLICY_APPROVALS);
            expect(apiCallArgs).toBeTruthy();
            const writeOptions = requireRecord(requireCallArgument(apiCallArgs, 2), 'DISABLE_POLICY_APPROVALS write options');
            expect(requireRecordArrayProperty(writeOptions, 'optimisticData').some((u) => requireStringProperty(u, 'key').startsWith(ONYXKEYS.COLLECTION.REPORT))).toBe(false);
            expect(requireRecordArrayProperty(writeOptions, 'failureData').some((u) => requireStringProperty(u, 'key').startsWith(ONYXKEYS.COLLECTION.REPORT))).toBe(false);

            apiWriteSpy.mockRestore();
            buildNextStepNewSpy.mockRestore();
            getAllPolicyReportsSpy.mockRestore();
        });

        it('should optimistically clear forwardsTo and overLimitForwardsTo when switching to OPTIONAL mode', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const employeeList = {
                [ESH_EMAIL]: {
                    email: ESH_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: EMPLOYEE_EMAIL,
                    overLimitForwardsTo: EMPLOYEE_EMAIL,
                    role: CONST.POLICY.ROLE.ADMIN,
                },
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: ESH_EMAIL,
                    role: CONST.POLICY.ROLE.USER,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                employeeList,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // forwardsTo and overLimitForwardsTo should be cleared
            expect(policy?.employeeList?.[ESH_EMAIL]?.forwardsTo).toBe('');
            expect(policy?.employeeList?.[ESH_EMAIL]?.overLimitForwardsTo).toBe('');
            // submitsTo should be set to the policy owner
            expect(policy?.employeeList?.[ESH_EMAIL]?.submitsTo).toBe(ESH_EMAIL);

            expect(policy?.employeeList?.[EMPLOYEE_EMAIL]?.forwardsTo).toBe('');
            // submitsTo should be set to the policy owner
            expect(policy?.employeeList?.[EMPLOYEE_EMAIL]?.submitsTo).toBe(ESH_EMAIL);
            // overLimitForwardsTo was not set, so it should remain undefined
            expect(policy?.employeeList?.[EMPLOYEE_EMAIL]?.overLimitForwardsTo).toBeUndefined();

            expect(policy?.pendingFields?.approvalMode).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch?.resume?.();
        });

        it('should call DISABLE_POLICY_APPROVALS when switching to OPTIONAL mode', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DISABLE_POLICY_APPROVALS, expect.objectContaining({policyID}), expect.anything());

            apiWriteSpy.mockRestore();
        });

        it('should call SET_WORKSPACE_APPROVAL_MODE when switching to non-OPTIONAL mode', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SET_WORKSPACE_APPROVAL_MODE, expect.objectContaining({policyID}), expect.anything());

            apiWriteSpy.mockRestore();
        });

        it('should evict bill snapshots that are not shown when approvalMode changes', async () => {
            // Given a policy with Approvals enabled and cached bill and expense snapshots
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}201`, {search: {hash: 201, type: CONST.SEARCH.DATA_TYPES.BILL}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}202`, {search: {hash: 202, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the policy admin disables Approvals on the policy
            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            // Then the cached bill snapshot is cleared while the expense snapshot stays cached
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}201`)).toBeUndefined();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}202`)).toBeDefined();

            apiWriteSpy.mockRestore();
        });

        it('should keep cached bill snapshots when changing approvalMode while offline', async () => {
            // Given an offline user on a policy with Approvals enabled and a cached bill snapshot
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}203`, {search: {hash: 203, type: CONST.SEARCH.DATA_TYPES.BILL}});
            await waitForBatchedUpdates();

            const offlineSpy = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the policy admin disables Approvals while offline
            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            // Then the cached bill snapshot stays intact for offline viewing
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}203`)).toBeDefined();

            apiWriteSpy.mockRestore();
            offlineSpy.mockRestore();
        });

        it('should not modify employee list when switching to non-OPTIONAL mode', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            const policyID = Policy.generatePolicyID();
            const employeeList = {
                [ESH_EMAIL]: {
                    email: ESH_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: EMPLOYEE_EMAIL,
                    overLimitForwardsTo: EMPLOYEE_EMAIL,
                    role: CONST.POLICY.ROLE.ADMIN,
                },
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: ESH_EMAIL,
                    role: CONST.POLICY.ROLE.USER,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                employeeList,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            // optimisticMembersState should be empty for non-OPTIONAL mode
            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));
            const policyOptimisticData = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (u) => requireStringProperty(u, 'key') === `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            );
            expect(readProperty(readProperty(policyOptimisticData, 'value'), 'employeeList')).toEqual({});

            apiWriteSpy.mockRestore();
        });

        it('should restore original employee list on API failure when switching to OPTIONAL mode', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const employeeList = {
                [ESH_EMAIL]: {
                    email: ESH_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: EMPLOYEE_EMAIL,
                    overLimitForwardsTo: EMPLOYEE_EMAIL,
                    role: CONST.POLICY.ROLE.ADMIN,
                },
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: ESH_EMAIL,
                    role: CONST.POLICY.ROLE.USER,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                employeeList,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // Simulate API failure
            mockFetch?.fail?.();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            // On failure, employee list should be restored to original
            expect(policy?.employeeList).toEqual(employeeList);
            // Approval mode should revert to original
            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
            // Pending field should be cleared
            expect(policy?.pendingFields?.approvalMode).toBeFalsy();
            // Error field should be set
            expect(policy?.errorFields?.approvalMode).toBeTruthy();

            mockFetch?.succeed?.();
        });

        it('should only update employees that have submitsTo, forwardsTo, or overLimitForwardsTo set', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const employeeWithNoForwarding = 'noforward@example.com';

            const policyID = Policy.generatePolicyID();
            const employeeList = {
                [ESH_EMAIL]: {
                    email: ESH_EMAIL,
                    submitsTo: ESH_EMAIL,
                    forwardsTo: EMPLOYEE_EMAIL,
                    role: CONST.POLICY.ROLE.ADMIN,
                },
                [employeeWithNoForwarding]: {
                    email: employeeWithNoForwarding,
                    role: CONST.POLICY.ROLE.USER,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                employeeList,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));
            const policyOptimisticData = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (u) => requireStringProperty(u, 'key') === `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            );
            const optimisticEmployeeList = requireRecord(readProperty(readProperty(policyOptimisticData, 'value'), 'employeeList'));
            const optimisticAdmin = requireRecord(optimisticEmployeeList[ESH_EMAIL], 'optimistic admin employee');

            // Employee with submitsTo and forwardsTo should be updated
            expect(optimisticAdmin).toBeDefined();
            expect(optimisticAdmin.submitsTo).toBe(ESH_EMAIL);
            expect(optimisticAdmin.forwardsTo).toBe('');

            // Employee with no forwarding fields should not be in the updates
            expect(optimisticEmployeeList?.[employeeWithNoForwarding]).toBeUndefined();

            apiWriteSpy.mockRestore();
        });

        it('should set submitsTo to policy owner for all employees when switching to OPTIONAL', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const differentApprover = 'manager@example.com';

            const policyID = Policy.generatePolicyID();
            const employeeList = {
                [EMPLOYEE_EMAIL]: {
                    email: EMPLOYEE_EMAIL,
                    submitsTo: differentApprover,
                    forwardsTo: differentApprover,
                    role: CONST.POLICY.ROLE.USER,
                },
            };

            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                employeeList,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));
            const policyOptimisticData = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (u) => requireStringProperty(u, 'key') === `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            );
            const optimisticEmployeeList = requireRecord(readProperty(readProperty(policyOptimisticData, 'value'), 'employeeList'));
            const optimisticEmployee = requireRecord(optimisticEmployeeList[EMPLOYEE_EMAIL], 'optimistic employee');

            // submitsTo should be set to the policy owner (ESH_EMAIL), not the previous approver
            expect(optimisticEmployee.submitsTo).toBe(ESH_EMAIL);
            expect(optimisticEmployee.forwardsTo).toBe('');

            apiWriteSpy.mockRestore();
        });

        it('should preserve preventSelfApproval value and pending state when switching from OPTIONAL to BASIC', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                preventSelfApproval: true,
                pendingFields: {
                    preventSelfApproval: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.BASIC, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(policy?.preventSelfApproval).toBe(true);
            expect(policy?.pendingFields?.approvalMode).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(policy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(policy?.preventSelfApproval).toBe(true);
            expect(policy?.pendingFields?.approvalMode).toBeFalsy();
            expect(policy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
        });

        it('should preserve preventSelfApproval value and pending state when switching to OPTIONAL while preventSelfApproval is disabled', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                preventSelfApproval: false,
                pendingFields: {
                    preventSelfApproval: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            expect(policy?.preventSelfApproval).toBe(false);
            expect(policy?.pendingFields?.approvalMode).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(policy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            expect(policy?.preventSelfApproval).toBe(false);
            expect(policy?.pendingFields?.approvalMode).toBeFalsy();
            expect(policy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
        });

        it('should disable preventSelfApproval and set its pending state when switching to OPTIONAL while preventSelfApproval is enabled', async () => {
            mockFetch?.pause?.();
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                preventSelfApproval: true,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            let policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            expect(policy?.preventSelfApproval).toBe(false);
            expect(policy?.pendingFields?.approvalMode).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(policy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            policy = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.OPTIONAL);
            expect(policy?.preventSelfApproval).toBe(false);
            expect(policy?.pendingFields?.approvalMode).toBeFalsy();
            expect(policy?.pendingFields?.preventSelfApproval).toBeFalsy();
        });

        it('should roll back preventSelfApproval value and pending state when switching to OPTIONAL fails', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const policyID = Policy.generatePolicyID();
            const fakePolicy: PolicyType = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
                id: policyID,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: ESH_EMAIL,
                owner: ESH_EMAIL,
                preventSelfApproval: true,
                pendingFields: {
                    preventSelfApproval: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            mockFetch?.fail?.();

            Policy.setWorkspaceApprovalMode(fakePolicy, ESH_EMAIL, CONST.POLICY.APPROVAL_MODE.OPTIONAL, ESH_ACCOUNT_ID, ESH_EMAIL, false, undefined);
            await waitForBatchedUpdates();

            const policy: OnyxEntry<PolicyType> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                    callback: (workspace) => {
                        connection.unsubscribe();
                        resolve(workspace);
                    },
                });
            });

            expect(policy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.BASIC);
            expect(policy?.preventSelfApproval).toBe(true);
            expect(policy?.pendingFields?.approvalMode).toBeFalsy();
            expect(policy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(policy?.errorFields?.approvalMode).toBeTruthy();

            mockFetch?.succeed?.();
        });
    });

    describe('deleteWorkspace', () => {
        it('should apply failure data when deleteWorkspace fails', async () => {
            // Given a policy
            const fakePolicy = createRandomPolicy(0);
            const fakeReport = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyName: fakePolicy.name,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);

            // When deleting a workspace fails
            mockFetch?.fail?.();
            Policy.deleteWorkspace({
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`]: fakePolicy},
                policyID: fakePolicy.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: fakePolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [fakeReport],
                transactionViolations: undefined,
                reimbursementAccountError: {},
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });

            await waitForBatchedUpdates();

            // Then it should apply the correct failure data
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.pendingAction).toBeUndefined();
                        expect(policy?.avatarURL).toBe(fakePolicy.avatarURL);
                        resolve();
                    },
                });
            });

            // Unarchive the report (report key)
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`,
                    callback: (report) => {
                        connection.unsubscribe();
                        expect(report?.stateNum).toBe(fakeReport.stateNum);
                        expect(report?.statusNum).toBe(fakeReport.statusNum);
                        expect(report?.policyName).toBe(fakeReport.policyName);
                        expect(report?.oldPolicyName).toBe(fakePolicy.name);
                        resolve();
                    },
                });
            });

            // Unarchive the report (reportNameValuePairs key)
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${fakeReport.reportID}`,
                    callback: (reportNameValuePairs) => {
                        connection.unsubscribe();
                        expect(reportNameValuePairs?.private_isArchived).toBeUndefined();
                        resolve();
                    },
                });
            });

            // Restore the reimbursement account errors
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.REIMBURSEMENT_ACCOUNT,
                    callback: (reimbursementAccount) => {
                        connection.unsubscribe();
                        expect(reimbursementAccount?.errors).not.toBeUndefined();
                        resolve();
                    },
                });
            });
        });

        it('should remove violation from expense report', async () => {
            const policyID = '123';
            const expenseChatReportID = '1';
            const expenseReportID = '2';
            const transactionID = '3';
            const expenseChatReport = createMock<Report>({
                ...createRandomReport(Number(expenseChatReportID), CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                policyID,
                iouReportID: expenseReportID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`, expenseChatReport);

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
                reportID: expenseReportID,
                transactionID,
            });

            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, [
                {name: 'cashExpenseWithNoReceipt', type: CONST.VIOLATION_TYPES.VIOLATION},
                {name: 'hold', type: CONST.VIOLATION_TYPES.WARNING},
            ]);

            Policy.deleteWorkspace({
                policies: {},
                policyID,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: 'test',
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [expenseChatReport],
                transactionViolations: {
                    // eslint-disable-next-line hosted/naming-convention
                    transactionViolations_3: [
                        {name: 'cashExpenseWithNoReceipt', type: CONST.VIOLATION_TYPES.VIOLATION},
                        {name: 'hold', type: CONST.VIOLATION_TYPES.WARNING},
                    ],
                },
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });

            await waitForBatchedUpdates();

            const violations = await new Promise<OnyxEntry<TransactionViolations>>((resolve) => {
                Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    callback: resolve,
                });
            });

            expect(violations?.every((violation) => violation.type !== CONST.VIOLATION_TYPES.VIOLATION)).toBe(true);
        });

        it('should update active policy ID to most recently created group policy when deleting the active policy', async () => {
            const personalPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL);
            personalPolicy.created = '2020-01-01 10:00:00';
            personalPolicy.pendingAction = null;

            const randomGroupPolicy = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);
            randomGroupPolicy.created = '2021-01-01 10:00:00';
            personalPolicy.pendingAction = null;

            const randomGroupPolicy2 = createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE);
            randomGroupPolicy2.created = '2022-01-01 10:00:00';
            randomGroupPolicy2.pendingAction = null;

            const mostRecentlyCreatedGroupPolicy = createRandomPolicy(0, CONST.POLICY.TYPE.TEAM);
            mostRecentlyCreatedGroupPolicy.created = '3000-01-01 10:00:00';
            mostRecentlyCreatedGroupPolicy.pendingAction = null;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`, personalPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${randomGroupPolicy.id}`, randomGroupPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${randomGroupPolicy2.id}`, randomGroupPolicy2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${mostRecentlyCreatedGroupPolicy.id}`, mostRecentlyCreatedGroupPolicy);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, randomGroupPolicy.id);
            await waitForBatchedUpdates();

            Policy.deleteWorkspace({
                policies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`]: personalPolicy,
                    [`${ONYXKEYS.COLLECTION.POLICY}${randomGroupPolicy.id}`]: randomGroupPolicy,
                    [`${ONYXKEYS.COLLECTION.POLICY}${randomGroupPolicy2.id}`]: randomGroupPolicy2,
                    [`${ONYXKEYS.COLLECTION.POLICY}${mostRecentlyCreatedGroupPolicy.id}`]: mostRecentlyCreatedGroupPolicy,
                },
                policyID: randomGroupPolicy.id,
                personalPolicyID: personalPolicy.id,
                activePolicyID: randomGroupPolicy.id,
                policyName: randomGroupPolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const activePolicyID: OnyxEntry<string> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
                    callback: (policyID) => {
                        connection.unsubscribe();
                        resolve(policyID);
                    },
                });
            });

            expect(activePolicyID).toBe(mostRecentlyCreatedGroupPolicy.id);
        });

        it('should not pick a workspace the member cannot create expenses on as the new active policy', async () => {
            // Given a default workspace to delete, a newer approve-only workspace, and an older regular workspace
            // When the deletion optimistically picks the new active workspace
            // Then the approve-only workspace is skipped, so it never shows the Default label
            const personalPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL);
            personalPolicy.created = '2020-01-01 10:00:00';
            personalPolicy.pendingAction = null;

            const activePolicy = createRandomPolicy(2, CONST.POLICY.TYPE.TEAM);
            activePolicy.created = '2021-01-01 10:00:00';
            activePolicy.role = CONST.POLICY.ROLE.USER;
            activePolicy.pendingAction = null;

            const approveOnlyPolicy = createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE);
            approveOnlyPolicy.created = '3000-01-01 10:00:00';
            approveOnlyPolicy.role = CONST.POLICY.ROLE.APPROVE_ONLY;
            approveOnlyPolicy.pendingAction = null;

            const regularGroupPolicy = createRandomPolicy(4, CONST.POLICY.TYPE.CORPORATE);
            regularGroupPolicy.created = '2022-01-01 10:00:00';
            regularGroupPolicy.role = CONST.POLICY.ROLE.USER;
            regularGroupPolicy.pendingAction = null;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`, personalPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${activePolicy.id}`, activePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${approveOnlyPolicy.id}`, approveOnlyPolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${regularGroupPolicy.id}`, regularGroupPolicy);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, activePolicy.id);
            await waitForBatchedUpdates();

            Policy.deleteWorkspace({
                policies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`]: personalPolicy,
                    [`${ONYXKEYS.COLLECTION.POLICY}${activePolicy.id}`]: activePolicy,
                    [`${ONYXKEYS.COLLECTION.POLICY}${approveOnlyPolicy.id}`]: approveOnlyPolicy,
                    [`${ONYXKEYS.COLLECTION.POLICY}${regularGroupPolicy.id}`]: regularGroupPolicy,
                },
                policyID: activePolicy.id,
                personalPolicyID: personalPolicy.id,
                activePolicyID: activePolicy.id,
                policyName: activePolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const activePolicyID: OnyxEntry<string> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
                    callback: (policyID) => {
                        connection.unsubscribe();
                        resolve(policyID);
                    },
                });
            });

            expect(activePolicyID).toBe(regularGroupPolicy.id);
        });

        it.each([
            ['an older eligible workspace', true],
            ['the personal workspace when no other workspace is eligible', false],
        ])('should skip archived and Teachers Unite workspaces and fall back to %s when deleting the active policy', async (_, hasEligibleWorkspace) => {
            // Given a default workspace to delete, newer archived and Teachers Unite workspaces, and optionally an older regular one
            const personalPolicy = {...createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL), created: '2020-01-01 10:00:00', pendingAction: null};
            const activePolicy = {...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM), created: '2021-01-01 10:00:00', role: CONST.POLICY.ROLE.USER, pendingAction: null};
            const archivedPolicy = {
                ...createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE),
                created: '3000-01-01 10:00:00',
                role: CONST.POLICY.ROLE.USER,
                pendingAction: null,
                archivedDate: '2024-01-01',
            };
            const teachersUnitePolicy = {
                ...createRandomPolicy(4, CONST.POLICY.TYPE.CORPORATE),
                id: CONST.TEACHERS_UNITE.TEST_POLICY_ID,
                created: '2999-01-01 10:00:00',
                role: CONST.POLICY.ROLE.USER,
                pendingAction: null,
            };
            const regularGroupPolicy = {...createRandomPolicy(5, CONST.POLICY.TYPE.TEAM), created: '2022-01-01 10:00:00', role: CONST.POLICY.ROLE.USER, pendingAction: null};
            const policies = [personalPolicy, activePolicy, archivedPolicy, teachersUnitePolicy, ...(hasEligibleWorkspace ? [regularGroupPolicy] : [])];
            const policyCollection = Object.fromEntries(policies.map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy]));

            for (const policy of policies) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            }
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, activePolicy.id);
            await waitForBatchedUpdates();

            // When the deletion optimistically picks the new active workspace
            Policy.deleteWorkspace({
                policies: policyCollection,
                policyID: activePolicy.id,
                personalPolicyID: personalPolicy.id,
                activePolicyID: activePolicy.id,
                policyName: activePolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const activePolicyID: OnyxEntry<string> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.NVP_ACTIVE_POLICY_ID,
                    callback: (policyID) => {
                        connection.unsubscribe();
                        resolve(policyID);
                    },
                });
            });

            // Then the newer workspaces are skipped, because every create flow would refuse them as a default
            expect(activePolicyID).toBe(hasEligibleWorkspace ? regularGroupPolicy.id : personalPolicy.id);
        });

        it('should clear reimbursement account errors when no admin group workspace remains after deleting a workspace', async () => {
            const reimbursementAccountError = {};
            const policyToDelete = createRandomPolicy(0, CONST.POLICY.TYPE.TEAM);
            policyToDelete.pendingAction = null;
            policyToDelete.role = CONST.POLICY.ROLE.ADMIN;

            const personalPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.PERSONAL);
            personalPolicy.pendingAction = null;
            personalPolicy.role = CONST.POLICY.ROLE.ADMIN;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`, policyToDelete);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`, personalPolicy);
            await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {errors: reimbursementAccountError});
            await waitForBatchedUpdates();

            mockFetch.pause();

            Policy.deleteWorkspace({
                policies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`]: policyToDelete,
                    [`${ONYXKEYS.COLLECTION.POLICY}${personalPolicy.id}`]: personalPolicy,
                },
                policyID: policyToDelete.id,
                personalPolicyID: personalPolicy.id,
                activePolicyID: undefined,
                policyName: policyToDelete.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const reimbursementAccount = await getOnyxValue(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
            expect(reimbursementAccount?.errors).toBeUndefined();

            await mockFetch.resume?.();
        });

        it('should keep reimbursement account errors when another admin group workspace remains after deleting a workspace', async () => {
            const reimbursementAccountError = {};
            const policyToDelete = createRandomPolicy(0, CONST.POLICY.TYPE.TEAM);
            policyToDelete.pendingAction = null;
            policyToDelete.role = CONST.POLICY.ROLE.ADMIN;

            const remainingGroupPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT);
            remainingGroupPolicy.pendingAction = null;
            remainingGroupPolicy.role = CONST.POLICY.ROLE.ADMIN;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`, policyToDelete);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${remainingGroupPolicy.id}`, remainingGroupPolicy);
            await Onyx.merge(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {errors: reimbursementAccountError});
            await waitForBatchedUpdates();

            mockFetch.pause();

            Policy.deleteWorkspace({
                policies: {
                    [`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`]: policyToDelete,
                    [`${ONYXKEYS.COLLECTION.POLICY}${remainingGroupPolicy.id}`]: remainingGroupPolicy,
                },
                policyID: policyToDelete.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: policyToDelete.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const reimbursementAccount = await getOnyxValue(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
            expect(reimbursementAccount?.errors).toEqual(reimbursementAccountError);

            await mockFetch.resume?.();
        });

        it('should reset lastAccessedWorkspacePolicyID when deleting the last accessed workspace', async () => {
            const policyToDelete = createRandomPolicy(0, CONST.POLICY.TYPE.TEAM);
            const lastAccessedWorkspacePolicyID = policyToDelete.id;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`, policyToDelete);
            await Onyx.merge(ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID, lastAccessedWorkspacePolicyID);
            await waitForBatchedUpdates();

            Policy.deleteWorkspace({
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`]: policyToDelete},
                policyID: policyToDelete.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: policyToDelete.name,
                lastAccessedWorkspacePolicyID,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const lastAccessedWorkspacePolicyIDAfterDelete: OnyxEntry<string> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID,
                    callback: (policyID) => {
                        connection.unsubscribe();
                        resolve(policyID);
                    },
                });
            });

            expect(lastAccessedWorkspacePolicyIDAfterDelete).toBeUndefined();
        });

        it('should not reset lastAccessedWorkspacePolicyID when deleting a different workspace', async () => {
            const policyToDelete = createRandomPolicy(0, CONST.POLICY.TYPE.TEAM);
            const differentPolicy = createRandomPolicy(1, CONST.POLICY.TYPE.TEAM);
            const lastAccessedWorkspacePolicyID = differentPolicy.id;

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`, policyToDelete);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${differentPolicy.id}`, differentPolicy);
            await Onyx.merge(ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID, lastAccessedWorkspacePolicyID);
            await waitForBatchedUpdates();

            Policy.deleteWorkspace({
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${policyToDelete.id}`]: policyToDelete},
                policyID: policyToDelete.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: policyToDelete.name,
                lastAccessedWorkspacePolicyID,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });
            await waitForBatchedUpdates();

            const lastAccessedWorkspacePolicyIDAfterDelete: OnyxEntry<string> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID,
                    callback: (policyID) => {
                        connection.unsubscribe();
                        resolve(policyID);
                    },
                });
            });

            expect(lastAccessedWorkspacePolicyIDAfterDelete).toBe(lastAccessedWorkspacePolicyID);
        });

        it('should use accountIDToLogin to resolve owner email in closed report action', async () => {
            const ownerAccountID = 42;
            const ownerLogin = 'owner@example.com';
            const fakePolicy = createRandomPolicy(0);
            const fakeReport = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                ownerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyName: fakePolicy.name,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);

            Policy.deleteWorkspace({
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`]: fakePolicy},
                policyID: fakePolicy.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: fakePolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [fakeReport],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {[ownerAccountID]: ownerLogin},
            });

            await waitForBatchedUpdates();

            // Then the closed report action should contain the owner's login from accountIDToLogin
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${fakeReport.reportID}` as const);
            const closedAction = Object.values(reportActions ?? {}).find((action) => action && 'actionName' in action && action.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED);
            expect(closedAction).toBeDefined();
            const message = closedAction && 'message' in closedAction && Array.isArray(closedAction.message) ? closedAction.message.at(0) : undefined;
            expect(message?.text).toBe(ownerLogin);
        });

        it('should use fake owner email when ownerAccountID is fake', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeReport = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyName: fakePolicy.name,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);

            Policy.deleteWorkspace({
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`]: fakePolicy},
                policyID: fakePolicy.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: fakePolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [fakeReport],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });

            await waitForBatchedUpdates();

            // Then the closed report action should use the fake owner email
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${fakeReport.reportID}` as const);
            const closedAction = Object.values(reportActions ?? {}).find((action) => action && 'actionName' in action && action.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED);
            expect(closedAction).toBeDefined();
            const message = closedAction && 'message' in closedAction && Array.isArray(closedAction.message) ? closedAction.message.at(0) : undefined;
            expect(message?.text).toBe(CONST.POLICY.OWNER_EMAIL_FAKE);
        });

        it('should fall back to empty string when accountIDToLogin has no entry for ownerAccountID', async () => {
            const ownerAccountID = 99;
            const fakePolicy = createRandomPolicy(0);
            const fakeReport = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                ownerAccountID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                policyName: fakePolicy.name,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${fakeReport.reportID}`, fakeReport);

            Policy.deleteWorkspace({
                policies: {[`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`]: fakePolicy},
                policyID: fakePolicy.id,
                personalPolicyID: undefined,
                activePolicyID: undefined,
                policyName: fakePolicy.name,
                lastAccessedWorkspacePolicyID: undefined,
                policyCardFeeds: undefined,
                lastSelectedFeed: undefined,
                lastSelectedExpensifyCardFeed: undefined,
                reportsToArchive: [fakeReport],
                transactionViolations: undefined,
                reimbursementAccountError: undefined,
                lastUsedPaymentMethods: undefined,
                localeCompare: TestHelper.localeCompare,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserLogin: ESH_EMAIL,
                accountIDToLogin: {},
            });

            await waitForBatchedUpdates();

            // Then the closed report action should have an empty string for the email
            const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${fakeReport.reportID}` as const);
            const closedAction = Object.values(reportActions ?? {}).find((action) => action && 'actionName' in action && action.actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED);
            expect(closedAction).toBeDefined();
            const message = closedAction && 'message' in closedAction && Array.isArray(closedAction.message) ? closedAction.message.at(0) : undefined;
            expect(message?.text).toBe('');
        });

        it.each(['workspace.common.deleteOpenExpensifyCardsError', 'workspace.common.deleteTravelBillingError'] as const)(
            'should show %s on the workspace without queuing the delete when the delete is known to be blocked',
            async (blockedErrorKey) => {
                // Given a workspace whose delete the backend is known to reject
                const fakePolicy = createRandomPolicy(0);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
                const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

                try {
                    // When the delete flow passes the blocker's error key, as it does while offline
                    Policy.deleteWorkspace({
                        policies: {[`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`]: fakePolicy},
                        policyID: fakePolicy.id,
                        personalPolicyID: undefined,
                        activePolicyID: undefined,
                        policyName: fakePolicy.name,
                        lastAccessedWorkspacePolicyID: undefined,
                        policyCardFeeds: undefined,
                        lastSelectedFeed: undefined,
                        lastSelectedExpensifyCardFeed: undefined,
                        reportsToArchive: [],
                        transactionViolations: undefined,
                        reimbursementAccountError: undefined,
                        lastUsedPaymentMethods: undefined,
                        localeCompare: TestHelper.localeCompare,
                        deleteWorkspaceBlockedErrorKey: blockedErrorKey,
                        currentUserAccountID: ESH_ACCOUNT_ID,
                        currentUserLogin: ESH_EMAIL,
                        accountIDToLogin: {},
                    });
                    await waitForBatchedUpdates();

                    // Then the workspace shows that blocker's error and stays, since a queued delete would only fail on reconnect
                    const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
                    expect(Object.values(policy?.errors ?? {})).toEqual([TestHelper.translateLocal(blockedErrorKey)]);
                    expect(policy?.pendingAction).not.toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
                    expect(apiWriteSpy).not.toHaveBeenCalled();
                } finally {
                    apiWriteSpy.mockRestore();
                }
            },
        );
    });

    describe('leaveWorkspace', () => {
        it('should leave workspace and archive reports', async () => {
            // Given a policy and a report in Onyx
            const policy = createRandomPolicy(1);
            const report = {
                ...createRandomReport(1, undefined),
                policyID: policy.id,
            };

            // Set initial state in Onyx
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);

            // When leaveWorkspace is called
            Policy.leaveWorkspace(1, 'esh@gmail.com', policy);

            await waitForBatchedUpdates();

            // Then the policy should be removed
            const policyAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(policyAfter).toBeFalsy();

            // And the report should be closed and archived
            const reportAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
            expect(reportAfter).toMatchObject({
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            });

            const reportNameValuePairsAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`);
            expect(reportNameValuePairsAfter?.private_isArchived).toBeTruthy();

            const reportMetadataAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`);
            expect(reportMetadataAfter?.pendingChatMembers).toBeFalsy();
        });

        it('should do nothing when policy is null', async () => {
            const policy = createRandomPolicy(1);
            const report = {
                ...createRandomReport(1, undefined),
                policyID: policy.id,
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await waitForBatchedUpdates();

            Policy.leaveWorkspace(ESH_ACCOUNT_ID, ESH_EMAIL, policy);
            await waitForBatchedUpdates();

            // The policy should be removed
            const policyAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(policyAfter).toBeFalsy();

            // The report should be closed and archived
            const reportAfter = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`);
            expect(reportAfter).toMatchObject({
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            });
        });
    });

    describe('generateDefaultWorkspaceName', () => {
        beforeAll(() => {
            Onyx.set(ONYXKEYS.COLLECTION.POLICY, {});
        });

        it('should generate a workspace name based on the email domain when the domain is not public', () => {
            const domain = 'example.com';
            const displayNameForWorkspace = Str.UCFirst(domain.split('.').at(0) ?? '');

            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_NON_PUBLIC_DOMAIN_EMAIL, TEST_DISPLAY_NAME, undefined, TestHelper.translateLocal);
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', displayNameForWorkspace));
        });

        it('should generate a workspace name based on the display name when the domain is public and display name is available', () => {
            const displayNameForWorkspace = Str.UCFirst(TEST_DISPLAY_NAME);

            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, TEST_DISPLAY_NAME, undefined, TestHelper.translateLocal);
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', displayNameForWorkspace));
        });

        it('should generate a workspace name based on the username when the domain is public and display name is not available', () => {
            const emailParts = TEST_EMAIL_2.split('@');
            const username = emailParts.at(0) ?? '';
            const displayNameForWorkspace = Str.UCFirst(username);

            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL_2, '', undefined, TestHelper.translateLocal);
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', displayNameForWorkspace));
        });

        it('should generate a workspace name with an incremented number when there are existing policies with similar names', async () => {
            const existingPolicies = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.PERSONAL, `${TEST_DISPLAY_NAME}'s Workspace`),
                ...createRandomPolicy(0, CONST.POLICY.TYPE.PERSONAL, `${TEST_DISPLAY_NAME}'s Workspace 1`),
            };

            await Onyx.set(ONYXKEYS.COLLECTION.POLICY, existingPolicies);

            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, TEST_DISPLAY_NAME, 1, TestHelper.translateLocal);
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', TEST_DISPLAY_NAME, 2));
        });

        it('should return "My Group Workspace" when the domain is SMS', () => {
            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_SMS_DOMAIN_EMAIL, TEST_DISPLAY_NAME, undefined, TestHelper.translateLocal);
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.myGroupWorkspace', {}));
        });

        it.each([
            ['a C0 control', 'Esh\u0007Gupta'],
            ['DEL', 'Esh\u007FGupta'],
            ['a C1 control', 'Esh\u0085Gupta'],
            ['an unpaired high surrogate', 'Esh\uD800Gupta'],
            ['an unpaired low surrogate', 'Esh\uDC00Gupta'],
            ['a leading tab', '\tEsh Gupta'],
            ['a trailing line feed', 'Esh Gupta\n'],
            ['a trailing C1 control', 'Esh Gupta\u0085'],
            ['only control characters', '\n\t'],
        ])('should use the group workspace name when the legacy display name has %s', (_invalidPart, legacyDisplayName) => {
            // Given a display name saved before Auth checked name characters, which Auth now rejects in a policy name. Auth checks a name
            // before trimming it, so a control character at either end must not be trimmed away into a name that looks valid.

            // When a default name is generated for a public domain user, both without and with an earlier default workspace
            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, legacyDisplayName, undefined, TestHelper.translateLocal);
            const numberedWorkspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, legacyDisplayName, 1, TestHelper.translateLocal);

            // Then the localized group workspace name is used instead of a cleaned copy of the display name, so Auth accepts the create request
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.myGroupWorkspace', {}));
            expect(numberedWorkspaceName).toBe(TestHelper.translateLocal('workspace.new.myGroupWorkspace', {workspaceNumber: 2}));
        });

        it.each([
            ['a line separator', 'Esh\u2028Gupta'],
            ['a paragraph separator', 'Esh\u2029Gupta'],
            ['an emoji outside the Basic Multilingual Plane', 'Esh Gupta \u{1F389}'],
            ['accented and CJK letters', 'Jos\u00E9 \u674E'],
        ])('should keep a valid display name with %s unchanged', (_validPart, validDisplayName) => {
            // Given a display name that Auth accepts, including a surrogate pair that must not count as an unpaired surrogate

            // When a default name is generated for a public domain user
            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, validDisplayName, 1, TestHelper.translateLocal);

            // Then the display name is used exactly as saved, because only names that Auth would reject fall back
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', validDisplayName, 2));
        });

        it.each([
            ['leading and trailing spaces', '  Esh Gupta  '],
            ['a trailing line separator', 'Esh Gupta\u2028'],
            ['a leading paragraph separator', '\u2029Esh Gupta'],
        ])('should trim a valid display name with %s', (_boundaryPart, validDisplayName) => {
            // Given a display name that Auth accepts, with whitespace at either end that the default name has always trimmed

            // When a default name is generated for a public domain user
            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, validDisplayName, undefined, TestHelper.translateLocal);

            // Then the existing trim still applies to valid names, so only names that Auth rejects use the group workspace name
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', TEST_DISPLAY_NAME));
        });

        it('should ignore an invalid display name when the email domain is private', () => {
            // Given a private domain user, whose default name comes from the domain, and a legacy display name that Auth rejects
            const legacyDisplayName = 'Esh\u0007Gupta';

            // When a default name is generated
            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_NON_PUBLIC_DOMAIN_EMAIL, legacyDisplayName, undefined, TestHelper.translateLocal);

            // Then the domain name is used, because a display name that is not part of the default name must not force the group workspace name
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', 'Example'));
        });

        it.each([
            ['the username of a public domain email', 'esh\u0001@gmail.com'],
            ['the domain of a private domain email', 'esh@example\u009F.com'],
        ])('should use the group workspace name when %s has a control character', (_emailPart, email) => {
            // Given no display name, so the default name would come from the email, and an email part that Auth rejects in a policy name

            // When a default name is generated
            const workspaceName = Policy.generateDefaultWorkspaceName(email, '', undefined, TestHelper.translateLocal);

            // Then the localized group workspace name is used, because the email fallback is checked the same way as the display name
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.myGroupWorkspace', {}));
        });

        it('should generate a workspace name with an incremented number even if previous workspaces were created in english lang', async () => {
            await Onyx.set(ONYXKEYS.COLLECTION.POLICY, {});
            await IntlStore.load(CONST.LOCALES.ES);
            const existingPolicies = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.PERSONAL, `${TEST_DISPLAY_NAME}'s Workspace`),
                ...createRandomPolicy(0, CONST.POLICY.TYPE.PERSONAL, `${TEST_DISPLAY_NAME}'s Workspace 1`),
            };

            jest.spyOn(Str, 'UCFirst').mockReturnValue(TEST_DISPLAY_NAME);

            await Onyx.set(ONYXKEYS.COLLECTION.POLICY, existingPolicies);

            const workspaceName = Policy.generateDefaultWorkspaceName(TEST_EMAIL, TEST_DISPLAY_NAME, 1, TestHelper.translateLocal);
            expect(workspaceName).toBe(TestHelper.translateLocal('workspace.new.workspaceName', TEST_DISPLAY_NAME, 2));
        });
    });

    describe('joinAccessiblePolicy', () => {
        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('correctly implements RedBrickRoad error handling for joinAccessiblePolicy when the request fails', async () => {
            const policyID = 'policy123';

            mockFetch.pause?.();

            // Call joinAccessiblePolicy
            joinAccessiblePolicy(policyID);
            await waitForBatchedUpdates();

            // Simulate network failure
            mockFetch.fail?.();
            await (mockFetch.resume?.() as Promise<unknown>);
            await waitForBatchedUpdates();

            // Verify error handling after failure - focus on policy join member error
            const policyJoinData = await new Promise<OnyxEntry<PolicyJoinMember>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER}${policyID}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });

            // The policy join should have the genericAdd error
            expect(policyJoinData?.errors).toBeTruthy();
            expect(Object.values(policyJoinData?.errors ?? {}).at(0)).toEqual(TestHelper.translateLocal('workspace.people.error.genericAdd'));

            mockFetch.succeed?.();
        });
    });

    describe('askToJoinPolicy', () => {
        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('correctly implements RedBrickRoad error handling for askToJoinPolicy when the request fails', async () => {
            const policyID = 'policy123';

            mockFetch.pause?.();

            // Call askToJoinPolicy
            askToJoinPolicy(policyID);
            await waitForBatchedUpdates();

            // Simulate network failure
            mockFetch.fail?.();
            await (mockFetch.resume?.() as Promise<unknown>);
            await waitForBatchedUpdates();

            // Verify error handling after failure - focus on policy join member error
            const policyJoinData = await new Promise<OnyxEntry<PolicyJoinMember>>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER}${policyID}`,
                    callback: (val) => {
                        resolve(val);
                        connection.unsubscribe();
                    },
                });
            });

            // The policy join should have the genericAdd error
            expect(policyJoinData?.errors).toBeTruthy();
            expect(Object.values(policyJoinData?.errors ?? {}).at(0)).toEqual(TestHelper.translateLocal('workspace.people.error.genericAdd'));

            mockFetch.succeed?.();
        });
    });

    describe('setPolicyMaxExpenseAmountNoItemizedReceipt', () => {
        it('should set itemized receipt required amount', async () => {
            const fakePolicy = createRandomPolicy(0);
            const testAmount = '50.00';
            const expectedBackendAmount = 5000; // $50.00 in cents

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.setPolicyMaxExpenseAmountNoItemizedReceipt(fakePolicy.id, testAmount, undefined);
            await waitForBatchedUpdates();

            // Check optimistic data
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.maxExpenseAmountNoItemizedReceipt).toBe(expectedBackendAmount);
                        expect(policy?.pendingFields?.maxExpenseAmountNoItemizedReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Check success data
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.pendingFields?.maxExpenseAmountNoItemizedReceipt).toBeFalsy();
                        expect(policy?.errorFields?.maxExpenseAmountNoItemizedReceipt).toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('should disable itemized receipt requirement when empty string is passed', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.maxExpenseAmountNoItemizedReceipt = 7500;

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Policy.setPolicyMaxExpenseAmountNoItemizedReceipt(fakePolicy.id, '', fakePolicy.maxExpenseAmountNoItemizedReceipt);
            await waitForBatchedUpdates();

            // Check optimistic data - should set to DISABLED_MAX_EXPENSE_VALUE
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.maxExpenseAmountNoItemizedReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
                        expect(policy?.pendingFields?.maxExpenseAmountNoItemizedReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });
    });

    describe('setPolicyMaxExpenseAmountNoReceipt', () => {
        it('should set max expense amount no receipt optimistically and succeed', async () => {
            // Given a policy with a max expense amount no receipt
            const policyID = '1';
            const initialMaxExpenseAmountNoReceipt = 5000;
            const fakePolicy = {
                id: policyID,
                maxExpenseAmountNoReceipt: initialMaxExpenseAmountNoReceipt,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAmountNoReceipt is called with a new amount
            mockFetch.pause();
            const newMaxExpenseAmountNoReceipt = '100.00';
            const expectedBackendAmount = 10000; // $100.00 in cents
            Policy.setPolicyMaxExpenseAmountNoReceipt(policyID, newMaxExpenseAmountNoReceipt, initialMaxExpenseAmountNoReceipt);
            await waitForBatchedUpdates();

            // Then the max expense amount no receipt should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAmountNoReceipt).toBe(expectedBackendAmount);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmountNoReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmountNoReceipt).toBeUndefined();
        });

        it('should revert max expense amount no receipt when fail', async () => {
            // Given a policy with a max expense amount no receipt
            const policyID = '1';
            const initialMaxExpenseAmountNoReceipt = 5000;
            const fakePolicy = {
                id: policyID,
                maxExpenseAmountNoReceipt: initialMaxExpenseAmountNoReceipt,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAmountNoReceipt is called and fails
            mockFetch.fail();
            const newMaxExpenseAmountNoReceipt = '100.00';
            Policy.setPolicyMaxExpenseAmountNoReceipt(policyID, newMaxExpenseAmountNoReceipt, initialMaxExpenseAmountNoReceipt);
            await waitForBatchedUpdates();

            // Then the max expense amount no receipt should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAmountNoReceipt).toBe(initialMaxExpenseAmountNoReceipt);
            expect(updatedPolicy?.errorFields?.maxExpenseAmountNoReceipt).toBeDefined();
        });
    });

    describe('setPolicyMaxExpenseAmount', () => {
        it('should set max expense amount optimistically and succeed', async () => {
            // Given a policy with a default max expense amount
            const policyID = '1';
            const initialMaxExpenseAmount = 5000;
            const fakePolicy = {
                id: policyID,
                maxExpenseAmount: initialMaxExpenseAmount,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAmount is called with a new amount
            mockFetch.pause();
            const newMaxExpenseAmount = '150.00';
            const expectedBackendAmount = 15000; // $150.00 in cents
            Policy.setPolicyMaxExpenseAmount(policyID, newMaxExpenseAmount, initialMaxExpenseAmount);
            await waitForBatchedUpdates();

            // Then the max expense amount should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAmount).toBe(expectedBackendAmount);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmount).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.errorFields?.maxExpenseAmount).toBeUndefined();

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmount).toBeUndefined();
            expect(updatedPolicy?.errorFields?.maxExpenseAmount).toBeUndefined();
        });

        it('should disable max expense amount when empty string is passed', async () => {
            // Given a policy with a max expense amount set
            const policyID = '1';
            const initialMaxExpenseAmount = 5000;
            const fakePolicy = {
                id: policyID,
                maxExpenseAmount: initialMaxExpenseAmount,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAmount is called with an empty string
            mockFetch.pause();
            Policy.setPolicyMaxExpenseAmount(policyID, '', initialMaxExpenseAmount);
            await waitForBatchedUpdates();

            // Then the max expense amount should be set to DISABLED value optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAmount).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmount).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmount).toBeUndefined();
        });

        it('should revert max expense amount when fail', async () => {
            // Given a policy with an initial max expense amount
            const policyID = '1';
            const initialMaxExpenseAmount = 5000;
            const fakePolicy = {
                id: policyID,
                maxExpenseAmount: initialMaxExpenseAmount,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAmount is called and fails
            mockFetch.fail();
            const newMaxExpenseAmount = '150.00';
            Policy.setPolicyMaxExpenseAmount(policyID, newMaxExpenseAmount, initialMaxExpenseAmount);
            await waitForBatchedUpdates();

            // Then the max expense amount should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAmount).toBe(initialMaxExpenseAmount);
            expect(updatedPolicy?.pendingFields?.maxExpenseAmount).toBeUndefined();
            expect(updatedPolicy?.errorFields?.maxExpenseAmount).toBeDefined();
        });
    });

    describe('setWorkspaceReimbursement', () => {
        const FAKE_POLICY_ID = 'FAKE_POLICY';
        const FAKE_REIMBURSER_EMAIL = 'admin@example.com';
        const FAKE_BANK_ACCOUNT_ID = 12345;
        const SHARED_BANK_ACCOUNT_ID = 23456;
        const INCOMPLETE_BANK_ACCOUNT_ID = 34567;
        const OTHER_BANK_ACCOUNT_ID = 45678;
        const FAKE_ACCOUNT_NUMBER = '****1234';
        const FAKE_ADDRESS_NAME = 'Test Bank Account';
        const FAKE_BANK_NAME = 'Test Bank';
        const FAKE_BANK_STATE = 'OPEN';

        afterEach(() => {
            mockFetch?.resume?.();
        });

        it('sets optimistic data with bank account details on the policy', async () => {
            mockFetch?.pause?.();

            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
            fakePolicy.achAccount = undefined;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
            });
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES);
            expect(policy?.isLoadingWorkspaceReimbursement).toBe(true);
            expect(policy?.reimburser).toBe(FAKE_REIMBURSER_EMAIL);
            expect(policy?.achAccount?.bankAccountID).toBe(FAKE_BANK_ACCOUNT_ID);
            expect(policy?.achAccount?.accountNumber).toBe(FAKE_ACCOUNT_NUMBER);
            expect(policy?.achAccount?.addressName).toBe(FAKE_ADDRESS_NAME);
            expect(policy?.achAccount?.bankName).toBe(FAKE_BANK_NAME);
            expect(policy?.achAccount?.state).toBe(FAKE_BANK_STATE);
            expect(policy?.achAccount?.reimburser).toBe(FAKE_REIMBURSER_EMAIL);
            expect(policy?.errorFields?.reimbursementChoice).toBeFalsy();
            expect(policy?.pendingFields?.reimbursementChoice).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('clears loading and pending state on success', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
            });
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.isLoadingWorkspaceReimbursement).toBe(false);
            expect(policy?.pendingFields?.reimbursementChoice).toBeFalsy();
            expect(policy?.errorFields?.reimbursementChoice).toBeFalsy();
        });

        it('restores original policy values on failure, including bank account details', async () => {
            mockFetch?.fail?.();

            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
            fakePolicy.achAccount = {
                reimburser: FAKE_REIMBURSER_EMAIL,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                routingNumber: '111000025',
                state: FAKE_BANK_STATE,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
            });
            await waitForBatchedUpdates();

            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.isLoadingWorkspaceReimbursement).toBe(false);
            expect(policy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO);
            expect(policy?.achAccount?.reimburser).toBe(FAKE_REIMBURSER_EMAIL);
            expect(policy?.achAccount?.bankAccountID).toBe(FAKE_BANK_ACCOUNT_ID);
            expect(policy?.achAccount?.accountNumber).toBe(FAKE_ACCOUNT_NUMBER);
            expect(policy?.achAccount?.addressName).toBe(FAKE_ADDRESS_NAME);
            expect(policy?.achAccount?.bankName).toBe(FAKE_BANK_NAME);
            expect(policy?.achAccount?.state).toBe(FAKE_BANK_STATE);
            expect(policy?.errorFields?.reimbursementChoice).toBeDefined();
            expect(policy?.pendingFields?.reimbursementChoice).toBeFalsy();

            mockFetch?.succeed?.();
        });

        it('keeps the bank currency of the workspace bank account when the caller does not pass it', async () => {
            mockFetch?.pause?.();

            // Given a workspace linked to an EUR bank account
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
            fakePolicy.achAccount = {
                reimburser: FAKE_REIMBURSER_EMAIL,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
                routingNumber: '111000025',
                bankCurrency: CONST.CURRENCY.EUR,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the same account is saved again without a bank currency, as the Payments toggle and the upgrade flow do
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
            });
            await waitForBatchedUpdates();

            // Then the optimistic account still has the EUR currency, so the workspace stays eligible for the mismatched currency exception
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES);
            expect(policy?.achAccount?.bankCurrency).toBe(CONST.CURRENCY.EUR);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('does not carry the bank currency of the old workspace bank account over to another account', async () => {
            mockFetch?.pause?.();

            // Given a workspace linked to an EUR bank account
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.achAccount = {
                reimburser: FAKE_REIMBURSER_EMAIL,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                routingNumber: '111000025',
                state: FAKE_BANK_STATE,
                bankCurrency: CONST.CURRENCY.EUR,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When another account is saved without a bank currency
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: OTHER_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                state: FAKE_BANK_STATE,
            });
            await waitForBatchedUpdates();

            // Then the optimistic account is the new account, and the old account's currency is cleared instead of reused for it
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.achAccount?.bankAccountID).toBe(OTHER_BANK_ACCOUNT_ID);
            expect(policy?.achAccount?.bankCurrency).toBeFalsy();

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('restores the bank currency of the workspace bank account after a failed request', async () => {
            mockFetch?.fail?.();

            // Given a workspace linked to an EUR bank account
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
            fakePolicy.achAccount = {
                reimburser: FAKE_REIMBURSER_EMAIL,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                routingNumber: '111000025',
                state: FAKE_BANK_STATE,
                bankCurrency: CONST.CURRENCY.EUR,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When another account is saved without a bank currency and the request fails
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: OTHER_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                state: FAKE_BANK_STATE,
            });
            await waitForBatchedUpdates();

            // Then the failure data brings back the previous account together with its EUR currency
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.achAccount?.bankAccountID).toBe(FAKE_BANK_ACCOUNT_ID);
            expect(policy?.achAccount?.bankCurrency).toBe(CONST.CURRENCY.EUR);

            mockFetch?.succeed?.();
        });

        it('updates NVP_LAST_PAYMENT_METHOD when shouldUpdateLastPaymentMethod is true and no existing method', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                shouldUpdateLastPaymentMethod: true,
            });
            await waitForBatchedUpdates();

            const lastPaymentMethod = await getOnyxValue(ONYXKEYS.NVP_LAST_PAYMENT_METHOD);
            expect(lastPaymentMethod?.[FAKE_POLICY_ID]).toEqual(
                expect.objectContaining({
                    expense: {
                        name: CONST.IOU.PAYMENT_TYPE.VBBA,
                        bankAccountID: FAKE_BANK_ACCOUNT_ID,
                    },
                    lastUsed: {
                        name: CONST.IOU.PAYMENT_TYPE.VBBA,
                        bankAccountID: FAKE_BANK_ACCOUNT_ID,
                    },
                }),
            );
        });

        it('does not update NVP_LAST_PAYMENT_METHOD when existing payment method is present', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                lastPaymentMethod: {
                    lastUsed: {name: CONST.IOU.PAYMENT_TYPE.ELSEWHERE},
                    iou: {name: CONST.IOU.PAYMENT_TYPE.ELSEWHERE},
                    expense: {name: CONST.IOU.PAYMENT_TYPE.ELSEWHERE},
                    invoice: {name: CONST.IOU.PAYMENT_TYPE.ELSEWHERE},
                },
                shouldUpdateLastPaymentMethod: true,
            });
            await waitForBatchedUpdates();

            const lastPaymentMethod = await getOnyxValue(ONYXKEYS.NVP_LAST_PAYMENT_METHOD);
            // When an existing lastPaymentMethod.expense.name exists, the success data should NOT update NVP_LAST_PAYMENT_METHOD
            expect(lastPaymentMethod?.[FAKE_POLICY_ID]).toBeUndefined();
        });

        it('sends the correct API params', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
            });
            await waitForBatchedUpdates();

            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_WORKSPACE_REIMBURSEMENT, 1);
            // FormData serializes all values to strings
            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_WORKSPACE_REIMBURSEMENT);
            expect(calls).toHaveLength(1);
            const call = calls.at(0);
            const body = readProperty(requireCallArgument(call, 1), 'body');
            const params = body instanceof FormData ? Object.fromEntries(body.entries()) : {};
            expect(params).toEqual(
                expect.objectContaining({
                    policyID: FAKE_POLICY_ID,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                    bankAccountID: String(FAKE_BANK_ACCOUNT_ID),
                }),
            );
        });

        it('sends the request when the selected bank account already lists the workspace but the workspace points at another account', async () => {
            // Given a workspace pointing at a deleted bank account, while the selected account already lists the workspace in its policyIDs
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.achAccount = {
                bankAccountID: 99999,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                routingNumber: '111000025',
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                reimburser: FAKE_REIMBURSER_EMAIL,
                state: CONST.BANK_ACCOUNT.STATE.DELETED,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the account is selected for the workspace
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
                bankAccountList: {
                    [FAKE_BANK_ACCOUNT_ID]: {
                        methodID: FAKE_BANK_ACCOUNT_ID,
                        bankCurrency: CONST.CURRENCY.USD,
                        bankCountry: CONST.COUNTRY.US,
                        accountData: {bankAccountID: FAKE_BANK_ACCOUNT_ID, state: FAKE_BANK_STATE, policyIDs: [FAKE_POLICY_ID]},
                    },
                },
            });
            await waitForBatchedUpdates();

            // Then the request is sent and the workspace points at the selected account
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_WORKSPACE_REIMBURSEMENT, 1);
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.achAccount?.bankAccountID).toBe(FAKE_BANK_ACCOUNT_ID);
        });

        it('does not make an ABA account the workspace bank account', async () => {
            // Given a workspace without a bank account, and an AU account that's only used to pay with ABA files
            mockFetch?.pause?.();
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;
            fakePolicy.achAccount = undefined;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the ABA account is connected to the workspace
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
                bankAccountList: {
                    [FAKE_BANK_ACCOUNT_ID]: {
                        methodID: FAKE_BANK_ACCOUNT_ID,
                        bankCurrency: CONST.CURRENCY.AUD,
                        bankCountry: CONST.COUNTRY.AU,
                        accountData: {bankAccountID: FAKE_BANK_ACCOUNT_ID, state: FAKE_BANK_STATE, additionalData: {isForABA: true}},
                    },
                },
            });
            await waitForBatchedUpdates();

            // Then it isn't shown as the account Expensify pays from while the request is in flight, since Expensify can't pay from it
            let policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.achAccount).toBeUndefined();
            expect(policy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES);

            // And it still isn't once the request succeeds
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.achAccount).toBeUndefined();
        });

        it('does not send the request when the selected bank account is already the workspace bank account', async () => {
            // Given a workspace that already points at the selected account, which lists the workspace in its policyIDs
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.achAccount = {
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                routingNumber: '111000025',
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                reimburser: FAKE_REIMBURSER_EMAIL,
                state: FAKE_BANK_STATE,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the same account is selected again
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                bankAccountID: FAKE_BANK_ACCOUNT_ID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                accountNumber: FAKE_ACCOUNT_NUMBER,
                addressName: FAKE_ADDRESS_NAME,
                bankName: FAKE_BANK_NAME,
                state: FAKE_BANK_STATE,
                bankAccountList: {
                    [FAKE_BANK_ACCOUNT_ID]: {
                        methodID: FAKE_BANK_ACCOUNT_ID,
                        bankCurrency: CONST.CURRENCY.USD,
                        bankCountry: CONST.COUNTRY.US,
                        accountData: {bankAccountID: FAKE_BANK_ACCOUNT_ID, state: FAKE_BANK_STATE, policyIDs: [FAKE_POLICY_ID]},
                    },
                },
            });
            await waitForBatchedUpdates();

            // Then no request is sent
            TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_WORKSPACE_REIMBURSEMENT, 0);
        });

        it.each([true, false])('detaches workspace bank accounts before the disable request completes (has ACH account: %s)', async (hasAchAccount) => {
            // Given bank accounts with both association forms, including accounts shared with another workspace
            mockFetch.pause();
            const otherPolicyID = 'OTHER_POLICY';
            const bankAccountList = createMock<BankAccountList>({
                [FAKE_BANK_ACCOUNT_ID]: {
                    methodID: FAKE_BANK_ACCOUNT_ID,
                    accountData: {
                        policyIDs: [FAKE_POLICY_ID, otherPolicyID],
                        additionalData: {policyID: FAKE_POLICY_ID, currency: CONST.CURRENCY.USD},
                    },
                },
                [SHARED_BANK_ACCOUNT_ID]: {
                    accountData: {policyIDs: [FAKE_POLICY_ID, otherPolicyID], additionalData: {policyID: otherPolicyID}},
                },
                [INCOMPLETE_BANK_ACCOUNT_ID]: {
                    accountData: {state: CONST.BANK_ACCOUNT.STATE.SETUP, additionalData: {policyID: FAKE_POLICY_ID}},
                },
                [OTHER_BANK_ACCOUNT_ID]: {
                    accountData: {policyIDs: [otherPolicyID], additionalData: {policyID: otherPolicyID}},
                },
            });
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.achAccount = hasAchAccount
                ? {
                      bankAccountID: FAKE_BANK_ACCOUNT_ID,
                      accountNumber: FAKE_ACCOUNT_NUMBER,
                      routingNumber: '111000025',
                      addressName: FAKE_ADDRESS_NAME,
                      bankName: FAKE_BANK_NAME,
                      reimburser: FAKE_REIMBURSER_EMAIL,
                      state: FAKE_BANK_STATE,
                  }
                : undefined;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, bankAccountList);

            // When Payments is disabled, the pending request must not leave a bank available for automatic reconnection
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                bankAccountID: fakePolicy.achAccount?.bankAccountID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                bankAccountList,
            });
            await waitForBatchedUpdates();

            // Then only this workspace is detached, even when the bank is already selected or there is no ACH account
            const disabledPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            const detachedBankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
            expect(disabledPolicy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO);
            expect(disabledPolicy?.achAccount).toBeUndefined();
            expect(detachedBankAccountList?.[FAKE_BANK_ACCOUNT_ID]?.accountData).toEqual({
                policyIDs: [otherPolicyID],
                additionalData: {currency: CONST.CURRENCY.USD},
            });
            expect(detachedBankAccountList?.[SHARED_BANK_ACCOUNT_ID]?.accountData).toEqual({policyIDs: [otherPolicyID], additionalData: {policyID: otherPolicyID}});
            expect(detachedBankAccountList?.[INCOMPLETE_BANK_ACCOUNT_ID]?.accountData).toEqual({state: CONST.BANK_ACCOUNT.STATE.SETUP, additionalData: {}});
            expect(detachedBankAccountList?.[OTHER_BANK_ACCOUNT_ID]).toEqual(bankAccountList[OTHER_BANK_ACCOUNT_ID]);
            expect(Object.keys(detachedBankAccountList ?? {})).toHaveLength(4);

            // When Payments is enabled again while the disable request is still pending
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: disabledPolicy?.achAccount,
                currentReimbursementChoice: disabledPolicy?.reimbursementChoice,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                bankAccountList: detachedBankAccountList,
            });
            await waitForBatchedUpdates();

            // Then neither the optimistic enable nor successful responses reconnects the previous bank
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`))?.achAccount?.bankAccountID).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST)).toEqual(detachedBankAccountList);
            await mockFetch.resume();
            await waitForBatchedUpdates();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`))?.achAccount?.bankAccountID).toBeUndefined();
            expect(await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST)).toEqual(detachedBankAccountList);
            const calls = TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_WORKSPACE_REIMBURSEMENT);
            expect(calls).toHaveLength(2);
            const body = readProperty(requireCallArgument(calls.at(0), 1), 'body');
            expect(body instanceof FormData ? body.get('bankAccountID') : undefined).toBe('0');
        });

        it.each([true, false])('restores bank associations and the complete ACH account after a failed disable (has ACH account: %s)', async (hasAchAccount) => {
            // Given a bank with ACH fields that must survive clearing the entire connection, and an incomplete setup on another bank
            mockFetch.pause();
            const bankAccountList = createMock<BankAccountList>({
                [FAKE_BANK_ACCOUNT_ID]: {
                    accountData: {policyIDs: [FAKE_POLICY_ID, 'OTHER_POLICY'], additionalData: {policyID: FAKE_POLICY_ID, currency: CONST.CURRENCY.USD}},
                },
                [SHARED_BANK_ACCOUNT_ID]: {accountData: {state: CONST.BANK_ACCOUNT.STATE.SETUP, additionalData: {policyID: FAKE_POLICY_ID}}},
            });
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.isCollectDepositAccountsEnabled = true;
            fakePolicy.reimbursement = {countries: {US: {}}} as PolicyType['reimbursement'];
            fakePolicy.achAccount = hasAchAccount
                ? {
                      bankAccountID: FAKE_BANK_ACCOUNT_ID,
                      accountNumber: FAKE_ACCOUNT_NUMBER,
                      routingNumber: '111000025',
                      addressName: FAKE_ADDRESS_NAME,
                      bankName: FAKE_BANK_NAME,
                      reimburser: FAKE_REIMBURSER_EMAIL,
                      state: FAKE_BANK_STATE,
                  }
                : undefined;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, bankAccountList);

            // When the optimistic disconnect is applied and then rejected by the server
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                currentIsCollectDepositAccountsEnabled: fakePolicy.isCollectDepositAccountsEnabled,
                currentReimbursementCountries: fakePolicy.reimbursement?.countries,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                bankAccountID: fakePolicy.achAccount?.bankAccountID,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
                bankAccountList,
            });
            await waitForBatchedUpdates();
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`))?.achAccount).toBeUndefined();
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then rollback restores the original state, including routing details and previously absent fields
            const restoredPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(restoredPolicy?.achAccount).toEqual(fakePolicy.achAccount);
            expect(restoredPolicy?.reimbursementChoice).toBe(fakePolicy.reimbursementChoice);
            expect(restoredPolicy?.isCollectDepositAccountsEnabled).toBe(true);
            expect(restoredPolicy?.reimbursement?.countries).toEqual(fakePolicy.reimbursement?.countries);
            expect(restoredPolicy?.pendingFields?.reimbursementChoice).toBeFalsy();
            expect(restoredPolicy?.errorFields?.reimbursementChoice).toBeDefined();
            expect(await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST)).toEqual(bankAccountList);
            mockFetch.succeed();
        });

        it('turns off deposit account collection and clears countries when switching to None', async () => {
            mockFetch?.pause?.();

            // Given a workspace collecting deposit accounts with a selected reimbursement country
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.isCollectDepositAccountsEnabled = true;
            fakePolicy.reimbursement = {countries: {US: {}}} as PolicyType['reimbursement'];
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When reimbursement is switched to None
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                currentIsCollectDepositAccountsEnabled: fakePolicy.isCollectDepositAccountsEnabled,
                currentReimbursementCountries: fakePolicy.reimbursement?.countries,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
            });
            await waitForBatchedUpdates();

            // Then collection is turned off and the countries are cleared
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.isCollectDepositAccountsEnabled).toBe(false);
            expect(policy?.reimbursement?.countries).toBeUndefined();

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('restores deposit account collection and countries when switching to None fails', async () => {
            mockFetch?.fail?.();

            // Given a workspace collecting deposit accounts with a selected reimbursement country
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.isCollectDepositAccountsEnabled = true;
            const countries = {US: {}} as NonNullable<PolicyType['reimbursement']>['countries'];
            fakePolicy.reimbursement = {countries} as PolicyType['reimbursement'];
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When reimbursement is switched to None but the request fails
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                currentIsCollectDepositAccountsEnabled: fakePolicy.isCollectDepositAccountsEnabled,
                currentReimbursementCountries: fakePolicy.reimbursement?.countries,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
            });
            await waitForBatchedUpdates();

            // Then the flag and countries are restored to their original values
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.isCollectDepositAccountsEnabled).toBe(true);
            expect(policy?.reimbursement?.countries).toEqual(countries);

            mockFetch?.succeed?.();
        });

        it('leaves deposit account collection unchanged when switching to Indirect', async () => {
            mockFetch?.pause?.();

            // Given a workspace collecting deposit accounts
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.id = FAKE_POLICY_ID;
            fakePolicy.reimbursementChoice = CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
            fakePolicy.isCollectDepositAccountsEnabled = true;
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When reimbursement is switched to Indirect
            Policy.setWorkspaceReimbursement({
                policyID: FAKE_POLICY_ID,
                currentAchAccount: fakePolicy.achAccount,
                currentReimbursementChoice: fakePolicy.reimbursementChoice,
                currentIsCollectDepositAccountsEnabled: fakePolicy.isCollectDepositAccountsEnabled,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburserEmail: FAKE_REIMBURSER_EMAIL,
            });
            await waitForBatchedUpdates();

            // Then collection stays on
            const policy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${FAKE_POLICY_ID}`);
            expect(policy?.isCollectDepositAccountsEnabled).toBe(true);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });
    });

    describe('enablePolicyFeatureForConnection', () => {
        it('should turn the feature on when it is off, since the Connections page has no toggle for it', async () => {
            // Given a workspace with HR off
            const apiWriteSpy = jest.spyOn(APIModule, 'writeWithNoDuplicatesEnableFeatureConflicts').mockImplementation(() => Promise.resolve());
            const fakePolicy: PolicyType = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), isHREnabled: false, connections: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            // When an HR provider is connected from the Connections page
            Policy.enablePolicyFeatureForConnection(fakePolicy, CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED);
            await waitForBatchedUpdates();

            // Then HR is turned on, so the connection's settings pages are reachable
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.ENABLE_POLICY_HR, expect.objectContaining({policyID: fakePolicy.id, enabled: true}), expect.anything());
            apiWriteSpy.mockRestore();
        });

        it('should not call the API when the feature is already on', async () => {
            // Given a workspace with HR already on
            const apiWriteSpy = jest.spyOn(APIModule, 'writeWithNoDuplicatesEnableFeatureConflicts').mockImplementation(() => Promise.resolve());
            const fakePolicy: PolicyType = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), isHREnabled: true};

            // When an HR provider is connected from the Connections page
            Policy.enablePolicyFeatureForConnection(fakePolicy, CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED);
            await waitForBatchedUpdates();

            // Then nothing is sent, since there is nothing to turn on
            expect(apiWriteSpy).not.toHaveBeenCalled();
            apiWriteSpy.mockRestore();
        });

        it('should mark the connections as fetched when it turns Connections on for a workspace that is still being created', async () => {
            // Given a workspace whose create request hasn't finished, so it can't have connections yet
            const policy: PolicyType = {
                ...createRandomPolicy(20, CONST.POLICY.TYPE.CORPORATE),
                areConnectionsEnabled: false,
                connections: undefined,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When connecting an integration from the Connections page turns Connections on
            Policy.enablePolicyFeatureForConnection(policy, CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED);
            await waitForBatchedUpdates();

            // Then the open Connections page has nothing to fetch, so it keeps showing instead of a loader
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policy.id}`)).toBe(true);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`))?.areConnectionsEnabled).toBe(true);
        });

        it('should leave the connections to be fetched for an existing workspace', async () => {
            // Given an existing workspace with Connections off, which can still hold connections that haven't loaded,
            // like an integration only supported on OldDot
            const policy: PolicyType = {...createRandomPolicy(21, CONST.POLICY.TYPE.CORPORATE), areConnectionsEnabled: false, connections: undefined, pendingAction: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When connecting an integration from the Connections page turns Connections on
            Policy.enablePolicyFeatureForConnection(policy, CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED);
            await waitForBatchedUpdates();

            // Then the connections are not marked as fetched, so the page still loads any that exist
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policy.id}`)).toBeUndefined();
        });
    });

    function testGovernmentRatesOnTaxEnable(toggle: 'workspace' | 'distance') {
        describe('government fuel bands', () => {
            const customUnitID = 'distance';
            const standardRate: GovernmentMileageRate = {sourceRateID: 'GB_2011-04-06', currency: 'GBP', name: 'Standard', rate: 45, startDate: '2011-04-06'};
            const petrolRate: GovernmentMileageRate = {
                sourceRateID: 'GB_PETROL_UP_TO_1400_2026-09-01',
                currency: 'GBP',
                name: 'Petrol',
                rate: 45,
                startDate: '2026-09-01',
                taxClaimablePercentage: 13 / 45,
            };
            const dieselRate: GovernmentMileageRate = {...petrolRate, sourceRateID: 'GB_DIESEL_UP_TO_1600_2026-09-01', name: 'Diesel', taxClaimablePercentage: 11 / 45};
            const referenceRates = [standardRate, petrolRate, dieselRate];
            const existingRate: Rate = {customUnitRateID: 'existing', name: 'Custom rate', currency: 'GBP', rate: 50, enabled: true};

            const buildPolicy = (): PolicyType => ({
                ...createRandomPolicy(1),
                outputCurrency: CONST.CURRENCY.GBP,
                shouldAutoUpdateGovernmentDistanceRates: true,
                autoUpdateGovernmentRateCountry: 'DE',
                tax: {trackingEnabled: toggle === 'distance'},
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        attributes: {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, taxEnabled: toggle === 'workspace'},
                        rates: {existing: existingRate},
                    },
                },
            });
            const toggleTax = (policy: PolicyType, rates: GovernmentMileageRate[] | undefined = referenceRates, enabled = true) => {
                if (toggle === 'workspace') {
                    Policy.enablePolicyTaxes(policy.id, enabled, false, {policy, governmentMileageRates: rates});
                    return;
                }
                const attributes = policy.customUnits?.[customUnitID]?.attributes;
                Policy.enableDistanceRequestTax(
                    policy,
                    CONST.CUSTOM_UNITS.NAME_DISTANCE,
                    customUnitID,
                    {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, ...attributes, taxEnabled: enabled},
                    attributes,
                    rates,
                );
            };
            const getRates = (policy: OnyxEntry<PolicyType>) => Object.values(policy?.customUnits?.[customUnitID]?.rates ?? {});
            const expectSettingsUnchanged = (policy: OnyxEntry<PolicyType>, initialPolicy: PolicyType) => {
                expect(policy?.shouldAutoUpdateGovernmentDistanceRates).toBe(initialPolicy.shouldAutoUpdateGovernmentDistanceRates);
                expect(policy?.autoUpdateGovernmentRateCountry).toBe(initialPolicy.autoUpdateGovernmentRateCountry);
                expect(policy?.pendingFields?.autoUpdateGovernmentRateCountry).toEqual(initialPolicy.pendingFields?.autoUpdateGovernmentRateCountry);
                expect(policy?.pendingFields?.shouldAutoUpdateGovernmentDistanceRates).toEqual(initialPolicy.pendingFields?.shouldAutoUpdateGovernmentDistanceRates);
                expect(policy?.errorFields?.shouldAutoUpdateGovernmentDistanceRates).toEqual(initialPolicy.errorFields?.shouldAutoUpdateGovernmentDistanceRates);
            };

            afterEach(async () => {
                jest.restoreAllMocks();
                await mockFetch.resume();
            });

            it('switches km to mi with unconverted bands and clears pending fields on success', async () => {
                // Given a GBP workspace about to become eligible, using kilometers and holding unrelated auto-update feedback
                const policy = buildPolicy();
                policy.errorFields = {shouldAutoUpdateGovernmentDistanceRates: {previous: 'Previous auto-update error'}};
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                const apiWriteSpy = jest.spyOn(APIModule, 'write');
                mockFetch.pause();

                // When enabling the missing tax setting
                toggleTax(policy);
                await waitForBatchedUpdates();

                // Then the unit matches the server and only bands are added, with the published per-mile amounts and request IDs
                let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                const newRates = getRates(updatedPolicy).filter((rate) => rate.customUnitRateID !== existingRate.customUnitRateID);
                expect(newRates).toHaveLength(2);
                const params = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 1));
                const ids = parseJSONRecord(params.optimisticRateIDs);
                expect(Object.keys(ids).sort()).toEqual([petrolRate.sourceRateID, dieselRate.sourceRateID].sort());
                for (const rate of newRates) {
                    const snapshot = rate.attributes?.governmentRate;
                    const sourceRateID = snapshot?.sourceRateID;
                    expect(snapshot).toBeDefined();
                    expect(rate.customUnitRateID).toBe(sourceRateID ? ids[sourceRateID] : undefined);
                    expect(rate.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
                    expect(rate.attributes?.taxClaimablePercentage).toBe(snapshot?.taxClaimablePercentage);
                    expect(rate.rate).toBe(petrolRate.rate);
                    expect(snapshot?.rate).toBe(petrolRate.rate);
                    expect(rate.attributes?.taxRateExternalID).toBeUndefined();
                }
                expect(updatedPolicy?.customUnits?.[customUnitID]?.rates?.existing).toEqual(existingRate);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.attributes).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expectSettingsUnchanged(updatedPolicy, policy);

                // When the request succeeds
                await mockFetch.resume();
                await waitForBatchedUpdates();

                // Then all copied rates remain without pending actions or duplicate IDs
                updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                expect(getRates(updatedPolicy)).toHaveLength(3);
                expect(getRates(updatedPolicy).every((rate) => !rate.pendingAction)).toBe(true);
                expect(
                    getRates(updatedPolicy)
                        .filter((rate) => rate.customUnitRateID !== existingRate.customUnitRateID)
                        .map((rate) => rate.rate),
                ).toEqual([petrolRate.rate, dieselRate.rate]);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.attributes).toBeUndefined();
                expectSettingsUnchanged(updatedPolicy, policy);
            });

            it.each(['auto-update', 'currency', 'workspace tax', 'distance tax'])('waits for server rates while %s is pending', async (prerequisite) => {
                // Given eligibility that depends on an earlier request which can still fail
                const policy = buildPolicy();
                const customUnit = policy.customUnits?.[customUnitID];
                if (prerequisite === 'auto-update') {
                    policy.pendingFields = {shouldAutoUpdateGovernmentDistanceRates: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
                } else if (prerequisite === 'currency') {
                    policy.pendingFields = {outputCurrency: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
                } else if (prerequisite === 'workspace tax') {
                    policy.pendingFields = {tax: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
                } else if (customUnit) {
                    customUnit.pendingFields = {taxEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE};
                }
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                const apiWriteSpy = jest.spyOn(APIModule, 'write');
                mockFetch.pause();

                // When the other tax setting is enabled before the prerequisite completes
                toggleTax(policy);
                await waitForBatchedUpdates();

                // Then the tax write proceeds without generating IDs that the server might not persist
                expect(apiWriteSpy).toHaveBeenCalledTimes(1);
                expect(requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 1)).optimisticRateIDs).toBeUndefined();
                const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                expect(getRates(updatedPolicy)).toEqual([existingRate]);
                expect(updatedPolicy?.tax?.trackingEnabled).toBe(true);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.taxEnabled).toBe(true);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.attributes).toBeUndefined();
                expectSettingsUnchanged(updatedPolicy, policy);
            });

            it.each([
                {prerequisite: 'auto-update', succeeds: false},
                {prerequisite: 'auto-update', succeeds: true},
                {prerequisite: 'other tax', succeeds: false},
                {prerequisite: 'other tax', succeeds: true},
            ])('handles offline $prerequisite completion (success=$succeeds) before tax success', async ({prerequisite, succeeds}) => {
                // Given two offline writes whose eligibility depends on the first request succeeding
                const policy = buildPolicy();
                const customUnit = policy.customUnits?.[customUnitID];
                if (prerequisite === 'auto-update') {
                    policy.shouldAutoUpdateGovernmentDistanceRates = false;
                } else if (toggle === 'workspace' && customUnit?.attributes) {
                    customUnit.attributes.taxEnabled = false;
                } else {
                    policy.tax = {trackingEnabled: false};
                }
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                let prerequisiteCommand:
                    | typeof WRITE_COMMANDS.SET_WORKSPACE_DISTANCE_AUTO_UPDATE
                    | typeof WRITE_COMMANDS.ENABLE_DISTANCE_REQUEST_TAX
                    | typeof WRITE_COMMANDS.ENABLE_POLICY_TAXES = WRITE_COMMANDS.SET_WORKSPACE_DISTANCE_AUTO_UPDATE;
                if (prerequisite !== 'auto-update') {
                    prerequisiteCommand = toggle === 'workspace' ? WRITE_COMMANDS.ENABLE_DISTANCE_REQUEST_TAX : WRITE_COMMANDS.ENABLE_POLICY_TAXES;
                }
                const taxCommand = toggle === 'workspace' ? WRITE_COMMANDS.ENABLE_POLICY_TAXES : WRITE_COMMANDS.ENABLE_DISTANCE_REQUEST_TAX;
                const serverRate: Rate = {...existingRate, customUnitRateID: 'serverBand', attributes: {governmentRate: petrolRate}};
                mockFetch.mockAPICommand(prerequisiteCommand, () => ({jsonCode: succeeds ? 200 : 400}));
                mockFetch.mockAPICommand(taxCommand, () => ({
                    jsonCode: 200,
                    onyxData: succeeds
                        ? [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, value: {customUnits: {[customUnitID]: {rates: {serverBand: serverRate}}}}}]
                        : [],
                }));
                const offlineSpy = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);

                try {
                    // When the prerequisite and tax change are queued using the latest optimistic policy
                    if (prerequisite === 'auto-update') {
                        setWorkspaceDistanceAutoUpdate(policy, true, referenceRates);
                    } else if (toggle === 'workspace') {
                        Policy.enableDistanceRequestTax(
                            policy,
                            CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitID,
                            {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, taxEnabled: true},
                            customUnit?.attributes,
                            referenceRates,
                        );
                    } else {
                        Policy.enablePolicyTaxes(policy.id, true, false, {policy, governmentMileageRates: referenceRates});
                    }
                    await waitForBatchedUpdates();
                    const pendingPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                    expect(pendingPolicy).toBeDefined();
                    if (!pendingPolicy) {
                        throw new Error('Expected the prerequisite optimistic policy');
                    }
                    toggleTax(pendingPolicy);
                    await waitForBatchedUpdates();

                    // Then both writes remain queued, but the later tax write does not create fuel bands
                    const requests = await getOnyxValue(ONYXKEYS.PERSISTED_REQUESTS);
                    expect(requests?.map((request) => request.command)).toEqual([prerequisiteCommand, taxCommand]);
                    expect(requests?.at(-1)?.data?.optimisticRateIDs).toBeUndefined();
                    expect(getRates(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`)).some((rate) => rate.attributes?.governmentRate?.taxClaimablePercentage)).toBe(false);
                } finally {
                    offlineSpy.mockRestore();
                }

                // When the prerequisite completes and the tax request succeeds on reconnect
                SequentialQueue.flush();
                await waitForBatchedUpdates();

                // Then only server-confirmed fuel bands remain, even when the prerequisite rolls back
                const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                const fuelBands = getRates(updatedPolicy).filter((rate) => rate.attributes?.governmentRate?.taxClaimablePercentage);
                expect(fuelBands).toEqual(succeeds ? [serverRate] : []);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.rates?.existing).toEqual(existingRate);
                expect(!!updatedPolicy?.shouldAutoUpdateGovernmentDistanceRates).toBe(prerequisite === 'auto-update' ? succeeds : true);
                expect(updatedPolicy?.tax?.trackingEnabled).toBe(toggle === 'workspace' || prerequisite === 'auto-update' || succeeds);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.taxEnabled).toBe(toggle === 'distance' || prerequisite === 'auto-update' || succeeds);
                expect(toggle === 'workspace' ? updatedPolicy?.pendingFields?.tax : updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.taxEnabled).toBeUndefined();
            });

            it('deletes new bands and restores km on failure without touching auto-update feedback', async () => {
                // Given a workspace about to become eligible with no auto-update error
                const policy = buildPolicy();
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                mockFetch.pause();
                mockFetch.fail();

                // When the tax toggle adds bands optimistically and then fails
                toggleTax(policy);
                await waitForBatchedUpdates();
                const optimisticPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                expect(getRates(optimisticPolicy)).toHaveLength(3);
                expect(optimisticPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES);
                expect(optimisticPolicy?.customUnits?.[customUnitID]?.pendingFields?.attributes).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                await mockFetch.resume();
                await waitForBatchedUpdates();

                // Then no empty rate objects or errors on the auto-update toggle remain
                const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                expect(getRates(updatedPolicy)).toEqual([existingRate]);
                expect(updatedPolicy?.tax?.trackingEnabled).toBe(policy.tax?.trackingEnabled);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes).toEqual(policy.customUnits?.[customUnitID]?.attributes);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS);
                expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.attributes).toBeUndefined();
                expectSettingsUnchanged(updatedPolicy, policy);
            });

            it.each([
                'auto-update off',
                'non-GBP',
                'other tax off',
                'already eligible',
                'disabling',
                'no references',
                'empty references',
                'wrong currency',
                'wrong country',
                'missing custom unit',
            ])('does not copy rates for %s', async (scenario) => {
                // Given a toggle that cannot make the workspace newly eligible with matching cached GB references
                const policy = buildPolicy();
                let rates: GovernmentMileageRate[] | undefined = referenceRates;
                if (scenario === 'auto-update off') {
                    policy.shouldAutoUpdateGovernmentDistanceRates = false;
                } else if (scenario === 'non-GBP') {
                    policy.outputCurrency = CONST.CURRENCY.USD;
                } else if (scenario === 'other tax off') {
                    if (toggle === 'workspace') {
                        delete policy.customUnits?.[customUnitID]?.attributes?.taxEnabled;
                    } else {
                        policy.tax = {trackingEnabled: false};
                    }
                } else if (scenario === 'already eligible' || scenario === 'disabling') {
                    policy.tax = {trackingEnabled: true};
                    const customUnit = policy.customUnits?.[customUnitID];
                    if (customUnit) {
                        customUnit.attributes = {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, taxEnabled: true};
                    }
                } else if (scenario === 'no references') {
                    rates = undefined;
                } else if (scenario === 'empty references') {
                    rates = [];
                } else if (scenario === 'wrong currency') {
                    rates = [{...petrolRate, currency: CONST.CURRENCY.USD}];
                } else if (scenario === 'wrong country') {
                    rates = [{...petrolRate, sourceRateID: 'US_2026-01-01'}];
                } else if (scenario === 'missing custom unit') {
                    policy.customUnits = {};
                }
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                const apiWriteSpy = jest.spyOn(APIModule, 'write');
                mockFetch.pause();

                // When the tax setting is toggled
                if (toggle === 'workspace') {
                    Policy.enablePolicyTaxes(policy.id, scenario !== 'disabling', false, {policy, governmentMileageRates: rates});
                } else {
                    const attributes = policy.customUnits?.[customUnitID]?.attributes;
                    Policy.enableDistanceRequestTax(
                        policy,
                        CONST.CUSTOM_UNITS.NAME_DISTANCE,
                        customUnitID,
                        {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS, ...attributes, taxEnabled: scenario !== 'disabling'},
                        attributes,
                        rates,
                    );
                }
                await waitForBatchedUpdates();

                // Then the request omits optimistic IDs and does not add government rates
                const params = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 1));
                expect(params.optimisticRateIDs).toBeUndefined();
                const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                expect(getRates(updatedPolicy)).toEqual(scenario === 'missing custom unit' ? [] : [existingRate]);
                if (policy.customUnits?.[customUnitID]) {
                    expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.unit).toBe(policy.customUnits[customUnitID]?.attributes?.unit);
                }
                expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.attributes).toBeUndefined();
                expectSettingsUnchanged(updatedPolicy, policy);
            });

            it('preserves existing source IDs and omits the map when all bands are already copied', async () => {
                // Given a policy already holding one fuel band
                const policy = buildPolicy();
                const copiedRate: Rate = {...existingRate, attributes: {governmentRate: {...petrolRate}}};
                const customUnit = policy.customUnits?.[customUnitID];
                if (customUnit) {
                    customUnit.rates = {existing: copiedRate};
                }
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                const apiWriteSpy = jest.spyOn(APIModule, 'write');
                mockFetch.pause();

                // When enabling tax with only the existing band in the reference list
                toggleTax(policy, [standardRate, petrolRate]);
                await waitForBatchedUpdates();

                // Then the existing rate is untouched and no replacement ID is sent
                const params = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 1));
                expect(params.optimisticRateIDs).toBeUndefined();
                expect(getRates(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`))).toEqual([copiedRate]);
            });
        });
    }

    describe('enablePolicyTaxes', () => {
        testGovernmentRatesOnTaxEnable('workspace');
        it('should retain opposite offline toggles and their completion data', async () => {
            // Given a workspace with taxes disabled and requests queued offline
            const policyID = '1';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, tax: {trackingEnabled: false}});
            const offlineSpy = jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(true);
            await waitForBatchedUpdates();

            try {
                // When taxes are enabled and disabled before reconnecting
                Policy.enablePolicyTaxes(policyID, true, false, {});
                await waitForBatchedUpdates();
                Policy.enablePolicyTaxes(policyID, false, false, {});
                await waitForBatchedUpdates();

                // Then both requests retain their success and failure data instead of cancelling each other
                const requests = (await getOnyxValue(ONYXKEYS.PERSISTED_REQUESTS))?.filter((request) => request.command === WRITE_COMMANDS.ENABLE_POLICY_TAXES);
                expect(requests).toHaveLength(2);
                for (const request of requests ?? []) {
                    expect(request.successData?.length).toBeGreaterThan(0);
                    expect(request.failureData?.length).toBeGreaterThan(0);
                }
            } finally {
                offlineSpy.mockRestore();
            }

            // When the connection returns, completion clears the optimistic default tax rates' pending state
            SequentialQueue.flush();
            await waitForBatchedUpdates();

            // Then the final disabled state is preserved with no stranded pending fields
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.tax?.trackingEnabled).toBe(false);
            expect(updatedPolicy?.pendingFields?.tax).toBeUndefined();
            for (const tax of Object.values(updatedPolicy?.taxRates?.taxes ?? {})) {
                expect(tax.pendingAction).toBeUndefined();
            }
        });

        it('should enable policy taxes optimistically and succeed', async () => {
            // Given a policy with taxes disabled
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                tax: {
                    trackingEnabled: false,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the user enables taxes before the server can supply the default rates
            mockFetch.pause();
            try {
                Policy.enablePolicyTaxes(policyID, true, false, {});
                await waitForBatchedUpdates();

                // Then the default rates are available immediately and marked as pending until the request succeeds
                const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
                expect(updatedPolicy?.tax?.trackingEnabled).toBe(true);
                expect(updatedPolicy?.pendingFields?.tax).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                for (const [taxID, rate] of Object.entries(CONST.DEFAULT_TAX.taxes)) {
                    expect(updatedPolicy?.taxRates?.taxes[taxID]).toEqual({...rate, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
                }
            } finally {
                await mockFetch.resume();
            }

            // Then the rates remain usable after confirmation, with their pending actions cleared
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.tax).toBeUndefined();
            expect(updatedPolicy?.taxRates?.taxes).toEqual(CONST.DEFAULT_TAX.taxes);
        });

        it('should revert policy taxes when fail', async () => {
            // Given a policy with taxes disabled and an empty tax rate record
            const policyID = '1';
            const fakePolicy = createMock<PolicyType>({
                id: policyID,
                tax: {
                    trackingEnabled: false,
                },
                taxRates: {},
            });
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When enablePolicyTaxes is called and fails
            mockFetch.fail();
            Policy.enablePolicyTaxes(policyID, true, false, {policy: fakePolicy});
            await waitForBatchedUpdates();

            // Then the policy tax tracking should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.tax?.trackingEnabled).toBe(false);
            expect(updatedPolicy?.pendingFields?.tax).toBeUndefined();
            expect(updatedPolicy?.taxRates).toBeUndefined();
        });

        it('preserves custom tax rates when enabling tax tracking again', async () => {
            // Given a workspace kept its custom rate after disabling tax tracking
            const customTaxID = 'id_CUSTOM_TAX';
            const taxRates = {
                name: 'Custom tax',
                defaultExternalID: customTaxID,
                defaultValue: '12%',
                foreignTaxDefault: customTaxID,
                taxes: {[customTaxID]: {name: 'Custom tax', value: '12%'}},
            };
            const policy = {...createRandomPolicy(1), tax: {trackingEnabled: false}, taxRates};
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
            await Onyx.set(policyKey, policy);
            await waitForBatchedUpdates();

            // When tax tracking is enabled before the server responds
            mockFetch.pause();
            try {
                Policy.enablePolicyTaxes(policy.id, true, false, {policy});
                await waitForBatchedUpdates();

                // Then the workspace can keep using its own rates while the request is pending
                const updatedPolicy = await getOnyxValue(policyKey);
                expect(updatedPolicy?.tax?.trackingEnabled).toBe(true);
                expect(updatedPolicy?.taxRates).toEqual(taxRates);
            } finally {
                await mockFetch.resume();
            }

            // Then confirmation also leaves the custom rates in place
            expect((await getOnyxValue(policyKey))?.taxRates).toEqual(taxRates);
        });
    });
    describe('enablePolicyWorkflows', () => {
        it('should enable policy workflows optimistically and succeed', async () => {
            // Given a policy with workflows disabled
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                areWorkflowsEnabled: false,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When enablePolicyWorkflows is called to enable workflows
            mockFetch.pause();
            Policy.enablePolicyWorkflows(policyID, true, undefined, undefined, undefined, undefined);
            await waitForBatchedUpdates();

            // Then workflows should be enabled optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.areWorkflowsEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.areWorkflowsEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // And the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.areWorkflowsEnabled).toBeUndefined();
        });

        it('should revert policy workflows when fail', async () => {
            // Given a policy with workflows enabled
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                areWorkflowsEnabled: true,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                autoReporting: true,
                harvesting: {enabled: true, jobID: 123},
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When enablePolicyWorkflows is called to disable workflows and fails
            mockFetch.fail();
            Policy.enablePolicyWorkflows(policyID, false, fakePolicy.approvalMode, fakePolicy.autoReporting, fakePolicy.harvesting, fakePolicy.reimbursementChoice);
            await waitForBatchedUpdates();

            // Then workflows should be reverted to enabled and other fields restored
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.areWorkflowsEnabled).toBe(true);
            expect(updatedPolicy?.approvalMode).toBe(CONST.POLICY.APPROVAL_MODE.ADVANCED);
            expect(updatedPolicy?.autoReporting).toBe(true);
            expect(updatedPolicy?.harvesting?.enabled).toBe(true);
            expect(updatedPolicy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES);
            expect(updatedPolicy?.pendingFields?.areWorkflowsEnabled).toBeUndefined();
        });

        it('should evict bill snapshots that are not shown when disabling workflows with approvals enabled', async () => {
            // Given a policy with workflows and Approvals enabled and cached bill and expense snapshots
            const policyID = '1';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}301`, {search: {hash: 301, type: CONST.SEARCH.DATA_TYPES.BILL}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}302`, {search: {hash: 302, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
            await waitForBatchedUpdates();

            // When the policy admin disables workflows on the policy
            Policy.enablePolicyWorkflows(policyID, false, CONST.POLICY.APPROVAL_MODE.BASIC, false, {enabled: false}, CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO);
            await waitForBatchedUpdates();

            // Then the cached bill snapshot is cleared while the expense snapshot stays cached
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}301`)).toBeUndefined();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}302`)).toBeDefined();
        });
    });
    describe('dismissUKFuelRateTaxError', () => {
        it.each([false, true])('clears a dismissal failure locally before allowing retry, with warning already dismissed: %s', async (isDismissed) => {
            // Given a failed dismissal plus unrelated workspace and rate-save errors
            const policy = createUKFuelRateTaxPolicy();
            const unit = policy.customUnits?.distance;
            if (!unit?.attributes) {
                throw new Error('Expected distance unit attributes');
            }
            unit.attributes.isUKFuelRateTaxErrorDismissed = isDismissed;
            unit.errorFields = {isUKFuelRateTaxErrorDismissed: {dismissalFailure: 'Dismissal failed'}, taxEnabled: {taxSettingFailure: 'Tax setting failed'}};
            unit.rates.fuel.errorFields = {taxRateExternalID: {rateSaveFailure: 'Rate-save failed'}};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await waitForBatchedUpdates();
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            try {
                // When the admin closes the error row
                Policy.dismissUKFuelRateTaxError(policy.id, unit);
                await waitForBatchedUpdates();
                const updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
                const updatedUnit = updated?.customUnits?.distance;

                // Then only the request error clears, without another API call or changes to the warning/save errors
                expect(apiWriteSpy).not.toHaveBeenCalled();
                expect(updatedUnit?.errorFields?.isUKFuelRateTaxErrorDismissed).toBeUndefined();
                expect(updatedUnit?.attributes?.isUKFuelRateTaxErrorDismissed).toBe(isDismissed);
                expect(shouldShowUKFuelRateTaxError(updated)).toBe(!isDismissed);
                expect(updatedUnit?.errorFields?.taxEnabled).toEqual({taxSettingFailure: 'Tax setting failed'});
                expect(updatedUnit?.rates.fuel.errorFields?.taxRateExternalID).toEqual({rateSaveFailure: 'Rate-save failed'});

                // When the warning is closed again after clearing the failure
                if (!updatedUnit) {
                    throw new Error('Expected updated distance unit');
                }
                Policy.dismissUKFuelRateTaxError(policy.id, updatedUnit);

                // Then a retry can reach the API normally
                expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DISMISS_UK_FUEL_RATE_TAX_ERROR, expect.anything(), expect.anything());
            } finally {
                apiWriteSpy.mockRestore();
            }
        });

        it.each([false, true])('hides the warning optimistically and handles failure: %s', async (shouldFail) => {
            // Given a workspace with an invalid UK fuel VAT mapping
            const policy = createUKFuelRateTaxPolicy();
            const unit = policy.customUnits?.distance;
            if (!unit) {
                throw new Error('Expected distance unit');
            }
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await waitForBatchedUpdates();
            mockFetch.pause();
            if (shouldFail) {
                mockFetch.fail();
            }
            // When the admin dismisses the warning
            Policy.dismissUKFuelRateTaxError(policy.id, unit);
            await waitForBatchedUpdates();
            let updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            // Then the warning disappears immediately, with the unit's other attributes preserved
            expect(shouldShowUKFuelRateTaxError(updated)).toBe(false);
            expect(updated?.customUnits?.distance.attributes?.isUKFuelRateTaxErrorDismissed).toBe(true);
            expect(updated?.customUnits?.distance.attributes?.taxEnabled).toBe(true);
            expect(updated?.customUnits?.distance.pendingFields?.isUKFuelRateTaxErrorDismissed).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            await mockFetch.resume();
            updated = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(shouldShowUKFuelRateTaxError(updated)).toBe(shouldFail);
            expect(updated?.customUnits?.distance.pendingFields?.isUKFuelRateTaxErrorDismissed).toBeUndefined();
            expect(!!updated?.customUnits?.distance.errorFields?.isUKFuelRateTaxErrorDismissed).toBe(shouldFail);
        });
    });

    describe('enableDistanceRequestTax', () => {
        testGovernmentRatesOnTaxEnable('distance');
        it('should enable distance request tax optimistically and succeed', async () => {
            // Given a policy with a custom unit and tax disabled
            const policyID = '1';
            const customUnitID = 'unit_1';
            const customUnitName = 'Distance';
            const initialAttributes = {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: false};
            const fakePolicy = {
                id: policyID,
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: customUnitName,
                        attributes: initialAttributes,
                        rates: {},
                    },
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When enableDistanceRequestTax is called to enable tax
            mockFetch.pause();
            const newAttributes = {...initialAttributes, taxEnabled: true};
            Policy.enableDistanceRequestTax({...createRandomPolicy(1), ...fakePolicy}, customUnitName, customUnitID, newAttributes, initialAttributes, undefined);
            await waitForBatchedUpdates();

            // Then taxEnabled should be true optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.taxEnabled).toBe(true);
            expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.taxEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // And the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.customUnits?.[customUnitID]?.pendingFields?.taxEnabled).toBeUndefined();
        });

        it('should revert distance request tax when fail', async () => {
            // Given a policy with a custom unit and tax enabled
            const policyID = '1';
            const customUnitID = 'unit_1';
            const customUnitName = 'Distance';
            const initialAttributes = {unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES, taxEnabled: true};
            const fakePolicy = {
                id: policyID,
                customUnits: {
                    [customUnitID]: {
                        customUnitID,
                        name: customUnitName,
                        attributes: initialAttributes,
                        rates: {},
                    },
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When enableDistanceRequestTax is called to disable tax and fails
            mockFetch.fail();
            const newAttributes = {...initialAttributes, taxEnabled: false};
            Policy.enableDistanceRequestTax({...createRandomPolicy(1), ...fakePolicy}, customUnitName, customUnitID, newAttributes, initialAttributes, undefined);
            await waitForBatchedUpdates();

            // Then taxEnabled should be reverted to true
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.customUnits?.[customUnitID]?.attributes?.taxEnabled).toBe(true);
        });
    });

    describe('updateInvoiceCompanyName', () => {
        it('should update invoice company name optimistically and succeed', async () => {
            // Given a policy with an invoice company name
            const policyID = '1';
            const initialCompanyName = 'Initial Corp';
            const fakePolicy = {
                id: policyID,
                invoice: {
                    companyName: initialCompanyName,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When updateInvoiceCompanyName is called
            mockFetch.pause();
            const newCompanyName = 'New Corp';
            Policy.updateInvoiceCompanyName(policyID, newCompanyName, initialCompanyName);
            await waitForBatchedUpdates();

            // Then companyName should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.invoice?.companyName).toBe(newCompanyName);
            expect(updatedPolicy?.invoice?.pendingFields?.companyName).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // And the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.invoice?.pendingFields?.companyName).toBeUndefined();
        });

        it('should revert invoice company name when fail', async () => {
            // Given a policy with an invoice company name
            const policyID = '1';
            const initialCompanyName = 'Initial Corp';
            const fakePolicy = {
                id: policyID,
                invoice: {
                    companyName: initialCompanyName,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When updateInvoiceCompanyName is called and fails
            mockFetch.fail();
            const newCompanyName = 'New Corp';
            Policy.updateInvoiceCompanyName(policyID, newCompanyName, initialCompanyName);
            await waitForBatchedUpdates();

            // Then companyName should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.invoice?.companyName).toBe(initialCompanyName);
            expect(updatedPolicy?.invoice?.pendingFields?.companyName).toBeUndefined();
        });
    });

    describe('updateInvoiceCompanyWebsite', () => {
        it('should update invoice company website optimistically and succeed', async () => {
            // Given a policy with an invoice company website
            const policyID = '1';
            const initialWebsite = 'https://initial.com';
            const fakePolicy = {
                id: policyID,
                invoice: {
                    companyWebsite: initialWebsite,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When updateInvoiceCompanyWebsite is called
            mockFetch.pause();
            const newWebsite = 'https://new.com';
            Policy.updateInvoiceCompanyWebsite(policyID, newWebsite, initialWebsite);
            await waitForBatchedUpdates();

            // Then companyWebsite should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.invoice?.companyWebsite).toBe(newWebsite);
            expect(updatedPolicy?.invoice?.pendingFields?.companyWebsite).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // And the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.invoice?.pendingFields?.companyWebsite).toBeUndefined();
        });

        it('should revert invoice company website when fail', async () => {
            // Given a policy with an invoice company website
            const policyID = '1';
            const initialWebsite = 'https://initial.com';
            const fakePolicy = {
                id: policyID,
                invoice: {
                    companyWebsite: initialWebsite,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When updateInvoiceCompanyWebsite is called and fails
            mockFetch.fail();
            const newWebsite = 'https://new.com';
            Policy.updateInvoiceCompanyWebsite(policyID, newWebsite, initialWebsite);
            await waitForBatchedUpdates();

            // Then companyWebsite should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.invoice?.companyWebsite).toBe(initialWebsite);
            expect(updatedPolicy?.invoice?.pendingFields?.companyWebsite).toBeUndefined();
        });
    });

    describe('setWorkspaceAutoReportingFrequency', () => {
        it('should update auto reporting frequency optimistically and succeed', async () => {
            // Given a workspace with immediate reporting frequency
            const policy = {
                ...createRandomPolicy(0),
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                harvesting: {enabled: true},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting auto reporting frequency to monthly
            Policy.setWorkspaceAutoReportingFrequency(policy.id, CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY, policy);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY);
            expect(updatedPolicy?.pendingFields?.autoReportingFrequency).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.autoReportingFrequency).toBeUndefined();
        });

        it('should revert auto reporting frequency when fail', async () => {
            // Given a workspace with immediate reporting frequency
            const policy = {
                ...createRandomPolicy(0),
                autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
                harvesting: {enabled: true},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting auto reporting frequency to monthly but fail
            mockFetch.fail();
            Policy.setWorkspaceAutoReportingFrequency(policy.id, CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY, policy);
            await waitForBatchedUpdates();

            // Then the frequency should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
            expect(updatedPolicy?.pendingFields?.autoReportingFrequency).toBeUndefined();
            expect(updatedPolicy?.errorFields?.autoReportingFrequency).toBeTruthy();
        });
    });

    describe('setWorkspaceAutoReportingOffset', () => {
        it('should update auto reporting monthly offset optimistically and succeed', async () => {
            // Given a workspace with offset 1
            const policy = {
                ...createRandomPolicy(0),
                autoReportingOffset: 1,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting auto reporting offset to 2
            Policy.setWorkspaceAutoReportingOffset(policy.id, 2, policy.autoReportingOffset);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReportingOffset).toBe(2);
            expect(updatedPolicy?.pendingFields?.autoReportingOffset).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.autoReportingOffset).toBeUndefined();
        });

        it('should revert auto reporting monthly offset when fail', async () => {
            // Given a workspace with offset 1
            const policy = {
                ...createRandomPolicy(0),
                autoReportingOffset: 1,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting auto reporting offset to 2 but fail
            mockFetch.fail();
            Policy.setWorkspaceAutoReportingOffset(policy.id, 2, policy.autoReportingOffset);
            await waitForBatchedUpdates();

            // Then the offset should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReportingOffset).toBe(1);
            expect(updatedPolicy?.pendingFields?.autoReportingOffset).toBeUndefined();
            expect(updatedPolicy?.errorFields?.autoReportingOffset).toBeTruthy();
        });

        it('should update both twice a month dates and succeed', async () => {
            // Given a twice a month workspace on the 1st and the last day
            const policy = {
                ...createRandomPolicy(0),
                autoReportingOffset: 1,
                autoReportingOffsetSecondSemiMonthly: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting the dates to the 5th and 20th
            Policy.setWorkspaceAutoReportingOffset(policy.id, 5, policy.autoReportingOffset, {}, 20, policy.autoReportingOffsetSecondSemiMonthly);

            // Then both dates should be set optimistically and sent to the API
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReportingOffset).toBe(5);
            expect(updatedPolicy?.autoReportingOffsetSecondSemiMonthly).toBe(20);
            expect(updatedPolicy?.pendingFields?.autoReportingOffsetSecondSemiMonthly).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_WORKSPACE_AUTO_REPORTING_MONTHLY_OFFSET, 0, {
                policyID: policy.id,
                value: JSON.stringify({autoReportingOffset: 5, autoReportingOffsetSecondSemiMonthly: 20}),
            });

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields for both dates should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.autoReportingOffset).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.autoReportingOffsetSecondSemiMonthly).toBeUndefined();
        });

        it('should revert both twice a month dates when fail', async () => {
            // Given a twice a month workspace on the 1st and the last day
            const policy = {
                ...createRandomPolicy(0),
                autoReportingOffset: 1,
                autoReportingOffsetSecondSemiMonthly: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting the dates to the 5th and 20th but fail
            mockFetch.fail();
            Policy.setWorkspaceAutoReportingOffset(policy.id, 5, policy.autoReportingOffset, {}, 20, policy.autoReportingOffsetSecondSemiMonthly);
            await waitForBatchedUpdates();

            // Then both dates should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReportingOffset).toBe(1);
            expect(updatedPolicy?.autoReportingOffsetSecondSemiMonthly).toBe(CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH);
            expect(updatedPolicy?.pendingFields?.autoReportingOffsetSecondSemiMonthly).toBeUndefined();
            expect(updatedPolicy?.errorFields?.autoReportingOffset).toBeTruthy();
        });
    });

    describe('setWorkspaceTimezone', () => {
        it('should update workspace timezone optimistically and succeed', async () => {
            // Given a workspace on Pacific time
            const policy = {
                ...createRandomPolicy(0),
                timeZone: 'America/Los_Angeles',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting the timezone to London
            Policy.setWorkspaceTimezone(policy.id, 'Europe/London', policy.timeZone);

            // Then the timezone should be set optimistically and sent to the API
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.timeZone).toBe('Europe/London');
            expect(updatedPolicy?.pendingFields?.timeZone).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_POLICY_TIMEZONE, 0, {
                policyID: policy.id,
                policyTimezone: 'Europe/London',
            });

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.timeZone).toBeUndefined();
        });

        it('should revert workspace timezone when fail', async () => {
            // Given a workspace on Pacific time
            const policy = {
                ...createRandomPolicy(0),
                timeZone: 'America/Los_Angeles',
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting the timezone to London but fail
            mockFetch.fail();
            Policy.setWorkspaceTimezone(policy.id, 'Europe/London', policy.timeZone);
            await waitForBatchedUpdates();

            // Then the timezone should be reverted with an error
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.timeZone).toBe('America/Los_Angeles');
            expect(updatedPolicy?.pendingFields?.timeZone).toBeUndefined();
            expect(updatedPolicy?.errorFields?.timeZone).toBeTruthy();
        });
    });

    describe('setWorkspacePayer', () => {
        it('should update workspace payer optimistically and succeed', async () => {
            // Given a workspace with a payer
            const policy = {
                ...createRandomPolicy(0),
                reimburser: 'old@test.com',
                achAccount: {reimburser: 'old@test.com'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting workspace payer to new@test.com
            Policy.setWorkspacePayer(policy.id, 'new@test.com', policy.reimburser);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.reimburser).toBe('new@test.com');
            expect(updatedPolicy?.achAccount?.reimburser).toBe('new@test.com');
            expect(updatedPolicy?.pendingFields?.reimburser).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.reimburser).toBeUndefined();
        });

        it('should revert workspace payer when fail', async () => {
            // Given a workspace with a payer
            const policy = {
                ...createRandomPolicy(0),
                reimburser: 'old@test.com',
                achAccount: {reimburser: 'old@test.com'},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting workspace payer to new@test.com but fail
            mockFetch.fail();
            Policy.setWorkspacePayer(policy.id, 'new@test.com', policy.reimburser);
            await waitForBatchedUpdates();

            // Then the payer should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.reimburser).toBe('old@test.com');
            expect(updatedPolicy?.achAccount?.reimburser).toBe('old@test.com');
            expect(updatedPolicy?.pendingFields?.reimburser).toBeUndefined();
            expect(updatedPolicy?.errorFields?.reimburser).toBeTruthy();
        });

        it('should update workspace payer in manual reimbursement mode', async () => {
            // Given a workspace in manual reimbursement mode with no designated payer
            const policy = {
                ...createRandomPolicy(0),
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburser: '',
                achAccount: {reimburser: ''},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting a designated payer in manual mode
            Policy.setWorkspacePayer(policy.id, 'payer@manual.com', policy.reimburser);

            // Then optimistic data should set the reimburser
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.reimburser).toBe('payer@manual.com');
            expect(updatedPolicy?.achAccount?.reimburser).toBe('payer@manual.com');
            expect(updatedPolicy?.reimbursementChoice).toBe(CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL);
            expect(updatedPolicy?.pendingFields?.reimburser).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared and reimburser preserved
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.achAccount?.reimburser).toBe('payer@manual.com');
            expect(updatedPolicy?.pendingFields?.reimburser).toBeUndefined();
        });
    });

    describe('isPolicyPayer', () => {
        it('returns true only for workspace owner when manual reimbursement has no achAccount reimburser', () => {
            const policy = {
                ...createRandomPolicy(0),
                role: CONST.POLICY.ROLE.ADMIN,
                owner: 'owner@test.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
            };

            expect(isPolicyPayer(policy, 'owner@test.com')).toBe(true);
            expect(isPolicyPayer(policy, 'other-admin@test.com')).toBe(false);
        });

        it('returns true for payments admin designated as payer via policy.reimburser without achAccount', () => {
            const paymentsAdminEmail = 'payments-admin@test.com';
            const policy = {
                ...createRandomPolicy(0),
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                owner: 'owner@test.com',
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                reimburser: paymentsAdminEmail,
                employeeList: {
                    [paymentsAdminEmail]: {
                        role: CONST.POLICY.ROLE.PAYMENTS_ADMIN,
                    },
                },
            };

            expect(isPolicyPayer(policy, paymentsAdminEmail)).toBe(true);
            expect(isPolicyPayer(policy, 'owner@test.com')).toBe(false);
        });
    });

    describe('setPolicyPreventSelfApproval', () => {
        it('should update prevent self approval optimistically and succeed', async () => {
            // Given a workspace with prevent self approval disabled
            const policy = {
                ...createRandomPolicy(0),
                preventSelfApproval: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When enabling prevent self approval
            Policy.setPolicyPreventSelfApproval(policy.id, true, policy.preventSelfApproval);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.preventSelfApproval).toBe(true);
            expect(updatedPolicy?.pendingFields?.preventSelfApproval).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.preventSelfApproval).toBeUndefined();
        });

        it('should revert prevent self approval when fail', async () => {
            // Given a workspace with prevent self approval disabled
            const policy = {
                ...createRandomPolicy(0),
                preventSelfApproval: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When enabling prevent self approval but fail
            mockFetch.fail();
            Policy.setPolicyPreventSelfApproval(policy.id, true, policy.preventSelfApproval);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.preventSelfApproval).toBe(false);
            expect(updatedPolicy?.pendingFields?.preventSelfApproval).toBeUndefined();
            expect(updatedPolicy?.errorFields?.preventSelfApproval).toBeTruthy();
        });

        it('should evict bill snapshots that are not shown when preventSelfApproval changes', async () => {
            // Given a policy with preventSelfApproval disabled and cached bill and expense snapshots
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}501`, {search: {hash: 501, type: CONST.SEARCH.DATA_TYPES.BILL}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}502`, {search: {hash: 502, type: CONST.SEARCH.DATA_TYPES.EXPENSE}});
            const policy = {
                ...createRandomPolicy(0),
                preventSelfApproval: false,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            await waitForBatchedUpdates();

            // When the policy admin enables preventSelfApproval on the policy
            Policy.setPolicyPreventSelfApproval(policy.id, true, policy.preventSelfApproval);
            await waitForBatchedUpdates();

            // Then the cached bill snapshot is cleared while the expense snapshot stays cached
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}501`)).toBeUndefined();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.SNAPSHOT}502`)).toBeDefined();
        });
    });

    describe('setPolicyPreventPayoutNonReimbursableReports', () => {
        it('should update preventPayoutNonReimbursableReports optimistically and succeed', async () => {
            // Given a workspace with preventPayoutNonReimbursableReports disabled
            const policy = {
                ...createRandomPolicy(0),
                preventPayoutNonReimbursableReports: undefined,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When enabling preventPayoutNonReimbursableReports
            Policy.setPolicyPreventPayoutNonReimbursableReports(policy.id, true, policy.preventPayoutNonReimbursableReports);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.preventPayoutNonReimbursableReports).toBe(true);
            expect(updatedPolicy?.pendingFields?.preventPayoutNonReimbursableReports).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.preventPayoutNonReimbursableReports).toBeUndefined();
        });

        it('should revert preventPayoutNonReimbursableReports when fail', async () => {
            // Given a workspace with preventPayoutNonReimbursableReports disabled
            const policy = {
                ...createRandomPolicy(0),
                preventPayoutNonReimbursableReports: undefined,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When enabling preventPayoutNonReimbursableReports but fail
            mockFetch.fail();
            Policy.setPolicyPreventPayoutNonReimbursableReports(policy.id, true, policy.preventPayoutNonReimbursableReports);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.preventPayoutNonReimbursableReports).toBeUndefined();
            expect(updatedPolicy?.pendingFields?.preventPayoutNonReimbursableReports).toBeUndefined();
            expect(updatedPolicy?.errorFields?.preventPayoutNonReimbursableReports).toBeTruthy();
        });
    });

    describe('setPolicyAutomaticApprovalLimit', () => {
        it('should update automatic approval limit optimistically and succeed', async () => {
            // Given a workspace with auto approval limit 100
            const policy = {
                ...createRandomPolicy(0),
                autoApproval: {limit: 10000},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting automatic approval limit to 200
            Policy.setPolicyAutomaticApprovalLimit(policy.id, '200', policy.autoApproval.limit);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoApproval?.limit).toBe(20000);
            expect(updatedPolicy?.autoApproval?.pendingFields?.limit).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoApproval?.pendingFields?.limit).toBeUndefined();
        });

        it('should revert automatic approval limit when fail', async () => {
            // Given a workspace with auto approval limit 100
            const policy = {
                ...createRandomPolicy(0),
                autoApproval: {limit: 10000},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting automatic approval limit to 200 but fail
            mockFetch.fail();
            Policy.setPolicyAutomaticApprovalLimit(policy.id, '200', policy.autoApproval.limit);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoApproval?.limit).toBe(10000);
            expect(updatedPolicy?.autoApproval?.pendingFields?.limit).toBeUndefined();
            expect(updatedPolicy?.errorFields?.autoApproval).toBeTruthy();
        });
    });

    describe('setPolicyAutomaticApprovalRate', () => {
        it('should update automatic approval rate optimistically and succeed', async () => {
            // Given a workspace with auto approval audit rate 0.5
            const policy = {
                ...createRandomPolicy(0),
                autoApproval: {auditRate: 0.5},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting automatic approval rate to 80%
            Policy.setPolicyAutomaticApprovalRate(policy.id, '80', policy.autoApproval.auditRate);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoApproval?.auditRate).toBe(0.8);
            expect(updatedPolicy?.autoApproval?.pendingFields?.auditRate).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoApproval?.pendingFields?.auditRate).toBeUndefined();
        });

        it('should revert automatic approval rate when fail', async () => {
            // Given a workspace with auto approval audit rate 0.5
            const policy = {
                ...createRandomPolicy(0),
                autoApproval: {auditRate: 0.5},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting automatic approval rate to 80% but fail
            mockFetch.fail();
            Policy.setPolicyAutomaticApprovalRate(policy.id, '80', policy.autoApproval.auditRate);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoApproval?.auditRate).toBe(0.5);
            expect(updatedPolicy?.autoApproval?.pendingFields?.auditRate).toBeUndefined();
            expect(updatedPolicy?.errorFields?.autoApproval).toBeTruthy();
        });
    });

    describe('enableAutoApprovalOptions', () => {
        it('should enable auto approval options optimistically and succeed', async () => {
            // Given a workspace with auto approval options disabled
            const policy = {
                ...createRandomPolicy(0),
                shouldShowAutoApprovalOptions: false,
                autoApproval: {limit: 0, auditRate: 0},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When enabling auto approval options
            Policy.enableAutoApprovalOptions(policy.id, true, policy.shouldShowAutoApprovalOptions, policy.autoApproval.limit, policy.autoApproval.auditRate);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.shouldShowAutoApprovalOptions).toBe(true);
            expect(updatedPolicy?.autoApproval?.limit).toBe(CONST.POLICY.AUTO_APPROVE_REPORTS_UNDER_SUGGESTED_CENTS);
            expect(updatedPolicy?.autoApproval?.auditRate).toBe(CONST.POLICY.RANDOM_AUDIT_SUGGESTED_PERCENTAGE);
            expect(updatedPolicy?.pendingFields?.shouldShowAutoApprovalOptions).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.shouldShowAutoApprovalOptions).toBeUndefined();
        });

        it('should revert auto approval options when fail', async () => {
            // Given a workspace with auto approval options disabled
            const policy = {
                ...createRandomPolicy(0),
                shouldShowAutoApprovalOptions: false,
                autoApproval: {limit: 0, auditRate: 0},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When enabling auto approval options but fail
            mockFetch.fail();
            Policy.enableAutoApprovalOptions(policy.id, true, policy.shouldShowAutoApprovalOptions, policy.autoApproval.limit, policy.autoApproval.auditRate);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.shouldShowAutoApprovalOptions).toBe(false);
            expect(updatedPolicy?.autoApproval?.limit).toBe(0);
            expect(updatedPolicy?.autoApproval?.auditRate).toBe(0);
            expect(updatedPolicy?.pendingFields?.shouldShowAutoApprovalOptions).toBeUndefined();
        });
    });

    describe('setPolicyAutoReimbursementLimit', () => {
        it('should update auto reimbursement limit optimistically and succeed', async () => {
            // Given a workspace with auto reimbursement limit 100
            const policy = {
                ...createRandomPolicy(0),
                autoReimbursement: {limit: 10000},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When setting auto reimbursement limit to 200
            Policy.setPolicyAutoReimbursementLimit(policy.id, '200', policy.autoReimbursement.limit);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReimbursement?.limit).toBe(20000);
            expect(updatedPolicy?.autoReimbursement?.pendingFields?.limit).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReimbursement?.pendingFields?.limit).toBeUndefined();
        });

        it('should revert auto reimbursement limit when fail', async () => {
            // Given a workspace with auto reimbursement limit 100
            const policy = {
                ...createRandomPolicy(0),
                autoReimbursement: {limit: 10000},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When setting auto reimbursement limit to 200 but fail
            mockFetch.fail();
            Policy.setPolicyAutoReimbursementLimit(policy.id, '200', policy.autoReimbursement.limit);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.autoReimbursement?.limit).toBe(10000);
            expect(updatedPolicy?.autoReimbursement?.pendingFields?.limit).toBeUndefined();
            expect(updatedPolicy?.errorFields?.autoReimbursement).toBeTruthy();
        });
    });

    describe('enablePolicyAutoReimbursementLimit', () => {
        it('should enable auto reimbursement limit option optimistically and succeed', async () => {
            // Given a workspace with auto reimbursement limit option disabled
            const policy = {
                ...createRandomPolicy(0),
                shouldShowAutoReimbursementLimitOption: false,
                autoReimbursement: {limit: 0},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            mockFetch.pause();

            // When enabling auto reimbursement limit option
            Policy.enablePolicyAutoReimbursementLimit(policy.id, true, policy.shouldShowAutoReimbursementLimitOption, policy.autoReimbursement.limit);

            // Then optimistic data should be set in Onyx
            await waitForBatchedUpdates();
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.shouldShowAutoReimbursementLimitOption).toBe(true);
            expect(updatedPolicy?.autoReimbursement?.limit).toBe(CONST.POLICY.AUTO_REIMBURSEMENT_LIMIT_SUGGESTED_CENTS);
            expect(updatedPolicy?.pendingFields?.shouldShowAutoReimbursementLimitOption).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then pendingFields should be cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingFields?.shouldShowAutoReimbursementLimitOption).toBeUndefined();
        });

        it('should revert auto reimbursement limit option when fail', async () => {
            // Given a workspace with auto reimbursement limit option disabled
            const policy = {
                ...createRandomPolicy(0),
                shouldShowAutoReimbursementLimitOption: false,
                autoReimbursement: {limit: 0},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When enabling auto reimbursement limit option but fail
            mockFetch.fail();
            Policy.enablePolicyAutoReimbursementLimit(policy.id, true, policy.shouldShowAutoReimbursementLimitOption, policy.autoReimbursement.limit);
            await waitForBatchedUpdates();

            // Then it should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.shouldShowAutoReimbursementLimitOption).toBe(false);
            expect(updatedPolicy?.autoReimbursement?.limit).toBe(0);
            expect(updatedPolicy?.pendingFields?.shouldShowAutoReimbursementLimitOption).toBeUndefined();
        });
    });

    describe('createPolicyExpenseChats', () => {
        it('should create optimistic expense chat reports for new members with correct participants and currentUserAccountID', async () => {
            const policyID = 'testPolicyID';
            const newMemberEmail = 'newmember@example.com';
            const newMemberAccountID = 42;

            // Given a signed-in user session
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            // When creating policy expense chats for a new member
            const result = Policy.createPolicyExpenseChats({
                policyID,
                invitedEmailsToAccountIDs: {[newMemberEmail]: newMemberAccountID},
                currentUser: {accountID: ESH_ACCOUNT_ID},
                reportActionsList: {},
                doesPersonalDetailExistByAccountID: {},
            });

            // Then optimistic data should be generated
            expect(result.onyxOptimisticData.length).toBeGreaterThan(0);

            // Then a report creation entry should exist for the new member
            const reportCreationEntry = result.reportCreationData[newMemberEmail];
            expect(reportCreationEntry).toBeTruthy();
            expect(reportCreationEntry.reportID).toBeTruthy();
            expect(reportCreationEntry.reportActionID).toBeTruthy();

            // Then the optimistic report should have the correct participants (session user + new member)
            const reportOnyxData = result.onyxOptimisticData.find((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${reportCreationEntry.reportID}`);
            expect(reportOnyxData).toBeTruthy();

            const reportValue = requireRecord(reportOnyxData?.value);
            const participants = requireRecord(readProperty(reportValue, 'participants'));
            expect(participants).toBeTruthy();
            expect(readProperty(participants, String(ESH_ACCOUNT_ID))).toBeTruthy();
            expect(readProperty(participants, String(newMemberAccountID))).toBeTruthy();

            // Then the chat type should be policy expense chat
            expect(readProperty(reportValue, 'chatType')).toBe(CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            expect(readProperty(reportValue, 'policyID')).toBe(policyID);

            // Then the owner should be the new member
            expect(readProperty(reportValue, 'ownerAccountID')).toBe(newMemberAccountID);

            // Then workspace chat participants should not have roles assigned (roles are only for non-workspace chats)
            expect(readProperty(readProperty(participants, String(ESH_ACCOUNT_ID)), 'role')).toBeUndefined();
            expect(readProperty(readProperty(participants, String(newMemberAccountID)), 'role')).toBeUndefined();

            // Then the new member's notification preference should be overridden to ALWAYS (submitter visibility)
            expect(readProperty(readProperty(participants, String(newMemberAccountID)), 'notificationPreference')).toBe(CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS);
        });

        it('should reuse existing chat report if one already exists for the member', async () => {
            const policyID = 'testPolicyID';
            const existingMemberEmail = 'existing@example.com';
            const existingMemberAccountID = 99;
            const existingReportID = 'existingReport123';

            // Given a signed-in user session
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            // Given an existing policy expense chat for this member
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${existingReportID}`, {
                reportID: existingReportID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID: existingMemberAccountID,
                participants: {
                    [ESH_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN},
                    [existingMemberAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            await waitForBatchedUpdates();

            // When creating policy expense chats for the existing member
            const result = Policy.createPolicyExpenseChats({
                policyID,
                invitedEmailsToAccountIDs: {[existingMemberEmail]: existingMemberAccountID},
                currentUser: {accountID: ESH_ACCOUNT_ID},
                reportActionsList: {},
                doesPersonalDetailExistByAccountID: {},
            });

            // Then the existing report should be reused (no new reportActionID)
            const reportCreationEntry = result.reportCreationData[existingMemberEmail];
            expect(reportCreationEntry).toBeTruthy();
            expect(reportCreationEntry.reportID).toBe(existingReportID);
            expect(reportCreationEntry.reportActionID).toBeUndefined();
        });

        it('should use explicit currentUserAccountID for optimistic report participants instead of Onyx session', async () => {
            // Set Onyx session to a DIFFERENT accountID to verify the explicit parameter is used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const newMemberEmail = 'newmember@test.com';
            const newMemberAccountID = 200;
            const customAccountID = 999;

            const result = Policy.createPolicyExpenseChats({
                policyID,
                invitedEmailsToAccountIDs: {[newMemberEmail]: newMemberAccountID},
                currentUser: {accountID: customAccountID},
                reportActionsList: {},
                doesPersonalDetailExistByAccountID: {},
            });

            // Find the optimistic report data
            const reportCreationEntry = result.reportCreationData[newMemberEmail];
            expect(reportCreationEntry).toBeTruthy();

            const reportOnyxData = result.onyxOptimisticData.find((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${reportCreationEntry.reportID}`);
            const reportValue = requireRecord(reportOnyxData?.value);
            const participants = requireRecord(readProperty(reportValue, 'participants'));

            // Verify the explicit customAccountID is used in participants, not the Onyx session accountID
            expect(readProperty(participants, String(customAccountID))).toBeTruthy();
            expect(readProperty(participants, String(ESH_ACCOUNT_ID))).toBeUndefined();
        });

        it('uses the explicit doesPersonalDetailExistByAccountID map for success-data participants instead of the deprecated personal details list', async () => {
            const policyID = Policy.generatePolicyID();
            const newMemberEmail = 'mapmember@test.com';
            const newMemberAccountID = 314;

            // Given a signed-in user, and a personal details list that does NOT contain the new member
            // (so the deprecated module-level fallback would treat the member as unknown)
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ESH_ACCOUNT_ID]: {accountID: ESH_ACCOUNT_ID, login: ESH_EMAIL}});
            await waitForBatchedUpdates();

            const getSuccessValue = (result: ReturnType<typeof Policy.createPolicyExpenseChats>) => {
                const reportID = result.reportCreationData[newMemberEmail]?.reportID;
                return result.onyxSuccessData.find((data) => data.key === `${ONYXKEYS.COLLECTION.REPORT}${reportID}`)?.value;
            };
            const participantPath = ['participants', String(newMemberAccountID)];

            // When the explicit map says the member exists, the success-data participant is kept ({}), beating the empty fallback
            const existsResult = Policy.createPolicyExpenseChats({
                policyID,
                invitedEmailsToAccountIDs: {[newMemberEmail]: newMemberAccountID},
                currentUser: {accountID: ESH_ACCOUNT_ID},
                reportActionsList: {},
                doesPersonalDetailExistByAccountID: {[newMemberAccountID]: true},
            });
            expect(getSuccessValue(existsResult)).toHaveProperty(participantPath, {});

            // When the explicit map says the member does NOT exist, the success-data participant is removed (null)
            const missingResult = Policy.createPolicyExpenseChats({
                policyID,
                invitedEmailsToAccountIDs: {[newMemberEmail]: newMemberAccountID},
                currentUser: {accountID: ESH_ACCOUNT_ID},
                reportActionsList: {},
                doesPersonalDetailExistByAccountID: {[newMemberAccountID]: false},
            });
            expect(getSuccessValue(missingResult)).toHaveProperty(participantPath, null);
        });
    });
    describe('setPolicyCustomTaxName', () => {
        it('should set custom tax name optimistically and succeed', async () => {
            // Given a policy with a custom tax name
            const policyID = '1';
            const initialTaxName = 'Initial Tax Name';
            const fakePolicy = {
                id: policyID,
                taxRates: {
                    name: initialTaxName,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyCustomTaxName is called with a new name
            mockFetch.pause();
            const newTaxName = 'New Tax Name';
            Policy.setPolicyCustomTaxName(policyID, newTaxName, initialTaxName);
            await waitForBatchedUpdates();

            // Then the tax name should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.name).toBe(newTaxName);
            expect(updatedPolicy?.taxRates?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.pendingFields?.name).toBeUndefined();
        });

        it('should revert custom tax name when fail', async () => {
            // Given a policy with a custom tax name
            const policyID = '1';
            const initialTaxName = 'Initial Tax Name';
            const fakePolicy = {
                id: policyID,
                taxRates: {
                    name: initialTaxName,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyCustomTaxName is called and fails
            mockFetch.fail();
            const newTaxName = 'New Tax Name';
            Policy.setPolicyCustomTaxName(policyID, newTaxName, initialTaxName);
            await waitForBatchedUpdates();

            // Then the tax name should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.name).toBe(initialTaxName);
            expect(updatedPolicy?.taxRates?.errorFields?.name).toBeDefined();
        });
    });

    describe('setWorkspaceCurrencyDefault', () => {
        it('should set workspace currency default optimistically and succeed', async () => {
            // Given a policy with a default currency tax code
            const policyID = '1';
            const initialTaxCode = 'id_TAX_RATE_1';
            const fakePolicy = {
                id: policyID,
                taxRates: {
                    defaultExternalID: initialTaxCode,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setWorkspaceCurrencyDefault is called with a new tax code
            mockFetch.pause();
            const newTaxCode = 'id_TAX_RATE_2';
            Policy.setWorkspaceCurrencyDefault(policyID, newTaxCode, initialTaxCode);
            await waitForBatchedUpdates();

            // Then the default external ID should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.defaultExternalID).toBe(newTaxCode);
            expect(updatedPolicy?.taxRates?.pendingFields?.defaultExternalID).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.pendingFields?.defaultExternalID).toBeUndefined();
        });

        it('should revert workspace currency default when fail', async () => {
            // Given a policy with a default currency tax code
            const policyID = '1';
            const initialTaxCode = 'id_TAX_RATE_1';
            const fakePolicy = {
                id: policyID,
                taxRates: {
                    defaultExternalID: initialTaxCode,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setWorkspaceCurrencyDefault is called and fails
            mockFetch.fail();
            const newTaxCode = 'id_TAX_RATE_2';
            Policy.setWorkspaceCurrencyDefault(policyID, newTaxCode, initialTaxCode);
            await waitForBatchedUpdates();

            // Then the default external ID should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.defaultExternalID).toBe(initialTaxCode);
            expect(updatedPolicy?.taxRates?.errorFields?.defaultExternalID).toBeDefined();
        });
    });

    describe('setForeignCurrencyDefault', () => {
        it('should set foreign currency default optimistically and succeed', async () => {
            // Given a policy with a foreign currency default tax code
            const policyID = '1';
            const initialTaxCode = 'id_TAX_RATE_1';
            const fakePolicy = {
                id: policyID,
                taxRates: {
                    foreignTaxDefault: initialTaxCode,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setForeignCurrencyDefault is called with a new tax code
            mockFetch.pause();
            const newTaxCode = 'id_TAX_RATE_2';
            Policy.setForeignCurrencyDefault(policyID, newTaxCode, initialTaxCode);
            await waitForBatchedUpdates();

            // Then the foreign tax default should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.foreignTaxDefault).toBe(newTaxCode);
            expect(updatedPolicy?.taxRates?.pendingFields?.foreignTaxDefault).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.pendingFields?.foreignTaxDefault).toBeUndefined();
        });

        it('should revert foreign currency default when fail', async () => {
            // Given a policy with a foreign currency default tax code
            const policyID = '1';
            const initialTaxCode = 'id_TAX_RATE_1';
            const fakePolicy = {
                id: policyID,
                taxRates: {
                    foreignTaxDefault: initialTaxCode,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setForeignCurrencyDefault is called and fails
            mockFetch.fail();
            const newTaxCode = 'id_TAX_RATE_2';
            Policy.setForeignCurrencyDefault(policyID, newTaxCode, initialTaxCode);
            await waitForBatchedUpdates();

            // Then the foreign tax default should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.taxRates?.foreignTaxDefault).toBe(initialTaxCode);
            expect(updatedPolicy?.taxRates?.errorFields?.foreignTaxDefault).toBeDefined();
        });
    });

    describe('setPolicyProhibitedExpenses', () => {
        it('should enable prohibited expense optimistically and succeed', async () => {
            // Given a policy with prohibited expenses
            const policyID = '1';
            const currentProhibitedExpenses = {
                alcohol: false,
                meals: false,
            };
            const fakePolicy = {
                id: policyID,
                prohibitedExpenses: currentProhibitedExpenses,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyProhibitedExpenses is called to enable alcohol
            mockFetch.pause();
            Policy.setPolicyProhibitedExpenses(policyID, {...currentProhibitedExpenses, alcohol: true}, currentProhibitedExpenses);
            await waitForBatchedUpdates();

            // Then the prohibited expense should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.prohibitedExpenses?.alcohol).toBe(true);
            expect(updatedPolicy?.prohibitedExpenses?.pendingFields?.alcohol).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.prohibitedExpenses?.alcohol).toBe(true);
            expect(updatedPolicy?.prohibitedExpenses?.pendingFields?.alcohol).toBeUndefined();
        });

        it('should revert prohibited expense when fail', async () => {
            // Given a policy with prohibited expenses
            const policyID = '1';
            const currentProhibitedExpenses = {
                alcohol: false,
                meals: false,
            };
            const fakePolicy = {
                id: policyID,
                prohibitedExpenses: currentProhibitedExpenses,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyProhibitedExpenses is called and fails
            mockFetch.fail();
            Policy.setPolicyProhibitedExpenses(policyID, {...currentProhibitedExpenses, alcohol: true}, currentProhibitedExpenses);
            await waitForBatchedUpdates();

            // Then the prohibited expense should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.prohibitedExpenses?.alcohol).toBe(false);
            expect(updatedPolicy?.errorFields?.prohibitedExpenses).toBeDefined();
        });
    });

    describe('setPolicyMaxExpenseAge', () => {
        it('should set max expense age optimistically and succeed', async () => {
            // Given a policy with a max expense age
            const policyID = '1';
            const initialMaxExpenseAge = 30;
            const fakePolicy = {
                id: policyID,
                maxExpenseAge: initialMaxExpenseAge,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAge is called with a new age
            mockFetch.pause();
            const newMaxExpenseAge = '60';
            const expectedAge = 60;
            Policy.setPolicyMaxExpenseAge(policyID, newMaxExpenseAge, initialMaxExpenseAge);
            await waitForBatchedUpdates();

            // Then the max expense age should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAge).toBe(expectedAge);
            expect(updatedPolicy?.pendingFields?.maxExpenseAge).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.maxExpenseAge).toBeUndefined();
        });

        it('should disable max expense age when empty string is passed', async () => {
            // Given a policy with a max expense age
            const policyID = '1';
            const initialMaxExpenseAge = 30;
            const fakePolicy = {
                id: policyID,
                maxExpenseAge: initialMaxExpenseAge,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAge is called with empty string
            mockFetch.pause();
            Policy.setPolicyMaxExpenseAge(policyID, '', initialMaxExpenseAge);
            await waitForBatchedUpdates();

            // Then the max expense age should be set to DISABLED value
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAge).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.maxExpenseAge).toBeUndefined();
        });

        it('should revert max expense age when fail', async () => {
            // Given a policy with a max expense age
            const policyID = '1';
            const initialMaxExpenseAge = 30;
            const fakePolicy = {
                id: policyID,
                maxExpenseAge: initialMaxExpenseAge,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyMaxExpenseAge is called and fails
            mockFetch.fail();
            const newMaxExpenseAge = '60';
            Policy.setPolicyMaxExpenseAge(policyID, newMaxExpenseAge, initialMaxExpenseAge);
            await waitForBatchedUpdates();

            // Then the max expense age should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.maxExpenseAge).toBe(initialMaxExpenseAge);
            expect(updatedPolicy?.errorFields?.maxExpenseAge).toBeDefined();
        });
    });

    describe('setPolicyBillableMode', () => {
        it('should enable billable mode optimistically and succeed', async () => {
            // Given a policy with billable mode disabled
            const policyID = '1';
            const initialDefaultBillable = false;
            const initialDefaultBillableDisabled = true;
            const fakePolicy = {
                id: policyID,
                defaultBillable: initialDefaultBillable,
                disabledFields: {
                    defaultBillable: initialDefaultBillableDisabled,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyBillableMode is called to enable billable mode
            mockFetch.pause();
            Policy.setPolicyBillableMode(policyID, true, initialDefaultBillable, initialDefaultBillableDisabled);
            await waitForBatchedUpdates();

            // Then the billable mode should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.defaultBillable).toBe(true);
            expect(updatedPolicy?.disabledFields?.defaultBillable).toBe(false);
            expect(updatedPolicy?.pendingFields?.defaultBillable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.defaultBillable).toBeUndefined();
        });

        it('should revert billable mode when fail', async () => {
            // Given a policy with billable mode enabled
            const policyID = '1';
            const initialDefaultBillable = true;
            const initialDefaultBillableDisabled = false;
            const fakePolicy = {
                id: policyID,
                defaultBillable: initialDefaultBillable,
                disabledFields: {
                    defaultBillable: initialDefaultBillableDisabled,
                },
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyBillableMode is called and fails
            mockFetch.fail();
            Policy.setPolicyBillableMode(policyID, false, initialDefaultBillable, initialDefaultBillableDisabled);
            await waitForBatchedUpdates();

            // Then the billable mode should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.defaultBillable).toBe(initialDefaultBillable);
            expect(updatedPolicy?.disabledFields?.defaultBillable).toBe(initialDefaultBillableDisabled);
            expect(updatedPolicy?.errorFields?.defaultBillable).toBeDefined();
        });
    });

    describe('setWorkspaceEReceiptsEnabled', () => {
        it('should enable e-receipts optimistically and succeed', async () => {
            // Given a policy with e-receipts disabled
            const policyID = '1';
            const initialEnabled = false;
            const fakePolicy = {
                id: policyID,
                eReceipts: initialEnabled,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setWorkspaceEReceiptsEnabled is called to enable e-receipts
            mockFetch.pause();
            Policy.setWorkspaceEReceiptsEnabled(policyID, true, initialEnabled);
            await waitForBatchedUpdates();

            // Then e-receipts should be enabled optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.eReceipts).toBe(true);
            expect(updatedPolicy?.pendingFields?.eReceipts).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.eReceipts).toBeFalsy();
        });

        it('should revert e-receipts when fail', async () => {
            // Given a policy with e-receipts enabled
            const policyID = '1';
            const initialEnabled = true;
            const fakePolicy = {
                id: policyID,
                eReceipts: initialEnabled,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setWorkspaceEReceiptsEnabled is called and fails
            mockFetch.fail();
            Policy.setWorkspaceEReceiptsEnabled(policyID, false, initialEnabled);
            await waitForBatchedUpdates();

            // Then e-receipts should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.eReceipts).toBe(initialEnabled);
        });
    });

    describe('setPolicyAttendeeTrackingEnabled', () => {
        it('should enable attendee tracking optimistically and succeed', async () => {
            // Given a policy with attendee tracking disabled
            const policyID = '1';
            const initialIsAttendeeTrackingEnabled = false;
            const fakePolicy = {
                id: policyID,
                isAttendeeTrackingEnabled: initialIsAttendeeTrackingEnabled,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyAttendeeTrackingEnabled is called to enable attendee tracking
            mockFetch.pause();
            Policy.setPolicyAttendeeTrackingEnabled(policyID, true, initialIsAttendeeTrackingEnabled);
            await waitForBatchedUpdates();

            // Then attendee tracking should be enabled optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.isAttendeeTrackingEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.isAttendeeTrackingEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.isAttendeeTrackingEnabled).toBeFalsy();
        });

        it('should revert attendee tracking when fail', async () => {
            // Given a policy with attendee tracking enabled
            const policyID = '1';
            const initialIsAttendeeTrackingEnabled = true;
            const fakePolicy = {
                id: policyID,
                isAttendeeTrackingEnabled: initialIsAttendeeTrackingEnabled,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When setPolicyAttendeeTrackingEnabled is called and fails
            mockFetch.fail();
            Policy.setPolicyAttendeeTrackingEnabled(policyID, false, initialIsAttendeeTrackingEnabled);
            await waitForBatchedUpdates();

            // Then attendee tracking should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.isAttendeeTrackingEnabled).toBe(initialIsAttendeeTrackingEnabled);
            expect(updatedPolicy?.errorFields?.isAttendeeTrackingEnabled).toBeDefined();
        });
    });

    describe('setPolicyAutomaticJoiningEnabled', () => {
        it.each([true, false])('should send the confirmed auto-joining command with enabled=%s and no lastModified', (enabled) => {
            // Given the backend accepts only the confirmed command and requires no lastModified value
            const policyID = '1';
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            try {
                // When an admin changes automatic joining
                Policy.setPolicyAutomaticJoiningEnabled(policyID, enabled, !enabled);

                // Then the action sends the exact command and payload accepted by the backend
                expect(apiWriteSpy).toHaveBeenCalledWith('Policy_SetAutoJoining', {policyID, enabled}, expect.anything());
            } finally {
                apiWriteSpy.mockRestore();
            }
        });

        it('should enable automatic joining optimistically and clear only its own error on success', async () => {
            // Given a policy with pre-approval disabled and errors for both this setting and an unrelated setting
            const policyID = '1';
            const unrelatedError = {existingError: 'An unrelated setting failed'};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
                id: policyID,
                automaticJoiningEnabled: false,
                errorFields: {
                    automaticJoiningEnabled: {previousError: 'Pre-approval failed'},
                    name: unrelatedError,
                },
            });
            await waitForBatchedUpdates();

            // When the admin enables pre-approval while the request is in flight
            mockFetch.pause();
            Policy.setPolicyAutomaticJoiningEnabled(policyID, true, false);
            await waitForBatchedUpdates();

            // Then the saved value changes optimistically and is marked as pending
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.automaticJoiningEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.automaticJoiningEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the request succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then only pre-approval's pending state and error are cleared, preserving unrelated errors
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.automaticJoiningEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.automaticJoiningEnabled).toBeFalsy();
            expect(updatedPolicy?.errorFields?.automaticJoiningEnabled).toBeFalsy();
            expect(updatedPolicy?.errorFields?.name).toEqual(unrelatedError);
        });

        it('should revert automatic joining when the request fails', async () => {
            // Given a policy with pre-approval enabled
            const policyID = '1';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, automaticJoiningEnabled: true});
            await waitForBatchedUpdates();

            // When the admin disables pre-approval and the server rejects the request
            mockFetch.fail();
            Policy.setPolicyAutomaticJoiningEnabled(policyID, false, true);
            await waitForBatchedUpdates();

            // Then the previous value is restored with dismissible feedback and no pending update
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.automaticJoiningEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.automaticJoiningEnabled).toBeFalsy();
            expect(updatedPolicy?.errorFields?.automaticJoiningEnabled).toBeDefined();
        });
    });

    describe('toggleCollectDepositAccounts', () => {
        it('should enable collecting deposit accounts optimistically without changing the reimbursement countries', async () => {
            // Given a policy that isn't collecting deposit accounts but already has a reimbursement country
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                isCollectDepositAccountsEnabled: false,
                reimbursement: {countries: {GB: {}}},
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the admin turns the toggle on
            mockFetch.pause();
            Policy.toggleCollectDepositAccounts(policyID, true, false);
            await waitForBatchedUpdates();

            // Then the flag flips optimistically with a pending update, and the countries stay as they were, because
            // the toggle only controls the flag, like Classic
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.isCollectDepositAccountsEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.isCollectDepositAccountsEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.reimbursement?.countries).toEqual({GB: {}});

            // When the request succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the pending update is cleared
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.isCollectDepositAccountsEnabled).toBeFalsy();
        });

        it('should revert the flag and show an error when the request fails', async () => {
            // Given a policy that is collecting deposit accounts
            const policyID = '1';
            const fakePolicy = {
                id: policyID,
                isCollectDepositAccountsEnabled: true,
            };
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the admin turns the toggle off and the request fails
            mockFetch.fail();
            Policy.toggleCollectDepositAccounts(policyID, false, true);
            await waitForBatchedUpdates();

            // Then the flag goes back to its previous value so the toggle reflects the saved setting, with an error to explain why
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.isCollectDepositAccountsEnabled).toBe(true);
            expect(updatedPolicy?.pendingFields?.isCollectDepositAccountsEnabled).toBeFalsy();
            expect(updatedPolicy?.errorFields?.isCollectDepositAccountsEnabled).toBeDefined();
        });
    });

    describe('setReimbursementCountries', () => {
        it('should add and remove countries optimistically and settle them when the request succeeds', async () => {
            // Given a policy that collects deposit accounts in GB and DE
            const policyID = '1';
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, reimbursement: {countries: {GB: {}, DE: {}}}});
            await waitForBatchedUpdates();

            // When the admin keeps GB, drops DE and adds FR
            mockFetch.pause();
            const writeSpy = jest.spyOn(APIModule, 'write');
            Policy.setReimbursementCountries(policyID, ['GB', 'FR'], {GB: {}, DE: {}});
            await waitForBatchedUpdates();

            // Then the full list is sent, and the changed countries show as pending until the server confirms them
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SET_REIMBURSEMENT_COUNTRIES, {policyID, countryISOList: 'GB,FR'}, expect.anything());
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.reimbursement?.countries?.GB).toEqual({});
            expect(updatedPolicy?.reimbursement?.countries?.DE?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect(updatedPolicy?.reimbursement?.countries?.FR?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            // When the request succeeds
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then DE is gone and FR is no longer pending
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.reimbursement?.countries).toEqual({GB: {}, FR: {}});
            writeSpy.mockRestore();
        });

        it('should revert the countries and show an error when the request fails', async () => {
            // Given a policy that collects deposit accounts in GB
            const policyID = '1';
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, reimbursement: {countries: {GB: {}}}});
            await waitForBatchedUpdates();

            // When the admin swaps GB for FR and the request fails
            mockFetch.fail();
            Policy.setReimbursementCountries(policyID, ['FR'], {GB: {}});
            await waitForBatchedUpdates();

            // Then the countries go back to what the server has, with an error to explain why
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.reimbursement?.countries).toEqual({GB: {}});
            expect(updatedPolicy?.errorFields?.reimbursementCountries).toBeDefined();
        });

        it('should add back a country that is waiting to be deleted', async () => {
            // Given a policy whose DE removal is still queued offline
            const policyID = '1';
            const currentCountries = {GB: {}, DE: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {id: policyID, reimbursement: {countries: currentCountries}});
            await waitForBatchedUpdates();

            // When the admin selects DE again
            mockFetch.pause();
            Policy.setReimbursementCountries(policyID, ['GB', 'DE'], currentCountries);
            await waitForBatchedUpdates();

            // Then DE is pending an add, so it no longer shows as deleted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.reimbursement?.countries?.DE?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            // Let the queued request finish so it doesn't hold up the next test's requests
            await mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('updateMemberCustomField', () => {
        it('should update member custom field optimistically and succeed', async () => {
            // Given a policy with an employee and a custom field value
            const policyID = '1';
            const employeeLogin = 'employee@example.com';
            const customFieldType = 'customField1';
            const initialValue = 'New York';
            const fakePolicy = {
                id: policyID,
                employeeList: {
                    [employeeLogin]: {
                        email: employeeLogin,
                        role: 'user',
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updateMemberCustomField is called to update the custom field
            mockFetch.pause();
            const newValue = 'San Francisco';
            Policy.updateMemberCustomField(policyID, employeeLogin, customFieldType, newValue, initialValue);
            await waitForBatchedUpdates();

            // Then the custom field should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.[employeeLogin]?.[CONST.CUSTOM_FIELD_KEYS[customFieldType]]).toBe(newValue);
            expect(updatedPolicy?.employeeList?.[employeeLogin]?.pendingFields?.[CONST.CUSTOM_FIELD_KEYS[customFieldType]]).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.[employeeLogin]?.pendingFields?.[CONST.CUSTOM_FIELD_KEYS[customFieldType]]).toBeUndefined();
        });

        it('should revert member custom field when fail', async () => {
            // Given a policy with an employee and a custom field value
            const policyID = '1';
            const employeeLogin = 'employee@example.com';
            const customFieldType = 'customField1';
            const initialValue = 'New York';
            const fakePolicy = {
                id: policyID,
                employeeList: {
                    [employeeLogin]: {
                        email: employeeLogin,
                        role: 'user',
                        [customFieldType]: initialValue,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updateMemberCustomField is called and fails
            mockFetch.fail();
            const newValue = 'San Francisco';
            Policy.updateMemberCustomField(policyID, employeeLogin, customFieldType, newValue, initialValue);
            await waitForBatchedUpdates();

            // Then the custom field should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.[employeeLogin]?.[CONST.CUSTOM_FIELD_KEYS[customFieldType]]).toBe(initialValue);
        });

        it('should not call the API when the member login is empty', async () => {
            // Given a member page that could not find the member login, so it passes an empty login
            const policyID = '1';
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            // When updateMemberCustomField is called with that empty login
            Policy.updateMemberCustomField(policyID, '', 'customField1', 'San Francisco', undefined);
            await waitForBatchedUpdates();

            // Then no request is sent, because the backend rejects an empty email, and no employee is written under an empty key
            expect(apiWriteSpy).not.toHaveBeenCalled();
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['']).toBeUndefined();
            apiWriteSpy.mockRestore();
        });
    });

    describe('setWorkspaceDefaultSpendCategory', () => {
        it('should set default spend category optimistically and succeed', async () => {
            // Given a policy with a default spend category
            const policyID = '1';
            const groupID = 'group_1';
            const initialCategory = 'Travel';
            const mccGroup = {
                [groupID]: {
                    category: initialCategory,
                    groupID,
                },
            };
            const fakePolicy = {
                id: policyID,
                mccGroup,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When setWorkspaceDefaultSpendCategory is called with a new category
            mockFetch.pause();
            const newCategory = 'Meals';
            Policy.setWorkspaceDefaultSpendCategory(policyID, groupID, newCategory, mccGroup);
            await waitForBatchedUpdates();

            // Then the category should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.mccGroup?.[groupID]?.category).toBe(newCategory);
            expect(updatedPolicy?.mccGroup?.[groupID]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then the success data should clear the pending action
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.mccGroup?.[groupID]?.pendingAction).toBeUndefined();
        });

        it('should revert default spend category when fail', async () => {
            // Given a policy with a default spend category
            const policyID = '1';
            const groupID = 'group_1';
            const initialCategory = 'Travel';
            const mccGroup = {
                [groupID]: {
                    category: initialCategory,
                    groupID,
                },
            };
            const fakePolicy = {
                id: policyID,
                mccGroup,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When setWorkspaceDefaultSpendCategory is called and fails
            mockFetch.fail();
            const newCategory = 'Meals';
            Policy.setWorkspaceDefaultSpendCategory(policyID, groupID, newCategory, mccGroup);
            await waitForBatchedUpdates();

            // Then the category should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.mccGroup?.[groupID]?.category).toBe(initialCategory);
            expect(updatedPolicy?.mccGroup?.[groupID]?.pendingAction).toBeUndefined();
        });
    });

    describe('disableWorkspaceBillableExpenses', () => {
        it('should disable billable expenses optimistically and succeed', async () => {
            // Given a policy with billable expenses enabled
            const policyID = '1';
            const initiallyDisabled = false;
            const fakePolicy = {
                id: policyID,
                disabledFields: {
                    defaultBillable: initiallyDisabled,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When disableWorkspaceBillableExpenses is called
            mockFetch.pause();
            Policy.disableWorkspaceBillableExpenses(policyID);
            await waitForBatchedUpdates();

            // Then billable expenses should be disabled optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.disabledFields?.defaultBillable).toBe(true);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.disabledFields?.defaultBillable).toBe(true);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
        });

        it('should revert billable expenses disable when fail', async () => {
            // Given a policy with billable expenses enabled
            const policyID = '1';
            const initiallyDisabled = false;
            const fakePolicy = {
                id: policyID,
                disabledFields: {
                    defaultBillable: initiallyDisabled,
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When disableWorkspaceBillableExpenses is called and fails
            mockFetch.fail();
            Policy.disableWorkspaceBillableExpenses(policyID);
            await waitForBatchedUpdates();

            // Then the billable expense disable should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.disabledFields?.defaultBillable).toBe(initiallyDisabled);
            expect(updatedPolicy?.pendingFields?.disabledFields).toBeUndefined();
        });
    });

    describe('setPolicyDefaultReportTitle', () => {
        it('should set default report title optimistically and succeed', async () => {
            // Given a policy with a default report title field
            const policyID = '1';
            const initialTitle = 'Expense Report';
            const currentReportTitleField: PolicyReportField = {
                name: 'title',
                defaultValue: initialTitle,
                fieldID: CONST.POLICY.FIELDS.FIELD_LIST_TITLE,
                orderWeight: 0,
                type: CONST.REPORT_FIELD_TYPES.FORMULA,
                deletable: true,
                values: [],
                keys: [],
                externalIDs: [],
                disabledOptions: [],
                isTax: false,
            };
            const fakePolicy = {
                id: policyID,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        defaultValue: initialTitle,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When setPolicyDefaultReportTitle is called with a new title
            mockFetch.pause();
            const newTitle = 'Company Reimbursement';
            Policy.setPolicyDefaultReportTitle(policyID, newTitle, currentReportTitleField);
            await waitForBatchedUpdates();

            // Then the default report title should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.defaultValue).toBe(newTitle);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.pendingFields?.defaultValue).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.pendingFields?.defaultValue).toBeUndefined();
        });

        it('should revert default report title when fail', async () => {
            // Given a policy with a default report title field
            const policyID = '1';
            const initialTitle = 'Expense Report';
            const currentReportTitleField: PolicyReportField = {
                name: 'title',
                defaultValue: initialTitle,
                fieldID: CONST.POLICY.FIELDS.FIELD_LIST_TITLE,
                orderWeight: 0,
                type: CONST.REPORT_FIELD_TYPES.FORMULA,
                deletable: true,
                values: [],
                keys: [],
                externalIDs: [],
                disabledOptions: [],
                isTax: false,
            };
            const fakePolicy = {
                id: policyID,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        defaultValue: initialTitle,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When setPolicyDefaultReportTitle is called and fails
            mockFetch.fail();
            const newTitle = 'Company Reimbursement';
            Policy.setPolicyDefaultReportTitle(policyID, newTitle, currentReportTitleField);
            await waitForBatchedUpdates();

            // Then the default report title should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.defaultValue).toBe(initialTitle);
            expect(updatedPolicy?.errorFields?.fieldList).toBeDefined();
        });
    });

    describe('setPolicyPreventMemberCreatedTitle', () => {
        it('should prevent member created title optimistically and succeed', async () => {
            // Given a policy with member-created titles allowed
            const policyID = '1';
            const initialDeletable = true;
            const currentReportTitleField: PolicyReportField = {
                name: 'title',
                defaultValue: 'Expense Report',
                fieldID: CONST.POLICY.FIELDS.FIELD_LIST_TITLE,
                orderWeight: 0,
                type: CONST.REPORT_FIELD_TYPES.FORMULA,
                deletable: initialDeletable,
                values: [],
                keys: [],
                externalIDs: [],
                disabledOptions: [],
                isTax: false,
            };
            const fakePolicy = {
                id: policyID,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        deletable: initialDeletable,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When setPolicyPreventMemberCreatedTitle is called to enforce naming
            mockFetch.pause();
            Policy.setPolicyPreventMemberCreatedTitle(policyID, true, currentReportTitleField);
            await waitForBatchedUpdates();

            // Then member-created titles should be prevented optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.deletable).toBe(false);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.pendingFields?.deletable).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.pendingFields?.deletable).toBeUndefined();
        });

        it('should revert prevent member created title when fail', async () => {
            // Given a policy with member-created titles prevented
            const policyID = '1';
            const initialDeletable = false;
            const currentReportTitleField: PolicyReportField = {
                name: 'title',
                defaultValue: 'Expense Report',
                fieldID: CONST.POLICY.FIELDS.FIELD_LIST_TITLE,
                orderWeight: 0,
                type: CONST.REPORT_FIELD_TYPES.FORMULA,
                deletable: initialDeletable,
                values: [],
                keys: [],
                externalIDs: [],
                disabledOptions: [],
                isTax: false,
            };
            const fakePolicy = {
                id: policyID,
                fieldList: {
                    [CONST.POLICY.FIELDS.FIELD_LIST_TITLE]: {
                        deletable: initialDeletable,
                    },
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When setPolicyPreventMemberCreatedTitle is called and fails
            mockFetch.fail();
            Policy.setPolicyPreventMemberCreatedTitle(policyID, false, currentReportTitleField);
            await waitForBatchedUpdates();

            // Then the deletable flag should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE]?.deletable).toBe(initialDeletable);
            expect(updatedPolicy?.errorFields?.fieldList).toBeDefined();
        });
    });

    describe('updateCustomRules', () => {
        it('should update custom rules optimistically and succeed', async () => {
            // Given a policy with custom rules
            const policyID = '1';
            const initialRules = 'Old rule text';
            const fakePolicy = {
                id: policyID,
                customRules: initialRules,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updateCustomRules is called with new rules
            mockFetch.pause();
            const newRules = 'New rule text with details';
            Policy.updateCustomRules(policyID, newRules, initialRules);
            await waitForBatchedUpdates();

            // Then custom rules should be updated optimistically
            let updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.customRules).toBe(newRules);
            expect(updatedPolicy?.pendingFields?.customRules).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the fetch resumes and succeeds
            await mockFetch.resume();

            // Then the success data should clear the pending fields
            updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.pendingFields?.customRules).toBeUndefined();
        });

        it('should revert custom rules when fail', async () => {
            // Given a policy with custom rules
            const policyID = '1';
            const initialRules = 'Old rule text';
            const fakePolicy = {
                id: policyID,
                customRules: initialRules,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, fakePolicy);

            // When updateCustomRules is called and fails
            mockFetch.fail();
            const newRules = 'New rule text with details';
            Policy.updateCustomRules(policyID, newRules, initialRules);
            await waitForBatchedUpdates();

            // Then custom rules should be reverted
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.customRules).toBe(initialRules);
            expect(updatedPolicy?.errorFields?.customRules).toBeDefined();
        });
    });

    describe('buildOptimisticDistanceRateCustomUnits', () => {
        it('returns custom units with the provided currency', () => {
            // Given a workspace created in EUR
            // When the optimistic distance custom unit is built
            const result = Policy.buildOptimisticDistanceRateCustomUnits('EUR');

            // Then it has one default rate in EUR that matches the 76 cents per mile the server gives every new workspace, so the rate doesn't change when the server responds
            expect(result.outputCurrency).toBe('EUR');
            expect(result.customUnitID).toBeDefined();
            expect(result.customUnitRateID).toBeDefined();

            const unit = result.customUnits[result.customUnitID];
            expect(unit).toBeDefined();
            expect(unit.name).toBe(CONST.CUSTOM_UNITS.NAME_DISTANCE);
            expect(unit.attributes).toEqual({unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES});

            const rate = unit.rates[result.customUnitRateID];
            expect(rate).toBeDefined();
            expect(rate.name).toBe(CONST.CUSTOM_UNITS.DEFAULT_RATE);
            expect(rate.rate).toBe(76);
            expect(rate.enabled).toBe(true);
            expect(rate.currency).toBe('EUR');
        });

        it('falls back to USD when no currency is provided and no personal details exist', () => {
            const result = Policy.buildOptimisticDistanceRateCustomUnits(undefined);

            expect(result.outputCurrency).toBe(CONST.CURRENCY.USD);
            const rate = result.customUnits[result.customUnitID].rates[result.customUnitRateID];
            expect(rate.currency).toBe(CONST.CURRENCY.USD);
        });

        it('generates unique IDs for customUnitID and customUnitRateID', () => {
            const result1 = Policy.buildOptimisticDistanceRateCustomUnits('USD');
            const result2 = Policy.buildOptimisticDistanceRateCustomUnits('USD');

            expect(result1.customUnitID).not.toBe(result2.customUnitID);
            expect(result1.customUnitRateID).not.toBe(result2.customUnitRateID);
        });

        it('uses empty string currency and falls back properly', () => {
            const result = Policy.buildOptimisticDistanceRateCustomUnits('');

            // Empty string is falsy, so it should fall back
            expect(result.outputCurrency).toBe(CONST.CURRENCY.USD);
        });
    });

    describe('createDraftInitialWorkspace', () => {
        it('creates a draft workspace with correct default values', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: false,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft).toBeDefined();
            expect(policyDraft?.id).toBe(policyID);
            expect(policyDraft?.name).toBe(WORKSPACE_NAME);
            expect(policyDraft?.type).toBe(CONST.POLICY.TYPE.TEAM);
            expect(policyDraft?.role).toBe(CONST.POLICY.ROLE.ADMIN);
            expect(policyDraft?.outputCurrency).toBe('USD');
            expect(policyDraft?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            expect(policyDraft?.areCategoriesEnabled).toBe(true);
            expect(policyDraft?.areCompanyCardsEnabled).toBe(true);
            expect(policyDraft?.areExpensifyCardsEnabled).toBe(false);
            expect(policyDraft?.makeMeAdmin).toBe(false);
            expect(policyDraft?.defaultBillable).toBe(false);
            expect(policyDraft?.defaultReimbursable).toBe(true);
            expect(policyDraft?.requiresCategory).toBe(true);
        });

        it('enables workflows by default for MANAGE_TEAM choice', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: false,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.areWorkflowsEnabled).toBe(true);
            expect(policyDraft?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
            expect(policyDraft?.harvesting?.enabled).toBe(false);
        });

        it('disables workflows for non-MANAGE_TEAM choices', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.PERSONAL_SPEND},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: false,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.areWorkflowsEnabled).toBe(false);
            expect(policyDraft?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT);
            expect(policyDraft?.harvesting?.enabled).toBe(true);
        });

        it('uses makeMeAdmin when specified', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: true,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.makeMeAdmin).toBe(true);
        });

        it('creates a CORPORATE type workspace when specified', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: false,
                type: CONST.POLICY.TYPE.CORPORATE,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.type).toBe(CONST.POLICY.TYPE.CORPORATE);
        });

        it('sets custom units with the provided currency', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'GBP',
                policyID,
                makeMeAdmin: false,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.outputCurrency).toBe('GBP');
            expect(policyDraft?.customUnits).toBeDefined();

            const customUnitKeys = Object.keys(policyDraft?.customUnits ?? {});
            expect(customUnitKeys).toHaveLength(1);

            const unit = policyDraft?.customUnits?.[customUnitKeys.at(0) ?? ''];
            expect(unit?.name).toBe(CONST.CUSTOM_UNITS.NAME_DISTANCE);

            const rateKeys = Object.keys(unit?.rates ?? {});
            expect(rateKeys).toHaveLength(1);

            const rate = unit?.rates?.[rateKeys.at(0) ?? ''];
            expect(rate?.currency).toBe('GBP');
            expect(rate?.enabled).toBe(true);
        });

        it('enables workflows for LOOKING_AROUND choice', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: false,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.areWorkflowsEnabled).toBe(true);
            expect(policyDraft?.autoReportingFrequency).toBe(CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE);
        });

        it('sets avatar URL when file is provided', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const policyID = Policy.generatePolicyID();
            const fakeFile = createMock<File>({uri: 'file://test-avatar.png', name: 'test-avatar.png'});
            Policy.createDraftInitialWorkspace({
                introSelected: {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM},
                workspaceName: WORKSPACE_NAME,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currency: 'USD',
                policyID,
                makeMeAdmin: false,
                file: fakeFile,
            });
            await waitForBatchedUpdates();

            const policyDraft = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`);

            expect(policyDraft?.avatarURL).toBe('file://test-avatar.png');
            expect(policyDraft?.originalFileName).toBe('test-avatar.png');
        });
    });

    describe('createWorkspaceFromIOUPayment', () => {
        it.each(['previewAction', '', undefined])('should handle the pending preview lifecycle with action ID %s', async (reportActionID) => {
            // Given a synchronized IOU preview, or missing preview data, before moving it to a new workspace.
            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: '500',
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 200,
                chatReportID: '501',
                policyID: 'oldPolicyID',
                currency: CONST.CURRENCY.USD,
                total: 1000,
            };
            const reportPreviewAction: ReportAction | undefined =
                reportActionID === undefined
                    ? undefined
                    : {
                          reportActionID,
                          actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                          childReportID: iouReport.reportID,
                          created: '2024-01-01',
                          message: [],
                          pendingAction: null,
                      };
            const originalPreviewAction = reportPreviewAction ? {...reportPreviewAction} : undefined;
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const isIOUReportUsingReportSpy = jest.spyOn(ReportUtils, 'isIOUReportUsingReport').mockReturnValue(true);

            // When the payment flow optimistically moves the preview to a newly created workspace chat.
            const result = Policy.createWorkspaceFromIOUPayment({
                iouReport,
                reportPreviewAction,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currentUserDisplayName: undefined,
                iouReportOwnerEmail: 'owner@example.com',
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList: {},
                doesEmployeePersonalDetailExist: false,
                reportTransactions: [],
                hasOwnedPaidPolicy: false,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
            });
            await waitForBatchedUpdates();

            // Then only a valid destination preview is pending, success clears it, and failure restores the original.
            expect(result).toBeDefined();
            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));
            const destinationKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${result?.workspaceChatReportID}`;
            const originalKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.chatReportID}`;
            if (reportActionID) {
                expect(writeOptions).toEqual(
                    expect.objectContaining({
                        optimisticData: expect.arrayContaining([
                            expect.objectContaining({key: originalKey, value: {[reportActionID]: null}}),
                            expect.objectContaining({
                                key: destinationKey,
                                value: {[reportActionID]: expect.objectContaining({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD})},
                            }),
                        ]),
                        successData: expect.arrayContaining([expect.objectContaining({key: destinationKey, value: {[reportActionID]: {pendingAction: null}}})]),
                        failureData: expect.arrayContaining([
                            expect.objectContaining({key: destinationKey, value: {[reportActionID]: null}}),
                            expect.objectContaining({key: originalKey, value: {[reportActionID]: originalPreviewAction}}),
                        ]),
                    }),
                );
                expect(reportPreviewAction).toEqual(originalPreviewAction);
            } else {
                for (const phase of ['optimisticData', 'successData', 'failureData']) {
                    const actionUpdates = requireRecordArrayProperty(writeOptions, phase).filter((update) =>
                        requireStringProperty(update, 'key').startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS),
                    );
                    for (const update of actionUpdates) {
                        const actionIDs = Object.keys(requireRecord(readProperty(update, 'value')));
                        expect(actionIDs).not.toContain('undefined');
                        expect(actionIDs).not.toContain('');
                    }
                }
            }

            apiWriteSpy.mockRestore();
            isIOUReportUsingReportSpy.mockRestore();
        });

        it('should set ownerAccountID from explicit currentUserAccountID parameter', async () => {
            // Set Onyx session to a DIFFERENT accountID to verify the explicit parameter is used
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const customAccountID = 999;
            const customEmail = 'custom@example.com';
            const iouReportOwnerEmail = 'owner@example.com';
            const employeeAccountID = 200;

            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: '500',
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: employeeAccountID,
                chatReportID: '501',
                policyID: 'oldPolicyID',
                currency: CONST.CURRENCY.USD,
                total: 1000,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const isIOUReportUsingReportSpy = jest.spyOn(ReportUtils, 'isIOUReportUsingReport').mockReturnValue(true);

            Policy.createWorkspaceFromIOUPayment({
                iouReport,
                reportPreviewAction: undefined,
                currentUserAccountID: customAccountID,
                currentUserEmail: customEmail,
                currentUserDisplayName: undefined,
                iouReportOwnerEmail,
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList: {},
                doesEmployeePersonalDetailExist: false,
                reportTransactions: [],
                hasOwnedPaidPolicy: false,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
            });
            await waitForBatchedUpdates();

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));

            // Find the policy optimistic data entry
            const policyOptimisticUpdate = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (update) =>
                    requireStringProperty(update, 'key').startsWith(ONYXKEYS.COLLECTION.POLICY) && getOptionalNumberProperty(readProperty(update, 'value'), 'ownerAccountID') !== undefined,
            );

            // Verify ownerAccountID uses the explicit parameter, not the Onyx session
            expect(getOptionalNumberProperty(readProperty(policyOptimisticUpdate, 'value'), 'ownerAccountID')).toBe(customAccountID);
            expect(requireStringProperty(readProperty(policyOptimisticUpdate, 'value'), 'owner')).toBe(customEmail);

            // Verify that the Onyx session accountID is NOT used
            expect(getOptionalNumberProperty(readProperty(policyOptimisticUpdate, 'value'), 'ownerAccountID')).not.toBe(ESH_ACCOUNT_ID);

            apiWriteSpy.mockRestore();
            isIOUReportUsingReportSpy.mockRestore();
        });

        it.each([
            ['leaves the #admins room unpinned when the payer already owns a paid workspace', true, false],
            ['pins the #admins room when the payer owns no paid workspace yet', false, true],
        ])('%s', async (_label, hasOwnedPaidPolicy, expectedIsPinned) => {
            const employeeAccountID = 200;
            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: '700',
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: employeeAccountID,
                chatReportID: '701',
                policyID: 'oldPolicyID',
                currency: CONST.CURRENCY.USD,
                total: 1000,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await waitForBatchedUpdates();

            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());
            const isIOUReportUsingReportSpy = jest.spyOn(ReportUtils, 'isIOUReportUsingReport').mockReturnValue(true);

            const result = Policy.createWorkspaceFromIOUPayment({
                iouReport,
                reportPreviewAction: undefined,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                iouReportOwnerEmail: 'owner@example.com',
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList: {},
                doesEmployeePersonalDetailExist: false,
                reportTransactions: [],
                hasOwnedPaidPolicy,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
                currentUserDisplayName: undefined,
            });
            await waitForBatchedUpdates();

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));
            const adminsRoomUpdate = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (update) => requireStringProperty(update, 'key') === `${ONYXKEYS.COLLECTION.REPORT}${result?.adminsChatReportID}`,
            );

            expect(readProperty(requireRecord(readProperty(adminsRoomUpdate, 'value')), 'isPinned')).toBe(expectedIsPinned);

            apiWriteSpy.mockRestore();
            isIOUReportUsingReportSpy.mockRestore();
        });

        it('should return undefined for non-IOU reports', () => {
            const nonIOUReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: '600',
                type: CONST.REPORT.TYPE.EXPENSE,
            };

            const result = Policy.createWorkspaceFromIOUPayment({
                iouReport: nonIOUReport,
                reportPreviewAction: undefined,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currentUserDisplayName: undefined,
                iouReportOwnerEmail: 'owner@example.com',
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList: {},
                doesEmployeePersonalDetailExist: false,
                reportTransactions: [],
                hasOwnedPaidPolicy: false,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
            });
            expect(result).toBeUndefined();
        });

        it('should use reportActionsList parameter instead of deprecated Onyx connection', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const employeeAccountID = 300;
            const iouReportOwnerEmail = 'employee@example.com';

            const existingChatReportID = '700';

            // Create a report preview action for the existing chat
            const reportPreviewAction: ReportAction = {
                reportActionID: 'previewAction1',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                childReportID: 'childReport1',
                created: '2024-01-01',
                message: [],
            };

            // Pass reportActionsList explicitly - this should be used instead of the deprecated Onyx connection
            const reportActionsList = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${existingChatReportID}`]: {
                    [reportPreviewAction.reportActionID]: reportPreviewAction,
                },
            };

            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: '800',
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: employeeAccountID,
                chatReportID: '801',
                policyID: 'oldPolicyID',
                currency: CONST.CURRENCY.USD,
                total: 2000,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await waitForBatchedUpdates();

            const isIOUReportUsingReportSpy = jest.spyOn(ReportUtils, 'isIOUReportUsingReport').mockReturnValue(true);
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            const result = Policy.createWorkspaceFromIOUPayment({
                iouReport,
                reportPreviewAction: undefined,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currentUserDisplayName: undefined,
                iouReportOwnerEmail,
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList,
                doesEmployeePersonalDetailExist: true,
                reportTransactions: [],
                hasOwnedPaidPolicy: false,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
            });

            // Verify the function returns a valid result (not undefined)
            expect(result).toBeDefined();
            expect(result?.policyID).toBeDefined();
            expect(result?.workspaceChatReportID).toBeDefined();

            // The explicit doesEmployeePersonalDetailExist=true is forwarded to createPolicyExpenseChats, so the
            // employee's success-data participant is kept ({}) even though the employee is absent from PERSONAL_DETAILS_LIST.
            const writeArgs = apiWriteSpy.mock.calls.at(0)?.at(2);
            expect(writeArgs).toHaveProperty('successData', expect.arrayContaining([expect.objectContaining({value: expect.objectContaining({participants: {[employeeAccountID]: {}}})})]));

            apiWriteSpy.mockRestore();
            isIOUReportUsingReportSpy.mockRestore();
        });

        it('should clear iouReportID on the old DM chat optimistically and restore it on failure', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});
            await waitForBatchedUpdates();

            const employeeAccountID = 400;
            const iouReportOwnerEmail = 'employee@example.com';
            const oldChatReportID = '901';
            const movedIouReportID = '900';

            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: movedIouReportID,
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: employeeAccountID,
                chatReportID: oldChatReportID,
                policyID: 'oldPolicyID',
                currency: CONST.CURRENCY.USD,
                total: 1500,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await waitForBatchedUpdates();

            const isIOUReportUsingReportSpy = jest.spyOn(ReportUtils, 'isIOUReportUsingReport').mockReturnValue(true);
            const apiWriteSpy = jest.spyOn(APIModule, 'write').mockImplementation(() => Promise.resolve());

            Policy.createWorkspaceFromIOUPayment({
                iouReport,
                reportPreviewAction: undefined,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currentUserDisplayName: undefined,
                iouReportOwnerEmail,
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList: {},
                doesEmployeePersonalDetailExist: false,
                reportTransactions: [],
                hasOwnedPaidPolicy: false,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
            });
            await waitForBatchedUpdates();

            const writeOptions = requireRecord(requireCallArgument(apiWriteSpy.mock.calls.at(0), 2));

            const oldChatKey = `${ONYXKEYS.COLLECTION.REPORT}${oldChatReportID}`;
            const optimisticOldChatUpdate = requireRecordArrayProperty(writeOptions, 'optimisticData').find(
                (update) => requireStringProperty(update, 'key') === oldChatKey && readProperty(readProperty(update, 'value'), 'iouReportID') !== undefined,
            );
            const failureOldChatUpdate = requireRecordArrayProperty(writeOptions, 'failureData').find(
                (update) => requireStringProperty(update, 'key') === oldChatKey && readProperty(readProperty(update, 'value'), 'iouReportID') !== undefined,
            );

            // Optimistic update should clear the dangling pointer so a fresh IOU report is built
            // for the next expense in this DM (the moved report otherwise gets reused via getMoneyRequestInformation).
            expect(optimisticOldChatUpdate).toBeDefined();
            expect(readProperty(readProperty(optimisticOldChatUpdate, 'value'), 'iouReportID')).toBeNull();
            expect(readProperty(readProperty(optimisticOldChatUpdate, 'value'), 'hasOutstandingChildRequest')).toBe(false);

            // Failure rollback must restore the previous iouReportID so the DM chat is back to its prior state.
            expect(failureOldChatUpdate).toBeDefined();
            expect(readProperty(readProperty(failureOldChatUpdate, 'value'), 'iouReportID')).toBe(movedIouReportID);
            expect(readProperty(readProperty(failureOldChatUpdate, 'value'), 'hasOutstandingChildRequest')).toBe(true);

            apiWriteSpy.mockRestore();
            isIOUReportUsingReportSpy.mockRestore();
        });

        it('should negate the converted transaction amounts on the optimistic data so the expense-report table total stays positive', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {email: ESH_EMAIL, accountID: ESH_ACCOUNT_ID});

            const employeeAccountID = 400;
            const iouReportOwnerEmail = 'employee@example.com';

            const iouReport: Report = {
                ...createRandomReport(1, undefined),
                reportID: '900',
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: employeeAccountID,
                chatReportID: '901',
                policyID: 'oldPolicyID',
                currency: CONST.CURRENCY.USD,
                total: 5000,
                reimbursableTotal: 5000,
                nonReimbursableTotal: 0,
                unheldTotal: 5000,
                unheldReimbursableTotal: 5000,
                unheldNonReimbursableTotal: 0,
            };

            const transaction: Transaction = {
                ...createRandomTransaction(900),
                transactionID: 'transaction900',
                reportID: iouReport.reportID,
                amount: 5000,
                modifiedAmount: '',
                convertedAmount: 6000,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
            await waitForBatchedUpdates();

            Policy.createWorkspaceFromIOUPayment({
                iouReport,
                reportPreviewAction: undefined,
                currentUserAccountID: ESH_ACCOUNT_ID,
                currentUserEmail: ESH_EMAIL,
                currentUserDisplayName: undefined,
                iouReportOwnerEmail,
                currentUserLocalCurrency: CONST.CURRENCY.USD,
                lastWorkspaceNumber: undefined,
                localeTranslate: TestHelper.translateLocal,
                reportActionsList: {},
                doesEmployeePersonalDetailExist: false,
                reportTransactions: [transaction],
                hasOwnedPaidPolicy: false,
                rules: undefined,
                expenseData: emptyIOUExpenseData,
            });
            await waitForBatchedUpdates();

            // Optimistic merge: read the stored transaction from Onyx
            const optimisticTransaction: OnyxEntry<Transaction> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(optimisticTransaction?.amount).toBe(-5000);
            expect(optimisticTransaction?.convertedAmount).toBe(-6000);

            // The optimistic report merge has to flip every total column too, not just `total`, because the Total on
            // screen is read from `reimbursableTotal` in preference to `total`.
            const optimisticReport: OnyxEntry<Report> = await new Promise((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                    callback: (value) => {
                        connection.unsubscribe();
                        resolve(value);
                    },
                });
            });

            expect(optimisticReport?.type).toBe(CONST.REPORT.TYPE.EXPENSE);
            expect(optimisticReport?.total).toBe(-5000);
            expect(optimisticReport?.reimbursableTotal).toBe(-5000);
            expect(optimisticReport?.unheldTotal).toBe(-5000);
            expect(optimisticReport?.unheldReimbursableTotal).toBe(-5000);

            // `toBe` is `Object.is`, so the already-zero columns have to be matched as -0.
            expect(optimisticReport?.nonReimbursableTotal).toBe(-0);
            expect(optimisticReport?.unheldNonReimbursableTotal).toBe(-0);

            // And the Total rendered for the converted report is positive rather than -$50.00
            expect(ReportUtils.getMoneyRequestSpendBreakdown(optimisticReport).totalDisplaySpend).toBe(5000);
        });

        describe('with a P2P distance expense', () => {
            const reportID = 'iouDistanceReport';
            const transactionID = 'iouDistanceTransaction';
            const ownerLogin = 'iou-distance-owner@example.com';
            const distanceInMiles = 10;
            const defaultRate = CONST.CUSTOM_UNITS.MILEAGE_IRS_RATE * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET;
            const iouAction: ReportAction = {
                reportActionID: 'iouDistanceAction',
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 1,
                created: '2026-03-15 00:00:00.000',
                originalMessage: {IOUTransactionID: transactionID, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 500, currency: CONST.CURRENCY.USD},
            };

            async function createWorkspaceFromDistanceIOU(p2pRate: number) {
                const transaction: Transaction = {
                    transactionID,
                    reportID,
                    created: '2026-03-15',
                    amount: p2pRate * distanceInMiles,
                    currency: CONST.CURRENCY.USD,
                    merchant: `${distanceInMiles}.00 mi @ $${p2pRate / 100} / mi`,
                    reimbursable: true,
                    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL,
                    comment: {
                        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
                        customUnit: {
                            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                            customUnitRateID: CONST.CUSTOM_UNITS.FAKE_P2P_ID,
                            defaultP2PRate: p2pRate,
                            quantity: distanceInMiles,
                            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                        },
                    },
                };
                const iouReport: Report = {
                    ...createRandomReport(1, undefined),
                    reportID,
                    chatReportID: 'iouDistanceChat',
                    type: CONST.REPORT.TYPE.IOU,
                    policyID: 'oldPolicyID',
                    currency: CONST.CURRENCY.USD,
                    total: transaction.amount,
                    unheldTotal: transaction.amount,
                    transactionCount: 1,
                    ownerAccountID: 1,
                    managerID: ESH_ACCOUNT_ID,
                };
                const reportActions = {[iouAction.reportActionID]: iouAction};
                await Promise.all([
                    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, iouReport),
                    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, reportActions),
                    Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, transaction),
                ]);
                await waitForBatchedUpdates();
                const apiWriteSpy = jest.spyOn(APIModule, 'write');
                mockFetch.pause();

                Policy.createWorkspaceFromIOUPayment({
                    iouReport,
                    reportPreviewAction: undefined,
                    currentUserAccountID: ESH_ACCOUNT_ID,
                    currentUserEmail: ESH_EMAIL,
                    currentUserDisplayName: undefined,
                    iouReportOwnerEmail: ownerLogin,
                    currentUserLocalCurrency: CONST.CURRENCY.USD,
                    lastWorkspaceNumber: undefined,
                    localeTranslate: TestHelper.translateLocal,
                    reportActionsList: {},
                    doesEmployeePersonalDetailExist: false,
                    reportTransactions: [transaction],
                    hasOwnedPaidPolicy: false,
                    rules: undefined,
                    expenseData: {...emptyIOUExpenseData, reportActions},
                });
                await waitForBatchedUpdates();

                const call = apiWriteSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.CREATE_WORKSPACE_FROM_IOU_PAYMENT);
                apiWriteSpy.mockRestore();
                const params = requireRecord(requireCallArgument(call, 1));
                const distanceRateUpdatedReportActionID = readProperty(params, 'distanceRateUpdatedReportActionID');
                const threadMap = parseJSONRecord(readProperty(params, 'transactionIDToReportActionAndThreadData'));
                return {transaction, distanceRateUpdatedReportActionID, threadEntry: readProperty(threadMap, transactionID)};
            }

            afterEach(async () => {
                mockFetch.succeed();
                await mockFetch.resume();
            });

            it('reprices the expense onto the new workspace default rate and sends the optimistic action IDs', async () => {
                // Given an IOU distance expense on a $0.50 P2P rate, which the new workspace's default rate doesn't match
                // When the payer pays the IOU by creating a new workspace
                const {distanceRateUpdatedReportActionID, threadEntry} = await createWorkspaceFromDistanceIOU(50);

                // Then the expense moves to the default rate with its new price, and the report total includes it
                const repricedAmount = -defaultRate * distanceInMiles;
                const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
                expect(updatedTransaction?.comment?.customUnit?.customUnitRateID).not.toBe(CONST.CUSTOM_UNITS.FAKE_P2P_ID);
                expect(updatedTransaction?.comment?.customUnit?.defaultP2PRate).toBeUndefined();
                expect(updatedTransaction?.modifiedAmount).toBe(repricedAmount);
                expect(updatedTransaction?.modifiedCurrency).toBe(CONST.CURRENCY.USD);
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(repricedAmount);

                // And Concierge explains the new rate on the report, with the action ID sent in the request
                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
                expect(typeof distanceRateUpdatedReportActionID).toBe('string');
                expect(reportActions?.[String(distanceRateUpdatedReportActionID)]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE);

                // And the expense thread, which didn't exist yet, is created with the Concierge price change, and its IDs are sent in the request
                const transactionThreadReportID = requireStringProperty(threadEntry, 'transactionThreadReportID');
                expect(readProperty(threadEntry, 'transactionThreadCreatedReportActionID')).toEqual(expect.any(String));
                const threadActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`);
                expect(threadActions?.[requireStringProperty(threadEntry, 'modifiedExpenseReportActionID')]?.actionName).toBe(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE);

                // And the expense's violations are recalculated for the new workspace, which requires categories
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`)).toEqual(
                    expect.arrayContaining([expect.objectContaining({name: CONST.VIOLATIONS.MISSING_CATEGORY})]),
                );
            });

            it('keeps the price of an expense whose P2P rate matches the default rate and sends no Concierge action IDs', async () => {
                // Given an IOU distance expense whose P2P rate equals the new workspace's default rate
                // When the payer pays the IOU by creating a new workspace
                const {transaction, distanceRateUpdatedReportActionID, threadEntry} = await createWorkspaceFromDistanceIOU(defaultRate);

                // Then the expense keeps its price and the report keeps its total
                const updatedTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
                expect(updatedTransaction?.amount).toBe(-transaction.amount);
                expect(updatedTransaction?.modifiedMerchant).toBeUndefined();
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(-transaction.amount);

                // And the request has no IDs, because a matching rate gets no Concierge messages
                expect(distanceRateUpdatedReportActionID).toBeUndefined();
                expect(threadEntry).toBeUndefined();
            });

            it('restores the IOU expense, its total and removes the new thread and Concierge action when the request fails', async () => {
                // Given an IOU distance expense that is repriced when the payer creates a new workspace
                const {transaction, distanceRateUpdatedReportActionID, threadEntry} = await createWorkspaceFromDistanceIOU(50);
                const transactionThreadReportID = requireStringProperty(threadEntry, 'transactionThreadReportID');

                // When the server rejects the request
                mockFetch.fail();
                await mockFetch.resume();
                await waitForBatchedUpdates();

                // Then the expense is back on its P2P rate with its positive IOU amount and no repriced fields
                const restoredTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
                expect(restoredTransaction?.amount).toBe(transaction.amount);
                expect(restoredTransaction?.comment?.customUnit).toEqual(transaction.comment?.customUnit);
                expect(restoredTransaction?.modifiedMerchant).toBeUndefined();
                expect(restoredTransaction?.transactionThreadReportID).toBeUndefined();

                // And the IOU total is restored, while the new thread and the Concierge action are removed
                expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.total).toBe(transaction.amount);
                expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`)).toBeUndefined();
                const reportActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
                expect(reportActions?.[String(distanceRateUpdatedReportActionID)]).toBeUndefined();
            });
        });
    });

    describe('queueBulkLeavePolicy', () => {
        it('marks the workspaces as leaving and keeps them until the backend removes them', async () => {
            // Given two workspaces the user is a member of
            const firstPolicy = {...createRandomPolicy(1), id: 'bulkLeave1', pendingAction: null};
            const secondPolicy = {...createRandomPolicy(2), id: 'bulkLeave2', pendingAction: null};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${firstPolicy.id}`, firstPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${secondPolicy.id}`, secondPolicy);
            mockFetch?.pause?.();

            // When the user leaves both at once
            Policy.queueBulkLeavePolicy(ESH_EMAIL, [firstPolicy, secondPolicy]);
            await waitForBatchedUpdates();

            // Then both show as pending removal while the request is queued
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${firstPolicy.id}`))?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${secondPolicy.id}`))?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

            // And they are still there after the request succeeds, because the queued job removes them later
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${firstPolicy.id}`)).toBeDefined();
            expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${secondPolicy.id}`)).toBeDefined();
        });

        it('restores the workspaces with an error when the request fails', async () => {
            // Given a workspace the user is a member of
            const policy = {...createRandomPolicy(3), id: 'bulkLeaveFail', pendingAction: null};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When leaving it fails
            mockFetch?.fail?.();
            Policy.queueBulkLeavePolicy(ESH_EMAIL, [policy]);
            await waitForBatchedUpdates();

            // Then the workspace is no longer pending removal and the user sees why
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.pendingAction).toBeFalsy();
            expect(updatedPolicy?.employeeList?.[ESH_EMAIL]?.errors).toBeTruthy();
        });
    });

    describe('queueBulkArchivePolicy', () => {
        it('archives the workspaces right away', async () => {
            // Given two workspaces the user owns
            const firstPolicy = {...createRandomPolicy(4), id: 'bulkArchive1', archivedDate: undefined};
            const secondPolicy = {...createRandomPolicy(5), id: 'bulkArchive2', archivedDate: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${firstPolicy.id}`, firstPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${secondPolicy.id}`, secondPolicy);

            // When both are archived at once
            Policy.queueBulkArchivePolicy([firstPolicy.id, secondPolicy.id]);
            await waitForBatchedUpdates();

            // Then both are archived and no longer pending once the request succeeds
            for (const policyID of [firstPolicy.id, secondPolicy.id]) {
                const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
                expect(updatedPolicy?.archivedDate).toBeTruthy();
                expect(updatedPolicy?.pendingAction).toBeFalsy();
            }
        });

        it('restores the archived workspaces with an error when the request fails', async () => {
            // Given a workspace the user owns
            const policy = {...createRandomPolicy(6), id: 'bulkArchiveFail', archivedDate: undefined};
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);

            // When archiving it fails
            mockFetch?.fail?.();
            Policy.queueBulkArchivePolicy([policy.id]);
            await waitForBatchedUpdates();

            // Then the workspace is active again and shows the error
            const updatedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
            expect(updatedPolicy?.archivedDate).toBeFalsy();
            expect(updatedPolicy?.errors).toBeTruthy();
        });
    });

    describe('openPolicyReceiptPartnersPage', () => {
        const policy = createRandomPolicy(1);
        const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${policy.id}` as const;
        const LOADING_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_RECEIPT_PARTNERS}${policy.id}` as const;

        afterEach(async () => {
            NetworkState.setForceOffline(false);
            mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('sets the loading flag while the request is in flight and clears it when the request finishes, without writing the policy', async () => {
            // Given a workspace, subscribers watching it, and a request that hasn't been answered yet
            await Onyx.set(POLICY_KEY, policy);
            let policyWrites = 0;
            const connection = Onyx.connect({
                key: POLICY_KEY,
                callback: () => {
                    policyWrites++;
                },
            });
            await waitForBatchedUpdates();
            policyWrites = 0;
            mockFetch.pause?.();

            // When the receipt partners data is requested
            Policy.openPolicyReceiptPartnersPage(policy.id);
            await waitForBatchedUpdates();

            // Then the flag is set, so the Uber card can show a loader
            expect(await getOnyxValue(LOADING_KEY)).toBe(true);

            // When the server answers
            await mockFetch.resume?.();
            await waitForBatchedUpdates();

            // Then the flag is cleared, and the policy was never rewritten, so everything reading it stays idle
            expect(await getOnyxValue(LOADING_KEY)).toBe(false);
            expect(policyWrites).toBe(0);
            connection.unsubscribe();
        });

        it('clears the loading flag when the request fails', async () => {
            // Given a request that will fail
            mockFetch.fail?.();

            // When the receipt partners data is requested
            Policy.openPolicyReceiptPartnersPage(policy.id);
            await waitForBatchedUpdates();

            // Then the flag is cleared, so the Uber card isn't stuck on a loader
            expect(await getOnyxValue(LOADING_KEY)).toBe(false);
        });

        it('clears the loading flag when the server returns an HTTP error', async () => {
            // Given a server that answers with a 500, which the read resolves with an error code instead of throwing
            mockFetch.mockImplementationOnce(() => Promise.resolve(createMock<Response>({ok: false, status: 500, statusText: 'Internal Server Error'})));

            // When the receipt partners data is requested
            Policy.openPolicyReceiptPartnersPage(policy.id);
            await waitForBatchedUpdates();

            // Then the flag is cleared, so the Uber card isn't stuck on a loader
            expect(await getOnyxValue(LOADING_KEY)).toBe(false);
        });

        it('does not set the loading flag offline', async () => {
            // Given the user is offline, where a read applies none of its Onyx data
            await Onyx.set(LOADING_KEY, null);
            NetworkState.setForceOffline(true);

            // When the receipt partners data is requested
            Policy.openPolicyReceiptPartnersPage(policy.id);
            await waitForBatchedUpdates();

            // Then the flag is never set, so it can't be left stuck on with nothing to clear it
            expect(await getOnyxValue(LOADING_KEY)).toBeUndefined();
        });
    });
});
