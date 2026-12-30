import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as MergeTransactionActions from '@libs/actions/MergeTransaction';
import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import * as MergeTransactionUtils from '@libs/MergeTransactionUtils';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import DynamicConfirmationPage from '@pages/TransactionMerge/DynamicConfirmationPage';
import DynamicDetailsReviewPage from '@pages/TransactionMerge/DynamicDetailsReviewPage';
import DynamicReceiptReviewPage from '@pages/TransactionMerge/DynamicReceiptReviewPage';

import CONST from '@src/CONST';
import type {IOURequestType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Policy, Report, Rule, Transaction} from '@src/types/onyx';

import {NavigationContainer, StackActions} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createRandomPolicyCategories from '../utils/collections/policyCategory';
import createRandomPolicyTags from '../utils/collections/policyTags';
import {createRandomReport} from '../utils/collections/reports';
import {createRandomDistanceRequestTransaction} from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

// The auto-merge entry point navigates itself, which the test drives by rendering the destination page directly
jest.mock('@libs/Navigation/Navigation', () => {
    const actualNavigation = jest.requireActual<{default: Record<string, unknown>}>('@libs/Navigation/Navigation');
    return {
        __esModule: true,
        default: {...actualNavigation.default, navigate: jest.fn()},
    };
});

const Stack = createPlatformStackNavigator<Record<string, {transactionID: string; isOnSearch?: boolean}>>();

const EARLIER_STEP = 'earlierStep';

/** The merge's own navigator, with an earlier step below the confirmation page. */
function MergeFlow() {
    return (
        <Stack.Navigator initialRouteName={EARLIER_STEP}>
            <Stack.Screen
                name={EARLIER_STEP}
                component={() => null}
            />
            <Stack.Screen
                name={SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE}
                component={DynamicConfirmationPage}
            />
        </Stack.Navigator>
    );
}

TestHelper.setupGlobalFetchMock();

const MERGE_TRANSACTION_ID = 'mergeDistanceTransaction';
const DISTANCE_RATE_ID = 'distanceRateOfTheExcludingWorkspace';
const EXCLUDING_POLICY_ID = 'policyThatExcludesCommuterDistance';
const PLAIN_POLICY_ID = 'policyThatExcludesNothing';
const EXCLUDING_REPORT_ID = '4444';
const PLAIN_REPORT_ID = '5555';

const excludingPolicy: Policy = {
    ...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM),
    id: EXCLUDING_POLICY_ID,
    name: 'Workspace that excludes 1 mile',
    commuterExclusions: {method: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, fixedDistance: 1, fixedDistanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES},
};
const plainPolicy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), id: PLAIN_POLICY_ID, name: 'Workspace that excludes nothing'};

const buildReport = (reportID: string, policyID: string, reportName: string): Report => ({
    ...createRandomReport(Number(reportID)),
    reportID,
    policyID,
    reportName,
    type: CONST.REPORT.TYPE.EXPENSE,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
});

const buildDistanceExpense = (transactionID: string, reportID: string, merchant: string, quantity: number, commuterExclusion?: number): Transaction => ({
    ...createRandomDistanceRequestTransaction(quantity),
    transactionID,
    reportID,
    merchant,
    modifiedMerchant: merchant,
    // A dollar per billed mile, so the amount and the distance stay readable against each other
    amount: -Math.round((commuterExclusion === undefined ? quantity : quantity - commuterExclusion) * 100),
    currency: CONST.CURRENCY.USD,
    created: '2026-08-01',
    iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
    comment: {
        type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
        customUnit: {
            name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            quantity,
            distanceUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            ...(commuterExclusion !== undefined && {commuterExclusion, reimbursableDistance: quantity - commuterExclusion}),
        },
        waypoints: {waypoint0: {address: `${merchant} start`}, waypoint1: {address: `${merchant} end`}},
    },
});

