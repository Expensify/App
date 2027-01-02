import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {SelectedReports} from '@components/Search/types';

import * as ReportWorkflow from '@libs/actions/IOU/ReportWorkflow';
import Log from '@libs/Log';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {AuthScreensParamList, RightModalNavigatorParamList, SearchReportActionsParamList} from '@libs/Navigation/types';

import SearchChangeApproverPage from '@pages/Search/SearchChangeApproverPage';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, Report} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createMock from '../utils/createMock';
import createMockSearchContext from '../utils/createMockSearchContext';
import MockSearchContextProvider from '../utils/MockSearchContextProvider';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The list header renders HTML, which needs a provider these tests don't otherwise use
jest.mock('@components/RenderHTML', () => () => null);

TestHelper.setupGlobalFetchMock();

const RootStack = createRootStackNavigator<AuthScreensParamList>();
const RightModalStack = createPlatformStackNavigator<RightModalNavigatorParamList>();
const SearchReportActionsStack = createPlatformStackNavigator<SearchReportActionsParamList>();

const ADMIN_ACCOUNT_ID = 920001;
const ADMIN_EMAIL = 'admin@test.com';
const APPROVER_ACCOUNT_ID = 920002;
const SUBMITTER_ACCOUNT_ID = 920003;
const POLICY_ID = 'bulkChangeApproverPolicy';
const REPORT_IDS = ['920100', '920200'];

const CHANGE_APPROVER_PATH = ROUTES.CHANGE_APPROVER_SEARCH_RHP.getRoute();
const REPORT_PATH = ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: '920100'});
const ADD_APPROVER_PATH = ROUTES.CHANGE_APPROVER_ADD_APPROVER_SEARCH_RHP;
const REASSIGN_APPROVER_PATH = ROUTES.CHANGE_APPROVER_REASSIGN_APPROVER_SEARCH_RHP;
const UPGRADE_PATH = ROUTES.WORKSPACE_UPGRADE.getRoute(POLICY_ID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.alias, ROUTES.CHANGE_APPROVER_ADD_APPROVER_SEARCH_RHP);

const selectedReports = REPORT_IDS.map((reportID) => createMock<SelectedReports>({reportID, policyID: POLICY_ID}));
const controlPolicy: Policy = {
    ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.ADMIN,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    pendingAction: null,
};

function EmptyScreen() {
    return null;
}

function SearchReportActionsNavigator() {
    return (
        <SearchReportActionsStack.Navigator>
            <SearchReportActionsStack.Screen
                name={SCREENS.SEARCH.CHANGE_APPROVER.ROOT}
                component={SearchChangeApproverPage}
            />
            <SearchReportActionsStack.Screen
                name={SCREENS.SEARCH.CHANGE_APPROVER.ADD_APPROVER}
                component={EmptyScreen}
            />
            <SearchReportActionsStack.Screen
                name={SCREENS.SEARCH.CHANGE_APPROVER.REASSIGN_APPROVER}
                component={EmptyScreen}
            />
        </SearchReportActionsStack.Navigator>
    );
}

function RightModalNavigator() {
    return (
        <RightModalStack.Navigator>
            <RightModalStack.Screen
                name={SCREENS.RIGHT_MODAL.EXPENSE_REPORT}
                component={EmptyScreen}
            />
            <RightModalStack.Screen
                name={SCREENS.RIGHT_MODAL.SEARCH_REPORT_ACTIONS}
                component={SearchReportActionsNavigator}
            />
            <RightModalStack.Screen
                name={SCREENS.RIGHT_MODAL.SETTINGS}
                component={EmptyScreen}
            />
        </RightModalStack.Navigator>
    );
}

const searchContext = createMockSearchContext();

/** Keeps the selection in state, because the page closes its panel when the selection is cleared */
function SelectionProvider({children}: {children: React.ReactNode}) {
    const [reports, setReports] = useState(selectedReports);
    return (
        <MockSearchContextProvider
            state={{...searchContext.state, selectedReports: reports}}
            actions={{...searchContext.actions, clearSelectedTransactions: () => setReports([])}}
        >
            {children}
        </MockSearchContextProvider>
    );
}

const translate = TestHelper.translateLocal;

