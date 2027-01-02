import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {changeReportPolicy} from '@libs/actions/Report';
import type * as ReportActions from '@libs/actions/Report';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicReportChangeWorkspacePage from '@pages/DynamicReportChangeWorkspacePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 930001;
const CURRENT_USER_EMAIL = 'submitter@test.com';
const SOURCE_POLICY_ID = 'sourcePolicy';
const DESTINATION_POLICY_ID = 'destinationPolicy';
const DESTINATION_NAME = 'Destination workspace';

const mockBlockDistanceRequest = jest.fn<boolean, [string | undefined]>();

jest.mock('@pages/inbox/report/withReportOrNotFound', () => () => (component: React.ComponentType) => component);
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchQueryJSON: undefined, currentSearchKey: undefined}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
}));
jest.mock('@hooks/useReportTransactions', () => () => []);
jest.mock('@hooks/useBlockDistanceRequest', () => () => mockBlockDistanceRequest);
jest.mock('@hooks/useDynamicBackPath', () => () => '');
jest.mock('@hooks/useInFlightRequests', () => ({useIsAppLoadPending: () => false}));
jest.mock('@libs/SearchRefreshUtils', () => jest.fn());
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@libs/actions/Report'),
    changeReportPolicy: jest.fn(),
}));

type TestStackParamList = {
    Home: undefined;
    Report: undefined;
    ChangeWorkspace: undefined;
    ChangeWorkspaceFlow: undefined;
};

const Stack = createPlatformStackNavigator<TestStackParamList>();

TestHelper.setupGlobalFetchMock();

const report = createMock<Report>({
    reportID: '930100',
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: SOURCE_POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
});

const buildPolicy = (policyID: string, name: string): Policy => ({
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, name),
    id: policyID,
    name,
    ownerAccountID: 930002,
    role: CONST.POLICY.ROLE.USER,
    pendingAction: undefined,
    employeeList: {[CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.USER}},
});

function ChangeWorkspaceScreen(props: React.ComponentProps<typeof DynamicReportChangeWorkspacePage>) {
    return (
        <DynamicReportChangeWorkspacePage
            {...props}
            report={report}
        />
    );
}

/** The page's own navigator, the way the App opens it on top of a report */
function ChangeWorkspaceFlow() {
    return (
        <Stack.Navigator>
            <Stack.Screen
                name="ChangeWorkspace"
                // @ts-expect-error The test navigator doesn't know the page's own route name.
                component={ChangeWorkspaceScreen}
            />
        </Stack.Navigator>
    );
}

/** Opens the page on top of two screens, so a second close would be visible, and picks another workspace */
const openPageAndPickWorkspace = async (pageRoute: 'ChangeWorkspace' | 'ChangeWorkspaceFlow' = 'ChangeWorkspace') => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator>
                    <Stack.Screen
                        name="Home"
                        component={View}
                    />
                    <Stack.Screen
                        name="Report"
                        component={View}
                    />
                    <Stack.Screen
                        name="ChangeWorkspace"
                        // @ts-expect-error The test navigator doesn't know the page's own route name.
                        component={ChangeWorkspaceScreen}
                    />
                    <Stack.Screen
                        name="ChangeWorkspaceFlow"
                        component={ChangeWorkspaceFlow}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </ComposeProviders>,
    );
    act(() => navigationRef.dispatch(StackActions.push('Report')));
    act(() => navigationRef.dispatch(StackActions.push(pageRoute)));
    await waitForBatchedUpdatesWithAct();
    fireEvent.press(screen.getByText(DESTINATION_NAME));
    await waitForBatchedUpdatesWithAct();
};

