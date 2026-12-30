import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {mergeDuplicates, resolveDuplicates} from '@libs/actions/IOU/Duplicate';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicConfirmationPage from '@pages/TransactionDuplicate/DynamicConfirmationPage';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const SUBMITTER_ACCOUNT_ID = 1;
const ADMIN_ACCOUNT_ID = 2;
const POLICY_ID = 'policyWithDuplicates';
const EXPENSE_REPORT_ID = 'expenseReportWithDuplicates';
const TRANSACTION_THREAD_REPORT_ID = 'threadOfKeptExpense';
const IOU_ACTION_ID = 'iouActionOfKeptExpense';
const KEPT_TRANSACTION_ID = 'keptTransaction';
const KEPT_TRANSACTION_KEY = `${ONYXKEYS.COLLECTION.TRANSACTION}${KEPT_TRANSACTION_ID}` as const;
const DUPLICATE_TRANSACTION_ID = 'duplicateTransaction';

const REMOVED_INFO = `The duplicates you don't keep will be removed.`;
const HELD_INFO = `The duplicates you don't keep will be held for the submitter to delete.`;

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

// The merge's and the hold's own Onyx updates are covered elsewhere; these tests only check the page around them
jest.mock('@libs/actions/IOU/Duplicate', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/Duplicate'),
    mergeDuplicates: jest.fn(),
    resolveDuplicates: jest.fn(),
}));

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn(() => false));

// Whether a super wide RHP (the report opened from a chat preview on a wide screen) is under the review pages
const mockSuperWideRHPRouteKeys: {value: string[]} = {value: []};

jest.mock('@components/WideRHPContextProvider', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/WideRHPContextProvider'),
    useWideRHPState: () => ({superWideRHPRouteKeys: mockSuperWideRHPRouteKeys.value, wideRHPRouteKeys: []}),
}));

// The expense details are irrelevant to which outcome the page describes, so they are rendered as a lightweight probe
jest.mock('@components/ReportActionItem/MoneyRequestView', () => {
    const RN = jest.requireActual<Record<string, React.ComponentType<{testID?: string}>>>('react-native');
    return () => <RN.View testID="money-request-view" />;
});

const Stack = createPlatformStackNavigator<Record<string, {reportID: string}>>();

TestHelper.setupGlobalFetchMock();

const buildExpense = (transactionID: string) => ({
    transactionID,
    reportID: EXPENSE_REPORT_ID,
    amount: -1000,
    currency: CONST.CURRENCY.USD,
    created: '2026-10-01',
    merchant: 'Coffee Shop',
    comment: {},
});

const EARLIER_STEP = 'earlierStep';
const REPORT_UNDER_REVIEW = 'reportUnderReview';
const REVIEW_FLOW = 'reviewFlow';

const openPage = async () => {
    act(() => navigationRef.dispatch(StackActions.push(SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION, {reportID: TRANSACTION_THREAD_REPORT_ID})));
    await waitForBatchedUpdatesWithAct();
};

