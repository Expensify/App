/* eslint-disable @typescript-eslint/naming-convention -- test fixtures use backend-shaped object keys that don't follow camelCase: email addresses for PolicyEmployeeList entries and human-readable names / 'GL Code' for PolicyCategories */
import {act, renderHook, waitFor} from '@testing-library/react-native';

import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';

import useGettingStartedItems from '@pages/home/GettingStartedSection/hooks/useGettingStartedItems';

import CONST from '@src/CONST';
import type {OnboardingAccounting} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyCategories, PolicyCategory} from '@src/types/onyx';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import {getGlobalFetchMock} from '../../utils/TestHelper';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string, params?: Record<string, string>) => {
            if (params && 'integrationName' in params) {
                return `${key}:${params.integrationName}`;
            }
            return key;
        }),
    })),
);

jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: false})));

const useResponsiveLayoutMock = jest.requireMock<jest.Mock>('@hooks/useResponsiveLayout');

jest.mock('@userActions/Policy/Category', () => ({enablePolicyCategories: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({enableCompanyCards: jest.fn(), enableExpensifyCard: jest.fn(), enablePolicyConnections: jest.fn(), enablePolicyRules: jest.fn()}));
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({startMoneyRequest: jest.fn()}));
jest.mock('@libs/actions/Policy/Rules', () => ({getPolicyRules: jest.fn()}));

const {startMoneyRequest} = jest.requireMock<{startMoneyRequest: jest.Mock}>('@libs/actions/IOU/MoneyRequest');

const POLICY_ID = '1';

const CURRENT_USER_ACCOUNT_ID = 5;

// Trial dates relative to today so the 60-day Getting Started window check
// (isWithinGettingStartedPeriod) doesn't drift out of bounds as wall time
// passes. The previously-hardcoded values passed at landing time but started
// failing 60+ days later when the trial cutoff swept past them.
const RECENT_TRIAL_START = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
const FUTURE_TRIAL_END = new Date(Date.now() + 23 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';

function buildPolicy(overrides: Partial<Policy> = {}): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, 'Test Workspace'),
        id: POLICY_ID,
        pendingAction: undefined,
        role: CONST.POLICY.ROLE.ADMIN,
        areCategoriesEnabled: true,
        areCompanyCardsEnabled: false,
        areRulesEnabled: false,
        connections: undefined,
        rules: undefined,
        customRules: undefined,
        ...overrides,
    };
}

function buildDefaultCategories(overrides: Record<string, Partial<PolicyCategory>> = {}): PolicyCategories {
    return Object.fromEntries(
        Object.values(CONST.POLICY.DEFAULT_CATEGORIES).map((name) => [
            name,
            {name, enabled: true, unencodedName: name, areCommentsRequired: false, 'GL Code': '', externalID: '', origin: '', previousCategoryName: undefined, ...overrides[name]},
        ]),
    );
}

