import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import SearchActionsBarCreateButton from '@components/Search/SearchPageHeader/SearchActionsBarCreateButton';

import {startDistanceRequest, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {createNewReport} from '@libs/actions/Report';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Rule} from '@src/types/onyx';

import {getUnixTime, subDays} from 'date-fns';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn((cb: () => void) => cb()),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

jest.mock('@libs/actions/Report', () => ({
    createNewReport: jest.fn(() => ({reportID: 'mock-report-id'})),
}));

jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/MoneyRequest'),
    startMoneyRequest: jest.fn(),
    startDistanceRequest: jest.fn(),
}));

jest.mock('@libs/actions/Link', () => ({
    openOldDotLink: jest.fn(),
}));

jest.mock('@hooks/usePopoverPosition', () => () => ({
    calculatePopoverPosition: jest.fn(() => Promise.resolve({horizontal: 0, vertical: 0})),
}));

const mockOpenCreateReportConfirmation = jest.fn();
jest.mock('@hooks/useCreateEmptyReportConfirmation', () => () => ({
    openCreateReportConfirmation: mockOpenCreateReportConfirmation,
}));

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => () => true);

const mockNavigate = jest.mocked(Navigation.navigate);
const mockCreateNewReport = jest.mocked(createNewReport);
const mockInterceptAnonymousUser = jest.mocked(interceptAnonymousUser);
const mockStartMoneyRequest = jest.mocked(startMoneyRequest);
const mockStartDistanceRequest = jest.mocked(startDistanceRequest);

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'user@test.com';
const CURRENT_USER_DOMAIN = 'test.com';

const MOCK_POLICY_ID = 'policy-123';
const MOCK_POLICY = {
    id: MOCK_POLICY_ID,
    name: 'Test Workspace',
    type: CONST.POLICY.TYPE.TEAM,
    role: CONST.POLICY.ROLE.ADMIN,
    pendingAction: null,
    avatarURL: '',
    areInvoicesEnabled: false,
    owner: CURRENT_USER_EMAIL,
    outputCurrency: CONST.CURRENCY.USD,
};

function renderComponent() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <SearchActionsBarCreateButton />
        </ComposeProviders>,
    );
}

// Helper function to create mock events for PopoverMenuItem fireEvent.press
function createMockPressEvent(target: unknown) {
    return {
        nativeEvent: {},
        type: 'press',
        target,
        currentTarget: target,
    };
}

