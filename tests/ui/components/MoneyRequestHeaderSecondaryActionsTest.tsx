import {act, render} from '@testing-library/react-native';

import MoneyRequestHeaderSecondaryActions from '@components/MoneyRequestHeaderSecondaryActions';
import type * as OnyxListItemProvider from '@components/OnyxListItemProvider';
import type * as SearchContext from '@components/Search/SearchContext';

import type useDeleteTransactions from '@hooks/useDeleteTransactions';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {navigateAwayFromDeletedLastExpenseReport} from '@libs/actions/IOU/DeleteMoneyRequest';
import {duplicateExpenseTransaction} from '@libs/actions/IOU/Duplicate';
import {deleteTrackExpense} from '@libs/actions/IOU/TrackExpense';
import getTopmostFullScreenRoute from '@libs/Navigation/helpers/getTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getOriginalMessage} from '@libs/ReportActionsUtils';
import {getSecondaryTransactionThreadActions} from '@libs/ReportSecondaryActionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {RecentWaypoint, Report, ReportAction, Transaction} from '@src/types/onyx';
import type QuickAction from '@src/types/onyx/QuickAction';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_REPORT_ID = '1001';
const TEST_PARENT_REPORT_ID = '2002';
const TEST_IOU_REPORT_ID = '3003';
const TEST_TRANSACTION_ID = '4004';
const TEST_PARENT_ACTION_ID = '5005';
const TEST_CONCIERGE_REPORT_ID = '6006';

const report: Report = {...createRandomReport(1), reportID: TEST_REPORT_ID, parentReportID: TEST_PARENT_REPORT_ID, parentReportActionID: TEST_PARENT_ACTION_ID};
const parentReport: Report = {...createRandomReport(2), reportID: TEST_PARENT_REPORT_ID};
const iouReport: Report = {...createRandomReport(3), reportID: TEST_IOU_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE, chatReportID: TEST_PARENT_REPORT_ID};
const transaction: Transaction = {...createRandomTransaction(4), transactionID: TEST_TRANSACTION_ID, reportID: TEST_IOU_REPORT_ID};

const parentReportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
    ...createRandomReportAction(5),
    reportActionID: TEST_PARENT_ACTION_ID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    reportID: TEST_IOU_REPORT_ID,
    originalMessage: {
        IOUTransactionID: TEST_TRANSACTION_ID,
        type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
        amount: transaction.amount,
        currency: transaction.currency,
    },
    message: undefined,
    previousMessage: undefined,
};

// The transactions useReportTransactionsCollection resolves for the iouReport. Kept separate from `transaction`
// (the transaction thread's own transaction) so we can assert deleteTrackExpense receives exactly this set.
const mockIouReportTransactionsByKey: Record<string, Transaction> = {
    [`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`]: transaction,
};

let mockCapturedDropdownOptions: Array<{value: string; onSelected: (this: void) => void}> = [];
const mockDeleteTransactions = jest.fn<{action: string}, Parameters<ReturnType<typeof useDeleteTransactions>['deleteTransactions']>>(() => ({action: 'deleted'}));
const mockRemoveTransaction = jest.fn();
const TEST_DEFAULT_POLICY_ID = 'defaultPolicyID';
const mockDefaultExpensePolicy = {...createRandomPolicy(6), id: TEST_DEFAULT_POLICY_ID};

jest.mock('@components/Search/SearchContext', () => {
    const actual = jest.requireActual<typeof SearchContext>('@components/Search/SearchContext');
    return {
        ...actual,
        useSearchSelectionActions: () => ({...actual.useSearchSelectionActions(), removeTransaction: mockRemoveTransaction}),
    };
});

jest.mock('@libs/actions/IOU/DeleteMoneyRequest', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/DeleteMoneyRequest'),
    navigateAwayFromDeletedLastExpenseReport: jest.fn(),
}));

