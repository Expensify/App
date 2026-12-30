import {act, render} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import type {ModalStateChangePayload} from '@components/Modal/Global/ModalContext';
import MoneyRequestHeaderSecondaryActions from '@components/MoneyRequestHeaderSecondaryActions';
import type * as OnyxListItemProvider from '@components/OnyxListItemProvider';
import type * as SearchContext from '@components/Search/SearchContext';

import type useDeleteTransactions from '@hooks/useDeleteTransactions';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {navigateAwayFromDeletedLastExpenseReport} from '@libs/actions/IOU/DeleteMoneyRequest';
import {duplicateExpenseTransaction} from '@libs/actions/IOU/Duplicate';
import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {deleteTrackExpense} from '@libs/actions/IOU/TrackExpense';
import initSplitExpense from '@libs/actions/SplitExpenses';
import getTopmostFullScreenRoute from '@libs/Navigation/helpers/getTopmostFullScreenRoute';
import Navigation from '@libs/Navigation/Navigation';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getOriginalMessage} from '@libs/ReportActionsUtils';
import {getSecondaryTransactionThreadActions} from '@libs/ReportSecondaryActionUtils';
import {rejectMoneyRequestReason} from '@libs/ReportUtils';

import {createDraftTransactionAndNavigateToParticipantSelector} from '@userActions/IOU/StartExpenseFlows';
import {setNameValuePair} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {RecentWaypoint, Report, ReportAction, Transaction} from '@src/types/onyx';
import type QuickAction from '@src/types/onyx/QuickAction';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {ValueOf} from 'type-fest';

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
const INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};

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

let mockCapturedDropdownOptions: Array<{value: string; shouldPassMenuHidden?: boolean; onSelected: (this: void, menuHidden?: Promise<void>) => void}> = [];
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
    default: (props: {options: typeof mockCapturedDropdownOptions}) => {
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

const mockShowConfirmModal = jest.fn(() => Promise.resolve({action: 'CONFIRM'}));
jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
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

jest.mock('@libs/actions/IOU/Hold', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/Hold'),
    changeMoneyRequestHoldStatus: jest.fn(),
}));

jest.mock('@libs/actions/SplitExpenses', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/ReportUtils', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/ReportUtils'),
    rejectMoneyRequestReason: jest.fn(),
}));

jest.mock('@userActions/IOU/StartExpenseFlows', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/StartExpenseFlows'),
    createDraftTransactionAndNavigateToParticipantSelector: jest.fn(),
}));

jest.mock('@userActions/User', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/User'),
    setNameValuePair: jest.fn(),
}));

const mockShowHoldSubmitterEducationalModal = jest.fn<Promise<ModalStateChangePayload>, []>();
jest.mock('@hooks/useHoldSubmitterEducationalModal', () => ({
    __esModule: true,
    default: () => ({showHoldSubmitterEducationalModal: mockShowHoldSubmitterEducationalModal}),
}));

