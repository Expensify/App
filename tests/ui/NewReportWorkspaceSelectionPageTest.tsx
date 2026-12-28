import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchSelectionContext} from '@components/Search/SearchContext';
import type {SearchSelectionContextValue} from '@components/Search/types';

import useCreateEmptyReportConfirmation from '@hooks/useCreateEmptyReportConfirmation';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import type useSingleExecution from '@hooks/useSingleExecution';

import {createNewReport} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {NewReportWorkspaceSelectionNavigatorParamList} from '@libs/Navigation/types';

import DynamicNewReportWorkspaceSelectionPage from '@pages/DynamicNewReportWorkspaceSelectionPage';

import {changeTransactionsReport} from '@userActions/Transaction';
import type * as TransactionActions from '@userActions/Transaction';
import {setNameValuePair} from '@userActions/User';
import type * as UserActions from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {CardList, Policy, PolicyTagLists, Report, Rule, Transaction} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Report', () => ({
    createNewReport: jest.fn(() => ({reportID: 'new-report-id'})),
    openRecipientPicker: jest.fn(),
}));

const mockOpenCreateReportConfirmation = jest.fn();
jest.mock('@userActions/Transaction', () => ({
    ...jest.requireActual<typeof TransactionActions>('@userActions/Transaction'),
    changeTransactionsReport: jest.fn(),
}));
jest.mock('@userActions/User', () => ({
    ...jest.requireActual<typeof UserActions>('@userActions/User'),
    setNameValuePair: jest.fn(),
}));

jest.mock('@hooks/useCreateEmptyReportConfirmation', () => jest.fn(() => ({openCreateReportConfirmation: mockOpenCreateReportConfirmation})));
jest.mock('@hooks/useShouldFooterBeInsideList', () => jest.fn(() => false));

// Web does not use the native pressable guard, so these tests must rely on the button's loading guard.
jest.mock('@hooks/useSingleExecution', () => jest.requireActual<{default: typeof useSingleExecution}>('@hooks/useSingleExecution/index.ts'));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    dismissModal: jest.fn(),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => () => false);
jest.mock('@navigation/helpers/isRHPOnSearchMoneyRequestReportPage', () => () => false);
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: jest.fn(() => false), isBetaEnabledOrUnknown: jest.fn(() => false)}),
}));

const mockCreateNewReport = jest.mocked(createNewReport);

const ACCOUNT_ID = 12345;
const EMAIL = 'test@example.com';
const POLICY_ID = 'policy-1';
const POLICY_NAME = 'Test Workspace';
const REPORT_ID = 'report-1';
const OWNER_ACCOUNT_ID = 67890;
const PAST_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;

const Stack = createPlatformStackNavigator<NewReportWorkspaceSelectionNavigatorParamList>();

function renderPage(selectedTransactionIDs: string[] = [], isMovingExpenses?: boolean) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <SearchSelectionContext value={createMock<SearchSelectionContextValue>({selectedTransactions: {}, selectedTransactionIDs, excludedTransactions: {}})}>
                <PortalProvider>
                    <NavigationContainer>
                        <Stack.Navigator>
                            <Stack.Screen
                                name={SCREENS.NEW_REPORT_WORKSPACE_SELECTION.DYNAMIC_ROOT}
                                component={DynamicNewReportWorkspaceSelectionPage}
                                initialParams={{isMovingExpenses}}
                            />
                        </Stack.Navigator>
                    </NavigationContainer>
                </PortalProvider>
            </SearchSelectionContext>
        </ComposeProviders>,
    );
}

async function seedBaseOnyx(policyOverrides?: Partial<Policy>) {
    const policy: Partial<Policy> = {
        id: POLICY_ID,
        name: POLICY_NAME,
        role: CONST.POLICY.ROLE.ADMIN,
        type: CONST.POLICY.TYPE.TEAM,
        owner: EMAIL,
        employeeList: {[EMAIL]: {email: EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
        pendingAction: null,
        ...policyOverrides,
    };
    const report: Partial<Report> = {
        reportID: REPORT_ID,
        policyID: POLICY_ID,
        ownerAccountID: ACCOUNT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        total: 0,
        nonReimbursableTotal: 0,
        pendingAction: null,
    };
    await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: EMAIL});
    await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
        [ACCOUNT_ID]: {login: EMAIL, accountID: ACCOUNT_ID, displayName: EMAIL},
    });
    await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
    return policy;
}