jest.mock('@components/ButtonWithDropdownMenu', () => ({
    __esModule: true,
    default: (props: {options: Array<{value: string; onSelected: (this: void) => void}>}) => {
        mockCapturedDropdownOptions = props.options;
        return null;
    },
}));

jest.mock('@libs/actions/IOU/Duplicate', () => ({
    __esModule: true,
    duplicateExpenseTransaction: jest.fn(),
}));

jest.mock('@hooks/useDefaultExpensePolicy', () => ({
    __esModule: true,
    default: jest.fn(() => mockDefaultExpensePolicy),
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        showConfirmModal: jest.fn(() => Promise.resolve({action: 'CONFIRM'})),
    })),
}));

jest.mock('@hooks/useDeleteTransactions', () => ({
    __esModule: true,
    default: jest.fn(() => ({deleteTransactions: mockDeleteTransactions, shouldOpenSplitExpenseEditFlowOnDelete: jest.fn(() => false)})),
}));

jest.mock('@hooks/useReportTransactionsCollection', () => ({
    __esModule: true,
    default: jest.fn(() => mockIouReportTransactionsByKey),
}));

jest.mock('@libs/actions/IOU/TrackExpense', () => ({
    __esModule: true,
    deleteTrackExpense: jest.fn(),
}));

jest.mock('@libs/ReportSecondaryActionUtils', () => ({
    __esModule: true,
    getSecondaryTransactionThreadActions: jest.fn(() => ['delete']),
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useRoute: jest.fn(() => ({key: 'test-route', name: 'Report', params: {}})),
}));

jest.mock('@hooks/useOnyx', () => jest.fn());

jest.mock('@hooks/useResponsiveLayout', () => {
    const actual = jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout');
    return {__esModule: true, default: jest.fn(actual.default)};
});

jest.mock('@libs/Navigation/helpers/getTopmostFullScreenRoute', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@hooks/usePolicyForMovingExpenses', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldNavigateToUpgradePath: false, policyForMovingExpenses: undefined})),
}));

jest.mock('@hooks/useSplitEffectivePolicy', () => ({
    __esModule: true,
    default: jest.fn(() => undefined),
}));

jest.mock('@components/OnyxListItemProvider', () => ({
    ...jest.requireActual<typeof OnyxListItemProvider>('@components/OnyxListItemProvider'),
    __esModule: true,
    usePersonalDetails: jest.fn(() => ({})),
}));

const mockedUseOnyx = jest.mocked(useOnyx);
const mockedDeleteTrackExpense = jest.mocked(deleteTrackExpense);
const mockedGetSecondaryTransactionThreadActions = jest.mocked(getSecondaryTransactionThreadActions);
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const actualUseResponsiveLayout = jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout').default;