describe('SearchActionsBarCreateButton', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {
                accountID: CURRENT_USER_ACCOUNT_ID,
                email: CURRENT_USER_EMAIL,
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the "Create report" menu item once workspaces and domain settings have loaded', async () => {
        // Given workspaces and the domain security group have finished loading
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // When Create button is pressed to open menu
        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // Then "Create report" option is visible
        expect(screen.getByText(translateLocal('report.newReport.createReport'))).toBeOnTheScreen();
    });

    it('should navigate to upgrade path when no valid policy exists', async () => {
        // Given the user has no report-eligible workspace in Onyx

        // When component is rendered
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // When Create button is pressed to open menu
        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // When "Create report" is pressed
        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then it navigates to the upgrade path
        expect(mockNavigate).toHaveBeenCalledWith(expect.stringContaining('upgrade'));
    });

    it('should navigate to workspace selector when no default policy and multiple workspaces exist', async () => {
        // Given user has multiple policies (shouldSelectPolicy = true, but no single default)
        // Set up multiple eligible group workspaces
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-456`, {
                ...MOCK_POLICY,
                id: 'policy-456',
                name: 'Second Workspace',
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When component is rendered
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // When Create button is pressed to open menu
        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // When "Create report" is pressed
        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then it navigates to workspace selection
        expect(mockNavigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.path));
    });

    it('should create report directly when a single default workspace exists', async () => {
        // Given user has a single valid policy
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
        });
        await waitForBatchedUpdatesWithAct();

        // When component is rendered
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // When Create button is pressed to open menu
        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // When "Create report" is pressed
        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then createNewReport is called to create the report directly
        expect(mockCreateNewReport).toHaveBeenCalled();
    });

    it('should open the empty report confirmation when an empty report is added after the button renders', async () => {
        // Given user has a single valid policy and the component is rendered with the menu closed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
        });
        await waitForBatchedUpdatesWithAct();
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // And an empty open expense report owned by the user is added after the button renders
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}empty-report`, {
                reportID: 'empty-report',
                policyID: MOCK_POLICY_ID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
        });
        await waitForBatchedUpdatesWithAct();

        // When the menu is opened and "Create report" is pressed
        fireEvent.press(screen.getByText(translateLocal('common.create')));
        await waitForBatchedUpdatesWithAct();
        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then the confirmation opens instead of creating a report, because the check reads the reports when "Create report" is pressed
        expect(mockOpenCreateReportConfirmation).toHaveBeenCalled();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
    });

    it('should call interceptAnonymousUser when "Create report" is pressed', async () => {
        // Given component is rendered
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // When Create button is pressed to open menu
        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // When "Create report" is pressed
        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then interceptAnonymousUser is called
        expect(mockInterceptAnonymousUser).toHaveBeenCalled();
    });

    it('should also show "Create expense" and "Track distance" menu items', async () => {
        // When component is rendered
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        // When Create button is pressed to open menu
        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // Then all three menu items are visible
        expect(screen.getByText(translateLocal('iou.createExpense'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('iou.trackDistance'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('report.newReport.createReport'))).toBeOnTheScreen();
    });

    it('should call startMoneyRequest when "Create expense" is pressed', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
        });
        await waitForBatchedUpdatesWithAct();

        renderComponent();
        await waitForBatchedUpdatesWithAct();

        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        const createExpenseItem = screen.getByText(translateLocal('iou.createExpense'));
        fireEvent.press(createExpenseItem, createMockPressEvent(createExpenseItem));
        await waitForBatchedUpdatesWithAct();

        expect(mockInterceptAnonymousUser).toHaveBeenCalled();
    });

    it('should navigate to workspace selector when owner billing is restricted and multiple workspaces exist', async () => {
        // Given the current user owns a workspace that is past due billing with an outstanding amount
        const pastDueGracePeriod = getUnixTime(subDays(new Date(), 3));

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, {
                ...MOCK_POLICY,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policy-456`, {
                ...MOCK_POLICY,
                id: 'policy-456',
                name: 'Second Workspace',
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, pastDueGracePeriod);
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 8010);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
        });
        await waitForBatchedUpdatesWithAct();

        // When component is rendered and "Create report" is pressed
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then it navigates to workspace selection since there are multiple workspaces and the default is restricted
        expect(mockNavigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.path));
    });

    it('should open confirmation modal when an empty report exists and confirmation is not dismissed', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}empty-report`, {
                reportID: 'empty-report',
                policyID: MOCK_POLICY_ID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 0,
                nonReimbursableTotal: 0,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderComponent();
        await waitForBatchedUpdatesWithAct();

        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        expect(mockOpenCreateReportConfirmation).toHaveBeenCalled();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
    });

    it('should not open confirmation modal when confirmation has been dismissed', async () => {
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}empty-report`, {
                reportID: 'empty-report',
                policyID: MOCK_POLICY_ID,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: 0,
                nonReimbursableTotal: 0,
            });
            await Onyx.merge(ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED, true);
        });
        await waitForBatchedUpdatesWithAct();

        renderComponent();
        await waitForBatchedUpdatesWithAct();

        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
    });

    it('should navigate to restricted action page when owner billing is restricted and only one workspace exists', async () => {
        // Given the current user owns a single workspace that is past due billing with an outstanding amount
        const pastDueGracePeriod = getUnixTime(subDays(new Date(), 3));

        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, {
                ...MOCK_POLICY,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            });
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, pastDueGracePeriod);
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, 8010);
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
        });
        await waitForBatchedUpdatesWithAct();

        // When component is rendered and "Create report" is pressed
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        const createButton = screen.getByText(translateLocal('common.create'));
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then it navigates to the restricted action page for the single restricted workspace
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(MOCK_POLICY_ID));
    });

    it('creates the report on the domain preferred workspace without opening the selector', async () => {
        // Given a member of three workspaces whose domain security group locks them to a workspace that is not their active one
        const preferredPolicyID = 'preferred-policy';
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}other-policy`, {...MOCK_POLICY, id: 'other-policy'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${preferredPolicyID}`, {...MOCK_POLICY, id: preferredPolicyID, name: 'Preferred Workspace'});
            await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
            await Onyx.merge(ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS, {[CURRENT_USER_DOMAIN]: {securityGroupID: 'group-1', ownerAccountID: 42}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}group-1_42`, {enableRestrictedPrimaryPolicy: true, restrictedPrimaryPolicyID: preferredPolicyID});
        });
        await waitForBatchedUpdatesWithAct();

        // When "Create report" is pressed from the Search header Create menu
        renderComponent();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText(translateLocal('common.create')));
        await waitForBatchedUpdatesWithAct();

        const createReportItem = screen.getByText(translateLocal('report.newReport.createReport'));
        fireEvent.press(createReportItem, createMockPressEvent(createReportItem));
        await waitForBatchedUpdatesWithAct();

        // Then the report goes to the preferred workspace, which the domain made the user's default, and no selector opens
        expect(mockCreateNewReport).toHaveBeenCalledTimes(1);
        expect(mockCreateNewReport).toHaveBeenCalledWith(expect.objectContaining({policy: expect.objectContaining({id: preferredPolicyID})}));
        expect(mockCreateNewReport.mock.calls.at(0)?.at(0)).toHaveProperty('personalDetailsByLogins', expect.any(Object));
        expect(mockNavigate).not.toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.path));
    });

    describe('values read at the press', () => {
        const DRAFT_TRANSACTION_ID = 'draft-1';
        const RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}rule-1` as const;
        const STORED_RULE = createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: MOCK_POLICY_ID});

        async function openCreateMenu() {
            renderComponent();
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translateLocal('common.create')));
            await waitForBatchedUpdatesWithAct();
        }

        async function pressMenuItem(text: string) {
            const item = screen.getByText(text);
            fireEvent.press(item, createMockPressEvent(item));
            await waitForBatchedUpdatesWithAct();
        }

        beforeEach(async () => {
            // Given a signed in user with a workspace and a draft expense left over from an earlier flow
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`, MOCK_POLICY);
                await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, MOCK_POLICY_ID);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_TRANSACTION_ID}`, {transactionID: DRAFT_TRANSACTION_ID});
            });
            await waitForBatchedUpdatesWithAct();
        });

        it('starts an expense that clears the stored drafts, for the stored session', async () => {
            // Given the Create menu is open
            await openCreateMenu();

            // When "Create expense" is pressed
            await pressMenuItem(translateLocal('iou.createExpense'));

            // Then the expense flow starts with the stored drafts to clear
            expect(mockStartMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), [DRAFT_TRANSACTION_ID]);
            // And the anonymous check got the stored session
            expect(mockInterceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({email: CURRENT_USER_EMAIL}));
        });

        it('starts a distance expense that clears the stored drafts, for the stored session', async () => {
            // Given the Create menu is open
            await openCreateMenu();

            // When "Track distance" is pressed
            await pressMenuItem(translateLocal('iou.trackDistance'));

            // Then the distance flow starts with the stored drafts to clear
            expect(mockStartDistanceRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), [DRAFT_TRANSACTION_ID]);
            // And the anonymous check got the stored session
            expect(mockInterceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining({email: CURRENT_USER_EMAIL}));
        });

        it('creates the report with the stored onboarding choice and rules', async () => {
            // Given a track-intent user with a rule stored, and the Create menu open
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL});
                await Onyx.set(RULE_KEY, STORED_RULE);
            });
            await openCreateMenu();

            // When "Create report" is pressed
            await pressMenuItem(translateLocal('report.newReport.createReport'));

            // Then the report is created with the onboarding choice and rules useCreateReport read at the press
            expect(mockCreateNewReport).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[RULE_KEY]: STORED_RULE}}));
        });
    });
});
