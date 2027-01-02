import {fireEvent, render, screen} from '@testing-library/react-native';

import BulkActionStatusManager from '@components/BulkActionStatusManager';

import Navigation from '@libs/Navigation/Navigation';

import {buildBulkActionOnyxData, clearBulkAction, sendBulkActionSummaryFromConcierge, wasBulkActionInitiatedLocally} from '@userActions/BulkAction';
import type * as BulkActionActions from '@userActions/BulkAction';
import type * as Modal from '@userActions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@userActions/BulkAction', () => ({
    ...jest.requireActual<typeof BulkActionActions>('@userActions/BulkAction'),
    sendBulkActionSummaryFromConcierge: jest.fn(),
    clearBulkAction: jest.fn(),
    wasBulkActionInitiatedLocally: jest.fn(() => false),
}));
jest.mock('@userActions/Modal', () => {
    const actualModal = jest.requireActual<typeof Modal>('@userActions/Modal');
    return {
        ...actualModal,
        // Like the real close(), this runs the open modal's onClose before the callback.
        close: jest.fn((cb?: () => void) => {
            actualModal.closeTop();
            cb?.();
        }),
    };
});
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isTopmostRouteModalScreen: jest.fn(() => false),
    getActiveRouteWithoutParams: jest.fn(() => ''),
}));
jest.mock('@hooks/useOpenConciergeAnywhere', () => ({
    __esModule: true,
    default: () => ({
        openConciergeAnywhere: jest.fn(),
        isInSidePanel: false,
    }),
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: (key: string) => key,
    }),
}));

const mockClearBulkAction = jest.mocked(clearBulkAction);
const mockSendFromConcierge = jest.mocked(sendBulkActionSummaryFromConcierge);
const mockNavigate = jest.mocked(Navigation.navigate);

const BULK_ACTION_ID = 'test-bulk-action-123';
const BULK_ACTION_KEY = `${ONYXKEYS.COLLECTION.BULK_ACTION}${BULK_ACTION_ID}` as const;

