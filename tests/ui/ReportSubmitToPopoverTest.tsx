import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';
import {ReportSubmitToPopoverHost, useOpenSearchReportSubmitToPopover} from '@components/ReportSubmitToPopoverAnchor';
import Text from '@components/Text';

import Log from '@libs/Log';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import {submitReport} from '@userActions/IOU/ReportWorkflow';
import type * as ReportWorkflow from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import {createNavigationContainerRef, NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const OWNER_ACCOUNT_ID = 1;
const OWNER_EMAIL = 'owner@example.com';
const MANAGER_ACCOUNT_ID = 2;
const MANAGER_EMAIL = 'manager@example.com';
const OTHER_MANAGER_ACCOUNT_ID = 3;
const OTHER_MANAGER_EMAIL = 'other.manager@example.com';
const POLICY_ID = 'submitPolicy';
const REPORT_ID = '711';
const OTHER_REPORT_ID = '712';

type MockPopoverProps = {
    isVisible: boolean;
    onClose: () => void;
    children: React.ReactNode;
};

let mockClosePopover: () => void = () => {};

// The real popover measures the screen before it shows anything, which a test can't do. The host and its content are real.
jest.mock('@components/PopoverWithMeasuredContent', () => ({isVisible, onClose, children}: MockPopoverProps) => {
    mockClosePopover = onClose;
    return isVisible ? children : null;
});
jest.mock('@hooks/usePopoverPosition', () => () => ({calculatePopoverPosition: () => Promise.resolve({horizontal: 0, vertical: 0})}));
jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    ...jest.requireActual<typeof ReportWorkflow>('@userActions/IOU/ReportWorkflow'),
    submitReport: jest.fn(),
}));

const Stack = createPlatformStackNavigator<{Home: undefined; Search: undefined; Report: undefined}>();
const testNavigationRef = createNavigationContainerRef();
const mockSubmitReport = jest.mocked(submitReport);

TestHelper.setupGlobalFetchMock();

/** What submits each report. A Spend row brings its own callback, a report page has none */
const submitCallbacks: Record<string, jest.Mock | undefined> = {};
const onSubmitSuccess = jest.fn();

function OpenButtons() {
    const openPopover = useOpenSearchReportSubmitToPopover();
    return [REPORT_ID, OTHER_REPORT_ID].map((reportID) => (
        <Text
            key={reportID}
            sentryLabel={CONST.SENTRY_LABEL.REPORT.MONEY_REPORT_HEADER_PRIMARY_ACTION.SUBMIT}
            onPress={() => openPopover(reportID, {onSubmitWithManagerEmail: submitCallbacks[reportID], onSubmitSuccess})}
        >
            {`Open ${reportID}`}
        </Text>
    ));
}

function HostScreen() {
    return (
        <ReportSubmitToPopoverHost>
            <OpenButtons />
        </ReportSubmitToPopoverHost>
    );
}

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Submit workspace',
    type: CONST.POLICY.TYPE.SUBMIT,
    role: CONST.POLICY.ROLE.USER,
    owner: MANAGER_EMAIL,
    outputCurrency: CONST.CURRENCY.USD,
    employeeList: {
        [OWNER_EMAIL]: {email: OWNER_EMAIL, role: CONST.POLICY.ROLE.USER, submitsTo: MANAGER_EMAIL},
        [MANAGER_EMAIL]: {email: MANAGER_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
        [OTHER_MANAGER_EMAIL]: {email: OTHER_MANAGER_EMAIL, role: CONST.POLICY.ROLE.ADMIN},
    },
});

const buildReport = (reportID: string) =>
    createMock<Report>({
        reportID,
        policyID: POLICY_ID,
        ownerAccountID: OWNER_ACCOUNT_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    });

