import {act, render} from '@testing-library/react-native';

import ExpenseAddedGrowl from '@components/ExpenseAddedGrowl';
import type GrowlNotificationContent from '@components/GrowlNotification/GrowlNotificationContent';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {onModalDidClose, setCloseModal} from '@libs/actions/Modal';
import {createTransactionThreadReport, setOptimisticTransactionThread} from '@libs/actions/Report';
import DateUtils from '@libs/DateUtils';
import {getMicroSecondOnyxErrorWithMessage, getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import navigateToCreatedExpense from '@libs/Navigation/helpers/navigateToCreatedExpense';
import {getOriginalMessage} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {ComponentProps} from 'react';

import Onyx from 'react-native-onyx';

import {actionR14932} from '../../__mocks__/reportData/actions';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type GrowlContentProps = ComponentProps<typeof GrowlNotificationContent>;

const mockGetTopmostReportId = jest.fn<string | undefined, []>();
const mockGetFocusedReportId = jest.fn<string | undefined, []>();

const mockGrowlContent = jest.fn<void, [GrowlContentProps]>();
jest.mock('@components/GrowlNotification/GrowlNotificationContent', () => (props: GrowlContentProps) => {
    mockGrowlContent(props);
    return null;
});

jest.mock('@libs/Navigation/Navigation', () => ({
    getTopmostReportId: () => mockGetTopmostReportId(),
    getFocusedReportId: () => mockGetFocusedReportId(),
    getActiveRoute: () => '',
}));
jest.mock('@libs/Navigation/helpers/navigateToCreatedExpense', () => jest.fn());
jest.mock('@libs/actions/Report', () => ({
    createTransactionThreadReport: jest.fn(),
    setOptimisticTransactionThread: jest.fn(),
}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'me@example.com'}));

const mockCreateTransactionThreadReport = jest.mocked(createTransactionThreadReport);
const mockSetOptimisticTransactionThread = jest.mocked(setOptimisticTransactionThread);
const mockNavigateToCreatedExpense = jest.mocked(navigateToCreatedExpense);

const EXPENSE = CONST.SEARCH.DATA_TYPES.EXPENSE;
const INVOICE = CONST.SEARCH.DATA_TYPES.INVOICE;

function flush(mutate: () => unknown) {
    return act(async () => {
        await mutate();
        await waitForBatchedUpdates();
    });
}

function seedExpense(transactionID: string, reportID: string, dataType: SearchDataTypes = EXPENSE) {
    return flush(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {transactionID, reportID});
        await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, {[transactionID]: dataType});
    });
}

function seedPendingExpense(transactionID: string, reportID: string, dataType: SearchDataTypes = EXPENSE) {
    return flush(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {transactionID, reportID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
        await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, {[transactionID]: dataType});
    });
}

function lastGrowlProps() {
    return mockGrowlContent.mock.calls.at(-1)?.[0];
}

