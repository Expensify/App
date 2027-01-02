import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as ReportWorkflow from '@libs/actions/IOU/ReportWorkflow';
import Log from '@libs/Log';
import createRootStackNavigator from '@libs/Navigation/AppNavigator/createRootStackNavigator';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {AuthScreensParamList, ReportChangeApproverParamList, RightModalNavigatorParamList} from '@libs/Navigation/types';

import DynamicReportChangeApproverPage from '@pages/DynamicReportChangeApproverPage';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, Report} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The list header renders HTML, which needs a provider these tests don't otherwise use
jest.mock('@components/RenderHTML', () => () => null);

TestHelper.setupGlobalFetchMock();

const RootStack = createRootStackNavigator<AuthScreensParamList>();
const RightModalStack = createPlatformStackNavigator<RightModalNavigatorParamList>();
const ChangeApproverStack = createPlatformStackNavigator<ReportChangeApproverParamList>();

const ADMIN_ACCOUNT_ID = 910001;
const ADMIN_EMAIL = 'admin@test.com';
const APPROVER_ACCOUNT_ID = 910002;
const SUBMITTER_ACCOUNT_ID = 910003;
const REPORT_ID = '910100';
const POLICY_ID = 'changeApproverPolicy';

const REPORT_PATH = ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: REPORT_ID});
const CHANGE_APPROVER_PATH = createDynamicRoute(DYNAMIC_ROUTES.REPORT_CHANGE_APPROVER.path, REPORT_PATH);
const ADD_APPROVER_PATH = ROUTES.REPORT_CHANGE_APPROVER_ADD_APPROVER.getRoute(REPORT_ID);
const REASSIGN_APPROVER_PATH = ROUTES.REPORT_CHANGE_APPROVER_REASSIGN_APPROVER.getRoute(REPORT_ID);
const UPGRADE_PATH = ROUTES.WORKSPACE_UPGRADE.getRoute(
    POLICY_ID,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.alias,
    ROUTES.REPORT_CHANGE_APPROVER_ADD_APPROVER.getRoute(REPORT_ID),
);

const report: Report = {
    ...createRandomReport(Number(REPORT_ID)),
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    type: CONST.REPORT.TYPE.EXPENSE,
    ownerAccountID: SUBMITTER_ACCOUNT_ID,
    managerID: APPROVER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    pendingFields: undefined,
};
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

function ChangeApproverNavigator() {
    return (
        <ChangeApproverStack.Navigator>
            <ChangeApproverStack.Screen
                name={SCREENS.REPORT_CHANGE_APPROVER.DYNAMIC_ROOT}
                // @ts-expect-error The page's type also asks for the report and the policy, which withReportOrNotFound loads itself.
                component={DynamicReportChangeApproverPage}
            />
            <ChangeApproverStack.Screen
                name={SCREENS.REPORT_CHANGE_APPROVER.ADD_APPROVER}
                component={EmptyScreen}
            />
            <ChangeApproverStack.Screen
                name={SCREENS.REPORT_CHANGE_APPROVER.REASSIGN_APPROVER}
                component={EmptyScreen}
            />
        </ChangeApproverStack.Navigator>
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
                name={SCREENS.RIGHT_MODAL.REPORT_CHANGE_APPROVER}
                component={ChangeApproverNavigator}
            />
            <RightModalStack.Screen
                name={SCREENS.RIGHT_MODAL.SETTINGS}
                component={EmptyScreen}
            />
        </RightModalStack.Navigator>
    );
}

const translate = TestHelper.translateLocal;