// The expense being merged into lives on the workspace that excludes nothing, and the other one on the workspace that
// excludes a commuter mile, which is the combination that decides whether the merged expense gets a deduction
const targetExpense = buildDistanceExpense('targetTransaction', PLAIN_REPORT_ID, '10.20 mi @ $0.67 / mi', 10.2);
const sourceExpense = buildDistanceExpense('sourceTransaction', EXCLUDING_REPORT_ID, '4.49 mi @ $0.67 / mi', 4.49, 1);

describe('Merging distance expenses across workspaces', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${EXCLUDING_POLICY_ID}`, excludingPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${PLAIN_POLICY_ID}`, plainPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXCLUDING_REPORT_ID}`, buildReport(EXCLUDING_REPORT_ID, EXCLUDING_POLICY_ID, 'Report that deducts'));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PLAIN_REPORT_ID}`, buildReport(PLAIN_REPORT_ID, PLAIN_POLICY_ID, 'Report that does not deduct'));
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetExpense.transactionID}`, targetExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceExpense.transactionID}`, sourceExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`, {
                targetTransactionID: targetExpense.transactionID,
                sourceTransactionID: sourceExpense.transactionID,
                eligibleTransactions: [targetExpense, sourceExpense],
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    const renderPage = async () => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE}
                            component={DynamicDetailsReviewPage}
                            initialParams={{transactionID: MERGE_TRANSACTION_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };

    const press = async (label: string) => {
        const option = screen.getAllByLabelText(label).at(0);
        if (!option) {
            throw new Error(`No option to select for ${label}`);
        }
        fireEvent.press(option);
        await waitForBatchedUpdatesWithAct();
    };

    it("applies the destination workspace's commuter exclusion to the distance that was selected", async () => {
        await renderPage();

        // When the distance of the expense from the workspace that excludes nothing is selected, and the merged expense
        // is put on the report of the workspace that excludes a commuter mile
        await press(targetExpense.merchant);
        await press('Report that deducts');

        // Then that workspace's exclusion is deducted from the selected 10.2 mile distance, and the amount pays for the
        // 9.2 miles that are left rather than for the whole trip
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`);
        expect(mergeTransaction?.customUnit?.commuterExclusion).toBe(1);
        expect(mergeTransaction?.customUnit?.reimbursableDistance).toBe(9.2);
        expect(mergeTransaction?.amount).toBe(920);

        // And the confirmation page shows the reimbursable distance, alongside the distance it was deducted from
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE}
                            component={DynamicConfirmationPage}
                            initialParams={{transactionID: MERGE_TRANSACTION_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        // Matched loosely because the unit label reads as either "mi" or "miles", depending on the field's short form flag
        expect(screen.getByLabelText(/^Distance • Original: 10\.20 mi, 9\.20 (mi|miles)$/)).toBeOnTheScreen();
    });

    it('deducts nothing when the merged expense is put on the report of a workspace that excludes nothing', async () => {
        await renderPage();

        // When the distance of the expense from the workspace that excludes a commuter mile is selected, but the merged
        // expense is put on the report of the workspace that excludes nothing
        await press(sourceExpense.merchant);
        await press('Report that does not deduct');

        // Then nothing is deducted from it, and the amount pays for the whole trip
        const mergeTransaction = await getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`);
        expect(mergeTransaction?.customUnit?.commuterExclusion).toBeUndefined();
        expect(mergeTransaction?.customUnit?.reimbursableDistance).toBeUndefined();
        expect(mergeTransaction?.amount).toBe(449);
    });
});

describe('Merging identical distance expenses without conflicts', () => {
    // Identical expenses on the same report leave nothing to resolve, so the merge skips the details review page and
    // builds the whole merge transaction in one pass
    const buildIdenticalExpense = (iouRequestType: IOURequestType): Transaction => {
        const expense = buildDistanceExpense('firstTransaction', EXCLUDING_REPORT_ID, '10.20 mi @ $1.00 / mi', 10.2);
        return {
            ...expense,
            iouRequestType,
            comment: {...expense.comment, customUnit: {...expense.comment?.customUnit, customUnitRateID: DISTANCE_RATE_ID}},
        };
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    const setUpAndMerge = async (iouRequestType: IOURequestType) => {
        // The second expense is a copy so that every field matches and the merge has nothing to resolve
        const firstExpense = buildIdenticalExpense(iouRequestType);
        const secondExpense = {...firstExpense, transactionID: 'secondTransaction'};
        const report = buildReport(EXCLUDING_REPORT_ID, EXCLUDING_POLICY_ID, 'Report that deducts');

        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${EXCLUDING_POLICY_ID}`, excludingPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXCLUDING_REPORT_ID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${firstExpense.transactionID}`, firstExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondExpense.transactionID}`, secondExpense);
        });
        await waitForBatchedUpdatesWithAct();

        await act(async () => {
            MergeTransactionActions.setupMergeTransactionDataAndNavigate(
                MERGE_TRANSACTION_ID,
                [firstExpense, secondExpense],
                (a: string, b: string) => a.localeCompare(b),
                TestHelper.translateLocal,
                () => 2,
                [report],
                false,
                false,
                [excludingPolicy, excludingPolicy],
            );
        });
        await waitForBatchedUpdatesWithAct();

        return getOnyxValue(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`);
    };

    const renderConfirmationPage = async () => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name={SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE}
                            component={DynamicConfirmationPage}
                            initialParams={{transactionID: MERGE_TRANSACTION_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };

    it('carries the distance and rate through to the confirmation page alongside the exclusion', async () => {
        // Given two identical map distance expenses on a report of a workspace that excludes 1 commuter mile
        // When they are merged with nothing to resolve
        const mergeTransaction = await setUpAndMerge(CONST.IOU.REQUEST_TYPE.DISTANCE_MAP);

        // Then the distance and rate reach the merge transaction rather than being replaced by the exclusion alone
        expect(mergeTransaction?.customUnit?.quantity).toBe(10.2);
        expect(mergeTransaction?.customUnit?.customUnitRateID).toBe(DISTANCE_RATE_ID);
        expect(mergeTransaction?.customUnit?.commuterExclusion).toBe(1);
        expect(mergeTransaction?.customUnit?.reimbursableDistance).toBe(9.2);
        expect(mergeTransaction?.amount).toBe(920);

        // And the confirmation page renders the reimbursable distance against the distance it was deducted from
        await renderConfirmationPage();
        // Matched loosely because the unit label reads as either "mi" or "miles", depending on the field's short form flag
        expect(screen.getByLabelText(/^Distance • Original: 10\.20 mi, 9\.20 (mi|miles)$/)).toBeOnTheScreen();
    });

    it('deducts nothing from a manually entered distance, which the workspace cannot recognize a commute in', async () => {
        // Given two identical manual distance expenses on a report of a workspace that excludes 1 commuter mile
        // When they are merged with nothing to resolve
        const mergeTransaction = await setUpAndMerge(CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL);

        // Then the whole distance is reimbursed, the same as creating the expense on that workspace would do
        expect(mergeTransaction?.customUnit?.quantity).toBe(10.2);
        expect(mergeTransaction?.customUnit?.customUnitRateID).toBe(DISTANCE_RATE_ID);
        expect(mergeTransaction?.customUnit?.commuterExclusion).toBeUndefined();
        expect(mergeTransaction?.customUnit?.reimbursableDistance).toBeUndefined();
        expect(mergeTransaction?.amount).toBe(1020);

        // And the confirmation page renders the whole distance, with no distance deducted from it
        await renderConfirmationPage();
        expect(screen.getByLabelText(/^Distance, 10\.20 (mi|miles)$/)).toBeOnTheScreen();
    });

    it("explains that the merge can't be sent when the expense being merged away was deleted", async () => {
        // Given the confirm page of a merge started by selecting both expenses
        const mergeTransaction = await setUpAndMerge(CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL);
        await renderConfirmationPage();

        // When the expense being merged away is deleted on another device
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mergeTransaction?.sourceTransactionID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the details stay on screen with the reason, because the merge can't be sent
        expect(screen.getByText(TestHelper.translateLocal('transactionMerge.confirmationPage.sourceExpenseDeleted'))).toBeOnTheScreen();
        expect(screen.getByLabelText(/^Distance, 10\.20 (mi|miles)$/)).toBeOnTheScreen();
    });

    it("explains that the merge can't be sent when the expense being kept was deleted", async () => {
        // Given the confirm page of a merge started by selecting both expenses
        const mergeTransaction = await setUpAndMerge(CONST.IOU.REQUEST_TYPE.DISTANCE_MANUAL);
        await renderConfirmationPage();

        // When the expense being kept is deleted on another device
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mergeTransaction?.targetTransactionID}`, null);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the details stay on screen with the reason, because the merge can't be sent
        expect(screen.getByText(TestHelper.translateLocal('transactionMerge.confirmationPage.sourceExpenseDeleted'))).toBeOnTheScreen();
        expect(screen.getByLabelText(/^Distance, 10\.20 (mi|miles)$/)).toBeOnTheScreen();
    });
});