describe('ExpenseAddedGrowl', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockCreateTransactionThreadReport.mockReset();
        mockGetTopmostReportId.mockReturnValue(undefined);
        mockGetFocusedReportId.mockReturnValue(undefined);
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('shows the "Expense added" growl for a pending transaction when the user is not viewing its report', async () => {
        // Given the growl is mounted and the user is not viewing any report
        render(<ExpenseAddedGrowl />);

        // When an expense is created
        await seedExpense('1', 'report-1');

        // Then the "Expense added" success growl shows
        expect(mockGrowlContent).toHaveBeenCalled();
        expect(lastGrowlProps()?.bodyText).toBe('iou.expenseAdded');
        expect(lastGrowlProps()?.type).toBe(CONST.GROWL.SUCCESS);
        expect(lastGrowlProps()?.action?.label).toBe('common.view');
    });

    it('uses the invoice copy for an invoice', async () => {
        // Given the growl is mounted and the user is not viewing any report
        render(<ExpenseAddedGrowl />);

        // When an invoice is created
        await seedExpense('1', 'report-1', INVOICE);

        // Then the invoice copy is used instead of the expense one
        expect(lastGrowlProps()?.bodyText).toBe('iou.invoiceSent');
    });

    it('waits for the server to accept the create before showing the "Expense added" growl', async () => {
        // Given the growl is mounted while online
        render(<ExpenseAddedGrowl />);

        // When an expense is created and its create request hasn't been answered yet
        await seedPendingExpense('1', 'report-1');

        // Then no growl shows yet, because the server could still reject the expense
        expect(mockGrowlContent).not.toHaveBeenCalled();

        // When the server accepts the create and its success data clears the pending action
        await flush(() => Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {pendingAction: null}));

        // Then the "Expense added" growl shows, and only as a success
        expect(lastGrowlProps()?.type).toBe(CONST.GROWL.SUCCESS);
        expect(lastGrowlProps()?.bodyText).toBe('iou.expenseAdded');
        expect(mockGrowlContent.mock.calls.every(([props]) => props.type === CONST.GROWL.SUCCESS)).toBe(true);
    });

    it.each([
        [EXPENSE, 'iou.error.genericCreateFailureMessage'],
        [INVOICE, 'iou.error.genericCreateInvoiceFailureMessage'],
    ] as const)('shows only an error growl for a %s when the server rejects the create', async (dataType, failureMessage) => {
        // Given an expense was created while online and its create request hasn't been answered yet
        render(<ExpenseAddedGrowl />);
        await seedPendingExpense('1', 'report-1', dataType);

        // When the server rejects the create and its failure data adds errors to the transaction
        await flush(() => Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {errors: getMicroSecondOnyxErrorWithTranslationKey(failureMessage)}));

        // Then the only growl is the error, because Search drops the rejected expense and nothing else on Spend says it failed
        expect(mockGrowlContent).toHaveBeenCalled();
        expect(mockGrowlContent.mock.calls.every(([props]) => props.type === CONST.GROWL.ERROR)).toBe(true);
        expect(lastGrowlProps()?.bodyText).toBe(failureMessage);

        // And View still opens the expense, where the user can read and dismiss the error
        expect(lastGrowlProps()?.action?.label).toBe('common.view');
    });

    it('shows the latest error the expense carries, so a server rejection gives its reason', async () => {
        // Given an expense was created while online and its create request hasn't been answered yet
        render(<ExpenseAddedGrowl />);
        await seedPendingExpense('1', 'report-1');

        // When the client's failure data and the server's newer rejection both add an error to the transaction
        await flush(() =>
            Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {
                errors: {
                    ...getMicroSecondOnyxErrorWithMessage('Unexpected error submitting this expense.', 1),
                    ...getMicroSecondOnyxErrorWithMessage('The selected rate has been deleted', 2),
                },
            }),
        );

        // Then the error growl says why the server rejected it, the same error the expense shows when "View" opens it
        expect(lastGrowlProps()?.type).toBe(CONST.GROWL.ERROR);
        expect(lastGrowlProps()?.bodyText).toBe('The selected rate has been deleted');
    });

    it('shows the split failure when a failed split moves the growl to the original expense', async () => {
        // Given the growl is mounted while online
        render(<ExpenseAddedGrowl />);

        // When a split is rejected, which removes the new split and points the growl at the restored original expense
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}original`, {
                transactionID: 'original',
                reportID: 'report-1',
                errors: getMicroSecondOnyxErrorWithMessage('Unexpected error splitting this expense. Please try again later.'),
            });
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, {original: EXPENSE});
        });

        // Then the growl says the split failed, and View opens the original expense that still exists
        expect(lastGrowlProps()?.type).toBe(CONST.GROWL.ERROR);
        expect(lastGrowlProps()?.bodyText).toBe('Unexpected error splitting this expense. Please try again later.');
        expect(lastGrowlProps()?.action?.label).toBe('common.view');
    });

    it('falls back to the generic failure message when the expense only has a receipt error', async () => {
        // Given an expense was created while online and its create request hasn't been answered yet
        render(<ExpenseAddedGrowl />);
        await seedPendingExpense('1', 'report-1');

        // When the failure leaves only a receipt error, which is an object rather than text
        await flush(() =>
            Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {
                errors: {[DateUtils.getMicroseconds()]: {error: CONST.IOU.RECEIPT_ERROR, source: 'receipt.jpg', filename: 'receipt.jpg'}},
            }),
        );

        // Then the error growl still has readable text
        expect(lastGrowlProps()?.type).toBe(CONST.GROWL.ERROR);
        expect(lastGrowlProps()?.bodyText).toBe('iou.error.genericCreateFailureMessage');
    });

    it('shows the "Expense added" growl right away when the expense is created offline', async () => {
        // Given the user is offline
        await flush(() => Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true}));
        render(<ExpenseAddedGrowl />);

        // When an expense is created and its create request waits in the offline queue
        await seedPendingExpense('1', 'report-1');

        // Then the success growl shows without waiting, because no answer comes until the queue syncs
        expect(lastGrowlProps()?.type).toBe(CONST.GROWL.SUCCESS);
        expect(lastGrowlProps()?.bodyText).toBe('iou.expenseAdded');
    });

    it("suppresses the growl when the user opens the expense's report before the server answers", async () => {
        // Given an expense was created while online and its create request hasn't been answered yet
        render(<ExpenseAddedGrowl />);
        await seedPendingExpense('1', 'report-1');

        // When the user opens the expense's report and then the server accepts the create
        mockGetFocusedReportId.mockReturnValue('report-1');
        await flush(() => Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {pendingAction: null}));

        // Then no growl shows, because the report the user is viewing already shows the new expense
        expect(mockGrowlContent).not.toHaveBeenCalled();
    });

    it("suppresses the growl when the user is already viewing the expense's report", async () => {
        // Given the user is already viewing report-1
        mockGetFocusedReportId.mockReturnValue('report-1');
        render(<ExpenseAddedGrowl />);

        // When an expense is created in that same report
        await seedExpense('1', 'report-1');

        // Then no growl shows, because the report already highlights the new expense
        expect(mockGrowlContent).not.toHaveBeenCalled();
    });

    it("still shows the growl when the expense's report is only left open on an inactive tab", async () => {
        // Given report-1 sits in the Inbox stack the user isn't looking at, so only the central-pane read sees it
        mockGetTopmostReportId.mockReturnValue('report-1');
        mockGetFocusedReportId.mockReturnValue(undefined);
        render(<ExpenseAddedGrowl />);

        // When an expense is created in report-1 from another tab, e.g. splitting an expense in Spend
        await seedExpense('1', 'report-1');

        // Then the growl still shows, because nothing on screen highlights the new expense
        expect(mockGrowlContent).toHaveBeenCalled();
    });

    it('still shows for a tracked/unreported (self-DM) expense even when a report is open, since its reportID is UNREPORTED', async () => {
        // Given the user is viewing some report
        mockGetFocusedReportId.mockReturnValue('some-open-report');
        render(<ExpenseAddedGrowl />);

        // When a tracked expense is created, which has no report to be viewed in
        await seedExpense('1', CONST.REPORT.UNREPORTED_REPORT_ID);

        // Then the growl still shows
        expect(mockGrowlContent).toHaveBeenCalled();
    });

    it('shows a single growl for a batch of new expenses and clears the whole signal', async () => {
        // Given the growl is mounted
        render(<ExpenseAddedGrowl />);

        // When two expenses are created in the same batch
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {transactionID: '1', reportID: 'report-1'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}2`, {transactionID: '2', reportID: 'report-1'});
            const signal: Record<string, SearchDataTypes> = {};
            signal['1'] = EXPENSE;
            signal['2'] = EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });

        // Then exactly one growl shows for the batch
        expect(mockGrowlContent).toHaveBeenCalledTimes(1);

        // And the whole signal is consumed so it can't re-fire
        const remaining = await new Promise<Record<string, SearchDataTypes> | undefined>((resolve) => {
            const connection = Onyx.connect({
                key: ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS,
                callback: (value) => {
                    connection.unsubscribe();
                    resolve(value);
                },
            });
        });
        expect(remaining ?? {}).toEqual({});
    });

    it('shows the next queued expense after dismissal and ignores a stale dismissal', async () => {
        // Given one growl is active and another expense is queued
        render(<ExpenseAddedGrowl />);
        await seedExpense('1', 'report-1');
        const firstGrowl = lastGrowlProps();
        expect(firstGrowl).toBeDefined();

        await seedExpense('2', 'report-2');
        expect(lastGrowlProps()?.nonce).toBe(firstGrowl?.nonce);

        // When the active growl is dismissed
        await flush(() => firstGrowl?.onDismissed(firstGrowl.nonce));
        const secondGrowl = lastGrowlProps();

        // Then the queued expense is shown
        expect(secondGrowl?.nonce).toBeGreaterThan(firstGrowl?.nonce ?? 0);

        // When the old growl reports another, stale dismissal and a third expense is queued
        await flush(() => firstGrowl?.onDismissed(firstGrowl.nonce));
        await seedExpense('3', 'report-3');

        // Then the current growl remains active until its own dismissal
        expect(lastGrowlProps()?.nonce).toBe(secondGrowl?.nonce);
        await flush(() => secondGrowl?.onDismissed(secondGrowl.nonce));
        expect(lastGrowlProps()?.nonce).toBeGreaterThan(secondGrowl?.nonce ?? 0);
    });

    it('navigates to an existing transaction thread when View is pressed', async () => {
        // Given an expense already has a transaction thread
        render(<ExpenseAddedGrowl />);
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {
                transactionID: '1',
                reportID: 'report-1',
                transactionThreadReportID: 'thread-1',
            });
            const signal: Record<string, SearchDataTypes> = {};
            signal['1'] = EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });

        // When View is pressed
        lastGrowlProps()?.action?.onPress();

        // Then the existing thread is initialized and opened without creating a replacement
        expect(mockSetOptimisticTransactionThread).toHaveBeenCalledWith('thread-1', undefined, undefined, undefined);
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        expect(mockNavigateToCreatedExpense).toHaveBeenCalledWith({
            threadReportID: 'thread-1',
            transactionID: '1',
            iouReportID: undefined,
            reportTransactions: [],
            isOneTransactionIOUReport: false,
            isSingleExpenseTableView: false,
        });
    });

    it.each([
        [CONST.REPORT.TYPE.EXPENSE, 1],
        [CONST.REPORT.TYPE.EXPENSE, 5],
        [CONST.REPORT.TYPE.EXPENSE, undefined],
        [CONST.REPORT.TYPE.INVOICE, 1],
        [CONST.REPORT.TYPE.INVOICE, 5],
        [CONST.REPORT.TYPE.INVOICE, undefined],
    ] as const)('passes the report count confirmation for report type %s and count %s', async (type, transactionCount) => {
        // Given only the newly created expense is cached, independently of its parent's transaction count
        render(<ExpenseAddedGrowl />);
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report-1`, {reportID: 'report-1', type, transactionCount});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {transactionID: '1', reportID: 'report-1', transactionThreadReportID: 'thread-1'});
            const signal: Record<string, SearchDataTypes> = {};
            signal['1'] = type === CONST.REPORT.TYPE.INVOICE ? INVOICE : EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });

        // When the user presses View
        lastGrowlProps()?.action?.onPress();

        // Then navigation trusts the report's count rather than assuming that the cache is complete
        expect(mockNavigateToCreatedExpense).toHaveBeenCalledWith(expect.objectContaining({iouReportID: 'report-1', isOneTransactionIOUReport: transactionCount === 1}));
    });

    it.each([
        [CONST.REPORT.TYPE.EXPENSE, true],
        [CONST.REPORT.TYPE.INVOICE, false],
    ] as const)('tells navigation whether a %s report shows its only expense in the table view', async (type, isSingleExpenseTableView) => {
        // Given the user views single-expense reports in the table view, which invoices don't use. The betas are read
        // from the provider the app mounts the growl under.
        render(
            <OnyxListItemProvider>
                <ExpenseAddedGrowl />
            </OnyxListItemProvider>,
        );
        await flush(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.BETAS]: [CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW],
                [ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW]: CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}report-1`, {reportID: 'report-1', type, transactionCount: 1});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {transactionID: '1', reportID: 'report-1', transactionThreadReportID: 'thread-1'});
            const signal: Record<string, SearchDataTypes> = {};
            signal['1'] = type === CONST.REPORT.TYPE.INVOICE ? INVOICE : EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });

        // When the user presses View
        lastGrowlProps()?.action?.onPress();

        // Then navigation opens the report only when it shows the expense as a table row
        expect(mockNavigateToCreatedExpense).toHaveBeenCalledWith(expect.objectContaining({iouReportID: 'report-1', isSingleExpenseTableView}));
    });

    it('does nothing when View is pressed after the expense was deleted offline', async () => {
        // Given the expense was deleted offline while its growl was showing, so it is only pending delete
        render(<ExpenseAddedGrowl />);
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {
                transactionID: '1',
                reportID: 'report-1',
                transactionThreadReportID: 'thread-1',
            });
            const signal: Record<string, SearchDataTypes> = {};
            signal['1'] = EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
        });

        // When View is pressed
        lastGrowlProps()?.action?.onPress();

        // Then no thread is rebuilt or opened, since it would only show a loading skeleton
        expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        expect(mockNavigateToCreatedExpense).not.toHaveBeenCalled();
    });

    it('closes an open popover before opening the expense when View is pressed', async () => {
        // Given a popover menu is open while the growl shows above it
        const closePopover = jest.fn();
        const removeCloseListener = setCloseModal(closePopover);
        render(<ExpenseAddedGrowl />);
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}1`, {
                transactionID: '1',
                reportID: 'report-1',
                transactionThreadReportID: 'thread-1',
            });
            const signal: Record<string, SearchDataTypes> = {};
            signal['1'] = EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });

        // When View is pressed
        lastGrowlProps()?.action?.onPress();

        // Then the popover closes first, and the expense only opens once it has closed so it isn't left on top
        expect(closePopover).toHaveBeenCalled();
        expect(mockNavigateToCreatedExpense).not.toHaveBeenCalled();
        onModalDidClose();
        expect(mockNavigateToCreatedExpense).toHaveBeenCalledWith({
            threadReportID: 'thread-1',
            transactionID: '1',
            iouReportID: undefined,
            reportTransactions: [],
            isOneTransactionIOUReport: false,
            isSingleExpenseTableView: false,
        });
        removeCloseListener();
    });

    it('resolves an existing transaction thread from the IOU action when View is pressed', async () => {
        // Given the transaction thread is recorded on its IOU action
        const transactionID = getOriginalMessage(actionR14932)?.IOUTransactionID;
        if (!transactionID) {
            throw new Error('Expected the IOU action fixture to contain a transaction ID');
        }
        const reportID = actionR14932.reportID;
        render(<ExpenseAddedGrowl />);
        await flush(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {transactionID, reportID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[actionR14932.reportActionID]: actionR14932});
            const signal: Record<string, SearchDataTypes> = {};
            signal[transactionID] = EXPENSE;
            await Onyx.merge(ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS, signal);
        });

        // When View is pressed
        lastGrowlProps()?.action?.onPress();

        // Then the IOU action's thread is initialized and opened
        expect(mockSetOptimisticTransactionThread).toHaveBeenCalledWith(actionR14932.childReportID, undefined, actionR14932.reportActionID, undefined);
        expect(mockCreateTransactionThreadReport).not.toHaveBeenCalled();
        expect(mockNavigateToCreatedExpense).toHaveBeenCalledWith({
            threadReportID: actionR14932.childReportID,
            transactionID,
            iouReportID: undefined,
            reportTransactions: [],
            isOneTransactionIOUReport: false,
            isSingleExpenseTableView: false,
        });
    });

    it('creates and navigates to a transaction thread when View is pressed without an existing thread', async () => {
        // Given an expense does not have a transaction thread yet
        mockCreateTransactionThreadReport.mockReturnValue({reportID: 'created-thread'});
        render(<ExpenseAddedGrowl />);
        await seedExpense('1', 'report-1');

        // When View is pressed
        lastGrowlProps()?.action?.onPress();

        // Then a thread is created from the current expense data and opened
        expect(mockCreateTransactionThreadReport).toHaveBeenCalledWith(
            expect.objectContaining({
                currentUserLogin: 'me@example.com',
                currentUserAccountID: 1,
                transaction: expect.objectContaining({transactionID: '1', reportID: 'report-1'}),
            }),
        );
        expect(mockSetOptimisticTransactionThread).not.toHaveBeenCalled();
        expect(mockNavigateToCreatedExpense).toHaveBeenCalledWith({
            threadReportID: 'created-thread',
            transactionID: '1',
            iouReportID: undefined,
            reportTransactions: [],
            isOneTransactionIOUReport: false,
            isSingleExpenseTableView: false,
        });
    });

    it('does not show a growl when there is no pending signal', () => {
        // Given no expense was created
        // When the growl mounts
        render(<ExpenseAddedGrowl />);

        // Then the growl doesn't show
        expect(mockGrowlContent).not.toHaveBeenCalled();
    });
});