/** The user owns the destination workspace, owes money and their grace period has ended, so nothing can be moved there */
const makeDestinationRestricted = () =>
    act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${DESTINATION_POLICY_ID}`, {ownerAccountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.multiSet({[ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: 1700000000, [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 1500});
    });

const getSaveButton = () => screen.getByRole('button', {name: TestHelper.translateLocal('common.save')});
const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;
const getCurrentScreen = () => navigationRef.getCurrentRoute()?.name;

describe('DynamicReportChangeWorkspacePage spinner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(changeReportPolicy).mockReset();
        mockBlockDistanceRequest.mockReset().mockReturnValue(false);
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}},
                [`${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}` as const]: buildPolicy(SOURCE_POLICY_ID, 'Source workspace'),
                [`${ONYXKEYS.COLLECTION.POLICY}${DESTINATION_POLICY_ID}` as const]: buildPolicy(DESTINATION_POLICY_ID, DESTINATION_NAME),
            });
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('shows the spinner before the move starts, moves the report once and closes the page', async () => {
        // Given another workspace picked for the report
        await openPageAndPickWorkspace();

        // When the user presses Save
        fireEvent.press(getSaveButton());

        // Then the spinner is up before the move starts, because nothing can be drawn while a large report is moved
        expect(isSpinning()).toBe(true);
        expect(changeReportPolicy).not.toHaveBeenCalled();

        // And a second press while it waits is ignored, because the report can't be moved twice
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();
        expect(changeReportPolicy).toHaveBeenCalledTimes(1);

        // And only this page closes
        expect(getCurrentScreen()).toBe('Report');
    });

    it('keeps the spinner off when the workspace refuses the distance expenses', async () => {
        // Given a workspace that needs a map or GPS for the report's distance expenses, which opens a dialog
        mockBlockDistanceRequest.mockReturnValue(true);
        await openPageAndPickWorkspace();

        // When the user presses Save
        fireEvent.press(getSaveButton());

        // Then no spinner blinks behind the dialog, because nothing is being saved
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(changeReportPolicy).not.toHaveBeenCalled();
        expect(getCurrentScreen()).toBe('ChangeWorkspace');
    });

    it('still moves the report when the user goes back right after saving, and closes nothing else', async () => {
        // Given another workspace picked for the report
        await openPageAndPickWorkspace();

        // When the user presses Save and goes back before the move has started, which can happen on a busy device
        fireEvent.press(getSaveButton());
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the move the user confirmed still happens, and the screen they went back to stays open
        expect(changeReportPolicy).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Report');
    });

    it('still moves the report when the user leaves the whole flow right after saving, and closes nothing else', async () => {
        // Given another workspace picked, with the page in its own navigator on top of the report
        await openPageAndPickWorkspace('ChangeWorkspaceFlow');

        // When the user presses Save and leaves the whole flow before the move has started, as a press on the dimmed report does
        fireEvent.press(getSaveButton());
        act(() => navigationRef.dispatch(StackActions.popTo('Report')));
        await waitForBatchedUpdatesWithAct();

        // Then the move the user confirmed still happens, and the report stays open because it is already on top
        expect(changeReportPolicy).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Report');
    });

    it('clears the spinner when the user comes back from the restricted action page', async () => {
        // Given the user owns the destination workspace, owes money and their grace period has ended
        await makeDestinationRestricted();
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => navigationRef.dispatch(StackActions.push('Report')));
        await openPageAndPickWorkspace();

        // When Save sends the user to the restricted action page and they come back
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(DESTINATION_POLICY_ID));
        await act(async () => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the button is ready again, because the user may want to pick another workspace
        expect(getCurrentScreen()).toBe('ChangeWorkspace');
        expect(isSpinning()).toBe(false);
        expect(getSaveButton()).toBeEnabled();
        expect(changeReportPolicy).not.toHaveBeenCalled();
    });

    it('tells the user that the move was refused even when they went back right after saving', async () => {
        // Given a destination workspace whose owner, the user, is past the grace period and owes money
        await makeDestinationRestricted();
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await openPageAndPickWorkspace();

        // When the user presses Save and goes back before the check has run
        fireEvent.press(getSaveButton());
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the restricted action page still opens, because without it the user would think the report was moved
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(DESTINATION_POLICY_ID));
        expect(changeReportPolicy).not.toHaveBeenCalled();
    });

    it('clears the spinner when the move fails, so the user can try again', async () => {
        // Given stored data that can't be read the first time, which fails the move while the page is still open
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        await openPageAndPickWorkspace();
        jest.spyOn(Onyx, 'multiGet').mockRejectedValueOnce(new Error('read failed'));

        // When the user presses Save
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();

        // Then the failure is logged and the spinner is gone
        expect(alertSpy).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(isSpinning()).toBe(false));

        // And a second press moves the report
        fireEvent.press(getSaveButton());
        await waitForBatchedUpdatesWithAct();
        expect(changeReportPolicy).toHaveBeenCalledTimes(1);
        expect(getCurrentScreen()).toBe('Report');
    });
});