describe('SearchChangeApproverPage', () => {
    let assignReportToMeSpy: jest.SpyInstance<void, Parameters<typeof ReportWorkflow.assignReportToMe>>;

    const renderPage = async (isOverReport = false) => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, SelectionProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <RootStack.Navigator>
                        <RootStack.Screen
                            name={NAVIGATORS.TAB_NAVIGATOR}
                            component={EmptyScreen}
                        />
                        <RootStack.Screen
                            name={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                            component={RightModalNavigator}
                        />
                    </RootStack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        if (isOverReport) {
            act(() => Navigation.navigate(REPORT_PATH));
            await waitForBatchedUpdatesWithAct();
        }
        act(() => Navigation.navigate(CHANGE_APPROVER_PATH));
        await waitForBatchedUpdatesWithAct();
    };

    /** The path of the page the user is on, without the leading slash, like the paths in ROUTES */
    const getOpenPath = () => Navigation.getActiveRoute().replace(/^\//, '');
    const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;
    const pressConfirm = () => fireEvent.press(screen.getByRole('button', {name: translate('iou.changeApprover.title')}));
    const pressBack = () => fireEvent.press(screen.getByLabelText(translate('common.back')));
    const getSavedReportIDs = () => assignReportToMeSpy.mock.calls.map(([report]) => report.reportID);
    const getOpenRootScreens = () => navigationRef.getRootState().routes.map(({name}) => name);

    const pickOption = async (option: 'addApprover' | 'bypassApprovers' | 'reassignApprover') => {
        fireEvent.press(screen.getByText(translate(`iou.changeApprover.actions.${option}`)));
        await waitForBatchedUpdatesWithAct();
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        assignReportToMeSpy = jest.spyOn(ReportWorkflow, 'assignReportToMe');
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.SESSION, {accountID: ADMIN_ACCOUNT_ID, email: ADMIN_EMAIL});
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ADMIN_ACCOUNT_ID]: TestHelper.buildPersonalDetails(ADMIN_EMAIL, ADMIN_ACCOUNT_ID, 'Admin')});
            await Onyx.set(ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, controlPolicy);
            for (const reportID of REPORT_IDS) {
                const report: Report = {
                    ...createRandomReport(Number(reportID)),
                    reportID,
                    policyID: POLICY_ID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: SUBMITTER_ACCOUNT_ID,
                    managerID: APPROVER_ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    pendingFields: undefined,
                };
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
            }
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe.each([
        {name: 'Add approver', option: 'addApprover', policyType: CONST.POLICY.TYPE.CORPORATE, nextPath: ADD_APPROVER_PATH},
        {name: 'Add approver on a workspace that has to upgrade first', option: 'addApprover', policyType: CONST.POLICY.TYPE.TEAM, nextPath: UPGRADE_PATH},
        {name: 'Reassign approver', option: 'reassignApprover', policyType: CONST.POLICY.TYPE.CORPORATE, nextPath: REASSIGN_APPROVER_PATH},
    ] as const)('$name', ({option, policyType, nextPath}) => {
        beforeEach(async () => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {type: policyType});
            });
        });

        it('shows the spinner before the next page opens', async () => {
            // Given an admin who picked an option that only opens the next page
            await renderPage();
            await pickOption(option);

            // When they confirm
            pressConfirm();

            // Then the spinner is up while the next page is still closed, because nothing new can be drawn once it starts to open
            expect(isSpinning()).toBe(true);
            expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
            await waitForBatchedUpdatesWithAct();
            expect(getOpenPath()).toBe(nextPath);
        });

        it('does not open the next page when the user goes back right after confirming', async () => {
            // Given an admin who picked an option that only opens the next page
            await renderPage();
            await pickOption(option);

            // When they confirm and press the back arrow before the next page has started to open
            pressConfirm();
            pressBack();
            await waitForBatchedUpdatesWithAct();

            // Then the panel stays closed, because the next page would cover the screen they went back to
            expect(getOpenRootScreens()).toEqual([NAVIGATORS.TAB_NAVIGATOR]);
        });

        it('clears the spinner when the next page fails to open, so the user can try again', async () => {
            // Given a next page that fails to open the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            await renderPage();
            await pickOption(option);
            jest.spyOn(Navigation, 'navigate').mockImplementationOnce(() => {
                throw new Error('navigation failed');
            });

            // When the user confirms
            pressConfirm();
            await waitForBatchedUpdatesWithAct();

            // Then the failure is logged and a second press opens the page, because a stuck spinner would leave no way to continue
            expect(alertSpy).toHaveBeenCalledTimes(1);
            expect(isSpinning()).toBe(false);
            pressConfirm();
            await waitForBatchedUpdatesWithAct();
            expect(getOpenPath()).toBe(nextPath);
        });
    });

    // The upgrade page is left out because it replaces this page, so there is no page to come back to
    it.each([
        {name: 'Add approver', option: 'addApprover', nextPath: ADD_APPROVER_PATH},
        {name: 'Reassign approver', option: 'reassignApprover', nextPath: REASSIGN_APPROVER_PATH},
    ] as const)('is ready again when the user comes back from $name', async ({option, nextPath}) => {
        // Given an admin who confirmed an option and is on the next page
        await renderPage();
        await pickOption(option);
        pressConfirm();
        await waitForBatchedUpdatesWithAct();

        // When they go back
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the spinner is gone and the button opens the page again, because the user may have come back by mistake
        expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
        expect(isSpinning()).toBe(false);
        pressConfirm();
        await waitForBatchedUpdatesWithAct();
        expect(getOpenPath()).toBe(nextPath);
    });

    it('still opens the only option by itself, and the button works after the user comes back', async () => {
        // Given a member who approves the selected reports, so Reassign is the only option
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.USER});
            for (const reportID of REPORT_IDS) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {managerID: ADMIN_ACCOUNT_ID});
            }
        });

        // When they open the page and the reports finish loading
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE, true);
        });
        await renderPage();
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE, false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Reassign opens without a press, because there is nothing to choose
        expect(getOpenPath()).toBe(REASSIGN_APPROVER_PATH);

        // When they go back and press the button themselves
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();
        expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
        expect(isSpinning()).toBe(false);
        pressConfirm();
        await waitForBatchedUpdatesWithAct();

        // Then Reassign opens again, because the page only opens it by itself once
        expect(getOpenPath()).toBe(REASSIGN_APPROVER_PATH);
    });

    describe('Bypass approvers', () => {
        it('shows the spinner before the save, and saves each report once when the button is pressed twice', async () => {
            // Given an admin who picked Bypass for two reports
            await renderPage();
            await pickOption('bypassApprovers');

            // When they confirm
            pressConfirm();

            // Then the spinner is up before the slow save starts, because nothing new can be drawn once it runs
            expect(isSpinning()).toBe(true);
            expect(assignReportToMeSpy).not.toHaveBeenCalled();

            // When they press again while the first press waits
            pressConfirm();
            await waitForBatchedUpdatesWithAct();

            // Then every report is taken over once and the panel closes, because a second save would send the same change twice
            expect(getSavedReportIDs()).toEqual(REPORT_IDS);
            expect(getOpenRootScreens()).toEqual([NAVIGATORS.TAB_NAVIGATOR]);
        });

        it('still saves when the user goes back right after confirming, and closes nothing else', async () => {
            // Given an admin who picked Bypass for two reports
            await renderPage();
            await pickOption('bypassApprovers');

            // When they confirm and press the back arrow before the save has started
            pressConfirm();
            pressBack();
            await waitForBatchedUpdatesWithAct();

            // Then the change they confirmed is saved, and the screen they went back to stays open
            expect(getSavedReportIDs()).toEqual(REPORT_IDS);
            expect(getOpenRootScreens()).toEqual([NAVIGATORS.TAB_NAVIGATOR]);
        });

        it('closes only this page when the save finishes with a report under it', async () => {
            // Given an admin who picked Bypass with a report open under the page
            await renderPage(true);
            await pickOption('bypassApprovers');

            // When they confirm and stay on the page
            pressConfirm();
            await waitForBatchedUpdatesWithAct();
            await waitForBatchedUpdatesWithAct();

            // Then the change is saved and only this page closes
            expect(getSavedReportIDs()).toEqual(REPORT_IDS);
            expect(getOpenPath()).toBe(REPORT_PATH);
        });

        it.each([
            {way: 'presses the back arrow', leave: () => pressBack()},
            {way: 'presses the dimmed report', leave: () => act(() => Navigation.dismissToSuperWideRHP())},
        ])('still saves when the user $way right after confirming, and leaves the report under it open', async ({leave}) => {
            // Given an admin who picked Bypass with a report open under the page
            await renderPage(true);
            await pickOption('bypassApprovers');

            // When they confirm and leave before the save has started
            pressConfirm();
            leave();
            await waitForBatchedUpdatesWithAct();
            await waitForBatchedUpdatesWithAct();

            // Then the change they confirmed is saved, and the report stays open because it is already on top
            expect(getSavedReportIDs()).toEqual(REPORT_IDS);
            expect(getOpenPath()).toBe(REPORT_PATH);
        });

        it('clears the spinner and stays open when the save throws, so the user can try again', async () => {
            // Given a Bypass that fails the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            assignReportToMeSpy.mockImplementationOnce(() => {
                throw new Error('save failed');
            });
            await renderPage();
            await pickOption('bypassApprovers');

            // When the user confirms
            pressConfirm();
            await waitForBatchedUpdatesWithAct();

            // Then the failure is logged and the page stays open without the spinner
            expect(alertSpy).toHaveBeenCalledTimes(1);
            expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
            expect(isSpinning()).toBe(false);

            // And a second press saves and closes the panel, because a stuck spinner would leave no way to finish
            assignReportToMeSpy.mockClear();
            pressConfirm();
            await waitForBatchedUpdatesWithAct();
            expect(getSavedReportIDs()).toEqual(REPORT_IDS);
            expect(getOpenRootScreens()).toEqual([NAVIGATORS.TAB_NAVIGATOR]);
        });
    });
});