/**
 * Selecting a workspace only stages it. The report is created when the user presses Create.
 * The two-step press keeps these tests aligned with that flow.
 */
async function selectWorkspaceAndCreate(workspaceName: string) {
    fireEvent.press(await screen.findByText(workspaceName));
    await waitForBatchedUpdatesWithAct();

    fireEvent.press(await screen.findByText('Create'));
    await waitForBatchedUpdatesWithAct();
}

describe('NewReportWorkspaceSelectionPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.mocked(useShouldFooterBeInsideList).mockReturnValue(false);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it.each([true, false])('places Create inside the scrollable list only when the footer hook returns %s', async (shouldFooterBeInsideList) => {
        // Given the shared hook decides whether the keyboard leaves room for a fixed footer.
        jest.mocked(useShouldFooterBeInsideList).mockReturnValue(shouldFooterBeInsideList);
        await act(async () => {
            await seedBaseOnyx();
        });
        await waitForBatchedUpdatesWithAct();

        // When this page renders its workspace list.
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Create scrolls with the list only in the layout selected by the hook.
        expect(await screen.findByRole('button', {name: 'Create'})).toBeOnTheScreen();
        const createInsideList = within(screen.getByTestId('selection-list')).queryByRole('button', {name: 'Create'});
        if (shouldFooterBeInsideList) {
            expect(createInsideList).toBeOnTheScreen();
        } else {
            expect(createInsideList).not.toBeOnTheScreen();
        }
    });

    it('shows an error without creating a report until a workspace is selected and confirmed', async () => {
        // Given no workspace is selected, Create must remain available to explain the required selection.
        await act(async () => {
            await seedBaseOnyx();
        });
        await waitForBatchedUpdatesWithAct();
        renderPage();
        await waitForBatchedUpdatesWithAct();

        const createButton = await screen.findByRole('button', {name: 'Create'});
        expect(createButton).toBeEnabled();
        expect(screen.queryByText('Please select a workspace')).not.toBeOnTheScreen();

        // When Create is pressed without a selection, validation must prevent both creation paths.
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // Then the error explains the missing selection without creating a report or opening confirmation.
        expect(await screen.findByText('Please select a workspace')).toBeOnTheScreen();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
        await waitFor(() => expect(createButton).toBeEnabled());

        // When a workspace is selected, only the validation error should clear.
        fireEvent.press(await screen.findByText(POLICY_NAME));
        await waitForBatchedUpdatesWithAct();

        // Then selecting a row still requires an explicit Create press.
        expect(screen.queryByText('Please select a workspace')).not.toBeOnTheScreen();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();

        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();
        expect(mockOpenCreateReportConfirmation).toHaveBeenCalled();
    });

    it.each([
        {
            name: 'deleted',
            removeEligibility: () => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, null),
        },
        {
            name: 'pending deletion',
            removeEligibility: () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        },
        {
            name: 'no longer accessible to the user',
            removeEligibility: () => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: null, employeeList: {[EMAIL]: null}}),
        },
    ])('rejects a staged workspace that is $name before Create is pressed', async ({removeEligibility}) => {
        // Given the user has staged a workspace that is currently eligible.
        await act(async () => {
            await seedBaseOnyx();
        });
        await waitForBatchedUpdatesWithAct();
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText(POLICY_NAME));
        await waitForBatchedUpdatesWithAct();

        // When a live policy update removes eligibility before submission.
        await act(async () => {
            await removeEligibility();
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(POLICY_NAME)).not.toBeOnTheScreen();
        fireEvent.press(await screen.findByRole('button', {name: 'Create'}));
        await waitForBatchedUpdatesWithAct();

        // Then neither creation path may use the stale selection.
        expect(await screen.findByText('Please select a workspace')).toBeOnTheScreen();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('rejects a staged workspace when per diem becomes unavailable before Create is pressed', async () => {
        // Given a selected per diem expense and a workspace that can initially accept it.
        const transactionID = 'per-diem-transaction';
        const customUnitID = 'per-diem-unit';
        await act(async () => {
            await seedBaseOnyx({customUnits: {[customUnitID]: {customUnitID, name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL, enabled: true, rates: {}}}});
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                createMock<Transaction>({transactionID, reportID: REPORT_ID, iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM, pendingAction: null}),
            );
        });
        await waitForBatchedUpdatesWithAct();
        renderPage([transactionID]);
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText(POLICY_NAME));
        await waitForBatchedUpdatesWithAct();

        // When the workspace disables per diem while its selection is staged.
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {customUnits: {[customUnitID]: {enabled: false}}});
        });
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText(POLICY_NAME)).not.toBeOnTheScreen();
        fireEvent.press(await screen.findByRole('button', {name: 'Create'}));
        await waitForBatchedUpdatesWithAct();

        // Then submission must respect the current per diem filter rather than the old row.
        expect(await screen.findByText('Please select a workspace')).toBeOnTheScreen();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
    });

    it('keeps a staged workspace valid when search hides its row', async () => {
        // Given enough eligible workspaces to show search and a workspace staged before searching.
        await act(async () => {
            const policy = await seedBaseOnyx();
            for (let index = 0; index < CONST.STANDARD_LIST_ITEM_LIMIT; index++) {
                const policyID = `other-policy-${index}`;
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {...policy, id: policyID, name: `Other Workspace ${index}`});
            }
        });
        await waitForBatchedUpdatesWithAct();
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText(POLICY_NAME));
        await waitForBatchedUpdatesWithAct();

        // When search hides the selected workspace without changing its eligibility.
        fireEvent.changeText(await screen.findByLabelText('Search'), 'Other Workspace');
        await waitFor(() => expect(screen.queryByText(POLICY_NAME)).not.toBeOnTheScreen());
        fireEvent.press(await screen.findByRole('button', {name: 'Create'}));
        await waitForBatchedUpdatesWithAct();

        // Then Create still uses the staged workspace from the unfiltered eligible list.
        expect(screen.queryByText('Please select a workspace')).not.toBeOnTheScreen();
        expect(mockOpenCreateReportConfirmation).toHaveBeenCalledTimes(1);
        expect(jest.mocked(useCreateEmptyReportConfirmation).mock.lastCall?.[0]).toEqual(expect.objectContaining({policyID: POLICY_ID, policyName: POLICY_NAME}));
    });

    it('allows workspace names to wrap to two lines', async () => {
        // Given a workspace name can exceed the available row width.
        const longWorkspaceName = 'A long workspace name that needs a second line in the workspace selection page';
        await act(async () => {
            await seedBaseOnyx({name: longWorkspaceName});
        });
        await waitForBatchedUpdatesWithAct();

        // When the workspace selection page renders its rows.
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the name supports two lines instead of truncating to one.
        expect(await screen.findByText(longWorkspaceName)).toHaveProp('numberOfLines', 2);
    });

    it('creates only one report when Create is pressed twice before navigation runs', async () => {
        // Given a selected workspace can create directly, but navigation has not run yet.
        await act(async () => {
            await seedBaseOnyx();
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`, createMock<Transaction>({transactionID: 'txn-1', reportID: REPORT_ID, pendingAction: null}));
        });
        await waitForBatchedUpdatesWithAct();
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText(POLICY_NAME));
        await waitForBatchedUpdatesWithAct();
        const createButton = await screen.findByRole('button', {name: 'Create'});

        // When both presses arrive before React commits the loading state, only one should be accepted.
        // eslint-disable-next-line testing-library/no-unnecessary-act -- The outer act deliberately batches both presses to reproduce the race before loading commits.
        act(() => {
            fireEvent.press(createButton);
            fireEvent.press(createButton);
        });
        await waitForBatchedUpdatesWithAct();

        // Then a single report and destination are created while navigation is still queued.
        expect(mockCreateNewReport).toHaveBeenCalledTimes(1);
        expect(Navigation.setNavigationActionToMicrotaskQueue).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
    });

    it('opens confirmation once on a double press and permits retry after cancellation', async () => {
        // Given the workspace has an empty report, Create must open confirmation rather than create immediately.
        await act(async () => {
            await seedBaseOnyx();
        });
        await waitForBatchedUpdatesWithAct();
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(await screen.findByText(POLICY_NAME));
        await waitForBatchedUpdatesWithAct();
        const createButton = await screen.findByRole('button', {name: 'Create'});

        // When overlapping presses arrive, they should produce only one confirmation prompt.
        // eslint-disable-next-line testing-library/no-unnecessary-act -- The outer act deliberately batches both presses to reproduce the race before loading commits.
        act(() => {
            fireEvent.press(createButton);
            fireEvent.press(createButton);
        });
        await waitForBatchedUpdatesWithAct();

        // Then no report is created before confirmation.
        expect(mockOpenCreateReportConfirmation).toHaveBeenCalledTimes(1);
        expect(mockCreateNewReport).not.toHaveBeenCalled();

        // When the user cancels, the staged selection must remain usable for a fresh attempt.
        act(() => {
            jest.mocked(useCreateEmptyReportConfirmation).mock.lastCall?.[0].onCancel?.();
        });
        await waitForBatchedUpdatesWithAct();
        await waitFor(() => expect(createButton).toBeEnabled());
        fireEvent.press(createButton);
        await waitForBatchedUpdatesWithAct();

        // Then confirmation can reopen and its accepted result creates exactly one report.
        expect(mockOpenCreateReportConfirmation).toHaveBeenCalledTimes(2);
        act(() => {
            jest.mocked(useCreateEmptyReportConfirmation).mock.lastCall?.[0].onConfirm(false);
        });
        expect(mockCreateNewReport).toHaveBeenCalledTimes(1);
    });

    it('opens the empty-report confirmation when there are no transactions for the user report', async () => {
        await act(async () => {
            await seedBaseOnyx();
        });
        await waitForBatchedUpdatesWithAct();

        renderPage();
        await waitForBatchedUpdatesWithAct();

        await selectWorkspaceAndCreate(POLICY_NAME);

        expect(mockOpenCreateReportConfirmation).toHaveBeenCalled();
        expect(mockCreateNewReport).not.toHaveBeenCalled();
    });

    it('creates the report directly when there is a live transaction for the user report', async () => {
        const transaction = createMock<Transaction>({
            transactionID: 'txn-1',
            reportID: REPORT_ID,
            pendingAction: null,
        });
        await act(async () => {
            await seedBaseOnyx();
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        });
        await waitForBatchedUpdatesWithAct();

        renderPage();
        await waitForBatchedUpdatesWithAct();

        await selectWorkspaceAndCreate(POLICY_NAME);

        expect(mockCreateNewReport).toHaveBeenCalled();
        expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
    });

    it.each([
        {
            name: 'the current user owns the workspace and owes an amount past the grace period',
            ownerAccountID: ACCOUNT_ID,
            seedBilling: () =>
                Onyx.multiSet({
                    [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: PAST_GRACE_PERIOD_END,
                    [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
                }),
        },
        {
            name: 'the workspace owner is past their billing grace period',
            ownerAccountID: OWNER_ACCOUNT_ID,
            seedBilling: () => Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${OWNER_ACCOUNT_ID}`, {value: PAST_GRACE_PERIOD_END}),
        },
    ])('opens the restricted action page instead of creating a report when $name', async ({ownerAccountID, seedBilling}) => {
        // Given a workspace whose billing blocks billable actions, with a live transaction so Create would otherwise create the report directly
        await act(async () => {
            await seedBaseOnyx({ownerAccountID});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`, createMock<Transaction>({transactionID: 'txn-1', reportID: REPORT_ID, pendingAction: null}));
            await seedBilling();
        });
        await waitForBatchedUpdatesWithAct();
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user confirms that workspace with Create
        await selectWorkspaceAndCreate(POLICY_NAME);

        // Then the stored billing state still reaches the restriction check, so the user is sent to the restricted action page
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
        // And no report is created in a workspace that cannot take billable actions
        expect(mockCreateNewReport).not.toHaveBeenCalled();
    });

    it('moves the selected expenses with the stored rules, cards, tags, intent and previous active workspace', async () => {
        // Given selected expenses to move, and stored data the move needs: tags of the chosen and another workspace,
        // expense rules, cards, a track intent and a different previously active workspace
        const transactionID = 'txn-1';
        const ruleKey = `${ONYXKEYS.COLLECTION.RULE}rule-1` as const;
        const rule = createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
        const policyTags = createMock<PolicyTagLists>({Department: {name: 'Department', orderWeight: 0, required: false, tags: {}}});
        const cardID = 1234;
        const cardList = createMock<CardList>({[cardID]: {cardID, bank: CONST.EXPENSIFY_CARD.BANK}});
        const feedCardID = 5678;
        const feedCards = createMock<CardList>({[feedCardID]: {cardID: feedCardID, accountID: OWNER_ACCOUNT_ID, bank: CONST.EXPENSIFY_CARD.BANK}});
        const previousActivePolicyID = 'previous-policy';
        await act(async () => {
            await seedBaseOnyx();
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, createMock<Transaction>({transactionID, reportID: REPORT_ID, pendingAction: null}));
            await Onyx.multiSet({
                [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: policyTags,
                [`${ONYXKEYS.COLLECTION.POLICY_TAGS}other-policy` as const]: createMock<PolicyTagLists>({Project: {name: 'Project', orderWeight: 0, required: false, tags: {}}}),
                [ruleKey]: rule,
                [ONYXKEYS.CARD_LIST]: cardList,
                [`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${POLICY_ID}_123` as const]: feedCards,
                [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL},
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: previousActivePolicyID,
            });
        });
        await waitForBatchedUpdatesWithAct();
        renderPage([transactionID], true);
        await waitForBatchedUpdatesWithAct();

        // When the user moves the expenses to a new report in that workspace
        await selectWorkspaceAndCreate(POLICY_NAME);

        // Then the stored tags of the chosen workspace, rules, cards and track intent still reach changeTransactionsReport
        await waitFor(() =>
            expect(changeTransactionsReport).toHaveBeenCalledWith(
                expect.objectContaining({policyTagList: policyTags, rules: {[ruleKey]: rule}, cardList, searchCardList: {...cardList, ...feedCards}, isTrackIntentUser: true}),
            ),
        );
        // And the stored previous active workspace still reaches setNameValuePair as the value to revert to
        expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID, previousActivePolicyID);
    });

    it('shows only group workspaces in the selector', async () => {
        await act(async () => {
            await seedBaseOnyx();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}personal-policy`, {
                id: 'personal-policy',
                name: 'Personal Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                type: CONST.POLICY.TYPE.PERSONAL,
                owner: EMAIL,
                employeeList: {[EMAIL]: {email: EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
                pendingAction: null,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPage();
        await waitForBatchedUpdatesWithAct();

        expect(await screen.findByText(POLICY_NAME)).toBeOnTheScreen();
        expect(screen.queryByText('Personal Workspace')).not.toBeOnTheScreen();
    });

    it('shows Submit workspaces in the selector', async () => {
        await act(async () => {
            await seedBaseOnyx();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}submit-policy`, {
                id: 'submit-policy',
                name: 'Submit Workspace',
                role: CONST.POLICY.ROLE.EDITOR,
                type: CONST.POLICY.TYPE.SUBMIT,
                owner: EMAIL,
                employeeList: {[EMAIL]: {email: EMAIL, role: CONST.POLICY.ROLE.EDITOR}},
                pendingAction: null,
            });
        });
        await waitForBatchedUpdatesWithAct();

        renderPage();
        await waitForBatchedUpdatesWithAct();

        expect(await screen.findByText(POLICY_NAME)).toBeOnTheScreen();
        expect(await screen.findByText('Submit Workspace')).toBeOnTheScreen();
    });
});
