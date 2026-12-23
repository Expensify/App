import {renderHook} from '@testing-library/react-native';

import useLoadMissingSplitOriginal from '@hooks/useLoadMissingSplitOriginal';

import {openReport} from '@libs/actions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/Report', () => ({
    openReport: jest.fn(),
}));

let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));

const REPORT_ID = 'report1';
const THREAD_REPORT_ID = 'thread1';
const original: Transaction = {transactionID: 'original', reportID: CONST.REPORT.SPLIT_REPORT_ID, amount: -300, currency: CONST.CURRENCY.USD, created: '2026-12-01', merchant: 'Lunch'};
const child: Transaction = {
    ...original,
    transactionID: 'child1',
    reportID: REPORT_ID,
    amount: -100,
    comment: {originalTransactionID: original.transactionID, source: CONST.IOU.TYPE.SPLIT},
};
const REPORT_ACTIONS_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const;
const searchResultsData = createMock<SearchResults['data']>({
    [REPORT_ACTIONS_KEY]: {
        action1: {reportActionID: 'action1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU, childReportID: THREAD_REPORT_ID, originalMessage: {IOUTransactionID: child.transactionID}},
    },
});

describe('useLoadMissingSplitOriginal', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsOffline = false;
        await Onyx.clear();
    });

    it('opens the transaction thread and the expense report of a lone split child whose original is unknown', async () => {
        // Given Spend lists a split child, but never its original, as it does on a device with an empty cache.
        // When that child is the only selected expense.
        renderHook(() => useLoadMissingSplitOriginal({selectedTransaction: child, originalTransaction: undefined, areAllSplitsLoaded: false, searchResultsData}));
        await waitForBatchedUpdates();

        // Then the thread is opened for the original and the expense report for its siblings, neither marked read.
        expect(openReport).toHaveBeenCalledTimes(2);
        expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: THREAD_REPORT_ID, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true}));
        expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true}));
    });

    it('only opens the expense report when the original is known but its siblings are not all loaded', async () => {
        // Given the original is already known, while only some of the children are.
        // When a lone split child is selected.
        renderHook(() => useLoadMissingSplitOriginal({selectedTransaction: child, originalTransaction: original, areAllSplitsLoaded: false, searchResultsData}));
        await waitForBatchedUpdates();

        // Then only the expense report is opened, to bring in the siblings.
        expect(openReport).toHaveBeenCalledTimes(1);
        expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });

    it('requests each report once however often the selection re-renders', async () => {
        // Given a lone split child whose original is still loading.
        const {rerender} = renderHook(() => useLoadMissingSplitOriginal({selectedTransaction: child, originalTransaction: undefined, areAllSplitsLoaded: false, searchResultsData}));
        await waitForBatchedUpdates();

        // When the hook renders again with the same selection.
        rerender({});
        await waitForBatchedUpdates();

        // Then no further request is sent.
        expect(openReport).toHaveBeenCalledTimes(2);
    });

    it.each([
        ['the whole split is already loaded', {selectedTransaction: child, originalTransaction: original, areAllSplitsLoaded: true}],
        ['several expenses are selected', {selectedTransaction: undefined, originalTransaction: undefined, areAllSplitsLoaded: false}],
        ['the expense is not a split child', {selectedTransaction: {...child, comment: {}}, originalTransaction: undefined, areAllSplitsLoaded: true}],
    ])('does not open anything when %s', async (_name, params) => {
        // Given a selection that needs no extra data.
        // When the hook runs.
        renderHook(() => useLoadMissingSplitOriginal({...params, searchResultsData}));
        await waitForBatchedUpdates();

        // Then nothing is requested.
        expect(openReport).not.toHaveBeenCalled();
    });

    it('does not open anything while offline', async () => {
        // Given the device is offline, where the request could not succeed.
        mockIsOffline = true;

        // When a lone split child without its original is selected.
        renderHook(() => useLoadMissingSplitOriginal({selectedTransaction: child, originalTransaction: undefined, areAllSplitsLoaded: false, searchResultsData}));
        await waitForBatchedUpdates();

        // Then no request is queued.
        expect(openReport).not.toHaveBeenCalled();
    });

    it('only opens the expense report when the child has no transaction thread to open', async () => {
        // Given the child's IOU action carries no thread.
        // When it is selected.
        renderHook(() =>
            useLoadMissingSplitOriginal({selectedTransaction: child, originalTransaction: undefined, areAllSplitsLoaded: false, searchResultsData: createMock<SearchResults['data']>({})}),
        );
        await waitForBatchedUpdates();

        // Then there is no thread to open, so only the expense report is.
        expect(openReport).toHaveBeenCalledTimes(1);
        expect(openReport).toHaveBeenCalledWith(expect.objectContaining({reportID: REPORT_ID}));
    });
});