describe('Confirming a merge', () => {
    const THREAD_REPORT_ID = '6666';
    const RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}mergeRule` as const;
    const rule: Rule = {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: PLAIN_POLICY_ID,
        triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: ['submitter@test.com']},
        actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]]),
    };
    const expensePolicyTags = createRandomPolicyTags('Expense workspace tags', 2);
    const threadParentPolicyTags = createRandomPolicyTags('Thread parent workspace tags', 3);
    const expensePolicyCategories = createRandomPolicyCategories(2);
    const keptExpense: Transaction = {...targetExpense, transactionThreadReportID: THREAD_REPORT_ID};

    let mergeTransactionRequestSpy: jest.SpyInstance;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mergeTransactionRequestSpy = jest.spyOn(MergeTransactionActions, 'mergeTransactionRequest').mockImplementation(jest.fn());
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${EXCLUDING_POLICY_ID}`, excludingPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${PLAIN_POLICY_ID}`, plainPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXCLUDING_REPORT_ID}`, buildReport(EXCLUDING_REPORT_ID, EXCLUDING_POLICY_ID, 'Report that deducts'));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PLAIN_REPORT_ID}`, buildReport(PLAIN_REPORT_ID, PLAIN_POLICY_ID, 'Report that does not deduct'));
            // The kept expense's thread hangs off a report on the other workspace, so its tags can be told apart from the expense's own
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_REPORT_ID}`, {
                ...createRandomReport(Number(THREAD_REPORT_ID)),
                reportID: THREAD_REPORT_ID,
                parentReportID: EXCLUDING_REPORT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${PLAIN_POLICY_ID}`, expensePolicyTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${EXCLUDING_POLICY_ID}`, threadParentPolicyTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${PLAIN_POLICY_ID}`, expensePolicyCategories);
            await Onyx.set(RULE_KEY, rule);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${keptExpense.transactionID}`, keptExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceExpense.transactionID}`, sourceExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`, {
                targetTransactionID: keptExpense.transactionID,
                sourceTransactionID: sourceExpense.transactionID,
                reportID: PLAIN_REPORT_ID,
                eligibleTransactions: [keptExpense, sourceExpense],
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    const openConfirmationPage = async (isOnSearch = false) => {
        act(() => navigationRef.dispatch(StackActions.push(SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE, {transactionID: MERGE_TRANSACTION_ID, isOnSearch})));
        await waitForBatchedUpdatesWithAct();
    };

    const renderConfirmationPage = async (isOpenedFromEarlierStep = false) => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={isOpenedFromEarlierStep ? EARLIER_STEP : SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE}>
                        <Stack.Screen
                            name={EARLIER_STEP}
                            component={() => null}
                        />
                        <Stack.Screen
                            name={SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE}
                            component={DynamicConfirmationPage}
                            initialParams={{transactionID: MERGE_TRANSACTION_ID}}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        if (isOpenedFromEarlierStep) {
            await openConfirmationPage();
        }
    };

    /** Renders the merge the way the App opens it, on top of the report. */
    const renderMergeOverReport = async (isOnSearch = false) => {
        const reportUnderMerge = 'reportUnderMerge';
        const mergeFlow = 'mergeFlow';
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={reportUnderMerge}>
                        <Stack.Screen
                            name={reportUnderMerge}
                            component={() => null}
                        />
                        <Stack.Screen
                            name={mergeFlow}
                            component={MergeFlow}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
        act(() => navigationRef.dispatch(StackActions.push(mergeFlow)));
        await waitForBatchedUpdatesWithAct();
        await openConfirmationPage(isOnSearch);
        return {leaveMerge: () => navigationRef.dispatch(StackActions.popTo(reportUnderMerge))};
    };

    const getConfirmButton = () => screen.getByText(TestHelper.translateLocal('transactionMerge.confirmationPage.confirmButton'));

    it('sends the stored tags, categories and rules of the right workspaces with the merge', async () => {
        // Given the confirmation page of a merge whose kept expense and thread parent report are on different workspaces
        await renderConfirmationPage();

        // When the user confirms the merge
        fireEvent.press(getConfirmButton());
        await waitForBatchedUpdatesWithAct();

        // Then the merge gets the kept expense's workspace tags and categories, the thread parent's workspace tags, and the stored rules,
        // because each one is read from storage on press and swapping them would code the merged expense against the wrong workspace
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);
        expect(mergeTransactionRequestSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                policyTags: expensePolicyTags,
                reportPolicyTags: threadParentPolicyTags,
                policyCategories: expensePolicyCategories,
                rules: {[RULE_KEY]: rule},
            }),
        );
    });

    it('shows the spinner before the merge starts, and clears it afterwards', async () => {
        // Given the confirmation page of a merge that nothing blocks
        const dismissSpy = jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        await renderConfirmationPage();

        // When the user confirms the merge
        fireEvent.press(getConfirmButton());

        // Then the spinner is up before the heavy update starts, because once it starts nothing new can be drawn
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
        expect(mergeTransactionRequestSpy).not.toHaveBeenCalled();

        // And a second press while it waits is ignored, because merging the same two expenses twice fails
        fireEvent.press(getConfirmButton());
        await waitForBatchedUpdatesWithAct();
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);

        // And the page closes and the spinner clears once the merge is sent, so it can't stay on a page that is still open
        expect(dismissSpy).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull());
    });

    it('leaves the report open when the user leaves the merge right after confirming', async () => {
        // Given the merge open on top of the report
        const dismissSpy = jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        const {leaveMerge} = await renderMergeOverReport();

        // When the user confirms and leaves the whole merge before it has started, as a press on the dimmed report does
        fireEvent.press(getConfirmButton());
        act(leaveMerge);
        await waitForBatchedUpdatesWithAct();

        // Then the merge the user confirmed is still sent, once
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);

        // And nothing more is closed, because the report is already on top and closing again would close the report too
        expect(dismissSpy).not.toHaveBeenCalled();
    });

    it('leaves the report open when the merged expense moves to it and the user leaves the merge right after confirming', async () => {
        // Given a merge that moves the kept expense to the report the merge was opened from
        const dismissSpy = jest.spyOn(Navigation, 'dismissModalWithReport').mockImplementation(() => {});
        jest.spyOn(Navigation, 'getTopmostSuperWideRHPReportID').mockReturnValue(EXCLUDING_REPORT_ID);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`, {reportID: EXCLUDING_REPORT_ID});
        });
        const {leaveMerge} = await renderMergeOverReport();

        // When the user confirms and leaves the whole merge before it has started
        fireEvent.press(getConfirmButton());
        act(leaveMerge);
        await waitForBatchedUpdatesWithAct();

        // Then the merge is sent, and the report stays open because it is already on top
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);
        expect(dismissSpy).not.toHaveBeenCalled();
    });

    it('leaves the expense open when the merge was opened from it in Spend and the user leaves right after confirming', async () => {
        // Given a merge opened from the kept expense in Spend, on a report that keeps more than one expense after it
        const dismissSpy = jest.spyOn(Navigation, 'dismissToPreviousRHP').mockImplementation(() => {});
        jest.spyOn(Navigation, 'getTopmostSearchReportID').mockReturnValue(THREAD_REPORT_ID);
        jest.spyOn(MergeTransactionUtils, 'willReportBecomeOneTransactionReportAfterMerge').mockReturnValue(false);
        const {leaveMerge} = await renderMergeOverReport(true);

        // When the user confirms and leaves the whole merge before it has started
        fireEvent.press(getConfirmButton());
        act(leaveMerge);
        await waitForBatchedUpdatesWithAct();

        // Then the merge is sent, and the expense stays open because it is already on top
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);
        expect(dismissSpy).not.toHaveBeenCalled();
    });

    it('leaves the report open when the merge was opened from it in Spend and the user leaves right after confirming', async () => {
        // Given a merge opened from the kept expense's report in Spend, on a report that keeps more than one expense after it
        const dismissSpy = jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        jest.spyOn(Navigation, 'getTopmostSuperWideRHPReportID').mockReturnValue(PLAIN_REPORT_ID);
        jest.spyOn(MergeTransactionUtils, 'willReportBecomeOneTransactionReportAfterMerge').mockReturnValue(false);
        const {leaveMerge} = await renderMergeOverReport(true);

        // When the user confirms and leaves the whole merge before it has started
        fireEvent.press(getConfirmButton());
        act(leaveMerge);
        await waitForBatchedUpdatesWithAct();

        // Then the merge is sent, and the report stays open because it is already on top
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);
        expect(dismissSpy).not.toHaveBeenCalled();
    });

    it('still closes the merge when the user only goes back one step right after confirming', async () => {
        // Given the merge open on top of the report
        const dismissSpy = jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        await renderMergeOverReport();

        // When the user confirms and goes back to the earlier step before the merge has started
        fireEvent.press(getConfirmButton());
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the merge closes, because its other steps are about expenses that are already merged
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);
        expect(dismissSpy).toHaveBeenCalledTimes(1);
    });

    it('still merges once when the user goes back right after confirming, and shows no spinner on the next visit', async () => {
        // Given the confirmation page opened from an earlier step
        jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        await renderConfirmationPage(true);

        // When the user confirms the merge and goes back before it has started
        fireEvent.press(getConfirmButton());
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the merge the user confirmed is still sent, once
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(1);

        // And the button is ready when the page opens again, because the page can close before the update runs and a leftover spinner would block the button on the next visit
        await openConfirmationPage();
        expect(getConfirmButton()).toBeEnabled();
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
    });

    it('keeps the spinner off when the expense being merged away is already being deleted', async () => {
        // Given the expense being merged away is deleted offline, so it is still here but can't be merged
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${sourceExpense.transactionID}`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        });
        await waitForBatchedUpdatesWithAct();
        await renderConfirmationPage();

        // When the user confirms the merge
        fireEvent.press(getConfirmButton());

        // Then the reason shows right away and no spinner blinks before it, because there is nothing to wait for
        expect(screen.getByText(TestHelper.translateLocal('transactionMerge.confirmationPage.sourceExpenseDeleted'))).toBeOnTheScreen();
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        await waitForBatchedUpdatesWithAct();
        expect(mergeTransactionRequestSpy).not.toHaveBeenCalled();
    });

    it('clears the spinner when the merge throws, so it can be confirmed again', async () => {
        // Given a merge that throws the first time
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        const dismissSpy = jest.spyOn(Navigation, 'dismissToSuperWideRHP').mockImplementation(() => {});
        mergeTransactionRequestSpy.mockImplementationOnce(() => {
            throw new Error('merge failed');
        });
        await renderConfirmationPage();

        // When the user confirms the merge
        fireEvent.press(getConfirmButton());
        await waitForBatchedUpdatesWithAct();

        // Then the failure is logged, the page stays open and the spinner is gone
        expect(alertSpy).toHaveBeenCalledTimes(1);
        expect(dismissSpy).not.toHaveBeenCalled();
        await waitFor(() => expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull());

        // And a second press goes through, because a stuck button would leave the user with no way to finish
        fireEvent.press(getConfirmButton());
        await waitForBatchedUpdatesWithAct();
        expect(mergeTransactionRequestSpy).toHaveBeenCalledTimes(2);
        expect(dismissSpy).toHaveBeenCalledTimes(1);
    });
});