const renderPageAs = async (accountID: number, isOpenedFromEarlierStep = false) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CurrentUserPersonalDetailsContext.Provider value={{accountID}}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={isOpenedFromEarlierStep ? EARLIER_STEP : SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION}>
                        <Stack.Screen
                            name={EARLIER_STEP}
                            component={() => null}
                        />
                        <Stack.Screen
                            name={SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION}
                            component={DynamicConfirmationPage}
                            initialParams={{reportID: TRANSACTION_THREAD_REPORT_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </CurrentUserPersonalDetailsContext.Provider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    if (isOpenedFromEarlierStep) {
        await openPage();
    }
};

/** The review's own navigator, with an earlier step below the page. */
function ReviewFlow() {
    return (
        <Stack.Navigator initialRouteName={EARLIER_STEP}>
            <Stack.Screen
                name={EARLIER_STEP}
                component={() => null}
            />
            <Stack.Screen
                name={SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION}
                component={DynamicConfirmationPage}
            />
        </Stack.Navigator>
    );
}

/** Renders the review the way the App opens it, on top of the report. */
const renderReviewOverReport = async (accountID: number) => {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CurrentUserPersonalDetailsContext.Provider value={{accountID}}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={REPORT_UNDER_REVIEW}>
                        <Stack.Screen
                            name={REPORT_UNDER_REVIEW}
                            component={() => null}
                        />
                        <Stack.Screen
                            name={REVIEW_FLOW}
                            component={ReviewFlow}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </CurrentUserPersonalDetailsContext.Provider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    act(() => navigationRef.dispatch(StackActions.push(REVIEW_FLOW)));
    await waitForBatchedUpdatesWithAct();
    await openPage();
};

describe('Confirming the details kept from duplicate expenses', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
                reportID: EXPENSE_REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                policyID: POLICY_ID,
                ownerAccountID: SUBMITTER_ACCOUNT_ID,
                managerID: ADMIN_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_REPORT_ID}`, {
                ...LHNTestUtils.getFakeReport(),
                reportID: TRANSACTION_THREAD_REPORT_ID,
                policyID: POLICY_ID,
                parentReportID: EXPENSE_REPORT_ID,
                parentReportActionID: IOU_ACTION_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${EXPENSE_REPORT_ID}`, {
                [IOU_ACTION_ID]: {
                    ...LHNTestUtils.getFakeReportAction(),
                    reportActionID: IOU_ACTION_ID,
                    reportID: EXPENSE_REPORT_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: SUBMITTER_ACCOUNT_ID,
                    childReportID: TRANSACTION_THREAD_REPORT_ID,
                    message: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        IOUTransactionID: KEPT_TRANSACTION_ID,
                        IOUReportID: EXPENSE_REPORT_ID,
                        amount: 1000,
                        currency: CONST.CURRENCY.USD,
                        text: '',
                    },
                },
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${KEPT_TRANSACTION_ID}`, buildExpense(KEPT_TRANSACTION_ID));
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${DUPLICATE_TRANSACTION_ID}`, buildExpense(DUPLICATE_TRANSACTION_ID));
            await Onyx.merge(ONYXKEYS.REVIEW_DUPLICATES, {
                transactionID: KEPT_TRANSACTION_ID,
                reportID: EXPENSE_REPORT_ID,
                duplicates: [DUPLICATE_TRANSACTION_ID],
                merchant: 'Coffee Shop',
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('waits for the kept expense on a cold link even when the review already has its ID', async () => {
        // Given the review fields are cached before the transaction arrives
        await Onyx.set(KEPT_TRANSACTION_KEY, null);
        await renderPageAs(SUBMITTER_ACCOUNT_ID);
        expect(screen.queryByTestId('FullPageNotFoundView')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('money-request-view')).not.toBeOnTheScreen();
        expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();

        // When the kept expense finishes loading
        await act(async () => {
            await Onyx.set(KEPT_TRANSACTION_KEY, buildExpense(KEPT_TRANSACTION_ID));
        });

        // Then the original review can continue
        expect(screen.getByTestId('money-request-view')).toBeOnTheScreen();
        expect(screen.getByText('Confirm')).toBeOnTheScreen();
    });

    it('restores the preview when deleting the kept expense fails', async () => {
        // Given another tab has started a delete that the server has not confirmed
        await renderPageAs(SUBMITTER_ACCOUNT_ID);
        await act(async () => {
            await Onyx.merge(KEPT_TRANSACTION_KEY, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        });
        expect(screen.queryByTestId('FullPageNotFoundView')).not.toBeOnTheScreen();
        expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();

        // When the failed request clears the pending action
        await act(async () => {
            await Onyx.merge(KEPT_TRANSACTION_KEY, {pendingAction: null});
        });

        // Then the user can still confirm the kept expense
        expect(screen.getByText('Confirm')).toBeOnTheScreen();
    });

    it('tells the submitter that the duplicates they do not keep will be removed', async () => {
        // Given the submitter owns the report, so Confirm deletes the duplicates they don't keep

        // When the submitter opens the page to confirm the details they're keeping
        await renderPageAs(SUBMITTER_ACCOUNT_ID);

        // Then the page says the other duplicates will be removed, rather than held for the submitter to delete
        expect(screen.getByText(REMOVED_INFO)).toBeOnTheScreen();
        expect(screen.queryByText(HELD_INFO)).not.toBeOnTheScreen();
    });

    it('tells an admin that the duplicates they do not keep will be held for the submitter', async () => {
        // Given an admin doesn't own the submitter's report, so Confirm holds the duplicates they don't keep

        // When the admin opens the page to confirm the details they're keeping
        await renderPageAs(ADMIN_ACCOUNT_ID);

        // Then the page says the other duplicates will be held for the submitter to delete
        expect(screen.getByText(HELD_INFO)).toBeOnTheScreen();
        expect(screen.queryByText(REMOVED_INFO)).not.toBeOnTheScreen();
    });

    describe('when the merge discards an expense of the report the review was started from', () => {
        const SOURCE_REPORT_ID = 'reportTheReviewStartedFrom';
        const KEPT_REPORT_ID = 'reportOfKeptExpense';
        const SOURCE_IOU_ACTION_ID = 'iouActionOfDiscardedExpense';
        const OTHER_TRANSACTION_ID = 'otherExpenseOnSourceReport';
        const CHAT_ROUTE = 'r/workspaceChat';

        const buildOpenExpenseReport = (reportID: string) => ({
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: SUBMITTER_ACCOUNT_ID,
            managerID: ADMIN_ACCOUNT_ID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        beforeEach(async () => {
            // The review was started from the thread of the duplicate on the source report, and the submitter keeps
            // the expense on the other report, so the source report's expense is the one discarded
            await act(async () => {
                await Onyx.clear();
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`, buildOpenExpenseReport(SOURCE_REPORT_ID));
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${KEPT_REPORT_ID}`, buildOpenExpenseReport(KEPT_REPORT_ID));
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_REPORT_ID}`, {
                    ...LHNTestUtils.getFakeReport(),
                    reportID: TRANSACTION_THREAD_REPORT_ID,
                    policyID: POLICY_ID,
                    parentReportID: SOURCE_REPORT_ID,
                    parentReportActionID: SOURCE_IOU_ACTION_ID,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_ID}`, {
                    [SOURCE_IOU_ACTION_ID]: {
                        ...LHNTestUtils.getFakeReportAction(),
                        reportActionID: SOURCE_IOU_ACTION_ID,
                        reportID: SOURCE_REPORT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: SUBMITTER_ACCOUNT_ID,
                        childReportID: TRANSACTION_THREAD_REPORT_ID,
                        message: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: DUPLICATE_TRANSACTION_ID,
                            IOUReportID: SOURCE_REPORT_ID,
                            amount: 1000,
                            currency: CONST.CURRENCY.USD,
                            text: '',
                        },
                    },
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${KEPT_TRANSACTION_ID}`, {...buildExpense(KEPT_TRANSACTION_ID), reportID: KEPT_REPORT_ID});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${DUPLICATE_TRANSACTION_ID}`, {...buildExpense(DUPLICATE_TRANSACTION_ID), reportID: SOURCE_REPORT_ID});
                await Onyx.merge(ONYXKEYS.REVIEW_DUPLICATES, {
                    transactionID: KEPT_TRANSACTION_ID,
                    reportID: KEPT_REPORT_ID,
                    duplicates: [DUPLICATE_TRANSACTION_ID],
                    merchant: 'Coffee Shop',
                });
            });
            await waitForBatchedUpdatesWithAct();

            mockSuperWideRHPRouteKeys.value = ['superWideReport'];
            jest.spyOn(Navigation, 'getTopmostSuperWideRHPReportID').mockReturnValue(SOURCE_REPORT_ID);
            jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue(CHAT_ROUTE);
            jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
            jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
            jest.spyOn(Navigation, 'dismissModal').mockImplementation(({afterTransition} = {}) => {
                afterTransition?.();
            });
        });

        afterEach(() => {
            mockSuperWideRHPRouteKeys.value = [];
            jest.restoreAllMocks();
        });

        it.each([true, false])('recognizes the confirmed deletion of the kept expense even if the page was already open: %s', async (wasOpen) => {
            // Given the review started from another expense and the tab never saw the pending delete
            if (wasOpen) {
                await renderPageAs(SUBMITTER_ACCOUNT_ID);
                expect(screen.getByText('Confirm')).toBeOnTheScreen();
            }

            // When only the final deletion action remains on the kept expense's report
            await act(async () => {
                await Onyx.set(KEPT_TRANSACTION_KEY, null);
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${KEPT_REPORT_ID}`, {
                    [IOU_ACTION_ID]: {
                        ...LHNTestUtils.getFakeReportAction(),
                        reportActionID: IOU_ACTION_ID,
                        reportID: KEPT_REPORT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION,
                        message: {transactionID: KEPT_TRANSACTION_ID},
                    },
                });
            });
            if (!wasOpen) {
                await renderPageAs(SUBMITTER_ACCOUNT_ID);
            }

            // Then neither a live tab nor a reload can confirm a preview built from the review fields alone
            expect(screen.getByTestId('FullPageNotFoundView')).toBeOnTheScreen();
            expect(screen.queryByTestId('money-request-view')).not.toBeOnTheScreen();
            expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();
        });

        it('shows Not Found when a pending deletion removes the kept expense and its entire report', async () => {
            // Given the review is open on a different report and sees the kept expense pending deletion
            const keptActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${KEPT_REPORT_ID}` as const;
            const action = LHNTestUtils.getFakeReportAction();
            await Onyx.set(keptActionsKey, {[action.reportActionID]: action});
            await renderPageAs(SUBMITTER_ACCOUNT_ID);
            expect(screen.getByText('Confirm')).toBeOnTheScreen();

            await act(async () => {
                await Onyx.merge(KEPT_TRANSACTION_KEY, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            });
            expect(screen.queryByTestId('FullPageNotFoundView')).not.toBeOnTheScreen();
            expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();

            // When deleting the last expense removes the report and leaves no deletion action
            await act(async () => {
                await Onyx.multiSet({
                    [KEPT_TRANSACTION_KEY]: null,
                    [`${ONYXKEYS.COLLECTION.REPORT}${KEPT_REPORT_ID}`]: null,
                    [keptActionsKey]: null,
                });
            });

            // Then the pending deletion the page saw is enough to distinguish deletion from loading
            expect(screen.getByTestId('FullPageNotFoundView')).toBeOnTheScreen();
            expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();
        });

        it('waits for a pending source deletion and resumes the review if it fails', async () => {
            // Given another tab starts deleting the expense that opened this review
            await renderPageAs(SUBMITTER_ACCOUNT_ID);
            const sourceActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${SOURCE_REPORT_ID}` as const;
            await act(async () => {
                await Onyx.merge(sourceActionsKey, {[SOURCE_IOU_ACTION_ID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});
            });
            expect(screen.queryByTestId('FullPageNotFoundView')).not.toBeOnTheScreen();
            expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();

            // When the failed delete restores the source action
            await act(async () => {
                await Onyx.merge(sourceActionsKey, {[SOURCE_IOU_ACTION_ID]: {pendingAction: null}});
            });

            // Then the user can still confirm the other expense
            expect(screen.getByText('Confirm')).toBeOnTheScreen();
        });

        it.each([SUBMITTER_ACCOUNT_ID, ADMIN_ACCOUNT_ID])('does not show Not Found while dismissing after Confirm for account %s', async (accountID) => {
            // Given the merge or hold must start before it can remove the source thread
            const sendDuplicates = accountID === SUBMITTER_ACCOUNT_ID ? mergeDuplicates : resolveDuplicates;
            await renderPageAs(accountID);
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();
            expect(sendDuplicates).toHaveBeenCalledTimes(1);

            // When the source thread goes away before the screen finishes closing
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_REPORT_ID}`, {errorFields: {notFound: {message: 'Report not found'}}});
            });

            // Then the closing confirmation page does not flash Not Found
            expect(screen.queryByTestId('FullPageNotFoundView')).not.toBeOnTheScreen();
        });

        it("opens the kept expense's report in place of the source report the merge deletes", async () => {
            // Given the source report is shown in the super wide RHP and the discarded duplicate is its only expense, so
            // the merge deletes it
            await renderPageAs(SUBMITTER_ACCOUNT_ID);

            // When the submitter confirms the details they keep
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();

            // Then the RHP closes and the kept expense's report opens in a super wide RHP over the same screen, instead of
            // going back to the deleted report, which would show the "Not here" page
            expect(Navigation.dismissToSuperWideRHP).not.toHaveBeenCalled();
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: KEPT_REPORT_ID, backTo: CHAT_ROUTE}));
        });

        it("opens the kept expense's report when the expense was kept from its own thread", async () => {
            // Given the submitter opened the other duplicate's thread from the review and pressed `Keep this one` there, so
            // the thread in the route belongs to the kept expense's report, while the source report under the review loses
            // its only expense
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TRANSACTION_THREAD_REPORT_ID}`, {parentReportID: KEPT_REPORT_ID, parentReportActionID: IOU_ACTION_ID});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${KEPT_REPORT_ID}`, {
                    [IOU_ACTION_ID]: {
                        ...LHNTestUtils.getFakeReportAction(),
                        reportActionID: IOU_ACTION_ID,
                        reportID: KEPT_REPORT_ID,
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: SUBMITTER_ACCOUNT_ID,
                        childReportID: TRANSACTION_THREAD_REPORT_ID,
                        message: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: KEPT_TRANSACTION_ID,
                            IOUReportID: KEPT_REPORT_ID,
                            amount: 1000,
                            currency: CONST.CURRENCY.USD,
                            text: '',
                        },
                    },
                });
            });
            await renderPageAs(SUBMITTER_ACCOUNT_ID);

            // When the submitter confirms the details they keep
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();

            // Then the kept expense's report opens instead of going back to the deleted source report, which would show
            // the "Not here" page
            expect(Navigation.dismissToSuperWideRHP).not.toHaveBeenCalled();
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: KEPT_REPORT_ID, backTo: CHAT_ROUTE}));
        });

        it('goes back to the source report when it keeps another expense', async () => {
            // Given the source report shown in the super wide RHP has another expense besides the discarded duplicate,
            // so the merge doesn't delete it
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OTHER_TRANSACTION_ID}`, {...buildExpense(OTHER_TRANSACTION_ID), reportID: SOURCE_REPORT_ID});
            });
            await renderPageAs(SUBMITTER_ACCOUNT_ID);

            // When the submitter confirms the details they keep
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();

            // Then the app goes back to the source report in the super wide RHP as before
            expect(Navigation.dismissToSuperWideRHP).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it("goes back to the source report when its other expense hasn't loaded", async () => {
            // Given the source report shown in the super wide RHP has two expenses, but only the discarded duplicate is
            // loaded, so the other one may still stay on it after the merge
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_REPORT_ID}`, {transactionCount: 2});
            });
            await renderPageAs(SUBMITTER_ACCOUNT_ID);

            // When the submitter confirms the details they keep
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();

            // Then the app goes back to the source report in the super wide RHP instead of treating it as deleted
            expect(Navigation.dismissToSuperWideRHP).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });
    });

    describe('the spinner on Confirm', () => {
        const OTHER_REPORT_ID = 'openReportOfDuplicate';

        beforeEach(() => {
            jest.mocked(mergeDuplicates).mockReset();
            jest.mocked(resolveDuplicates).mockReset();
            jest.spyOn(Navigation, 'dismissModal').mockImplementation(() => {});
            jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it.each([
            {user: 'the submitter merges', accountID: SUBMITTER_ACCOUNT_ID, sendDuplicates: mergeDuplicates, closePage: 'dismissModal' as const},
            {user: 'an admin holds', accountID: ADMIN_ACCOUNT_ID, sendDuplicates: resolveDuplicates, closePage: 'dismissToSuperWideRHP' as const},
        ])('shows before $user the duplicates, and clears afterwards', async ({accountID, sendDuplicates, closePage}) => {
            // Given the details to keep, with nothing that blocks the duplicates from being handled
            await renderPageAs(accountID);

            // When the user presses Confirm
            fireEvent.press(screen.getByText('Confirm'));

            // Then the spinner is up before the heavy update starts, because once it starts nothing new can be drawn
            expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
            expect(sendDuplicates).not.toHaveBeenCalled();

            // And the page closes and the spinner clears once the duplicates are handled, so it can't stay on a page that is still open
            await waitForBatchedUpdatesWithAct();
            expect(sendDuplicates).toHaveBeenCalledTimes(1);
            expect(Navigation[closePage]).toHaveBeenCalledTimes(1);
            await waitFor(() => expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull());
        });

        it.each([SUBMITTER_ACCOUNT_ID, ADMIN_ACCOUNT_ID])('does not act on an expense deleted while Confirm is loading for account %s', async (accountID) => {
            // Given the user presses Confirm and the spinner is waiting for its first frame
            await renderPageAs(accountID);
            fireEvent.press(screen.getByText('Confirm'));
            expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();

            // When another tab deletes the kept expense before the button sends the request
            await act(async () => {
                await Onyx.merge(KEPT_TRANSACTION_KEY, {reportID: CONST.REPORT.TRASH_REPORT_ID});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the page shows the deletion instead of sending the stale selection or closing the review
            expect(screen.getByTestId('FullPageNotFoundView')).toBeOnTheScreen();
            expect(screen.queryByText('Confirm')).not.toBeOnTheScreen();
            expect(mergeDuplicates).not.toHaveBeenCalled();
            expect(resolveDuplicates).not.toHaveBeenCalled();
            expect(Navigation.dismissModal).not.toHaveBeenCalled();
            expect(Navigation.dismissToSuperWideRHP).not.toHaveBeenCalled();
        });

        it('leaves the report open when the user leaves the review right after pressing Confirm', async () => {
            // Given the review open on top of the report
            await renderReviewOverReport(ADMIN_ACCOUNT_ID);

            // When the admin presses Confirm and leaves the whole review before the duplicates are handled, as a press on the dimmed report does
            fireEvent.press(screen.getByText('Confirm'));
            act(() => navigationRef.dispatch(StackActions.popTo(REPORT_UNDER_REVIEW)));
            await waitForBatchedUpdatesWithAct();

            // Then the duplicates are still handled, once
            expect(resolveDuplicates).toHaveBeenCalledTimes(1);

            // And nothing more is closed, because the report is already on top and closing again would close the report too
            expect(Navigation.dismissToSuperWideRHP).not.toHaveBeenCalled();
        });

        it('still closes the review when the user only goes back one step right after pressing Confirm', async () => {
            // Given the review open on top of the report
            await renderReviewOverReport(ADMIN_ACCOUNT_ID);

            // When the admin presses Confirm and goes back to the earlier step before the duplicates are handled
            fireEvent.press(screen.getByText('Confirm'));
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then the review closes, because its other steps are about duplicates that are already handled
            expect(resolveDuplicates).toHaveBeenCalledTimes(1);
            expect(Navigation.dismissToSuperWideRHP).toHaveBeenCalledTimes(1);
        });

        it('is gone on the next visit when the user goes back right after pressing Confirm, and the merge is still sent once', async () => {
            // Given the page opened from an earlier step of the review
            await renderPageAs(SUBMITTER_ACCOUNT_ID, true);

            // When the submitter presses Confirm and goes back before the merge has started
            fireEvent.press(screen.getByText('Confirm'));
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then the merge the submitter confirmed is still sent, once
            expect(mergeDuplicates).toHaveBeenCalledTimes(1);

            // And the button is ready when the page opens again, because the page can close before the update runs and a leftover spinner would block the button on the next visit
            await openPage();
            expect(screen.getByText('Confirm')).toBeEnabled();
            expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        });

        it.each([
            {
                reason: 'there is no duplicate left to act on',
                error: 'violations.cannotMergeDuplicates' as const,
                block: () => Onyx.merge(ONYXKEYS.REVIEW_DUPLICATES, {duplicates: []}),
            },
            {
                reason: 'a card expense would be removed',
                error: 'violations.cannotRemoveCardDuplicate' as const,
                block: () => Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${DUPLICATE_TRANSACTION_ID}`, {managedCard: true, bank: 'vcf', cardName: 'Visa'}),
            },
            {
                reason: 'the report of the kept expense is already approved',
                error: 'violations.cannotMergeDuplicates' as const,
                block: async () => {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`, {
                        reportID: OTHER_REPORT_ID,
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID: SUBMITTER_ACCOUNT_ID,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    });
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${DUPLICATE_TRANSACTION_ID}`, {reportID: OTHER_REPORT_ID});
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`, {
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    });
                },
            },
        ])('stays off when $reason', async ({error, block}) => {
            // Given a merge the page has to refuse
            await act(async () => {
                await block();
            });
            await waitForBatchedUpdatesWithAct();
            await renderPageAs(SUBMITTER_ACCOUNT_ID);

            // When the submitter presses Confirm
            fireEvent.press(screen.getByText('Confirm'));

            // Then the reason shows right away and no spinner blinks before it, because there is nothing to wait for
            expect(screen.getByText(TestHelper.translateLocal(error))).toBeOnTheScreen();
            expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
            await waitForBatchedUpdatesWithAct();
            expect(mergeDuplicates).not.toHaveBeenCalled();
        });

        it.each([
            {user: 'the submitter', accountID: SUBMITTER_ACCOUNT_ID, sendDuplicates: mergeDuplicates, closePage: 'dismissModal' as const},
            {user: 'an admin', accountID: ADMIN_ACCOUNT_ID, sendDuplicates: resolveDuplicates, closePage: 'dismissToSuperWideRHP' as const},
        ])('clears when the update throws for $user, so Confirm can be pressed again', async ({accountID, sendDuplicates, closePage}) => {
            // Given an update that throws the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            const failUpdate = () => {
                throw new Error('update failed');
            };
            jest.mocked(mergeDuplicates).mockImplementationOnce(failUpdate);
            jest.mocked(resolveDuplicates).mockImplementationOnce(failUpdate);
            await renderPageAs(accountID);

            // When the user presses Confirm
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();

            // Then the failure is logged, the page stays open and the spinner is gone
            expect(alertSpy).toHaveBeenCalledTimes(1);
            expect(Navigation[closePage]).not.toHaveBeenCalled();
            await waitFor(() => expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull());

            // And a second press goes through, because a stuck button would leave the user with no way to finish
            fireEvent.press(screen.getByText('Confirm'));
            await waitForBatchedUpdatesWithAct();
            expect(sendDuplicates).toHaveBeenCalledTimes(2);
            expect(Navigation[closePage]).toHaveBeenCalledTimes(1);
        });
    });
});