describe('BulkActionStatusManager', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(wasBulkActionInitiatedLocally).mockImplementation(() => false);
        await Onyx.clear();
    });

    it.each([
        {result: 'is done', finishedBulkAction: {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE, total: 2}},
        {result: 'failed to start', finishedBulkAction: {state: CONST.BULK_ACTION.STATE.FAILED, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE}},
        {result: 'was messaged by Concierge', finishedBulkAction: null},
    ])('keeps the reports loading until the bulk action $result', async ({finishedBulkAction}) => {
        // Given a bulk approval of two reports started in this tab
        const {bulkActionID, onyxData} = buildBulkActionOnyxData(CONST.SEARCH.BULK_ACTION_TYPES.APPROVE, undefined, ['1', '2']);
        render(<BulkActionStatusManager />);
        await Onyx.update(onyxData.optimisticData);
        await waitForBatchedUpdatesWithAct();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1`)).toEqual({isActionLoading: true});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}2`)).toEqual({isActionLoading: true});

        // When it finishes
        await Onyx.set(`${ONYXKEYS.COLLECTION.BULK_ACTION}${bulkActionID}`, finishedBulkAction);
        await waitForBatchedUpdatesWithAct();

        // Then the user can run another action on them
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1`)).toEqual({isActionLoading: false});
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}2`)).toEqual({isActionLoading: false});
    });

    it('shows the running approval with the option to have Concierge message the result', async () => {
        // Given a bulk approval that is still running
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE});

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user asks Concierge to message them
        expect(screen.getByText('bulkAction.approvingTitle')).toBeTruthy();
        fireEvent.press(screen.getByText('bulkAction.sendFromConcierge'));

        // Then Concierge is asked for the summary and the record stays, because the backend still has to finish it
        expect(mockSendFromConcierge).toHaveBeenCalledWith(BULK_ACTION_ID, expect.objectContaining({state: CONST.BULK_ACTION.STATE.RUNNING}));
        expect(mockClearBulkAction).not.toHaveBeenCalled();
    });

    it('keeps the result Concierge messaged open until it is dismissed', async () => {
        // Given a running bulk approval the user handed to Concierge while the modal was open
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE});
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(BULK_ACTION_KEY, {shouldSendFromConcierge: true});
        await waitForBatchedUpdatesWithAct();

        // When it finishes, and the record is deleted once Concierge sends the summary
        await Onyx.merge(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, total: 2, failedReportIDs: []});
        await waitForBatchedUpdatesWithAct();
        await Onyx.set(BULK_ACTION_KEY, null);
        await waitForBatchedUpdatesWithAct();

        // Then the result stays until the user closes it
        expect(screen.getByText('bulkAction.approvedTitle')).toBeTruthy();
        fireEvent.press(screen.getByText('common.close'));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('bulkAction.approvedTitle')).toBeNull();
    });

    it('closes a result that was cleared somewhere else', async () => {
        // Given a finished bulk submit on screen
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT, total: 3, failedReportIDs: []});
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('bulkAction.submittedTitle')).toBeTruthy();

        // When it's closed in another tab, which clears the record
        await Onyx.set(BULK_ACTION_KEY, null);
        await waitForBatchedUpdatesWithAct();

        // Then it closes here too
        expect(screen.queryByText('bulkAction.submittedTitle')).toBeNull();
    });

    it('opens over a report in the RHP, and waits for a menu on top of it to close', async () => {
        // Given a report open in the RHP, with the menu that starts the bulk action open on top of it
        await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: true, isModalComponentVisible: true, isPopover: true});
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE});
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('bulkAction.approvingTitle')).toBeNull();

        // When the menu closes and the report stays open
        await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {isModalComponentVisible: false});
        await waitForBatchedUpdatesWithAct();

        // Then the modal shows, because the user is still on the report they ran it from
        expect(screen.getByText('bulkAction.approvingTitle')).toBeTruthy();
    });

    it('opens the next bulk action after a failed Concierge request and a clear somewhere else', async () => {
        // Given a running bulk approval handed to Concierge, where the request failed and rolled the flag back
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE});
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(BULK_ACTION_KEY, {shouldSendFromConcierge: true});
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(BULK_ACTION_KEY, {shouldSendFromConcierge: null});
        await waitForBatchedUpdatesWithAct();

        // When it finishes and is closed in another tab, and then a new bulk hold starts here
        await Onyx.merge(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, total: 2, failedReportIDs: []});
        await waitForBatchedUpdatesWithAct();
        await Onyx.set(BULK_ACTION_KEY, null);
        await waitForBatchedUpdatesWithAct();
        const nextBulkActionID = 'test-bulk-action-456';
        jest.mocked(wasBulkActionInitiatedLocally).mockImplementation((bulkActionID) => bulkActionID === nextBulkActionID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.BULK_ACTION}${nextBulkActionID}`, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.HOLD});
        await waitForBatchedUpdatesWithAct();

        // Then the new bulk hold shows, since the cleared approval no longer holds the modal open
        expect(screen.getByText('bulkAction.holdingTitle')).toBeTruthy();
    });

    it('does not show a bulk action Concierge will message about', async () => {
        // Given a running bulk action the user already handed to Concierge
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.PAY, shouldSendFromConcierge: true});

        // When the app loads
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // Then no modal is shown, because Concierge sends the result
        expect(screen.queryByText('bulkAction.payingTitle')).toBeNull();
        expect(screen.queryByText('bulkAction.conciergeTitle')).toBeNull();
    });

    it('opens the reports that could not be approved in Search', async () => {
        // Given a finished bulk approval where two reports could not be approved
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.SEARCH.BULK_ACTION_TYPES.APPROVE, total: 5, failedReportIDs: ['111', '222']});

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user opens those reports
        expect(screen.getByText('bulkAction.approvedTitle')).toBeTruthy();
        expect(screen.getByText('bulkAction.notApprovedBody')).toBeTruthy();
        fireEvent.press(screen.getByText('bulkAction.viewFailedReports'));

        // Then Search opens on exactly those reports and the record is cleared
        expect(mockNavigate).toHaveBeenCalledWith(expect.stringMatching(/reportID%3A111%2C222/));
        expect(mockClearBulkAction).toHaveBeenCalledTimes(1);
        expect(mockClearBulkAction).toHaveBeenCalledWith(BULK_ACTION_ID, expect.objectContaining({state: CONST.BULK_ACTION.STATE.DONE}));
    });

    it('opens the unreported expenses that could not be deleted in Search', async () => {
        // Given a bulk delete of unreported expenses that failed, which is grouped under the self DM
        await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, 'selfDM');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}selfDM`, {reportID: 'selfDM'});
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.BULK_ACTION.DELETE_EXPENSES, total: 1, failedReportIDs: ['selfDM']});
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user goes to see them
        expect(screen.queryByText('bulkAction.viewFailedReports')).toBeNull();
        fireEvent.press(screen.getByText('bulkAction.viewUnreportedExpenses'));

        // Then Search opens on unreported expenses, since the self DM isn't a report Search can show
        const [route] = mockNavigate.mock.calls.at(0) ?? [];
        expect(decodeURIComponent(String(route))).toContain('type:expense ');
        expect(decodeURIComponent(String(route))).toContain('status:unreported');
        expect(String(route)).not.toContain('selfDM');
    });

    it('opens failed reports and unreported expenses separately', async () => {
        // Given a bulk delete that failed on a report and on unreported expenses
        await Onyx.merge(ONYXKEYS.SELF_DM_REPORT_ID, 'selfDM');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}selfDM`, {reportID: 'selfDM'});
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.BULK_ACTION.DELETE_EXPENSES, total: 2, failedReportIDs: ['111', 'selfDM']});
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user goes to see the reports
        expect(screen.getByText('bulkAction.viewUnreportedExpenses')).toBeTruthy();
        fireEvent.press(screen.getByText('bulkAction.viewFailedReports'));

        // Then Search opens on the report only
        const [route] = mockNavigate.mock.calls.at(0) ?? [];
        expect(decodeURIComponent(String(route))).toContain('111');
        expect(String(route)).not.toContain('selfDM');
    });

    it('clears a finished bulk submit when it is closed', async () => {
        // Given a finished bulk submit where every report was submitted
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.SEARCH.BULK_ACTION_TYPES.SUBMIT, total: 3, failedReportIDs: []});

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user closes the modal
        expect(screen.getByText('bulkAction.submittedTitle')).toBeTruthy();
        expect(screen.queryByText('bulkAction.viewFailedReports')).toBeNull();
        fireEvent.press(screen.getByText('common.close'));

        // Then the record is cleared so the modal doesn't come back
        expect(mockClearBulkAction).toHaveBeenCalledWith(BULK_ACTION_ID, expect.objectContaining({state: CONST.BULK_ACTION.STATE.DONE}));
    });

    it('shows a bulk hold while it runs and once it is done', async () => {
        // Given a bulk hold that is still running
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.HOLD});

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('bulkAction.holdingTitle')).toBeTruthy();

        // When the backend finishes it
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.SEARCH.BULK_ACTION_TYPES.HOLD, total: 2, failedReportIDs: []});
        await waitForBatchedUpdatesWithAct();

        // Then the modal shows the hold result
        expect(screen.getByText('bulkAction.heldTitle')).toBeTruthy();
    });

    it('waits for the menu that started the bulk action to close before showing it', async () => {
        // Given a bulk pay that just started while the Pay menu is still closing
        await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: true, isModalComponentVisible: true, isPopover: true});
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.PAY});

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // Then nothing opens yet, since iOS can't open a modal on top of one that is closing
        expect(screen.queryByText('bulkAction.payingTitle')).toBeNull();

        // When the menu has closed
        await Onyx.set(ONYXKEYS.RAM_ONLY_MODAL, {isVisible: false});
        await waitForBatchedUpdatesWithAct();

        // Then the bulk pay shows
        expect(screen.getByText('bulkAction.payingTitle')).toBeTruthy();
    });

    it('says so when no report matched', async () => {
        // Given a bulk pay that found no report to mark as paid
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.DONE, action: CONST.SEARCH.BULK_ACTION_TYPES.PAY, total: 0});

        // When the app loads
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // Then the modal says nothing matched instead of "0 of 0"
        expect(screen.getByText('bulkAction.noReportsTitle')).toBeTruthy();
        expect(screen.queryByText('bulkAction.paidTitle')).toBeNull();
    });

    it('says the reports are being paid while a bank payment runs', async () => {
        // Given a bulk payment through a bank account that is still running
        await Onyx.set(BULK_ACTION_KEY, {state: CONST.BULK_ACTION.STATE.RUNNING, action: CONST.SEARCH.BULK_ACTION_TYPES.PAY, paymentType: CONST.IOU.PAYMENT_TYPE.VBBA});

        // When the app loads
        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // Then it reads as paying, since the reports are paid rather than marked as paid
        expect(screen.getByText('bulkAction.payingWithBankTitle')).toBeTruthy();
        expect(screen.queryByText('bulkAction.payingTitle')).toBeNull();
    });

    it('explains the reports a bank payment skipped and opens them in Search', async () => {
        // Given a finished bank payment that skipped two reports with nothing owed
        await Onyx.set(BULK_ACTION_KEY, {
            state: CONST.BULK_ACTION.STATE.DONE,
            action: CONST.SEARCH.BULK_ACTION_TYPES.PAY,
            paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            total: 5,
            failedReportIDs: [],
            skippedReportIDs: {[CONST.BULK_ACTION.SKIP_REASON.NOTHING_TO_PAY]: ['333', '444']},
        });

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user opens the reports that weren't paid
        expect(screen.getByText('bulkAction.paidWithBankTitle')).toBeTruthy();
        expect(screen.getByText('bulkAction.skippedBankPayBody')).toBeTruthy();
        expect(screen.queryByText('bulkAction.notPaidBody')).toBeNull();
        fireEvent.press(screen.getByText('bulkAction.viewFailedReports'));

        // Then Search opens on the skipped reports, so the user can mark them as paid manually
        expect(mockNavigate).toHaveBeenCalledWith(expect.stringMatching(/reportID%3A333%2C444/));
        expect(mockClearBulkAction).toHaveBeenCalledTimes(1);
    });

    it('opens both the failed and the skipped reports of a bank payment', async () => {
        // Given a finished bank payment where one report failed and another was skipped
        await Onyx.set(BULK_ACTION_KEY, {
            state: CONST.BULK_ACTION.STATE.DONE,
            action: CONST.SEARCH.BULK_ACTION_TYPES.PAY,
            paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            total: 4,
            failedReportIDs: ['111'],
            skippedReportIDs: {[CONST.BULK_ACTION.SKIP_REASON.NOTHING_TO_PAY]: ['333']},
        });

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user opens the reports that weren't paid
        expect(screen.getByText('bulkAction.notPaidBody')).toBeTruthy();
        expect(screen.getByText('bulkAction.skippedBankPayBody')).toBeTruthy();
        fireEvent.press(screen.getByText('bulkAction.viewFailedReports'));

        // Then Search opens on both, since neither was paid and each needs the user's attention
        expect(mockNavigate).toHaveBeenCalledWith(expect.stringMatching(/reportID%3A111%2C333/));
    });

    it('explains each reason a bank payment skipped reports for', async () => {
        // Given a finished bank payment that skipped reports needing global reimbursements, a Wise quote, and a reason this App version doesn't know
        await Onyx.set(BULK_ACTION_KEY, {
            state: CONST.BULK_ACTION.STATE.DONE,
            action: CONST.SEARCH.BULK_ACTION_TYPES.PAY,
            paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
            total: 6,
            failedReportIDs: [],
            skippedReportIDs: {
                [CONST.BULK_ACTION.SKIP_REASON.NEEDS_GLOBAL_REIMBURSEMENTS]: ['111'],
                [CONST.BULK_ACTION.SKIP_REASON.DEPOSIT_ACCOUNT_NEEDS_GLOBAL_REIMBURSEMENTS]: ['222'],
                [CONST.BULK_ACTION.SKIP_REASON.NEEDS_QUOTE]: ['333', '444'],
                // @ts-expect-error The backend can add a skip reason before the App knows it
                someFutureReason: ['555'],
            },
        });

        render(<BulkActionStatusManager />);
        await waitForBatchedUpdatesWithAct();

        // When the user opens the reports that weren't paid
        expect(screen.getByText('bulkAction.skippedNeedsGlobalReimbursementsBody')).toBeTruthy();
        expect(screen.getByText('bulkAction.skippedDepositAccountNeedsGlobalReimbursementsBody')).toBeTruthy();
        expect(screen.getByText('bulkAction.skippedNeedsQuoteBody')).toBeTruthy();
        expect(screen.getByText('bulkAction.notPaidBody')).toBeTruthy();
        expect(screen.queryByText('bulkAction.skippedBankPayBody')).toBeNull();
        fireEvent.press(screen.getByText('bulkAction.viewFailedReports'));

        // Then each reason gets its own explanation, the unknown one still reads as not paid, and Search opens on every unpaid report
        expect(mockNavigate).toHaveBeenCalledWith(expect.stringMatching(/reportID%3A111%2C222%2C333%2C444%2C555/));
    });
});