async function addOwnExpense() {
    await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r1`, {reportID: 'r1', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: CURRENT_USER_ACCOUNT_ID});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {transactionID: '1', reportID: 'r1'});
}

async function setupTrackWorkspaceScenario(overrides: {policy?: Partial<Policy>; firstDayTrial?: string; lastDayTrial?: string; intentSource?: 'introSelected' | 'onboardingPurpose'} = {}) {
    // New workspaces enable Categories by default, so keep the categories step visible unless a test opts out.
    const policy = buildPolicy({areCategoriesEnabled: true, ...overrides.policy});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

    if (overrides.intentSource === 'onboardingPurpose') {
        await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE);
    } else {
        await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE});
    }

    await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);

    const now = new Date();
    const firstDay = overrides.firstDayTrial ?? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    const lastDay = overrides.lastDayTrial ?? new Date(now.getTime() + 23 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDay);
    await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDay);

    await waitForBatchedUpdates();
}

async function setupTrackPersonalScenario(overrides: {policy?: Partial<Policy>; firstDayTrial?: string; lastDayTrial?: string; intentSource?: 'introSelected' | 'onboardingPurpose'} = {}) {
    const policy = buildPolicy(overrides.policy);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);

    if (overrides.intentSource === 'onboardingPurpose') {
        await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.TRACK_PERSONAL);
    } else {
        await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL});
    }

    await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);

    const now = new Date();
    const firstDay = overrides.firstDayTrial ?? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    const lastDay = overrides.lastDayTrial ?? new Date(now.getTime() + 23 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDay);
    await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDay);

    await waitForBatchedUpdates();
}

/**
 * Builds a DB-style timestamp (UTC, no timezone suffix) the given number of days in the past, matching what
 * `DateUtils.getDBTime` writes to `policy.created`.
 */
function daysAgoDBTime(days: number): string {
    return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').replace('Z', '');
}

/**
 * The Submit intent runs on a free `submit` workspace, so unlike the other intents there is no free trial and
 * NVP_FIRST_DAY_FREE_TRIAL is unset. The 60-day window is anchored on the Submit workspace's own creation time instead.
 */
async function setupSubmitScenario(
    overrides: {
        policy?: Partial<Policy>;
        firstPolicyCreatedDate?: string;
        firstDayTrial?: string;
        intent?: typeof CONST.ONBOARDING_CHOICES.EMPLOYER | typeof CONST.ONBOARDING_CHOICES.SUBMIT;
        intentSource?: 'introSelected' | 'onboardingPurpose';
    } = {},
) {
    // Submit workspaces use a flat role model: `getRoleForCallerOnNewPolicy` gives even the creator the `editor` role, so a
    // realistic fixture must be `editor` + owned by the current user. Building it as an admin would hide the fact that
    // `isPolicyAdmin` can never gate this intent.
    // New workspaces enable Categories by default, so keep the categories step visible unless a test opts out.
    const policy = buildPolicy({
        type: CONST.POLICY.TYPE.SUBMIT,
        role: CONST.POLICY.ROLE.EDITOR,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        areCategoriesEnabled: true,
        // The 60-day window is anchored on this, so a realistic fixture must carry a creation time.
        created: daysAgoDBTime(7),
        ...overrides.policy,
    });
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
    await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});

    const intent = overrides.intent ?? CONST.ONBOARDING_CHOICES.EMPLOYER;
    if (overrides.intentSource === 'onboardingPurpose') {
        await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, intent);
    } else {
        await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: intent});
    }

    await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);

    const createdDate = overrides.firstPolicyCreatedDate ?? new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    await Onyx.merge(ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE, createdDate);

    if (overrides.firstDayTrial) {
        await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, overrides.firstDayTrial);
    }

    await waitForBatchedUpdates();
}

async function setupManageTeamScenario(overrides: {policy?: Partial<Policy>; accounting?: OnboardingAccounting; firstDayTrial?: string; lastDayTrial?: string} = {}) {
    // New workspaces enable Categories by default, so keep the categories step visible unless a test opts out.
    const policy = buildPolicy({areCategoriesEnabled: true, ...overrides.policy});
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
    await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
    await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);

    if (overrides.accounting !== undefined) {
        await Onyx.merge(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, overrides.accounting);
    }

    const now = new Date();
    const firstDay = overrides.firstDayTrial ?? new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    const lastDay = overrides.lastDayTrial ?? new Date(now.getTime() + 23 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
    await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, firstDay);
    await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, lastDay);

    await waitForBatchedUpdates();
}

describe('useGettingStartedItems', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        // When rules are enabled, the hook sends GetRules, so mock fetch to keep that request off the real network.
        global.fetch = getGlobalFetchMock();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    describe('visibility rules', () => {
        it('should return no items when onboarding intent is not MANAGE_TEAM', async () => {
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.PERSONAL_SPEND});
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            const policy = buildPolicy();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, FUTURE_TRIAL_END);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(false);
            expect(result.current.items).toEqual([]);
        });

        it('should return no items when ONBOARDING_PURPOSE_SELECTED is set to a non-manage-team value and NVP_INTRO_SELECTED is not loaded', async () => {
            await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.LOOKING_AROUND);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            const policy = buildPolicy();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, FUTURE_TRIAL_END);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(false);
        });

        it('should use NVP_INTRO_SELECTED.choice as primary source for intent detection', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.length).toBeGreaterThan(0);
        });

        it('should fall back to ONBOARDING_PURPOSE_SELECTED when NVP_INTRO_SELECTED is not available', async () => {
            await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            const policy = buildPolicy({areCategoriesEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, FUTURE_TRIAL_END);
            await Onyx.merge(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, CONST.POLICY.CONNECTIONS.NAME.QBO);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            // The hook reads ONBOARDING_PURPOSE_SELECTED via a separate useOnyx
            // subscription whose callback can land a tick after the others; poll
            // with waitFor instead of relying on a single batched-updates flush.
            await waitFor(() => expect(result.current.shouldShowSection).toBe(true));
        });

        it('should be hidden after 60 days from NVP_FIRST_DAY_FREE_TRIAL', async () => {
            const sixtyOneDaysAgo = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
            const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                firstDayTrial: sixtyOneDaysAgo,
                lastDayTrial: thirtyDaysAgo,
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(false);
        });

        it('should be visible within 60 days from NVP_FIRST_DAY_FREE_TRIAL', async () => {
            const fiftyNineDaysAgo = new Date(Date.now() - 59 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
            const twentyNineDaysAgo = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                firstDayTrial: fiftyNineDaysAgo,
                lastDayTrial: twentyNineDaysAgo,
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
        });

        it('should be visible when the trial has just started and the device clock is behind', async () => {
            // Given a new workspace whose trial start, stamped by the server, is a minute ahead of the device clock
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                firstDayTrial: DateUtils.getDBTime(Date.now() + CONST.DATE.SECONDS_PER_MINUTE * CONST.MILLISECONDS_PER_SECOND),
            });

            // When Home renders
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the section shows right away, because Home doesn't render again when the device clock reaches the start
            expect(result.current.shouldShowSection).toBe(true);
        });

        it('should be hidden when NVP_FIRST_DAY_FREE_TRIAL is not set (not a new sign-up)', async () => {
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            const policy = buildPolicy();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, CONST.POLICY.CONNECTIONS.NAME.QBO);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(false);
        });
    });

    describe('row 1 - Create a workspace', () => {
        it('should always be present for manage-team intent', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
            expect(createWorkspaceItem).toBeDefined();
        });

        it('should always be checked (completed)', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
            expect(createWorkspaceItem?.isComplete).toBe(true);
        });

        it('should be the first item', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.items.at(0)?.key).toBe('createWorkspace');
        });

        it('should navigate to the workspace overview route', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
            expect(createWorkspaceItem?.route).toBe(ROUTES.WORKSPACE_OVERVIEW.getRoute(POLICY_ID));
        });
    });

    describe('row 2a - Connect to [accounting system]', () => {
        it.each(['dualEntry', 'campfire', 'digits', 'zohoBooks', 'businessCentral', 'odoo', 'count'] as const)(
            'keeps the Connect step for client-side %s identity after transient state resets',
            async (connectionName) => {
                // Given the server stores Other while the submitted client-side selection keeps the connector ID
                await setupManageTeamScenario({accounting: 'other', policy: {areConnectionsEnabled: true}});
                await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {userReportedIntegration: 'other'});
                await Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, connectionName);
                const firstVisit = renderHook(() => useGettingStartedItems());
                await waitForBatchedUpdates();
                const connectItem = firstVisit.result.current.items.find((item) => item.key === 'connectAccounting');
                expect(connectItem?.label).toContain(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]);
                expect(connectItem?.isComplete).toBe(false);

                // When transient onboarding fields are cleared and Home remounts
                firstVisit.unmount();
                await Onyx.set(ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT, null);
                await Onyx.set(ONYXKEYS.ONBOARDING_POLICY_ID, null);
                const nextVisit = renderHook(() => useGettingStartedItems());
                await waitForBatchedUpdates();

                // Then the local preference still offers Connect without pretending that a connection succeeded
                expect(nextVisit.result.current.items.find((item) => item.key === 'connectAccounting')?.label).toContain(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]);
                expect(nextVisit.result.current.items.find((item) => item.key === 'connectAccounting')?.isComplete).toBe(false);
            },
        );

        const directConnectIntegrations = [
            {key: CONST.POLICY.CONNECTIONS.NAME.QBO, name: 'QuickBooks Online'},
            {key: CONST.POLICY.CONNECTIONS.NAME.QBD, name: 'QuickBooks Desktop'},
            {key: CONST.POLICY.CONNECTIONS.NAME.XERO, name: 'Xero'},
            {key: CONST.POLICY.CONNECTIONS.NAME.NETSUITE, name: 'NetSuite'},
            {key: CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT, name: 'Sage Intacct'},
        ];

        it.each(directConnectIntegrations)('should show "Connect to $name" when user selected $key in onboarding', async ({key, name}) => {
            await setupManageTeamScenario({accounting: key, policy: {areConnectionsEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem).toBeDefined();
            expect(connectItem?.label).toContain(name);
        });

        it('should navigate to the Connect page of the integration picked in onboarding', async () => {
            // Given a user who picked QuickBooks Online in onboarding and hasn't connected it yet
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areConnectionsEnabled: true}});

            // When the getting started items are built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the step opens the Connections page and then the QuickBooks Online Connect page over it, so Back passes through Connections to Home
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            connectItem?.onPress?.();
            expect(navigateSpy).toHaveBeenNthCalledWith(1, ROUTES.POLICY_ACCOUNTING.getRoute(POLICY_ID));
            expect(navigateSpy).toHaveBeenNthCalledWith(2, ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.QBO));
            navigateSpy.mockRestore();
            microtaskQueueSpy.mockRestore();
        });

        it('should route to Connections instead of Connect while the initial QBO sync is in progress', async () => {
            // Given an incomplete QBO connection whose initial sync is still running
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areConnectionsEnabled: true}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${POLICY_ID}`, {
                connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBO,
                timestamp: new Date().toISOString(),
            });

            // When Home builds the item and the admin tries to open it
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            connectItem?.onPress?.();

            // Then the item uses Connections to show the sync, without opening Connect or marking setup complete
            expect(connectItem?.route).toBe(ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING));
            expect(connectItem?.isComplete).toBe(false);
            expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.QBO));
            navigateSpy.mockRestore();
            microtaskQueueSpy.mockRestore();
        });

        it('should still navigate to the Connect page while an HR sync is in progress', async () => {
            // Given a user who picked QuickBooks Online while a Gusto sync writes to the same sync progress key
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areConnectionsEnabled: true}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${POLICY_ID}`, {
                connectionName: CONST.POLICY.CONNECTIONS.NAME.GUSTO,
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE,
                timestamp: new Date().toISOString(),
            });

            // When Home builds the item and the admin opens it
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            connectItem?.onPress?.();

            // Then the QuickBooks Online Connect page still opens, since an HR sync doesn't connect accounting
            expect(navigateSpy).toHaveBeenNthCalledWith(2, ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.QBO));
            navigateSpy.mockRestore();
            microtaskQueueSpy.mockRestore();
        });

        it('should route to Connections while the initial QBO sync runs even if an HR sync wrote the latest progress', async () => {
            // Given a QBO connection that has credentials but no imported data yet, while a Gusto sync wrote the shared sync progress key
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areConnectionsEnabled: true,
                    connections: createMock<NonNullable<Policy['connections']>>({[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {credentials: {companyID: 'companyID'}}}}),
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${POLICY_ID}`, {
                connectionName: CONST.POLICY.CONNECTIONS.NAME.GUSTO,
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_TITLE,
                timestamp: new Date().toISOString(),
            });

            // When Home builds the item and the admin opens it
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            connectItem?.onPress?.();

            // Then the item uses Connections to show the QBO sync, since the Connect page can't detect it from the Gusto progress
            expect(connectItem?.route).toBe(ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING));
            expect(navigateSpy).not.toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.QBO));
            navigateSpy.mockRestore();
            microtaskQueueSpy.mockRestore();
        });

        it('should navigate to the Intuit Enterprise Suite Connect page when the user picked it in onboarding', async () => {
            // Given a user who picked Intuit Enterprise Suite, which onboarding reports by its own name while it connects through QBO
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE, policy: {areConnectionsEnabled: true}});

            // When the getting started items are built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the step opens the QBO Connect page in its Intuit Enterprise Suite variant
            const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            const microtaskQueueSpy = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((callback: () => void) => callback());
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            connectItem?.onPress?.();
            expect(navigateSpy).toHaveBeenLastCalledWith(ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.QBO, true));
            navigateSpy.mockRestore();
            microtaskQueueSpy.mockRestore();
        });

        it('should navigate to workspace accounting route when the integration has no Connect page', async () => {
            // Given a user who picked NetSuite, which starts its own setup pages instead of the Connect page
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.NETSUITE, policy: {areConnectionsEnabled: true}});

            // When the getting started items are built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the step still opens the accounting tab of the Connections page
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem?.route).toBe(ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING));
        });

        it('should show "Connect to Intuit Enterprise Suite" from the server copy when the local onboarding key was cleared', async () => {
            // Given a user who picked Intuit Enterprise Suite in onboarding, after "Clear cache and restart" wiped the local
            // onboarding key and only the server's nvp_introSelected still holds the choice
            await setupManageTeamScenario({policy: {areConnectionsEnabled: true}});
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {userReportedIntegration: CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE});
            await waitForBatchedUpdates();

            // When the checklist is built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then it still offers to connect the chosen software instead of falling back to customizing categories
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem?.label).toContain('Intuit Enterprise Suite');
            expect(result.current.items.find((item) => item.key === 'customizeCategories')).toBeUndefined();
        });

        it('should prefer the server copy over the local onboarding key', async () => {
            // Given a stale local onboarding key that disagrees with the server's nvp_introSelected
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.XERO, policy: {areConnectionsEnabled: true}});
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {userReportedIntegration: CONST.POLICY.CONNECTIONS.NAME.QBO});
            await waitForBatchedUpdates();

            // When the checklist is built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the server value wins, because it is the one that survives sign out and other devices
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem?.label).toContain('QuickBooks Online');
        });

        it('should be not completed when workspace has no accounting connection', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areConnectionsEnabled: true, connections: undefined},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem?.isComplete).toBe(false);
        });

        it('should be completed when workspace has a successful accounting connection', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areConnectionsEnabled: true,

                    // Keep an incomplete card row so the section stays visible; it hides once every item is complete.
                    areCompanyCardsEnabled: true,
                    connections: createMock<NonNullable<Policy['connections']>>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {},
                            data: {},
                            lastSync: {isConnected: true},
                        },
                    }),
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            await waitFor(() => {
                const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
                expect(connectItem?.isComplete).toBe(true);
            });
        });

        it('should not be completed when the initial connection attempt failed', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areConnectionsEnabled: true,
                    connections: createMock<NonNullable<Policy['connections']>>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {},
                            data: {},
                            lastSync: {isConnected: false},
                        },
                    }),
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem?.isComplete).toBe(false);
        });

        it('should stay completed when a previously successful connection later breaks', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areConnectionsEnabled: true,

                    // Keep an incomplete card row so the section stays visible; it hides once every item is complete.
                    areCompanyCardsEnabled: true,
                    connections: createMock<NonNullable<Policy['connections']>>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {},
                            data: {},
                            lastSync: {isConnected: false, successfulDate: '2024-01-01'},
                        },
                    }),
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            await waitFor(() => {
                const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
                expect(connectItem?.isComplete).toBe(true);
            });
        });

        it('should not show the categories row when showing the connect row', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areConnectionsEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem).toBeUndefined();
        });

        it('should show generic "Connect to accounting" when reportedIntegration is not set but a connection already exists (e.g. cache cleared after connecting)', async () => {
            await setupManageTeamScenario({
                policy: {
                    areConnectionsEnabled: true,

                    // Keep an incomplete card row so the section stays visible; it hides once every item is complete.
                    areCompanyCardsEnabled: true,
                    connections: createMock<NonNullable<Policy['connections']>>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {},
                            data: {},
                            lastSync: {isConnected: true},
                        },
                    }),
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            await waitFor(() => {
                const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
                expect(connectItem).toBeDefined();
                expect(connectItem?.label).toContain('connectAccountingDefault');
            });
        });

        it('should show "Customize accounting categories" when reportedIntegration is not set and no connections exist (e.g. cache cleared before connecting)', async () => {
            await setupManageTeamScenario({policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem).toBeDefined();
        });

        it('should still show the connect accounting row when connections feature is disabled but an existing connection makes the row visible', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areConnectionsEnabled: false,

                    // Keep an incomplete card row so the section stays visible; it hides once every item is complete.
                    areCompanyCardsEnabled: true,
                    connections: createMock<NonNullable<Policy['connections']>>({
                        [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                            config: {},
                            data: {},
                            lastSync: {isConnected: true},
                        },
                    }),
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            await waitFor(() => {
                const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
                expect(connectItem).toBeDefined();
            });
        });
    });

    describe('row 2b - Customize accounting categories', () => {
        const categoriesIntegrations = ['sap', 'oracle', 'microsoftDynamics', 'other', 'none'];

        it.each(categoriesIntegrations)('should show "Customize accounting categories" when accounting choice is %s', async (accounting) => {
            await setupManageTeamScenario({accounting, policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem).toBeDefined();
        });

        it('should show "Customize accounting categories" (not "Connect to accounting") for "other" even when the connections feature is enabled', async () => {
            // Selecting "Other" during onboarding enables the connections feature (areConnectionsEnabled: true) without a real
            // connection, so the row must still route to categories rather than back to the unsupported integration list.
            await setupManageTeamScenario({accounting: 'other', policy: {areConnectionsEnabled: true, areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(categoriesItem).toBeDefined();
            expect(categoriesItem?.route).toBe(ROUTES.WORKSPACE_CATEGORIES.getRoute(POLICY_ID));
            expect(connectItem).toBeUndefined();
        });

        it('should show the categories row when categories feature is enabled', async () => {
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem).toBeDefined();
        });

        it('should not show the categories row when categories feature is not enabled', async () => {
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: false}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem).toBeUndefined();
        });

        it('should navigate to workspace categories route', async () => {
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem?.route).toBe(ROUTES.WORKSPACE_CATEGORIES.getRoute(POLICY_ID));
        });

        it('should not show the connect accounting row when showing the categories row', async () => {
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
            expect(connectItem).toBeUndefined();
        });

        it('should be not completed when workspace has only default categories', async () => {
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem?.isComplete).toBe(false);
        });

        it('should be completed when workspace has at least one non-default category', async () => {
            const customCategories: PolicyCategories = {
                'Custom Category': {
                    name: 'Custom Category',
                    enabled: true,
                    unencodedName: 'Custom Category',
                    areCommentsRequired: false,
                    'GL Code': '',
                    externalID: '',
                    origin: '',
                    previousCategoryName: undefined,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategories);

            // Keep an incomplete card row so the section stays visible; it hides once every item is complete.
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true, areCompanyCardsEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            await waitFor(() => {
                const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
                expect(categoriesItem?.isComplete).toBe(true);
            });
        });

        it('should be completed when a default category is disabled', async () => {
            // Given a workspace whose only change from the seeded defaults is one disabled category
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, buildDefaultCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false}}));

            // Keep an incomplete card row so the section stays visible, because it hides once every item is complete.
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true, areCompanyCardsEnabled: true}});

            // When the Getting started items are built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the categories row is complete, because turning off unneeded categories is a way of setting them up
            await waitFor(() => {
                const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
                expect(categoriesItem?.isComplete).toBe(true);
            });
        });

        it('should be not completed when every default category is still enabled', async () => {
            // Given a workspace that still has the untouched seeded categories
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, buildDefaultCategories());
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            // When the Getting started items are built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the categories row stays incomplete, because the to-do must only complete from something the user did
            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem?.isComplete).toBe(false);
        });

        it('should be not completed when the only disabled category is pending deletion', async () => {
            // Given a workspace whose only disabled category is being deleted
            await Onyx.merge(
                `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`,
                buildDefaultCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}),
            );
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            // When the Getting started items are built
            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            // Then the categories row stays incomplete, because a category that is going away is not part of the setup
            const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
            expect(categoriesItem?.isComplete).toBe(false);
        });
    });

    describe('row 3 - Link company cards', () => {
        it('should be shown when the company cards feature is enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: true},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            expect(companyCardsItem).toBeDefined();
        });

        it('should not be shown when company cards feature is not enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            expect(companyCardsItem).toBeUndefined();
        });

        it('should navigate to workspace company cards route', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: true},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            expect(companyCardsItem?.route).toBe(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID));
        });

        it('should be not completed when no company card feed exists', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: true},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            expect(companyCardsItem?.isComplete).toBe(false);
        });
    });

    describe('row 3 (Expensify Card variant) - Issue Expensify cards', () => {
        const WORKSPACE_ACCOUNT_ID = 12345;

        it('should show "Issue Expensify cards" and not "Link company cards" when Expensify Card is enabled and Company cards is not', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false, areExpensifyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            expect(expensifyCardItem).toBeDefined();
            expect(companyCardsItem).toBeUndefined();
        });

        it('should carry the subText and navigate to the workspace Expensify Card route', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false, areExpensifyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            expect(expensifyCardItem?.route).toBe(ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID));
            expect(expensifyCardItem?.subText).toBeTruthy();
        });

        it('should be not completed when the workspace has no Expensify card provisioned', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false, areExpensifyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            expect(expensifyCardItem?.isComplete).toBe(false);
        });

        it('should be completed once the workspace card list contains an issued Expensify Card', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${WORKSPACE_ACCOUNT_ID}_${CONST.EXPENSIFY_CARD.BANK}`, {
                '1234': {cardID: 1234, bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN},
            });
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false, areExpensifyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            expect(expensifyCardItem?.isComplete).toBe(true);
        });

        it('should not be completed by an Expensify Card issued in another workspace whose account ID contains this workspace ID', async () => {
            // `12345` is a substring of `123456`; the exact-key subscription must not let the other workspace's issued card
            // (keyed on `cards_123456_Expensify Card`) mark this workspace's onboarding step complete.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${WORKSPACE_ACCOUNT_ID}6_${CONST.EXPENSIFY_CARD.BANK}`, {
                '9999': {cardID: 9999, bank: CONST.EXPENSIFY_CARD.BANK, state: CONST.EXPENSIFY_CARD.STATE.OPEN},
            });
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false, areExpensifyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            expect(expensifyCardItem?.isComplete).toBe(false);
        });

        it('should show both card rows when both Company cards and Expensify Card are enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: true, areExpensifyCardsEnabled: true, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            expect(companyCardsItem).toBeDefined();
            expect(expensifyCardItem).toBeDefined();
        });

        it('should show no card rows when neither Company cards nor Expensify Card is enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areCompanyCardsEnabled: false, areExpensifyCardsEnabled: false, policyAccountID: WORKSPACE_ACCOUNT_ID},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
            const expensifyCardItem = result.current.items.find((item) => item.key === 'issueExpensifyCards');
            expect(companyCardsItem).toBeUndefined();
            expect(expensifyCardItem).toBeUndefined();
        });
    });

    describe('row - Setup travel', () => {
        it('should be shown when the travel feature is enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {isTravelEnabled: true},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
            expect(travelItem).toBeDefined();
        });

        it('should not be shown when the travel feature is not enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {isTravelEnabled: false},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
            expect(travelItem).toBeUndefined();
        });

        it('should navigate to the workspace travel route', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {isTravelEnabled: true},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
            expect(travelItem?.route).toBe(ROUTES.WORKSPACE_TRAVEL.getRoute(POLICY_ID));
        });

        it('should be not completed when the workspace has not been provisioned with Spotnana', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {isTravelEnabled: true, travelSettings: undefined},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
            expect(travelItem?.isComplete).toBe(false);
        });

        it('should be completed once the workspace is provisioned with a Spotnana company ID', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {isTravelEnabled: true, travelSettings: {spotnanaCompanyID: 'spotnana-company-1'}},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
            expect(travelItem?.isComplete).toBe(true);
        });

        it('should be completed once the workspace is provisioned with an associated Spotnana travel domain account (no Spotnana company ID)', async () => {
            // Real-world Spotnana entity-based provisioning populates associatedTravelDomainAccountID rather
            // than spotnanaCompanyID, so isComplete must not rely on spotnanaCompanyID alone.
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {isTravelEnabled: true, travelSettings: {associatedTravelDomainAccountID: '12345', hasAcceptedTerms: true}},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
            expect(travelItem?.isComplete).toBe(true);
        });
    });

    describe('row 4 - Set up spend rules', () => {
        it('should be shown when areRulesEnabled is true', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem).toBeDefined();
        });

        it('should not be shown when areRulesEnabled is false', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areRulesEnabled: false},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem).toBeUndefined();
        });

        it('should not be included in items when rules feature is not enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areRulesEnabled: false},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem).toBeUndefined();
        });

        it('should navigate to workspace rules route', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem?.route).toBe(ROUTES.WORKSPACE_RULES.getRoute(POLICY_ID));
        });

        it('should be not completed when workspace has default rules only', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areRulesEnabled: true, rules: undefined, customRules: undefined, type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem?.isComplete).toBe(false);
        });

        it('should be completed when workspace has non-default rules', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areRulesEnabled: true,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    rules: createMock<NonNullable<Policy['rules']>>({
                        approvalRules: [
                            {
                                applyWhen: [{condition: 'matches', field: 'amount', value: '1000'}],
                                approver: 'approver@test.com',
                                id: 'rule-1',
                            },
                        ],
                    }),
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem?.isComplete).toBe(true);
        });

        it('should be completed when workspace has custom rules text', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areRulesEnabled: true,
                    type: CONST.POLICY.TYPE.CORPORATE,
                    customRules: 'All expenses over $500 need manager approval',
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const rulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(rulesItem?.isComplete).toBe(true);
        });
    });

    describe('row - Configure approval workflow', () => {
        it('should be shown when the workflows feature is enabled', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areWorkflowsEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem).toBeDefined();
        });

        it('should not be shown when the workflows feature is not enabled', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areWorkflowsEnabled: false}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem).toBeUndefined();
        });

        it('should navigate to the workspace workflows route', async () => {
            await setupManageTeamScenario({accounting: CONST.POLICY.CONNECTIONS.NAME.QBO, policy: {areWorkflowsEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.route).toBe(ROUTES.WORKSPACE_WORKFLOWS.getRoute(POLICY_ID, CONST.TAB.WORKFLOWS.APPROVALS));
        });

        it('should be not completed for the default workflow (approver is the owner, no forwarding, no custom submitters)', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areWorkflowsEnabled: true,
                    owner: 'owner@test.com',
                    approver: undefined,
                    employeeList: {'member@test.com': {email: 'member@test.com', submitsTo: 'owner@test.com'}},
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.isComplete).toBe(false);
        });

        it('should be completed when the first approver differs from the owner', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areWorkflowsEnabled: true, owner: 'owner@test.com', approver: 'manager@test.com'},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.isComplete).toBe(true);
        });

        it('should be completed when the default approver forwards approvals to someone', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areWorkflowsEnabled: true,
                    owner: 'owner@test.com',
                    approver: undefined,
                    employeeList: {'owner@test.com': {email: 'owner@test.com', forwardsTo: 'boss@test.com'}},
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.isComplete).toBe(true);
        });

        it('should be completed when the default approver only forwards approvals above a limit', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areWorkflowsEnabled: true,
                    owner: 'owner@test.com',
                    approver: undefined,
                    employeeList: {'owner@test.com': {email: 'owner@test.com', approvalLimit: 100, overLimitForwardsTo: 'boss@test.com'}},
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.isComplete).toBe(true);
        });

        it('should be completed when a member submits to a non-default approver', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areWorkflowsEnabled: true,
                    owner: 'owner@test.com',
                    approver: undefined,
                    employeeList: {'member@test.com': {email: 'member@test.com', submitsTo: 'lead@test.com'}},
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.isComplete).toBe(true);
        });

        it('should ignore submitters pending deletion when detecting a custom workflow', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areWorkflowsEnabled: true,
                    owner: 'owner@test.com',
                    approver: undefined,
                    employeeList: {
                        'member@test.com': {
                            email: 'member@test.com',
                            submitsTo: 'lead@test.com',
                            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        },
                    },
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const approvalsItem = result.current.items.find((item) => item.key === 'configureApprovals');
            expect(approvalsItem?.isComplete).toBe(false);
        });
    });

    describe('item ordering', () => {
        it('should return items in the correct order: createWorkspace, accounting/categories, companyCards, rules', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areConnectionsEnabled: true, areCompanyCardsEnabled: true, areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const keys = result.current.items.map((item) => item.key);
            expect(keys).toEqual(['createWorkspace', 'connectAccounting', 'linkCompanyCards', 'setupRules']);
        });

        it('should return items in the correct order with categories instead of connect', async () => {
            await setupManageTeamScenario({
                accounting: 'none',
                policy: {areCategoriesEnabled: true, areCompanyCardsEnabled: true, areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const keys = result.current.items.map((item) => item.key);
            expect(keys).toEqual(['createWorkspace', 'customizeCategories', 'linkCompanyCards', 'setupRules']);
        });

        it('should contain only the non-card rows when no card feature and rules are enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {areConnectionsEnabled: true, areCompanyCardsEnabled: false, areExpensifyCardsEnabled: false, areRulesEnabled: false},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const keys = result.current.items.map((item) => item.key);
            expect(keys).toEqual(['createWorkspace', 'connectAccounting']);
        });

        it('should order both card rows as company cards then Expensify cards when both are enabled', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,

                // Rules (setupRules) only render for a control policy, so the type must be CORPORATE here.
                policy: {areConnectionsEnabled: true, areCompanyCardsEnabled: true, areExpensifyCardsEnabled: true, areRulesEnabled: true, type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const keys = result.current.items.map((item) => item.key);
            expect(keys).toEqual(['createWorkspace', 'connectAccounting', 'linkCompanyCards', 'issueExpensifyCards', 'setupRules']);
        });

        it('should place configureApprovals below the card rows and above setupRules', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {
                    areConnectionsEnabled: true,
                    areCompanyCardsEnabled: true,
                    areWorkflowsEnabled: true,
                    areRulesEnabled: true,
                    type: CONST.POLICY.TYPE.CORPORATE,
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            const keys = result.current.items.map((item) => item.key);
            expect(keys).toEqual(['createWorkspace', 'connectAccounting', 'linkCompanyCards', 'configureApprovals', 'setupRules']);
        });
    });

    describe('edge cases', () => {
        it('should fall back to a single create-workspace step when active policy ID is missing', async () => {
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, FUTURE_TRIAL_END);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
            expect(result.current.items.at(0)?.isComplete).toBe(false);
        });

        it('should fall back to a single create-workspace step when the policy is pending deletion', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
            expect(result.current.items.at(0)?.isComplete).toBe(false);
        });

        it('should fall back to a single create-workspace step when policy data does not exist', async () => {
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, 'nonexistent-policy');
            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, FUTURE_TRIAL_END);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
            expect(result.current.items.at(0)?.isComplete).toBe(false);
        });

        it('should fall back to a single create-workspace step when active policy is a personal policy', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {type: CONST.POLICY.TYPE.PERSONAL},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
            expect(result.current.items.at(0)?.isComplete).toBe(false);
        });

        it('should be visible when active policy is a collect (team) policy', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {type: CONST.POLICY.TYPE.TEAM},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.length).toBeGreaterThan(0);
        });

        it('should be visible when active policy is a control (corporate) policy', async () => {
            await setupManageTeamScenario({
                accounting: CONST.POLICY.CONNECTIONS.NAME.QBO,
                policy: {type: CONST.POLICY.TYPE.CORPORATE},
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.length).toBeGreaterThan(0);
        });

        it('should prefer NVP_INTRO_SELECTED over ONBOARDING_PURPOSE_SELECTED when both are set', async () => {
            await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            await Onyx.merge(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.PERSONAL_SPEND);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
            const policy = buildPolicy({areCategoriesEnabled: true});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
            await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.merge(ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL, FUTURE_TRIAL_END);
            await Onyx.merge(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, CONST.POLICY.CONNECTIONS.NAME.QBO);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useGettingStartedItems());
            // Same reasoning as the ONBOARDING_PURPOSE_SELECTED fallback test above:
            // poll until the hook's dependent useOnyx chain settles instead of
            // relying on a single flush.
            await waitFor(() => expect(result.current.shouldShowSection).toBe(true));
        });
    });

    describe('TRACK_WORKSPACE intent', () => {
        describe('visibility rules', () => {
            it('should fall back to a single create-workspace step until NVP_ACTIVE_POLICY_ID is present', async () => {
                await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE});
                const policy = buildPolicy();
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
                await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '');
                await waitForBatchedUpdates();

                const {result: missingActivePolicy} = renderHook(() => useGettingStartedItems());
                expect(missingActivePolicy.current.shouldShowSection).toBe(true);
                expect(missingActivePolicy.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
                expect(missingActivePolicy.current.items.at(0)?.isComplete).toBe(false);

                await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
                await waitForBatchedUpdates();

                const {result: withActivePolicy} = renderHook(() => useGettingStartedItems());
                expect(withActivePolicy.current.shouldShowSection).toBe(true);
                expect(withActivePolicy.current.items.length).toBeGreaterThan(1);
            });

            it('should show the section only within 60 days of NVP_FIRST_DAY_FREE_TRIAL', async () => {
                const sixtyOneDaysAgo = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                await setupTrackWorkspaceScenario({firstDayTrial: sixtyOneDaysAgo, lastDayTrial: thirtyDaysAgo});

                const {result: expired} = renderHook(() => useGettingStartedItems());
                expect(expired.current.shouldShowSection).toBe(false);
                expect(expired.current.items).toEqual([]);

                const fiftyNineDaysAgo = new Date(Date.now() - 59 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                await Onyx.merge(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, fiftyNineDaysAgo);
                await waitForBatchedUpdates();

                const {result: withinWindow} = renderHook(() => useGettingStartedItems());
                expect(withinWindow.current.shouldShowSection).toBe(true);
            });

            it('should show the section only when the user is a policy admin', async () => {
                await setupTrackWorkspaceScenario({policy: {role: CONST.POLICY.ROLE.USER}});

                const {result: nonAdmin} = renderHook(() => useGettingStartedItems());
                expect(nonAdmin.current.shouldShowSection).toBe(false);
                expect(nonAdmin.current.items).toEqual([]);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.ADMIN});
                await waitForBatchedUpdates();

                const {result: admin} = renderHook(() => useGettingStartedItems());
                expect(admin.current.shouldShowSection).toBe(true);
            });

            it('should fall back to a single create-workspace step until the active policy is a paid group policy', async () => {
                await setupTrackWorkspaceScenario({policy: {type: CONST.POLICY.TYPE.PERSONAL}});

                const {result: personal} = renderHook(() => useGettingStartedItems());
                expect(personal.current.shouldShowSection).toBe(true);
                expect(personal.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
                expect(personal.current.items.at(0)?.isComplete).toBe(false);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {type: CONST.POLICY.TYPE.TEAM});
                await waitForBatchedUpdates();

                const {result: team} = renderHook(() => useGettingStartedItems());
                expect(team.current.shouldShowSection).toBe(true);
                expect(team.current.items.length).toBeGreaterThan(1);
            });

            it('should return items when intent is TRACK_WORKSPACE, within 60 days, policy admin on a paid group policy', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            it('should return items when introSelected.choice is undefined but ONBOARDING_PURPOSE_SELECTED === TRACK_WORKSPACE', async () => {
                await setupTrackWorkspaceScenario({intentSource: 'onboardingPurpose'});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });
        });

        describe('items and check states', () => {
            it('should return exactly four items in order: createWorkspace, customizeCategories, addFirstReceipt, inviteAccountant', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'customizeCategories', 'addFirstReceipt', 'inviteAccountant']);
            });

            it('should mark addFirstReceipt complete once a non-deleted expense exists', async () => {
                // Given a Track workspace admin with no expenses yet
                await setupTrackWorkspaceScenario();

                // When the hook builds the items
                const {result: emptyResult} = renderHook(() => useGettingStartedItems());

                // Then the step is incomplete
                expect(emptyResult.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(false);

                // When the user creates an expense anywhere in the product
                await addOwnExpense();
                await waitForBatchedUpdates();

                // Then the step is marked complete
                const {result: withExpense} = renderHook(() => useGettingStartedItems());
                expect(withExpense.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(true);
            });

            it('should not mark addFirstReceipt complete for an expense on a report the user does not own', async () => {
                // Given a Track workspace admin who has opened an expense report submitted by another member
                await setupTrackWorkspaceScenario();
                await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}r2`, {reportID: 'r2', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1});
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}2`, {transactionID: '2', reportID: 'r2'});
                await waitForBatchedUpdates();

                // When the hook builds the items
                const {result} = renderHook(() => useGettingStartedItems());

                // Then the step stays incomplete, because approving or paying someone else's expense is not adding a receipt
                expect(result.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(false);
            });

            it('should mark addFirstReceipt complete for an unreported expense', async () => {
                // Given a Track workspace admin with a tracked expense that is not on any report
                await setupTrackWorkspaceScenario();
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}3`, {transactionID: '3', reportID: CONST.REPORT.UNREPORTED_REPORT_ID});
                await waitForBatchedUpdates();

                // When the hook builds the items
                const {result} = renderHook(() => useGettingStartedItems());

                // Then the step is complete, because only the user can hold an unreported expense
                expect(result.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(true);
            });

            it('should keep createWorkspace isComplete=true even when no workspace-related state exists', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
                expect(createWorkspaceItem?.isComplete).toBe(true);
            });

            it('should resolve createWorkspace route to WORKSPACE_OVERVIEW on wide layout', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
                expect(createWorkspaceItem?.route).toBe(ROUTES.WORKSPACE_OVERVIEW.getRoute(POLICY_ID));
            });

            it('should resolve createWorkspace route to WORKSPACE_INITIAL on narrow layout', async () => {
                useResponsiveLayoutMock.mockReturnValueOnce({shouldUseNarrowLayout: true});
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
                expect(createWorkspaceItem?.route).toContain(ROUTES.WORKSPACE_INITIAL.getRoute(POLICY_ID).split('?').at(0) ?? '');
            });

            it('should pin the createWorkspace backTo to Home on narrow layout even when the active route has drifted to the workspace page', async () => {
                // Regression guard for #96172: opening the Connect-to-accounting task re-renders this section while a
                // workspaces/{id} route is active, so Navigation.getActiveRoute() returns that route. Baking it into backTo
                // made the createWorkspace route self-referential (workspaces/{id}?backTo=workspaces/{id}), which the linkTo
                // arePathAndBackToEqual guard swallows, so the tap did nothing. backTo must stay Home regardless of the live route.
                const getActiveRouteSpy = jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue(ROUTES.WORKSPACE_INITIAL.getRoute(POLICY_ID));
                // renderHook re-renders as Onyx settles, so pin narrow across every render (mockReturnValueOnce gets consumed by an early render).
                useResponsiveLayoutMock.mockReturnValue({shouldUseNarrowLayout: true});
                try {
                    await setupTrackWorkspaceScenario();

                    const {result} = renderHook(() => useGettingStartedItems());

                    const createWorkspaceItem = result.current.items.find((item) => item.key === 'createWorkspace');
                    expect(createWorkspaceItem?.route).toBe(ROUTES.WORKSPACE_INITIAL.getRoute(POLICY_ID, ROUTES.HOME));
                } finally {
                    useResponsiveLayoutMock.mockReturnValue({shouldUseNarrowLayout: false});
                    getActiveRouteSpy.mockRestore();
                }
            });

            it('should resolve customizeCategories route to WORKSPACE_CATEGORIES', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
                expect(categoriesItem?.route).toBe(ROUTES.WORKSPACE_CATEGORIES.getRoute(POLICY_ID));
            });

            it('should have customizeCategories isComplete=false when the workspace only has default categories', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
                expect(categoriesItem?.isComplete).toBe(false);
            });

            it('should have customizeCategories isComplete=true when the workspace has at least one non-default category', async () => {
                const customCategories: PolicyCategories = {
                    'Custom Category': {
                        name: 'Custom Category',
                        enabled: true,
                        unencodedName: 'Custom Category',
                        areCommentsRequired: false,
                        'GL Code': '',
                        externalID: '',
                        origin: '',
                        previousCategoryName: undefined,
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategories);
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
                expect(categoriesItem?.isComplete).toBe(true);
            });

            it('should mark customizeCategories complete when a default category is disabled', async () => {
                // Given a workspace whose only change from the seeded defaults is one disabled category
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, buildDefaultCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false}}));
                await setupTrackWorkspaceScenario();

                // When the Getting started items are built
                const {result} = renderHook(() => useGettingStartedItems());
                await waitForBatchedUpdates();

                // Then the categories row is complete, because disabling categories counts as setting them up for the track workspace intent too
                await waitFor(() => {
                    expect(result.current.items.find((item) => item.key === 'customizeCategories')?.isComplete).toBe(true);
                });
            });

            it('should still render customizeCategories (not connectAccounting) when the policy has an accounting integration connected', async () => {
                await setupTrackWorkspaceScenario({
                    policy: {
                        areConnectionsEnabled: true,
                        connections: createMock<NonNullable<Policy['connections']>>({
                            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                                config: {},
                                data: {},
                                lastSync: {isConnected: true},
                            },
                        }),
                    },
                });
                await Onyx.merge(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, CONST.POLICY.CONNECTIONS.NAME.QBO);
                await waitForBatchedUpdates();

                const {result} = renderHook(() => useGettingStartedItems());

                const connectItem = result.current.items.find((item) => item.key === 'connectAccounting');
                expect(connectItem).toBeUndefined();
                const categoriesItem = result.current.items.find((item) => item.key === 'customizeCategories');
                expect(categoriesItem).toBeDefined();
                expect(categoriesItem?.route).toBe(ROUTES.WORKSPACE_CATEGORIES.getRoute(POLICY_ID));
            });

            it('should resolve inviteAccountant route to WORKSPACE_MEMBERS', async () => {
                await setupTrackWorkspaceScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                const inviteAccountantItem = result.current.items.find((item) => item.key === 'inviteAccountant');
                expect(inviteAccountantItem?.route).toBe(ROUTES.WORKSPACE_MEMBERS.getRoute(POLICY_ID));
            });

            it('should have inviteAccountant isComplete=false when policy has only 1 member in employeeList', async () => {
                const employeeList: PolicyEmployeeList = {
                    'owner@test.com': {email: 'owner@test.com', role: CONST.POLICY.ROLE.ADMIN},
                };
                await setupTrackWorkspaceScenario({policy: {employeeList}});

                const {result} = renderHook(() => useGettingStartedItems());

                const inviteAccountantItem = result.current.items.find((item) => item.key === 'inviteAccountant');
                expect(inviteAccountantItem?.isComplete).toBe(false);
            });

            it('should have inviteAccountant isComplete=true when policy has at least 2 members in employeeList', async () => {
                const employeeList: PolicyEmployeeList = {
                    'owner@test.com': {email: 'owner@test.com', role: CONST.POLICY.ROLE.ADMIN},
                    'accountant@test.com': {email: 'accountant@test.com', role: CONST.POLICY.ROLE.USER},
                };
                await setupTrackWorkspaceScenario({policy: {employeeList}});

                const {result} = renderHook(() => useGettingStartedItems());

                const inviteAccountantItem = result.current.items.find((item) => item.key === 'inviteAccountant');
                expect(inviteAccountantItem?.isComplete).toBe(true);
            });

            it('should ignore employeeList entries with pendingAction===DELETE when counting members', async () => {
                const employeeList: PolicyEmployeeList = {
                    'owner@test.com': {email: 'owner@test.com', role: CONST.POLICY.ROLE.ADMIN},
                    'removed@test.com': {
                        email: 'removed@test.com',
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                };
                await setupTrackWorkspaceScenario({policy: {employeeList}});

                const {result} = renderHook(() => useGettingStartedItems());

                const inviteAccountantItem = result.current.items.find((item) => item.key === 'inviteAccountant');
                expect(inviteAccountantItem?.isComplete).toBe(false);
            });

            it('should have inviteAccountant isComplete=true when second member has a failed invite (pendingAction=null + errors), matching WorkspaceMembersPage count', async () => {
                const employeeList: PolicyEmployeeList = {
                    'owner@test.com': {email: 'owner@test.com', role: CONST.POLICY.ROLE.ADMIN},
                    'failed@test.com': {
                        email: 'failed@test.com',
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: null,
                        errors: {genericAdd: 'workspace.people.error.genericAdd'},
                    },
                };
                await setupTrackWorkspaceScenario({policy: {employeeList}});

                const {result} = renderHook(() => useGettingStartedItems());

                const inviteAccountantItem = result.current.items.find((item) => item.key === 'inviteAccountant');
                expect(inviteAccountantItem?.isComplete).toBe(true);
            });
        });

        describe('link company card step', () => {
            it('should insert linkCompanyCards between customizeCategories and inviteAccountant when company cards are enabled', async () => {
                await setupTrackWorkspaceScenario({policy: {areCompanyCardsEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'customizeCategories', 'addFirstReceipt', 'linkCompanyCards', 'inviteAccountant']);
            });

            it('should navigate to the workspace company cards route', async () => {
                await setupTrackWorkspaceScenario({policy: {areCompanyCardsEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
                expect(companyCardsItem?.route).toBe(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(POLICY_ID));
            });

            it('should have isComplete=false when the workspace has no connected company card feed', async () => {
                await setupTrackWorkspaceScenario({policy: {areCompanyCardsEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const companyCardsItem = result.current.items.find((item) => item.key === 'linkCompanyCards');
                expect(companyCardsItem?.isComplete).toBe(false);
            });

            it('should have isComplete=true when the workspace has a connected company card feed', async () => {
                const policyAccountID = 7777777;
                const commercialFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
                await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${policyAccountID}`, {
                    settings: {
                        companyCards: {
                            [commercialFeed]: {preferredPolicy: POLICY_ID, liabilityType: 'corporate'},
                        },
                    },
                });
                await setupTrackWorkspaceScenario({policy: {policyAccountID, areCompanyCardsEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());
                await waitFor(() => expect(result.current.items.find((item) => item.key === 'linkCompanyCards')?.isComplete).toBe(true));
            });
        });

        describe('setup travel step', () => {
            it('should insert setupTravel after linkCompanyCards when both travel and company cards are enabled', async () => {
                await setupTrackWorkspaceScenario({policy: {isTravelEnabled: true, areCompanyCardsEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'customizeCategories', 'addFirstReceipt', 'linkCompanyCards', 'setupTravel', 'inviteAccountant']);
            });

            it('should not show setupTravel when travel is not enabled', async () => {
                await setupTrackWorkspaceScenario({policy: {isTravelEnabled: false}});

                const {result} = renderHook(() => useGettingStartedItems());

                const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
                expect(travelItem).toBeUndefined();
            });

            it('should navigate to the workspace travel route', async () => {
                await setupTrackWorkspaceScenario({policy: {isTravelEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
                expect(travelItem?.route).toBe(ROUTES.WORKSPACE_TRAVEL.getRoute(POLICY_ID));
            });

            it('should be completed once the workspace is provisioned with a Spotnana company ID', async () => {
                await setupTrackWorkspaceScenario({policy: {isTravelEnabled: true, travelSettings: {spotnanaCompanyID: 'spotnana-company-1'}}});

                const {result} = renderHook(() => useGettingStartedItems());

                const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
                expect(travelItem?.isComplete).toBe(true);
            });

            it('should be completed once the workspace is provisioned with an associated Spotnana travel domain account (no Spotnana company ID)', async () => {
                await setupTrackWorkspaceScenario({policy: {isTravelEnabled: true, travelSettings: {associatedTravelDomainAccountID: '12345', hasAcceptedTerms: true}}});

                const {result} = renderHook(() => useGettingStartedItems());

                const travelItem = result.current.items.find((item) => item.key === 'setupTravel');
                expect(travelItem?.isComplete).toBe(true);
            });
        });

        describe('feature toggles hide and show steps', () => {
            it('should hide the customizeCategories step when Categories is disabled', async () => {
                await setupTrackWorkspaceScenario({policy: {areCategoriesEnabled: false, areCompanyCardsEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'addFirstReceipt', 'linkCompanyCards', 'inviteAccountant']);
            });

            it('should hide the linkCompanyCards step when Company cards is disabled', async () => {
                await setupTrackWorkspaceScenario({policy: {areCategoriesEnabled: true, areCompanyCardsEnabled: false}});

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'customizeCategories', 'addFirstReceipt', 'inviteAccountant']);
            });

            it('should preserve relative order and only collapse the hidden step when both features toggle', async () => {
                await setupTrackWorkspaceScenario({policy: {areCategoriesEnabled: false, areCompanyCardsEnabled: false}});

                const {result: bothDisabled} = renderHook(() => useGettingStartedItems());
                expect(bothDisabled.current.items.map((item) => item.key)).toEqual(['createWorkspace', 'addFirstReceipt', 'inviteAccountant']);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areCategoriesEnabled: true, areCompanyCardsEnabled: true});
                await waitForBatchedUpdates();

                const {result: bothEnabled} = renderHook(() => useGettingStartedItems());
                expect(bothEnabled.current.items.map((item) => item.key)).toEqual(['createWorkspace', 'customizeCategories', 'addFirstReceipt', 'linkCompanyCards', 'inviteAccountant']);
            });
        });
    });

    describe('TRACK_PERSONAL intent', () => {
        const customCategories: PolicyCategories = {
            'Custom Category': {
                name: 'Custom Category',
                enabled: true,
                unencodedName: 'Custom Category',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                previousCategoryName: undefined,
            },
        };

        describe('visibility rules', () => {
            it('should return items when intent is TRACK_PERSONAL, within 60 days, policy admin on a paid group policy', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            it('should fall back to ONBOARDING_PURPOSE_SELECTED when NVP_INTRO_SELECTED is not available', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}, intentSource: 'onboardingPurpose'});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            it('should be hidden when the user is not a policy admin', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true, role: CONST.POLICY.ROLE.USER}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });

            it('should fall back to a single create-workspace step on a personal (non paid group) policy', async () => {
                await setupTrackPersonalScenario({policy: {type: CONST.POLICY.TYPE.PERSONAL}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.map((item) => item.key)).toEqual(['createWorkspace']);
                expect(result.current.items.at(0)?.isComplete).toBe(false);
            });

            it('should be hidden after the 60-day Getting Started window', async () => {
                const sixtyOneDaysAgo = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}, firstDayTrial: sixtyOneDaysAgo, lastDayTrial: thirtyDaysAgo});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });
        });

        describe('items and check states', () => {
            it('should return the four items in order when Categories is enabled', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'customizeSpendCategories', 'addFirstReceipt', 'linkPersonalCard']);
            });

            it('should omit customizeSpendCategories when the Categories feature is disabled', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: false}});

                const {result} = renderHook(() => useGettingStartedItems());

                const keys = result.current.items.map((item) => item.key);
                expect(keys).toEqual(['createWorkspace', 'addFirstReceipt', 'linkPersonalCard']);
            });

            it('should resolve customizeSpendCategories to the categories route and mark it enabled', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const categoriesItem = result.current.items.find((item) => item.key === 'customizeSpendCategories');
                expect(categoriesItem?.route).toBe(ROUTES.WORKSPACE_CATEGORIES.getRoute(POLICY_ID));
                expect(categoriesItem?.isFeatureEnabled).toBe(true);
            });

            it('should mark customizeSpendCategories complete when a default category is disabled', async () => {
                // Given a workspace whose only change from the seeded defaults is one disabled category
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, buildDefaultCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false}}));
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                // When the Getting started items are built
                const {result} = renderHook(() => useGettingStartedItems());
                await waitForBatchedUpdates();

                // Then the categories row is complete, because disabling categories counts as setting them up for the track personal intent too
                await waitFor(() => {
                    expect(result.current.items.find((item) => item.key === 'customizeSpendCategories')?.isComplete).toBe(true);
                });
            });

            it('should mark customizeSpendCategories incomplete with only default categories and complete with a custom one', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result: defaultResult} = renderHook(() => useGettingStartedItems());
                expect(defaultResult.current.items.find((item) => item.key === 'customizeSpendCategories')?.isComplete).toBe(false);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategories);
                await waitForBatchedUpdates();

                const {result: customResult} = renderHook(() => useGettingStartedItems());
                expect(customResult.current.items.find((item) => item.key === 'customizeSpendCategories')?.isComplete).toBe(true);
            });

            it('should give addFirstReceipt an onPress (not a route) that opens the create expense flow on the Scan tab', async () => {
                startMoneyRequest.mockClear();
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                const addFirstReceiptItem = result.current.items.find((item) => item.key === 'addFirstReceipt');
                expect(addFirstReceiptItem?.route).toBeUndefined();
                addFirstReceiptItem?.onPress?.();
                await waitFor(() => expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), expect.any(Array), CONST.IOU.REQUEST_TYPE.SCAN));
            });

            it('should pass the draft IDs that exist when addFirstReceipt is pressed', async () => {
                // Given a draft written after the item was captured, which only a read at press time sees
                startMoneyRequest.mockClear();
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});
                const {result} = renderHook(() => useGettingStartedItems());
                const addFirstReceiptItem = result.current.items.find((item) => item.key === 'addFirstReceipt');
                expect(addFirstReceiptItem?.onPress).toBeDefined();
                await act(async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}draft1`, {transactionID: 'draft1'});
                });

                // When the user presses addFirstReceipt
                addFirstReceiptItem?.onPress?.();

                // Then that draft goes to startMoneyRequest, so starting a new flow still clears it
                await waitFor(() => expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), ['draft1'], CONST.IOU.REQUEST_TYPE.SCAN));
            });

            it('should mark addFirstReceipt incomplete with no transactions and complete once a non-deleted transaction exists', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result: emptyResult} = renderHook(() => useGettingStartedItems());
                expect(emptyResult.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(false);

                await addOwnExpense();
                await waitForBatchedUpdates();

                const {result: withExpense} = renderHook(() => useGettingStartedItems());
                expect(withExpense.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(true);
            });

            it('should not count a trashed transaction toward addFirstReceipt completion', async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {transactionID: '1', reportID: CONST.REPORT.TRASH_REPORT_ID});
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(false);
            });

            it('should resolve linkPersonalCard to the wallet route and reflect linked-card state', async () => {
                await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

                const {result: noCards} = renderHook(() => useGettingStartedItems());
                const linkCardItem = noCards.current.items.find((item) => item.key === 'linkPersonalCard');
                expect(linkCardItem?.route).toBe(ROUTES.SETTINGS_WALLET);
                expect(linkCardItem?.isComplete).toBe(false);

                await Onyx.merge(ONYXKEYS.CARD_LIST, {testCard: {cardID: 1}});
                await waitForBatchedUpdates();

                const {result: withCard} = renderHook(() => useGettingStartedItems());
                expect(withCard.current.items.find((item) => item.key === 'linkPersonalCard')?.isComplete).toBe(true);
            });
        });

        it('should hide the section once every to-do is complete', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategories);
            await addOwnExpense();
            await Onyx.merge(ONYXKEYS.CARD_LIST, {testCard: {cardID: 1}});
            await setupTrackPersonalScenario({policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());

            await waitFor(() => expect(result.current.shouldShowSection).toBe(false));
            expect(result.current.items).toEqual([]);
        });
    });

    describe('Submit intent', () => {
        const customCategories: PolicyCategories = {
            'Custom Category': {
                name: 'Custom Category',
                enabled: true,
                unencodedName: 'Custom Category',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                previousCategoryName: undefined,
            },
        };

        describe('visibility rules', () => {
            it('should return items for the EMPLOYER intent on a free submit workspace with no free trial', async () => {
                await setupSubmitScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            it('should return items for the SUBMIT intent', async () => {
                await setupSubmitScenario({intent: CONST.ONBOARDING_CHOICES.SUBMIT});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            it('should fall back to ONBOARDING_PURPOSE_SELECTED when NVP_INTRO_SELECTED is not available', async () => {
                await setupSubmitScenario({intentSource: 'onboardingPurpose'});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            // Submit workspaces make every member an editor, including the creator, so the role alone cannot tell the two
            // apart. Ownership is what separates a self-created workspace from one the user was invited to.
            it('should be visible for the editor who owns the auto-created Submit workspace', async () => {
                await setupSubmitScenario({policy: {role: CONST.POLICY.ROLE.EDITOR, ownerAccountID: CURRENT_USER_ACCOUNT_ID}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.length).toBeGreaterThan(0);
            });

            it('should be hidden when the user was invited to someone else’s Submit workspace', async () => {
                await setupSubmitScenario({policy: {role: CONST.POLICY.ROLE.EDITOR, ownerAccountID: CURRENT_USER_ACCOUNT_ID + 1}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });

            it('should be hidden when the workspace has no creation time', async () => {
                await setupSubmitScenario({policy: {created: undefined}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });

            it('should render from the optimistic workspace creation time while the user is offline', async () => {
                // A user who onboards offline has an optimistically created workspace but no NVPs, because only the server writes those.
                await setupSubmitScenario({firstPolicyCreatedDate: '', policy: {created: daysAgoDBTime(7)}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.map((item) => item.key)).toEqual(['customizeExpenseCategories', 'addFirstReceipt', 'linkPersonalCard']);
            });

            it('should be hidden after the 60-day Getting Started window', async () => {
                await setupSubmitScenario({policy: {created: daysAgoDBTime(61)}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });

            it('should be hidden when the active workspace is a paid group policy rather than a Submit workspace', async () => {
                // useAutoCreateSubmitWorkspace skips creating a Submit workspace when the user already owns an editable
                // group workspace, so this intent can land on a Team or Corporate workspace these steps do not describe.
                await setupSubmitScenario({policy: {type: CONST.POLICY.TYPE.TEAM}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });

            // The account-level NVP points at the first workspace the account ever created, which can be one the user has
            // since deleted. A Submit workspace created today must get its own full window, not the older workspace's.
            it('should use the new workspace creation time even when the first policy creation NVP is long expired', async () => {
                const sixtyOneDaysAgo = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                await setupSubmitScenario({firstPolicyCreatedDate: sixtyOneDaysAgo, policy: {created: daysAgoDBTime(1)}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
                expect(result.current.items.map((item) => item.key)).toEqual(['customizeExpenseCategories', 'addFirstReceipt', 'linkPersonalCard']);
            });

            it('should ignore a stale free trial start date left over from an earlier paid workspace', async () => {
                const sixtyOneDaysAgo = new Date(Date.now() - 61 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';
                await setupSubmitScenario({firstDayTrial: sixtyOneDaysAgo, policy: {created: daysAgoDBTime(1)}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(true);
            });

            // There is no "Create a workspace" step for this intent, so a user with no Submit workspace gets nothing rather
            // than a step that creates a paid workspace and makes the section vanish.
            it('should be hidden on a personal (non group) policy instead of showing a create-workspace step', async () => {
                await setupSubmitScenario({policy: {type: CONST.POLICY.TYPE.PERSONAL}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });

            it('should be hidden when there is no active workspace', async () => {
                await setupSubmitScenario();
                await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, null);
                await waitForBatchedUpdates();

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.shouldShowSection).toBe(false);
                expect(result.current.items).toEqual([]);
            });
        });

        describe('items and check states', () => {
            it('should return the to-dos in order, without a createWorkspace step', async () => {
                await setupSubmitScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.items.map((item) => item.key)).toEqual(['customizeExpenseCategories', 'addFirstReceipt', 'linkPersonalCard']);
            });

            it('should omit customizeExpenseCategories when the Categories feature is disabled', async () => {
                await setupSubmitScenario({policy: {areCategoriesEnabled: false}});

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.items.map((item) => item.key)).toEqual(['addFirstReceipt', 'linkPersonalCard']);
            });

            it('should mark addFirstReceipt complete once an expense exists and open the Scan tab on press', async () => {
                // Given a Submit workspace owner with no expenses yet
                startMoneyRequest.mockClear();
                await setupSubmitScenario();

                // When the hook builds the items
                const {result: emptyResult} = renderHook(() => useGettingStartedItems());
                const addFirstReceiptItem = emptyResult.current.items.find((item) => item.key === 'addFirstReceipt');

                // Then the step is incomplete and pressing it starts the create expense flow on the Scan tab
                expect(addFirstReceiptItem?.isComplete).toBe(false);
                addFirstReceiptItem?.onPress?.();
                await waitFor(() => expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), expect.any(Array), CONST.IOU.REQUEST_TYPE.SCAN));

                // When the user creates an expense anywhere in the product
                await addOwnExpense();
                await waitForBatchedUpdates();

                // Then the step is marked complete
                const {result: withExpense} = renderHook(() => useGettingStartedItems());
                expect(withExpense.current.items.find((item) => item.key === 'addFirstReceipt')?.isComplete).toBe(true);
            });

            it('should mark customizeExpenseCategories complete when a default category is disabled', async () => {
                // Given a workspace whose only change from the seeded defaults is one disabled category
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, buildDefaultCategories({[CONST.POLICY.DEFAULT_CATEGORIES.ADVERTISING]: {enabled: false}}));
                await setupSubmitScenario();

                // When the Getting started items are built
                const {result} = renderHook(() => useGettingStartedItems());
                await waitForBatchedUpdates();

                // Then the categories row is complete, because disabling categories counts as setting them up for the Submit intent too
                await waitFor(() => {
                    expect(result.current.items.find((item) => item.key === 'customizeExpenseCategories')?.isComplete).toBe(true);
                });
            });

            it('should resolve customizeExpenseCategories to the categories route', async () => {
                await setupSubmitScenario();

                const {result} = renderHook(() => useGettingStartedItems());

                expect(result.current.items.find((item) => item.key === 'customizeExpenseCategories')?.route).toBe(ROUTES.WORKSPACE_CATEGORIES.getRoute(POLICY_ID));
            });

            it('should mark customizeExpenseCategories incomplete with only default categories and complete with a custom one', async () => {
                await setupSubmitScenario();

                const {result: defaultResult} = renderHook(() => useGettingStartedItems());
                expect(defaultResult.current.items.find((item) => item.key === 'customizeExpenseCategories')?.isComplete).toBe(false);

                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategories);
                await waitForBatchedUpdates();

                const {result: customResult} = renderHook(() => useGettingStartedItems());
                expect(customResult.current.items.find((item) => item.key === 'customizeExpenseCategories')?.isComplete).toBe(true);
            });

            it('should resolve linkPersonalCard to the wallet route and reflect linked-card state', async () => {
                await setupSubmitScenario();

                const {result: noCards} = renderHook(() => useGettingStartedItems());
                const linkCardItem = noCards.current.items.find((item) => item.key === 'linkPersonalCard');
                expect(linkCardItem?.route).toBe(ROUTES.SETTINGS_WALLET);
                expect(linkCardItem?.isComplete).toBe(false);

                await Onyx.merge(ONYXKEYS.CARD_LIST, {testCard: {cardID: 1}});
                await waitForBatchedUpdates();

                const {result: withCard} = renderHook(() => useGettingStartedItems());
                expect(withCard.current.items.find((item) => item.key === 'linkPersonalCard')?.isComplete).toBe(true);
            });
        });

        it('should hide the section once every to-do is complete', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategories);
            await addOwnExpense();
            await Onyx.merge(ONYXKEYS.CARD_LIST, {testCard: {cardID: 1}});
            await setupSubmitScenario();

            const {result} = renderHook(() => useGettingStartedItems());

            await waitFor(() => expect(result.current.shouldShowSection).toBe(false));
            expect(result.current.items).toEqual([]);
        });
    });

    describe('hides the section once all to-dos are complete', () => {
        const customCategory: PolicyCategories = {
            'Custom Category': {
                name: 'Custom Category',
                enabled: true,
                unencodedName: 'Custom Category',
                areCommentsRequired: false,
                'GL Code': '',
                externalID: '',
                origin: '',
                previousCategoryName: undefined,
            },
        };

        it('should stay visible for MANAGE_TEAM intent while at least one to-do is incomplete', async () => {
            await setupManageTeamScenario({accounting: 'none', policy: {areCategoriesEnabled: true}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.some((item) => !item.isComplete)).toBe(true);
        });

        it('should hide the section for MANAGE_TEAM intent when every to-do is complete (within the 60-day window)', async () => {
            const policyAccountID = 7777777;
            // A commercial (custom) feed always counts as a linked company card feed, so the linkCompanyCards to-do is complete.
            const commercialFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;

            // createWorkspace is always complete; complete categories (custom category) and company cards (a feed) so nothing is left.
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategory);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${policyAccountID}`, {
                settings: {
                    companyCards: {
                        [commercialFeed]: {preferredPolicy: POLICY_ID, liabilityType: 'corporate'},
                    },
                },
            });
            await setupManageTeamScenario({
                accounting: 'none',
                policy: {
                    policyAccountID,
                    areCategoriesEnabled: true,
                    areCompanyCardsEnabled: true,
                    areRulesEnabled: false,
                },
            });

            const {result} = renderHook(() => useGettingStartedItems());
            await waitFor(() => expect(result.current.shouldShowSection).toBe(false));
            expect(result.current.items).toEqual([]);
        });

        it('should hide the section for TRACK_WORKSPACE intent when every to-do is complete', async () => {
            const employeeList: PolicyEmployeeList = {
                'owner@test.com': {email: 'owner@test.com', role: CONST.POLICY.ROLE.ADMIN},
                'accountant@test.com': {email: 'accountant@test.com', role: CONST.POLICY.ROLE.USER},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, customCategory);
            await addOwnExpense();
            await setupTrackWorkspaceScenario({policy: {areCategoriesEnabled: true, employeeList}});

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(false);
            expect(result.current.items).toEqual([]);
        });

        it('should stay visible for TRACK_WORKSPACE intent while at least one to-do is incomplete', async () => {
            await setupTrackWorkspaceScenario();

            const {result} = renderHook(() => useGettingStartedItems());
            await waitForBatchedUpdates();

            expect(result.current.shouldShowSection).toBe(true);
            expect(result.current.items.some((item) => !item.isComplete)).toBe(true);
        });
    });
});