describe('Continuing to the next step of a merge', () => {
    const NEXT_SCREEN = 'nextScreen';
    const receipt = {receiptID: 1, source: 'https://example.com/receipt.jpg'};
    // The random fields are the same on both, so the merchant and the report are the only details left to pick
    const mergedAwayExpense: Transaction = {
        ...targetExpense,
        transactionID: sourceExpense.transactionID,
        reportID: sourceExpense.reportID,
        merchant: sourceExpense.merchant,
        modifiedMerchant: sourceExpense.modifiedMerchant,
        comment: sourceExpense.comment,
    };

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(Navigation.navigate).mockReset();
        jest.mocked(Navigation.navigate).mockImplementation(() => navigationRef.dispatch(StackActions.push(NEXT_SCREEN)));
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${EXCLUDING_POLICY_ID}`, excludingPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${PLAIN_POLICY_ID}`, plainPolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${EXCLUDING_REPORT_ID}`, buildReport(EXCLUDING_REPORT_ID, EXCLUDING_POLICY_ID, 'Report that deducts'));
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${PLAIN_REPORT_ID}`, buildReport(PLAIN_REPORT_ID, PLAIN_POLICY_ID, 'Report that does not deduct'));
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${targetExpense.transactionID}`, targetExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${mergedAwayExpense.transactionID}`, mergedAwayExpense);
            await Onyx.set(`${ONYXKEYS.COLLECTION.MERGE_TRANSACTION}${MERGE_TRANSACTION_ID}`, {
                targetTransactionID: targetExpense.transactionID,
                sourceTransactionID: mergedAwayExpense.transactionID,
                eligibleTransactions: [targetExpense, mergedAwayExpense],
                receipt,
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.mocked(Navigation.navigate).mockReset();
    });

    const renderStep = async (name: string) => {
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={name}>
                        <Stack.Screen
                            name={SCREENS.MERGE_TRANSACTION.DYNAMIC_RECEIPT_PAGE}
                            component={DynamicReceiptReviewPage}
                            initialParams={{transactionID: MERGE_TRANSACTION_ID}}
                        />
                        <Stack.Screen
                            name={SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE}
                            component={DynamicDetailsReviewPage}
                            initialParams={{transactionID: MERGE_TRANSACTION_ID}}
                        />
                        <Stack.Screen
                            name={NEXT_SCREEN}
                            component={() => null}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };

    const getContinueButton = () => screen.getByText(TestHelper.translateLocal('common.continue'));

    const pickEveryDetail = async () => {
        for (const label of [targetExpense.merchant, 'Report that does not deduct']) {
            const option = screen.getAllByLabelText(label).at(0);
            if (!option) {
                throw new Error(`No option to select for ${label}`);
            }
            fireEvent.press(option);
            await waitForBatchedUpdatesWithAct();
        }
    };

    it.each([
        {step: 'receipt', name: SCREENS.MERGE_TRANSACTION.DYNAMIC_RECEIPT_PAGE, fillIn: async () => {}, nextRoute: DYNAMIC_ROUTES.MERGE_TRANSACTION_DETAILS},
        {step: 'details', name: SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE, fillIn: pickEveryDetail, nextRoute: DYNAMIC_ROUTES.MERGE_TRANSACTION_CONFIRMATION},
    ])('shows the spinner on the $step step before the next one opens, and is gone when the user comes back', async ({name, fillIn, nextRoute}) => {
        // Given a step with everything it asks for picked
        await renderStep(name);
        await fillIn();

        // When the user presses Continue
        fireEvent.press(getContinueButton());

        // Then the spinner is up before the next step starts to open
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
        expect(Navigation.navigate).not.toHaveBeenCalled();

        // When the next step has opened and the user goes back
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining(nextRoute.getRoute(MERGE_TRANSACTION_ID)));
        await act(async () => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the spinner is gone and Continue works again, because the user may have come back to change a pick
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        fireEvent.press(getContinueButton());
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).toHaveBeenCalledTimes(2);
    });

    it.each([
        {step: 'receipt', name: SCREENS.MERGE_TRANSACTION.DYNAMIC_RECEIPT_PAGE, fillIn: async () => {}},
        {step: 'details', name: SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE, fillIn: pickEveryDetail},
    ])('clears the spinner on the $step step when opening the next one throws, so Continue can be pressed again', async ({name, fillIn}) => {
        // Given a next step that fails to open the first time
        const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
        jest.mocked(Navigation.navigate).mockImplementationOnce(() => {
            throw new Error('navigation failed');
        });
        await renderStep(name);
        await fillIn();

        // When the user presses Continue
        fireEvent.press(getContinueButton());
        await waitForBatchedUpdatesWithAct();

        // Then the failure is logged and the spinner is gone
        expect(alertSpy).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull());

        // And a second press opens the next step
        fireEvent.press(getContinueButton());
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).toHaveBeenCalledTimes(2);
    });

    it.each([
        {step: 'receipt', name: SCREENS.MERGE_TRANSACTION.DYNAMIC_RECEIPT_PAGE, fillIn: async () => {}},
        {step: 'details', name: SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE, fillIn: pickEveryDetail},
    ])('does not open the next step when the user goes back right after pressing Continue on the $step step', async ({name, fillIn}) => {
        // Given a step with everything it asks for picked, opened on top of another screen
        await renderStep(NEXT_SCREEN);
        act(() => navigationRef.dispatch(StackActions.push(name, {transactionID: MERGE_TRANSACTION_ID})));
        await waitForBatchedUpdatesWithAct();
        await fillIn();

        // When the user presses Continue and goes back before the next step has started to open
        fireEvent.press(getContinueButton());
        act(() => navigationRef.goBack());
        await waitForBatchedUpdatesWithAct();

        // Then the next step stays closed, because it would open on top of the screen the user went back to
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('shows the spinner when the details step is confirmed with the Enter key', async () => {
        // Given the details step with everything picked
        const subscribeSpy = jest.spyOn(KeyboardShortcut, 'subscribe');
        await renderStep(SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE);
        await pickEveryDetail();
        const pressEnter = subscribeSpy.mock.calls.findLast(([key]) => key === CONST.KEYBOARD_SHORTCUTS.ENTER.shortcutKey)?.[1];
        subscribeSpy.mockRestore();

        // When the user presses Enter instead of the button
        act(() => pressEnter?.());

        // Then the spinner shows before the next step opens, because Enter takes a different way to the button than a press does
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).not.toBeNull();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it('keeps the spinner off on the details step while a detail is still missing', async () => {
        // Given the details step with nothing picked
        await renderStep(SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE);

        // When the user presses Continue
        fireEvent.press(getContinueButton());

        // Then the error shows right away and no spinner blinks before it, because there is nothing to wait for
        expect(screen.getByText(TestHelper.translateLocal('transactionMerge.detailsPage.selectAllDetailsError'))).toBeOnTheScreen();
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