/** Opens the popover for a report. With a row callback it opens the way a Spend row does */
const openFor = async (reportID: string, onSubmitWithManagerEmail?: jest.Mock) => {
    submitCallbacks[reportID] = onSubmitWithManagerEmail;
    fireEvent.press(screen.getByText(`Open ${reportID}`));
    await waitForBatchedUpdatesWithAct();
};
const selectManager = async () => {
    fireEvent.press(screen.getByText('Manager User'));
    await waitForBatchedUpdatesWithAct();
};
const pressConfirm = () => fireEvent.press(screen.getByText(TestHelper.translateLocal('common.confirm')));
const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;
const isPopoverOpen = () => screen.queryByText(TestHelper.translateLocal('common.confirm')) !== null;

describe('Submit to popover', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockSubmitReport.mockReset();
        onSubmitSuccess.mockReset();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: OWNER_ACCOUNT_ID, email: OWNER_EMAIL},
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                    [OWNER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(OWNER_EMAIL, OWNER_ACCOUNT_ID, 'Owner'),
                    [MANAGER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(MANAGER_EMAIL, MANAGER_ACCOUNT_ID, 'Manager'),
                    [OTHER_MANAGER_ACCOUNT_ID]: TestHelper.buildPersonalDetails(OTHER_MANAGER_EMAIL, OTHER_MANAGER_ACCOUNT_ID, 'Other'),
                },
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
                [`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}` as const]: buildReport(REPORT_ID),
                [`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}` as const]: buildReport(OTHER_REPORT_ID),
            });
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider, CurrentUserPersonalDetailsProvider]}>
                <NavigationContainer ref={testNavigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name="Home"
                            component={View}
                        />
                        <Stack.Screen
                            name="Search"
                            component={View}
                        />
                        <Stack.Screen
                            name="Report"
                            component={HostScreen}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        act(() => testNavigationRef.dispatch(StackActions.push('Search')));
        act(() => testNavigationRef.dispatch(StackActions.push('Report')));
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('shows the spinner before the report is submitted, submits it once and closes', async () => {
        // Given the popover of a report with a recipient selected
        mockSubmitReport.mockImplementation(({onSubmitted}) => onSubmitted?.({reportActionID: '1', requiresServerValidation: false}));
        await openFor(REPORT_ID);
        await selectManager();

        // When the user presses Confirm
        pressConfirm();

        // Then the spinner is up before the submit starts, because nothing can be drawn while a large report is submitted
        expect(isSpinning()).toBe(true);
        expect(mockSubmitReport).not.toHaveBeenCalled();

        // And a second press while it waits is ignored, because a report can only be submitted once
        pressConfirm();
        await waitForBatchedUpdatesWithAct();
        expect(mockSubmitReport).toHaveBeenCalledTimes(1);
        expect(mockSubmitReport).toHaveBeenCalledWith(
            expect.objectContaining({expenseReport: expect.objectContaining({reportID: REPORT_ID}), managerEmail: MANAGER_EMAIL, managerAccountID: MANAGER_ACCOUNT_ID}),
        );
        expect(isPopoverOpen()).toBe(false);
    });

    it('keeps the spinner off when nobody is selected', async () => {
        // Given the popover with no recipient selected
        await openFor(REPORT_ID);

        // When the user presses Confirm
        pressConfirm();

        // Then the error shows without a flash of the spinner, because nothing is being submitted
        expect(screen.getByText(TestHelper.translateLocal('iou.submitReportTo.selectRecipientError'))).toBeOnTheScreen();
        expect(isSpinning()).toBe(false);
        await waitForBatchedUpdatesWithAct();
        expect(mockSubmitReport).not.toHaveBeenCalled();
    });

    it('clears the spinner when the submit fails, so the user can try again', async () => {
        // Given a submit that throws the first time
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        mockSubmitReport.mockImplementationOnce(() => {
            throw new Error('submit failed');
        });
        await openFor(REPORT_ID);
        await selectManager();

        // When the user presses Confirm
        pressConfirm();
        await waitForBatchedUpdatesWithAct();

        // Then the failure is logged and the spinner is gone
        expect(alertSpy).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(isSpinning()).toBe(false));

        // And a second press submits the report
        pressConfirm();
        await waitForBatchedUpdatesWithAct();
        expect(mockSubmitReport).toHaveBeenCalledTimes(2);
    });

    it('still submits the report when the user closes the popover right after confirming', async () => {
        // Given the popover of a report with a recipient selected
        mockSubmitReport.mockImplementation(({onSubmitted}) => onSubmitted?.({reportActionID: '1', requiresServerValidation: false}));
        await openFor(REPORT_ID);
        await selectManager();

        // When the user presses Confirm and clicks outside before the submit has started, which can happen on a busy device
        pressConfirm();
        act(() => mockClosePopover());
        await waitForBatchedUpdatesWithAct();

        // Then the submit the user confirmed isn't lost, and the caller is told, because it clears the selected expenses and plays the submitted animation
        expect(mockSubmitReport).toHaveBeenCalledTimes(1);
        expect(onSubmitSuccess).toHaveBeenCalledTimes(1);
        expect(isPopoverOpen()).toBe(false);
    });

    it('still submits the report once when the user leaves the page right after confirming, and closes nothing else', async () => {
        // Given the popover of a report with a recipient selected, on a page above two other screens
        mockSubmitReport.mockImplementation(({onSubmitted}) => onSubmitted?.({reportActionID: '1', requiresServerValidation: false}));
        await openFor(REPORT_ID);
        await selectManager();

        // When the user presses Confirm and leaves the page before the submit has started, as the browser's Back button does
        pressConfirm();
        act(() => testNavigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the submit the user confirmed isn't lost, and the screen they went back to stays open
        expect(mockSubmitReport).toHaveBeenCalledTimes(1);
        expect(testNavigationRef.getCurrentRoute()?.name).toBe('Search');
    });

    it('submits the report once when the list reloads between the confirm and the submit', async () => {
        // Given the popover of a report with a recipient selected
        mockSubmitReport.mockImplementation(({onSubmitted}) => onSubmitted?.({reportActionID: '1', requiresServerValidation: false}));
        await openFor(REPORT_ID);
        await selectManager();
        jest.useFakeTimers({doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate']});

        // When the user presses Confirm, the workspace gets another default approver before the submit has started, and the user confirms somebody else in the reloaded list
        pressConfirm();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {employeeList: {[OWNER_EMAIL]: {submitsTo: OTHER_MANAGER_EMAIL}}});
        });
        // The reload can also start the submit right away, and then the popover has closed and there is nobody left to pick
        if (isPopoverOpen()) {
            fireEvent.press(screen.getByText('Other User'));
            pressConfirm();
        }
        // Long enough for both submits to run if the second one was accepted
        await act(async () => jest.advanceTimersByTimeAsync(200));
        jest.useRealTimers();
        await waitForBatchedUpdatesWithAct();

        // Then only the first confirm counts, because the reloaded list doesn't know about it and would send the report to a second person
        expect(mockSubmitReport).toHaveBeenCalledTimes(1);
        expect(mockSubmitReport).toHaveBeenCalledWith(expect.objectContaining({managerEmail: MANAGER_EMAIL}));
    });

    it('submits a Spend row right away, so its submit can never reach a row that is opened next', async () => {
        // Given the popover of a Spend row with a recipient selected
        const submitRow = jest.fn();
        const submitOtherRow = jest.fn();
        await openFor(REPORT_ID, submitRow);
        await selectManager();

        // When the user presses Confirm
        pressConfirm();

        // Then the row is submitted at once, because all rows share one popover that only remembers the row it was opened for last
        expect(submitRow).toHaveBeenCalledTimes(1);
        expect(submitRow).toHaveBeenCalledWith(MANAGER_EMAIL, MANAGER_ACCOUNT_ID, undefined);
        expect(mockSubmitReport).not.toHaveBeenCalled();

        // And the next row still needs its own confirmation
        await openFor(OTHER_REPORT_ID, submitOtherRow);
        expect(submitOtherRow).not.toHaveBeenCalled();
        expect(isPopoverOpen()).toBe(true);
    });
});