describe('DynamicReportChangeApproverPage', () => {
    let assignReportToMeSpy: jest.SpyInstance;

    /** Opens the page over an expense report in the side panel, the way it opens from the report's More menu */
    const renderPage = async () => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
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
        for (const path of [REPORT_PATH, CHANGE_APPROVER_PATH]) {
            act(() => Navigation.navigate(path));
            await waitForBatchedUpdatesWithAct();
        }
    };

    /** The path of the page the user is on, without the leading slash, like the paths in ROUTES */
    const getOpenPath = () => Navigation.getActiveRoute().replace(/^\//, '');
    const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;
    const pressConfirm = () => fireEvent.press(screen.getByRole('button', {name: translate('iou.changeApprover.title')}));
    const pressBack = () => fireEvent.press(screen.getByLabelText(translate('common.back')));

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
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, controlPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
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

        it('shows the spinner before the next page opens, and is ready again when the user comes back', async () => {
            // Given an admin who picked an option that only opens the next page
            await renderPage();
            await pickOption(option);

            // When they confirm
            pressConfirm();

            // Then the spinner is up while the next page is still closed, because nothing new can be drawn once it starts to open
            expect(isSpinning()).toBe(true);
            expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);

            // When the next page has opened and the user goes back
            await waitForBatchedUpdatesWithAct();
            expect(getOpenPath()).toBe(nextPath);
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then the spinner is gone and the button opens the page again, because the user may have come back by mistake
            expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
            expect(isSpinning()).toBe(false);
            pressConfirm();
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

            // Then they stay on the report, because the next page would cover the screen they went back to
            expect(getOpenPath()).toBe(REPORT_PATH);
        });

        it('opens and closes nothing when the user presses the dimmed report right after confirming', async () => {
            // Given an admin who picked an option that only opens the next page
            await renderPage();
            await pickOption(option);

            // When they confirm and press the dimmed report before the next page has started to open
            pressConfirm();
            act(() => Navigation.dismissToSuperWideRHP());
            await waitForBatchedUpdatesWithAct();

            // Then they stay on the report
            expect(getOpenPath()).toBe(REPORT_PATH);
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

    describe('Bypass approvers', () => {
        it('shows the spinner before the save, and saves once when the button is pressed twice', async () => {
            // Given an admin who picked Bypass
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

            // Then the report is taken over once and only this page closes, because a second save would send the same change twice
            expect(assignReportToMeSpy).toHaveBeenCalledTimes(1);
            expect(getOpenPath()).toBe(REPORT_PATH);

            // And the button is ready when the page is opened again, because a leftover spinner would block it
            act(() => Navigation.navigate(CHANGE_APPROVER_PATH));
            await waitForBatchedUpdatesWithAct();
            expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
            expect(isSpinning()).toBe(false);
        });

        it('still saves when the user presses the dimmed report right after confirming, and closes nothing else', async () => {
            // Given an admin who picked Bypass on a report open in the side panel
            await renderPage();
            await pickOption('bypassApprovers');

            // When they confirm and press the dimmed report before the save has started
            pressConfirm();
            act(() => Navigation.dismissToSuperWideRHP());
            await waitForBatchedUpdatesWithAct();

            // Then the change they confirmed is saved, and the report stays open because it is already on top
            expect(assignReportToMeSpy).toHaveBeenCalledTimes(1);
            expect(getOpenPath()).toBe(REPORT_PATH);
        });

        it('still saves when the user goes back right after confirming, and closes nothing else', async () => {
            // Given an admin who picked Bypass on a report open in the side panel
            await renderPage();
            await pickOption('bypassApprovers');

            // When they confirm and press the back arrow before the save has started
            pressConfirm();
            pressBack();
            await waitForBatchedUpdatesWithAct();

            // Then the change they confirmed is saved, and the report they went back to stays open
            expect(assignReportToMeSpy).toHaveBeenCalledTimes(1);
            expect(getOpenPath()).toBe(REPORT_PATH);
        });

        it.each([
            [
                'the save throws',
                () =>
                    assignReportToMeSpy.mockImplementationOnce(() => {
                        throw new Error('save failed');
                    }),
            ],
            ['the stored rules fail to load', () => jest.spyOn(Onyx, 'multiGet').mockRejectedValueOnce(new Error('storage failed'))],
        ])('clears the spinner and stays open when %s, so the user can try again', async (_failure, failOnce) => {
            // Given a Bypass that fails the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            await renderPage();
            await pickOption('bypassApprovers');
            failOnce();

            // When the user confirms
            pressConfirm();
            await waitForBatchedUpdatesWithAct();

            // Then the failure is logged and the page stays open without the spinner
            expect(alertSpy).toHaveBeenCalledTimes(1);
            expect(getOpenPath()).toBe(CHANGE_APPROVER_PATH);
            expect(isSpinning()).toBe(false);

            // And a second press saves and closes the page, because a stuck spinner would leave no way to finish
            assignReportToMeSpy.mockClear();
            pressConfirm();
            await waitForBatchedUpdatesWithAct();
            expect(assignReportToMeSpy).toHaveBeenCalledTimes(1);
            expect(getOpenPath()).toBe(REPORT_PATH);
        });
    });
});