describe('MoneyRequestHeaderSecondaryActions', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        parentReport.reportID = TEST_PARENT_REPORT_ID;
        mockCapturedDropdownOptions = [];
        jest.mocked(navigateAwayFromDeletedLastExpenseReport).mockReturnValue(false);
        jest.mocked(getTopmostFullScreenRoute).mockReturnValue(undefined);
        mockedUseResponsiveLayout.mockImplementation(actualUseResponsiveLayout);
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([CONST.REPORT.SECONDARY_ACTIONS.DELETE]);
        mockedUseOnyx.mockImplementation((key: string) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`) {
                return [report, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_PARENT_REPORT_ID}`) {
                return [parentReport, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_IOU_REPORT_ID}`) {
                return [iouReport, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_PARENT_REPORT_ID}`) {
                return [{[TEST_PARENT_ACTION_ID]: parentReportAction}, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`) {
                return [transaction, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
    });

    // The default parent action tracks an expense, which deleteTrackExpense deletes instead of deleteTransactions
    function mockRegularExpense() {
        const action = {...parentReportAction, originalMessage: {...getOriginalMessage(parentReportAction), type: CONST.IOU.REPORT_ACTION_TYPE.CREATE}};
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, ...args) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_PARENT_REPORT_ID}`) {
                return [{[TEST_PARENT_ACTION_ID]: action}, {status: 'loaded'}];
            }
            return defaultUseOnyx?.(key, ...args) ?? [undefined, {status: 'loaded'}];
        });
    }

    // Waits on the write barrier passed to the first delete and reports whether it has been released
    function trackDeleteRelease() {
        const writeBarrier = mockDeleteTransactions.mock.calls.at(0)?.[6];
        expect(writeBarrier).toBeDefined();
        let isReleased = false;
        Promise.resolve(writeBarrier?.(new AbortController().signal)).then(() => {
            isReleased = true;
        });
        return () => isReleased;
    }

    it('deletes the expense only after leaving a report that is deleted with its last expense', async () => {
        // Given an expense whose report is the screen under it and is deleted together with its last expense
        mockRegularExpense();
        jest.mocked(navigateAwayFromDeletedLastExpenseReport).mockReturnValue(true);
        let deleteAfterTransition: (() => void | Promise<void>) | undefined;
        const transitionSpy = jest.spyOn(TransitionTracker, 'runAfterTransitions').mockImplementation(({callback}) => {
            deleteAfterTransition = callback;
            return {cancel: () => {}};
        });
        const onBackButtonPress = jest.fn();
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // When deleting from the expense More menu
        await act(async () => {
            mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE)?.onSelected();
        });

        // Then it leaves the report instead of going back to it, and deletes the expense only after the transition
        expect(navigateAwayFromDeletedLastExpenseReport).toHaveBeenCalledWith(iouReport, Object.values(mockIouReportTransactionsByKey));
        expect(onBackButtonPress).not.toHaveBeenCalled();
        expect(mockDeleteTransactions).not.toHaveBeenCalled();
        await act(async () => {
            await deleteAfterTransition?.();
        });
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);

        // And the write gets no barrier, because nothing is left to wait for once the transition has ended
        expect(mockDeleteTransactions.mock.calls.at(0)?.[6]).toBeUndefined();
        transitionSpy.mockRestore();
    });

    it('builds the delete before leaving an expense opened over Insights and releases it after the transition', async () => {
        // Given an expense opened over Insights, which fetches its totals again once it is back on screen
        mockRegularExpense();
        jest.mocked(getTopmostFullScreenRoute).mockReturnValue({name: SCREENS.INSIGHTS});
        const onBackButtonPress = jest.fn<void, [boolean?, {afterTransition?: () => void}?]>();
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // When deleting from the expense More menu
        await act(async () => {
            mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE)?.onSelected();
        });

        // Then the delete is built before the transition ends, so the totals request waits for it
        expect(onBackButtonPress).toHaveBeenCalledTimes(1);
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);

        // And its write barrier stays closed until the transition ends, so the expense stays while the panel closes
        const isDeleteReleased = trackDeleteRelease();
        await waitForBatchedUpdates();
        expect(isDeleteReleased()).toBe(false);
        expect(mockRemoveTransaction).not.toHaveBeenCalled();
        await act(async () => {
            onBackButtonPress.mock.calls.at(0)?.[1]?.afterTransition?.();
        });
        expect(isDeleteReleased()).toBe(true);
        expect(mockRemoveTransaction).toHaveBeenCalledTimes(1);
        expect(mockRemoveTransaction).toHaveBeenCalledWith(TEST_TRANSACTION_ID, {isDeleted: true});

        // And the delete is not built a second time
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);
    });

    it('releases the delete of an expense opened over Insights in the narrow pane modal only after the extra delay', async () => {
        // Given an expense opened over Insights in the narrow pane modal, which removes it a bit after closing
        mockRegularExpense();
        jest.mocked(getTopmostFullScreenRoute).mockReturnValue({name: SCREENS.INSIGHTS});
        mockedUseResponsiveLayout.mockImplementation(() => ({
            ...jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout').default(),
            isInNarrowPaneModal: true,
        }));
        let closePane: (() => void) | undefined;
        const navigateBackSpy = jest.spyOn(Navigation, 'navigateBackToLastSuperWideRHPScreen').mockImplementation((options) => {
            closePane = options?.afterTransition;
        });
        const onBackButtonPress = jest.fn();
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // When deleting from the expense More menu
        await act(async () => {
            mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE)?.onSelected();
        });

        // Then it goes back to the last super wide RHP screen and builds the delete before the transition ends
        expect(navigateBackSpy).toHaveBeenCalledTimes(1);
        expect(onBackButtonPress).not.toHaveBeenCalled();
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);
        const isDeleteReleased = trackDeleteRelease();

        // And the barrier stays closed after the transition until the extra delay passes
        await act(async () => {
            closePane?.();
        });
        expect(isDeleteReleased()).toBe(false);
        expect(mockRemoveTransaction).not.toHaveBeenCalled();
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.EXPENSE_REPORT_DELETE_DELAY_MS);
            });
        });
        expect(isDeleteReleased()).toBe(true);
        expect(mockRemoveTransaction).toHaveBeenCalledWith(TEST_TRANSACTION_ID, {isDeleted: true});
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);
        navigateBackSpy.mockRestore();
    });

    it('releases the delete of the last expense opened over Insights only after leaving its report', async () => {
        // Given the last expense of a report, opened over Insights, so its report is deleted with it
        mockRegularExpense();
        jest.mocked(getTopmostFullScreenRoute).mockReturnValue({name: SCREENS.INSIGHTS});
        jest.mocked(navigateAwayFromDeletedLastExpenseReport).mockReturnValue(true);
        let deleteAfterTransition: (() => void | Promise<void>) | undefined;
        const transitionSpy = jest.spyOn(TransitionTracker, 'runAfterTransitions').mockImplementation(({callback}) => {
            deleteAfterTransition = callback;
            return {cancel: () => {}};
        });
        const onBackButtonPress = jest.fn();
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={onBackButtonPress}
            />,
        );

        // When deleting from the expense More menu
        await act(async () => {
            mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE)?.onSelected();
        });

        // Then it leaves the report and builds the delete before the transition ends
        expect(onBackButtonPress).not.toHaveBeenCalled();
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);
        const isDeleteReleased = trackDeleteRelease();

        // And the barrier stays closed until the transition ends, so the deleted report is never shown
        await waitForBatchedUpdates();
        expect(isDeleteReleased()).toBe(false);
        expect(mockRemoveTransaction).not.toHaveBeenCalled();
        await act(async () => {
            await deleteAfterTransition?.();
        });
        expect(isDeleteReleased()).toBe(true);
        expect(mockRemoveTransaction).toHaveBeenCalledWith(TEST_TRANSACTION_ID, {isDeleted: true});
        expect(mockDeleteTransactions).toHaveBeenCalledTimes(1);
        transitionSpy.mockRestore();
    });

    it('passes the iouReport transactions from useReportTransactionsCollection to deleteTrackExpense on delete', () => {
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={() => {}}
            />,
        );

        const deleteOption = mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.SECONDARY_ACTIONS.DELETE);
        expect(deleteOption).toBeTruthy();

        deleteOption?.onSelected();

        return new Promise<void>((resolve) => {
            process.nextTick(resolve);
        }).then(() => {
            expect(mockedDeleteTrackExpense).toHaveBeenCalledWith(expect.objectContaining({iouReportTransactions: Object.values(mockIouReportTransactionsByKey)}));
        });
    });

    it('duplicates the expense with the stored quick action, waypoints, currencies, Concierge chat, target policy data and tour status', async () => {
        // Given a manual expense duplicated into the default workspace, with every value the copy is built from stored in Onyx
        const manualTransaction: Transaction = {...transaction, iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL, comment: {}};
        const quickAction: QuickAction = {action: CONST.QUICK_ACTIONS.REQUEST_MANUAL, chatReportID: '7007'};
        const recentWaypoints: RecentWaypoint[] = [{name: 'Home', address: '1 Main St', lat: 1, lng: 2}];
        const policyRecentlyUsedCurrencies = [CONST.CURRENCY.EUR];
        const conciergeChat: Report = {...createRandomReport(7), reportID: TEST_CONCIERGE_REPORT_ID};
        const targetPolicyCategories = {Food: {name: 'Food', enabled: true}};
        const targetPolicyTags = {Tag: {name: 'Tag', required: false, tags: {}, orderWeight: 0}};
        const policyDraft = {...createRandomPolicy(8), id: TEST_DEFAULT_POLICY_ID};
        await Onyx.multiSet({
            [ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE]: quickAction,
            [ONYXKEYS.NVP_RECENT_WAYPOINTS]: recentWaypoints,
            [ONYXKEYS.RECENTLY_USED_CURRENCIES]: policyRecentlyUsedCurrencies,
            [`${ONYXKEYS.COLLECTION.REPORT}${TEST_CONCIERGE_REPORT_ID}` as const]: conciergeChat,
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${TEST_DEFAULT_POLICY_ID}` as const]: targetPolicyCategories,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${TEST_DEFAULT_POLICY_ID}` as const]: targetPolicyTags,
            [`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${TEST_DEFAULT_POLICY_ID}` as const]: policyDraft,
            [ONYXKEYS.NVP_ONBOARDING]: {selfTourViewed: true},
        });
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE]);
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, ...args) => {
            if (key === ONYXKEYS.CONCIERGE_REPORT_ID) {
                return [TEST_CONCIERGE_REPORT_ID, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`) {
                return [manualTransaction, {status: 'loaded'}];
            }
            return defaultUseOnyx?.(key, ...args) ?? [undefined, {status: 'loaded'}];
        });
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={() => {}}
            />,
        );
        const duplicateOption = mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE);
        expect(duplicateOption).toBeDefined();

        // When choosing Duplicate from the More menu
        await act(async () => {
            duplicateOption?.onSelected();
            await waitForBatchedUpdates();
        });

        // Then the stored values still reach the duplicated expense
        expect(duplicateExpenseTransaction).toHaveBeenCalledWith(
            expect.objectContaining({
                transaction: manualTransaction,
                quickAction,
                recentWaypoints,
                policyRecentlyUsedCurrencies,
                conciergeChat,
                targetPolicyCategories,
                targetPolicyTags,
                policyDraft,
                isSelfTourViewed: true,
            }),
        );
    });

    it('opens the parent report field selector when customize fields is selected', () => {
        // Given an expense menu with Customize fields, the selector should use the parent report's preferences.
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.CUSTOMIZE_FIELDS]);
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={() => {}}
            />,
        );

        const customizeFieldsOption = mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.CUSTOMIZE_FIELDS);
        expect(customizeFieldsOption).toBeTruthy();

        // When the user selects Customize fields, the expense should open its parent report's field selector.
        customizeFieldsOption?.onSelected();

        // Then the selector should receive the parent report ID and customize mode so it shares report field preferences.
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.REPORT_SETTINGS_COLUMNS.getRoute(TEST_PARENT_REPORT_ID, true));
        navigateSpy.mockRestore();
    });

    it('does not navigate to the field selector when the parent report has no ID', () => {
        // Given an expense whose parent report record has no ID, the route builder has no valid report context.
        parentReport.reportID = '';
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.CUSTOMIZE_FIELDS]);
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={() => {}}
            />,
        );

        const customizeFieldsOption = mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.CUSTOMIZE_FIELDS);
        expect(customizeFieldsOption).toBeTruthy();

        // When the user selects the option without a parent report, the navigation callback should safely stop.
        customizeFieldsOption?.onSelected();

        // Then navigation should remain untouched because no report ID is available for the selector.
        expect(navigateSpy).not.toHaveBeenCalled();
        navigateSpy.mockRestore();
    });
});