const mockShowHoldOrRejectEducationalModal = jest.fn<Promise<ModalStateChangePayload>, []>();
jest.mock('@hooks/useHoldRejectEducationalModal', () => ({
    __esModule: true,
    default: () => ({showHoldOrRejectEducationalModal: mockShowHoldOrRejectEducationalModal}),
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
        const writeBarrier = mockDeleteTransactions.mock.calls.at(0)?.[5];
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
        expect(mockDeleteTransactions.mock.calls.at(0)?.[5]).toBeUndefined();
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

    it('duplicates the expense with the stored quick action, waypoints, currencies, Concierge chat, target policy data, onboarding data and drafts', async () => {
        // Given a manual expense duplicated into the default workspace, with every value the copy is built from stored in Onyx
        const manualTransaction: Transaction = {...transaction, iouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL, comment: {}};
        const quickAction: QuickAction = {action: CONST.QUICK_ACTIONS.REQUEST_MANUAL, chatReportID: '7007'};
        const recentWaypoints: RecentWaypoint[] = [{name: 'Home', address: '1 Main St', lat: 1, lng: 2}];
        const policyRecentlyUsedCurrencies = [CONST.CURRENCY.EUR];
        const conciergeChat: Report = {...createRandomReport(7), reportID: TEST_CONCIERGE_REPORT_ID};
        const targetPolicyCategories = {Food: {name: 'Food', enabled: true}};
        const targetPolicyTags = {Tag: {name: 'Tag', required: false, tags: {}, orderWeight: 0}};
        const policyDraft = {...createRandomPolicy(8), id: TEST_DEFAULT_POLICY_ID};
        const optimisticTransactionDraft = createRandomTransaction(9);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE]: quickAction,
            [ONYXKEYS.NVP_RECENT_WAYPOINTS]: recentWaypoints,
            [ONYXKEYS.RECENTLY_USED_CURRENCIES]: policyRecentlyUsedCurrencies,
            [ONYXKEYS.CONCIERGE_REPORT_ID]: TEST_CONCIERGE_REPORT_ID,
            [`${ONYXKEYS.COLLECTION.REPORT}${TEST_CONCIERGE_REPORT_ID}` as const]: conciergeChat,
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${TEST_DEFAULT_POLICY_ID}` as const]: targetPolicyCategories,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${TEST_DEFAULT_POLICY_ID}` as const]: targetPolicyTags,
            [`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${TEST_DEFAULT_POLICY_ID}` as const]: policyDraft,
            [ONYXKEYS.NVP_ONBOARDING]: {selfTourViewed: true},
            [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
            [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_TRANSACTION_ID}` as const]: optimisticTransactionDraft,
        });
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE]);
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, ...args) => {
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
                introSelected: INTRO_SELECTED,
                isTrackIntentUser: true,
                optimisticTransactionDraft,
            }),
        );
    });

    // The hold explanation applies to a DM expense, the reject one to an expense in a workspace chat
    function mockExpenseChat(isDM: boolean) {
        const expenseChat: Report = {
            ...parentReport,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: isDM ? undefined : CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            parentReportID: undefined,
            parentReportActionID: undefined,
        };
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, ...args) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${TEST_PARENT_REPORT_ID}`) {
                return [expenseChat, {status: 'loaded'}];
            }
            return defaultUseOnyx?.(key, ...args) ?? [undefined, {status: 'loaded'}];
        });
    }

    async function selectFromMoreMenu(action: ValueOf<typeof CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS>, menuHidden?: Promise<void>) {
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([action]);
        render(
            <CurrentUserPersonalDetailsContext.Provider value={{accountID: mockDefaultExpensePolicy.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID}}>
                <MoneyRequestHeaderSecondaryActions
                    reportID={TEST_REPORT_ID}
                    onBackButtonPress={() => {}}
                />
            </CurrentUserPersonalDetailsContext.Provider>,
        );
        const option = mockCapturedDropdownOptions.find(({value}) => value === action);
        expect(option).toBeDefined();
        await act(async () => {
            option?.onSelected(menuHidden);
            await waitForBatchedUpdates();
        });
    }

    it.each([
        {name: 'a DM expense once the hold explanation was dismissed', isDM: true},
        {name: 'a workspace expense once the reject explanation was dismissed', isDM: false},
    ])('holds $name, without showing it again', async ({isDM}) => {
        // Given a track-intent user who dismissed only the explanation that applies to this expense
        mockExpenseChat(isDM);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: isDM,
            [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: !isDM,
            [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
        });

        // When the user picks Hold
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD);

        // Then the hold starts right away with the stored onboarding choice, because the user has already read the explanation
        expect(mockShowHoldSubmitterEducationalModal).not.toHaveBeenCalled();
        expect(mockShowHoldOrRejectEducationalModal).not.toHaveBeenCalled();
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true}));
    });

    it.each([
        {explanation: 'hold', isDM: true, showExplanation: mockShowHoldSubmitterEducationalModal},
        {explanation: 'hold and reject', isDM: false, showExplanation: mockShowHoldOrRejectEducationalModal},
    ])('holds the expense only after the $explanation explanation is dismissed', async ({isDM, showExplanation}) => {
        // Given a track-intent user who dismissed only the other explanation
        mockExpenseChat(isDM);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: !isDM,
            [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: isDM,
            [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
        });
        const {promise: explanationDismissed, resolve: dismissExplanation} = Promise.withResolvers<ModalStateChangePayload>();
        showExplanation.mockReturnValue(explanationDismissed);

        // When the user picks Hold
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD);

        // Then the explanation opens first, and the hold waits for it
        expect(showExplanation).toHaveBeenCalledTimes(1);
        expect(changeMoneyRequestHoldStatus).not.toHaveBeenCalled();

        // When the user dismisses the explanation
        await act(async () => {
            dismissExplanation({action: ModalActions.CONFIRM});
            await waitForBatchedUpdates();
        });

        // Then the hold starts with the stored onboarding choice
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true}));
    });

    it('keeps the hold explanation dismissed when every request is set to fail', async () => {
        // Given a DM expense whose explanation is not dismissed yet, with the debug setting that fails every request turned on
        mockExpenseChat(true);
        await Onyx.multiSet({[ONYXKEYS.NETWORK]: {shouldFailAllRequests: true}});
        mockShowHoldSubmitterEducationalModal.mockResolvedValue({action: ModalActions.CONFIRM});

        // When the user picks Hold and dismisses the explanation
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD);

        // Then the dismissal is saved without reverting it on failure, otherwise the explanation would come back on every hold
        expect(setNameValuePair).toHaveBeenCalledWith(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, true, false, false);
    });

    it('removes the hold with the stored onboarding choice', async () => {
        // Given a track-intent user
        await Onyx.multiSet({[ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED});

        // When the user picks Unhold
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REMOVE_HOLD);

        // Then the stored choice reaches the hold action, which builds the next step from it
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true}));
    });

    it('opens the reject page right away once the reject explanation was dismissed', async () => {
        // Given a user who has already dismissed the reject explanation
        await Onyx.multiSet({[ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: true});

        // When the user picks Reject
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT);

        // Then the reject page opens for this expense without the explanation
        expect(mockShowHoldOrRejectEducationalModal).not.toHaveBeenCalled();
        expect(rejectMoneyRequestReason).toHaveBeenCalledWith(parentReportAction);
    });

    it('splits the expense with the stored self DM', async () => {
        // Given the ID of the user's self DM
        const selfDMReportID = '8008';
        await Onyx.multiSet({[ONYXKEYS.SELF_DM_REPORT_ID]: selfDMReportID});

        // When the user picks Split
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT);

        // Then the split flow gets that self DM, which it needs for splits that aren't on a report
        // The 4th argument is selfDMReportID
        expect(jest.mocked(initSplitExpense).mock.lastCall?.[3]).toBe(selfDMReportID);
    });

    it.each([
        {name: 'someone', action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE, submitDestination: undefined},
        {name: 'the employer', action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER, submitDestination: CONST.IOU.SUBMIT_DESTINATION.EMPLOYER},
    ])('sends a tracked expense to $name with the stored onboarding, billing and draft data', async ({action, submitDestination}) => {
        // Given the onboarding choice, billing data and a leftover draft in Onyx
        const billingGracePeriodKey = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}1` as const;
        await Onyx.multiSet({
            [ONYXKEYS.NVP_INTRO_SELECTED]: INTRO_SELECTED,
            [billingGracePeriodKey]: {value: 999},
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 5000,
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: 1234567890,
            [`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${TEST_TRANSACTION_ID}` as const]: transaction,
        });

        // When the user sends the expense from the More menu
        await selectFromMoreMenu(action);

        // Then the flow starts for the picked destination with the billing data it checks and the ID of the leftover draft it has to clear
        expect(createDraftTransactionAndNavigateToParticipantSelector).toHaveBeenCalledWith(
            expect.objectContaining({
                introSelected: INTRO_SELECTED,
                userBillingGracePeriodEnds: {[billingGracePeriodKey]: {value: 999}},
                amountOwed: 5000,
                ownerBillingGracePeriodEnd: 1234567890,
                draftTransactionIDs: [TEST_TRANSACTION_ID],
            }),
        );
        expect(jest.mocked(createDraftTransactionAndNavigateToParticipantSelector).mock.lastCall?.[0].submitDestination).toBe(submitDestination);
    });

    it.each([
        {
            name: 'a member of a workspace whose owner is past due',
            setBillingData: () => Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${mockDefaultExpensePolicy.ownerAccountID}`, {value: 1}),
        },
        {
            name: 'a workspace owner who is past due',
            setBillingData: () => Onyx.multiSet({[ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: 1, [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 5000}),
        },
    ])('opens the restricted page instead of duplicating for $name', async ({setBillingData}) => {
        // Given billing data that restricts the workspace the copy would go to
        await setBillingData();
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});

        // When the user picks Duplicate
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE);

        // Then the restricted page opens and no copy is made, because the workspace can't take new expenses until the bill is paid
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(TEST_DEFAULT_POLICY_ID));
        expect(duplicateExpenseTransaction).not.toHaveBeenCalled();
        navigateSpy.mockRestore();
    });

    it.each([
        {action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD, outcome: changeMoneyRequestHoldStatus},
        {action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REMOVE_HOLD, outcome: changeMoneyRequestHoldStatus},
        {action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT, outcome: initSplitExpense},
        {action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT, outcome: rejectMoneyRequestReason},
        {action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_SOMEONE, outcome: createDraftTransactionAndNavigateToParticipantSelector},
        {action: CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SEND_TO_EMPLOYER, outcome: createDraftTransactionAndNavigateToParticipantSelector},
    ])('runs More > $action only once the menu has hidden', async ({action, outcome}) => {
        // Given an expense whose explanations were already dismissed
        await Onyx.multiSet({[ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: true, [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: true});
        const {promise: menuHidden, resolve: finishHidingMenu} = Promise.withResolvers<void>();

        // When the menu runs the action at the press and is still on screen
        await selectFromMoreMenu(action, menuHidden);

        // Then nothing has run yet, because on iOS a page or modal opened over a closing menu can freeze the app
        expect(mockCapturedDropdownOptions.at(0)?.shouldPassMenuHidden).toBe(true);
        expect(outcome).not.toHaveBeenCalled();

        // When the explanations are reset before the menu has hidden
        await act(async () => {
            await Onyx.multiSet({[ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: false, [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: false});
            finishHidingMenu();
            await waitForBatchedUpdates();
        });

        // Then the action runs without an explanation, because the explanations were dismissed when the user pressed
        expect(outcome).toHaveBeenCalledTimes(1);
        expect(mockShowHoldSubmitterEducationalModal).not.toHaveBeenCalled();
        expect(mockShowHoldOrRejectEducationalModal).not.toHaveBeenCalled();
    });

    it('explains why a per diem expense cannot be duplicated only once the menu has hidden', async () => {
        // Given a per diem expense from another workspace than the default one, so Duplicate closes the menu instead of making a copy
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, ...args) => {
            if (key === `${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`) {
                return [{...transaction, iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM}, {status: 'loaded'}];
            }
            return defaultUseOnyx?.(key, ...args) ?? [undefined, {status: 'loaded'}];
        });
        const {promise: menuHidden, resolve: finishHidingMenu} = Promise.withResolvers<void>();

        // When the user picks Duplicate and the menu is still on screen
        await selectFromMoreMenu(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DUPLICATE, menuHidden);

        // Then the explanation waits, because on iOS a modal opened over a closing menu can freeze the app
        expect(mockCapturedDropdownOptions.at(0)?.shouldPassMenuHidden).toBe(true);
        expect(mockShowConfirmModal).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            finishHidingMenu();
            await waitForBatchedUpdates();
        });

        // Then the explanation opens
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
    });
});
