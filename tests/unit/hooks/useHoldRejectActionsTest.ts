import {renderHook} from '@testing-library/react-native';

import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import useHoldRejectActions from '@hooks/useHoldRejectActions';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {isDM, isExpenseReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_REPORT_ID = '1';
const TEST_ACCOUNT_ID = 12345;
const TEST_EMAIL = 'test@expensify.com';

const mockNavigate = jest.fn();
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (...args: unknown[]) => {
            mockNavigate(...args);
        },
    },
}));

const mockShowDelegateNoAccessModal = jest.fn();
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: jest.fn(() => ({isDelegateAccessRestricted: false})),
    useDelegateNoAccessActions: jest.fn(() => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal})),
}));

jest.mock('@components/MoneyReportTransactionThreadContext', () => ({
    __esModule: true,
    useMoneyReportTransactionThread: jest.fn(() => ({iouTransactionID: undefined, requestParentReportAction: undefined})),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: TEST_ACCOUNT_ID, login: TEST_EMAIL, email: TEST_EMAIL})),
}));

jest.mock('@hooks/useGetIOUReportFromReportAction', () => ({
    __esModule: true,
    default: jest.fn(() => ({iouReport: undefined, chatReport: undefined, isChatIOUReportArchived: false})),
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: jest.fn(() => ({isOffline: false})),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: jest.fn(() => ({translate: jest.fn((key: string) => key)})),
}));

jest.mock('@hooks/useLazyAsset', () => ({
    __esModule: true,
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({Stopwatch: 'Stopwatch', ThumbsDown: 'ThumbsDown'})),
}));

jest.mock('@libs/ReportUtils', () => ({
    __esModule: true,
    isCurrentUserSubmitter: jest.fn(() => false),
    isDM: jest.fn(() => false),
    isExpenseReport: jest.fn(),
}));

jest.mock('@libs/actions/IOU/Hold', () => ({
    __esModule: true,
    changeMoneyRequestHoldStatus: jest.fn(),
}));

function getMockUseDelegateNoAccessState() {
    if (!jest.isMockFunction(useDelegateNoAccessState)) {
        throw new Error('useDelegateNoAccessState must be mocked');
    }
    return useDelegateNoAccessState;
}

function getMockUseDelegateNoAccessActions() {
    if (!jest.isMockFunction(useDelegateNoAccessActions)) {
        throw new Error('useDelegateNoAccessActions must be mocked');
    }
    return useDelegateNoAccessActions;
}

const mockReport: Report = {
    reportID: TEST_REPORT_ID,
    chatReportID: '2',
    policyID: '3',
    type: CONST.REPORT.TYPE.EXPENSE,
} as Report;

function renderRejectActions() {
    const onHoldEducationalOpen = jest.fn();
    const onRejectModalOpen = jest.fn();
    const {result} = renderHook(() =>
        useHoldRejectActions({
            reportID: TEST_REPORT_ID,
            onHoldEducationalOpen,
            onRejectModalOpen,
        }),
    );
    return {result, onHoldEducationalOpen, onRejectModalOpen};
}

describe('useHoldRejectActions - report-level reject', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        jest.mocked(isExpenseReport).mockReturnValue(true);
        getMockUseDelegateNoAccessState().mockReturnValue({isDelegateAccessRestricted: false});
        getMockUseDelegateNoAccessActions().mockReturnValue({showDelegateNoAccessModal: mockShowDelegateNoAccessModal});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`, mockReport);
    });

    it('opens the educational modal when the reject explanation has not been dismissed', async () => {
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        const {result, onRejectModalOpen} = renderRejectActions();
        result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();

        expect(onRejectModalOpen).toHaveBeenCalledWith(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT_REPORT);
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('navigates straight to the reject page when the reject explanation has been dismissed', async () => {
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, true);
        await waitForBatchedUpdates();

        const {result, onRejectModalOpen} = renderRejectActions();
        result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();

        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REJECT_EXPENSE_REPORT.getRoute(TEST_REPORT_ID));
        expect(onRejectModalOpen).not.toHaveBeenCalled();
    });

    it('navigates straight to the reject page for a bill even when the reject explanation has not been dismissed', async () => {
        // Given a bill and a user who has not dismissed the hold or reject explanation
        jest.mocked(isExpenseReport).mockReturnValue(false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`, {type: CONST.REPORT.TYPE.BILL});
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        // When the user selects Reject on the bill
        const {result, onRejectModalOpen} = renderRejectActions();
        result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();

        // Then the explanation is skipped, because it is about holding expenses and bills don't support hold
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REJECT_EXPENSE_REPORT.getRoute(TEST_REPORT_ID));
        expect(onRejectModalOpen).not.toHaveBeenCalled();
    });

    it('shows the delegate no-access modal and does nothing else when delegate access is restricted', async () => {
        getMockUseDelegateNoAccessState().mockReturnValue({isDelegateAccessRestricted: true});
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        const {result, onRejectModalOpen} = renderRejectActions();
        result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();

        expect(mockShowDelegateNoAccessModal).toHaveBeenCalled();
        expect(onRejectModalOpen).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('opens the hold educational modal for DM expenses instead of bypassing it', async () => {
        jest.mocked(isDM).mockReturnValue(true);
        jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
            isSingleExpenseTableView: false,
            iouTransactionID: undefined,
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- minimal stub so HOLD onSelected can run
            requestParentReportAction: {reportActionID: 'parent-action-1', actionName: CONST.REPORT.ACTIONS.TYPE.IOU} as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>,
            transactionThreadReportID: undefined,
            transactionThreadReport: undefined,
            reportActions: [],
        });
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        const {result, onHoldEducationalOpen, onRejectModalOpen} = renderRejectActions();
        result.current[CONST.REPORT.SECONDARY_ACTIONS.HOLD].onSelected?.();

        expect(onHoldEducationalOpen).toHaveBeenCalled();
        expect(onRejectModalOpen).not.toHaveBeenCalled();
        expect(changeMoneyRequestHoldStatus).not.toHaveBeenCalled();
    });
});
