import {act, render} from '@testing-library/react-native';

import MoneyRequestHeaderSecondaryActions from '@components/MoneyRequestHeaderSecondaryActions';
import type * as OnyxListItemProvider from '@components/OnyxListItemProvider';

import useOnyx from '@hooks/useOnyx';

import {navigateAwayFromDeletedLastExpenseReport} from '@libs/actions/IOU/DeleteMoneyRequest';
import {deleteTrackExpense} from '@libs/actions/IOU/TrackExpense';
import initSplitExpense from '@libs/actions/SplitExpenses';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {getOriginalMessage} from '@libs/ReportActionsUtils';
import {getSecondaryTransactionThreadActions} from '@libs/ReportSecondaryActionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';

import createRandomReportAction from '../../utils/collections/reportActions';
import {createRandomReport} from '../../utils/collections/reports';
import createRandomTransaction from '../../utils/collections/transaction';

const TEST_REPORT_ID = '1001';
const TEST_PARENT_REPORT_ID = '2002';
const TEST_IOU_REPORT_ID = '3003';
const TEST_TRANSACTION_ID = '4004';
const TEST_PARENT_ACTION_ID = '5005';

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
const mockDeleteTransactions = jest.fn(() => ({action: 'deleted'}));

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

jest.mock('@libs/actions/SplitExpenses', () => ({
    __esModule: true,
    default: jest.fn(),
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

describe('MoneyRequestHeaderSecondaryActions', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockCapturedDropdownOptions = [];
        jest.mocked(navigateAwayFromDeletedLastExpenseReport).mockReturnValue(false);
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

    it('deletes the expense only after leaving a report that is deleted with its last expense', async () => {
        // Given an expense whose report is the screen under it and is deleted together with its last expense
        const action = {...parentReportAction, originalMessage: {...getOriginalMessage(parentReportAction), type: CONST.IOU.REPORT_ACTION_TYPE.CREATE}};
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, ...args) => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${TEST_PARENT_REPORT_ID}`) {
                return [{[TEST_PARENT_ACTION_ID]: action}, {status: 'loaded'}];
            }
            return defaultUseOnyx?.(key, ...args) ?? [undefined, {status: 'loaded'}];
        });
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
        transitionSpy.mockRestore();
    });

    it("opens the split's own page from Edit splits when Delete deletes a per diem split directly", () => {
        // Given a per diem split that still has another split, but Delete doesn't open Edit splits because that other split is locked
        const buildSplit = (transactionID: string): Transaction => ({
            ...transaction,
            transactionID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.PER_DIEM,
            comment: {originalTransactionID: '6006', source: CONST.IOU.TYPE.SPLIT},
        });
        const splits = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`]: buildSplit(TEST_TRANSACTION_ID),
            [`${ONYXKEYS.COLLECTION.TRANSACTION}7007`]: buildSplit('7007'),
        };
        const defaultUseOnyx = mockedUseOnyx.getMockImplementation();
        mockedUseOnyx.mockImplementation((key, options, ...args) => {
            if (key === ONYXKEYS.COLLECTION.TRANSACTION) {
                return [options?.selector?.(splits) ?? undefined, {status: 'loaded'}];
            }
            if (key === `${ONYXKEYS.COLLECTION.TRANSACTION}${TEST_TRANSACTION_ID}`) {
                return [splits[key], {status: 'loaded'}];
            }
            return defaultUseOnyx?.(key, options, ...args) ?? [undefined, {status: 'loaded'}];
        });
        mockedGetSecondaryTransactionThreadActions.mockReturnValue([CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT, CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.DELETE]);
        render(
            <MoneyRequestHeaderSecondaryActions
                reportID={TEST_REPORT_ID}
                onBackButtonPress={() => {}}
            />,
        );

        // When Edit splits is selected from the expense More menu
        mockCapturedDropdownOptions.find((option) => option.value === CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.SPLIT)?.onSelected();

        // Then it opens the split's own page, the same page Delete opens while another split can be edited
        expect(mockedGetSecondaryTransactionThreadActions).toHaveBeenLastCalledWith(expect.objectContaining({isDeleteRedirectedToEditSplits: false}));
        expect(jest.mocked(initSplitExpense).mock.calls.at(0)?.at(-1)).toEqual({navigateToEditSplitExpense: true});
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
});
