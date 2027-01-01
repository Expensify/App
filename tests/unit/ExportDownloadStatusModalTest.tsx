import {fireEvent, render, screen} from '@testing-library/react-native';

import ExportDownloadStatusModal from '@components/ExportDownloadStatusModal';

import fileDownload from '@libs/fileDownload';
import Navigation from '@libs/Navigation/Navigation';
import {buildExpenseReportsSearchQuery} from '@libs/SearchExpenseReportUtils';

import {clearExportDownload, sendExportFileFromConcierge} from '@userActions/Export';
import * as Modal from '@userActions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/fileDownload');
jest.mock('@components/RenderHTML', () => {
    function MockRenderHTML({html}: {html: string}) {
        return html;
    }
    return MockRenderHTML;
});
jest.mock('@userActions/Export', () => ({
    sendExportFileFromConcierge: jest.fn(),
    clearExportDownload: jest.fn(),
}));
jest.mock('@userActions/Modal', () => ({
    ...jest.requireActual<typeof Modal>('@userActions/Modal'),
    // Run the after-close callback synchronously so the test can assert what "Go to Concierge" opens next.
    close: jest.fn((cb?: () => void) => cb?.()),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isTopmostRouteModalScreen: jest.fn(() => false),
    getActiveRouteWithoutParams: jest.fn(() => ''),
}));
const mockOpenConciergeAnywhere = jest.fn();
jest.mock('@hooks/useOpenConciergeAnywhere', () => ({
    __esModule: true,
    default: () => ({
        openConciergeAnywhere: mockOpenConciergeAnywhere,
        isInSidePanel: false,
    }),
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({
        translate: (key: string) => key,
    }),
}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 123, login: 'test@example.com'}),
}));
const mockIsClientTheLeader = jest.fn(() => true);
jest.mock('@libs/ActiveClientManager', () => ({
    init: jest.fn(),
    getLogTab: jest.fn(),
    isReady: jest.fn(() => Promise.resolve()),
    isClientTheLeader: () => mockIsClientTheLeader(),
}));

const mockFileDownload = jest.mocked(fileDownload);
const mockSendFromConcierge = jest.mocked(sendExportFileFromConcierge);
const mockClearExportDownload = jest.mocked(clearExportDownload);
const mockModalClose = jest.mocked(Modal.close);

const EXPORT_ID = 'test-export-123';
const CSV_FILE_NAME = 'export_2026-06-09_02-41-38_6a277d629c569.csv';
const PDF_FILE_NAME = 'test-report-file';
const ABA_FILE_NAME = 'ABA_Report_Bulk_2026-12-07.aba';

function renderModal(props: Partial<React.ComponentProps<typeof ExportDownloadStatusModal>> = {}) {
    return render(
        <ExportDownloadStatusModal
            exportID={EXPORT_ID}
            isVisible
            onClose={jest.fn()}
            {...props}
        />,
    );
}

describe('ExportDownloadStatusModal', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsClientTheLeader.mockReturnValue(true);
        await Onyx.clear();
    });

    it('renders preparing state with spinner and Send button', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing'});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.preparingTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.preparingBody')).toBeTruthy();
        expect(screen.getByText('exportDownload.sendFromConcierge')).toBeTruthy();
    });

    it('is non-dismissible during preparing state', async () => {
        const onClose = jest.fn();
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing'});

        renderModal({onClose});
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.preparingTitle')).toBeTruthy();
        expect(onClose).not.toHaveBeenCalled();
    });

    it('transitions to Concierge state on Send button press', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing'});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText('exportDownload.sendFromConcierge'));

        expect(mockSendFromConcierge).toHaveBeenCalledWith(EXPORT_ID, expect.objectContaining({state: 'preparing'}));
    });

    it('shows Concierge state when shouldSendFromConcierge is true', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing', shouldSendFromConcierge: true});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.conciergeTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.conciergeBody')).toBeTruthy();
        expect(screen.getByText('exportDownload.goToConcierge')).toBeTruthy();
        expect(screen.getByText('exportDownload.dismiss')).toBeTruthy();
    });

    it('shows ready state with a Download button when the export is ready and the Concierge flag is set', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME, shouldSendFromConcierge: true});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.downloadFile')).toBeTruthy();
        expect(screen.queryByText('exportDownload.conciergeTitle')).toBeNull();
        expect(screen.queryByText('exportDownload.goToConcierge')).toBeNull();
    });

    it('shows the ready screen with a Download button when a flagged preparing record becomes ready', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing', shouldSendFromConcierge: true});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.conciergeTitle')).toBeTruthy();

        await Onyx.merge(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.downloadFile')).toBeTruthy();
        expect(screen.queryByText('exportDownload.conciergeTitle')).toBeNull();
        expect(screen.queryByText('exportDownload.conciergeBody')).toBeNull();
        expect(screen.queryByText('exportDownload.goToConcierge')).toBeNull();
        expect(screen.queryByText('exportDownload.dismiss')).toBeNull();
    });

    it('shows Concierge state when the Concierge flag is set and no state is present', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {shouldSendFromConcierge: true});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.conciergeTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.goToConcierge')).toBeTruthy();
    });

    it('auto-downloads CSV on ready state transition with csvexport secureType', async () => {
        // Mount while preparing, then transition to ready so the modal auto-downloads only after it watched the transition.
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing'});
        renderModal();
        await waitForBatchedUpdatesWithAct();

        await Onyx.merge(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});
        await waitForBatchedUpdatesWithAct();

        const expectedURLPart = `secure?secureType=csvexport&filename=${encodeURIComponent(CSV_FILE_NAME)}&downloadName=${encodeURIComponent(CSV_FILE_NAME)}`;
        // shouldUnlink (arg 9) is left undefined so the platform default cleans up the temp file. appendTimestamp (arg 10) is false so the download time recorded by the OS is not duplicated in the name.
        expect(mockFileDownload).toHaveBeenCalledWith(
            expect.anything(),
            expect.stringContaining(expectedURLPart),
            CSV_FILE_NAME,
            expect.anything(),
            expect.anything(),
            undefined,
            undefined,
            undefined,
            undefined,
            false,
        );
    });

    it('auto-downloads PDF on ready state transition with pdfreport secureType', async () => {
        // Mount while preparing, then transition to ready so the modal auto-downloads only after it watched the transition.
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing'});
        renderModal();
        await waitForBatchedUpdatesWithAct();

        await Onyx.merge(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: PDF_FILE_NAME});
        await waitForBatchedUpdatesWithAct();

        const expectedURLPart = `secure?secureType=pdfreport&filename=${encodeURIComponent(PDF_FILE_NAME)}&downloadName=${encodeURIComponent(PDF_FILE_NAME)}`;
        // shouldUnlink (arg 9) is left undefined so the platform default cleans up the temp file. appendTimestamp (arg 10) is false so the download time recorded by the OS is not duplicated in the name.
        expect(mockFileDownload).toHaveBeenCalledWith(
            expect.anything(),
            expect.stringContaining(expectedURLPart),
            PDF_FILE_NAME,
            expect.anything(),
            expect.anything(),
            undefined,
            undefined,
            undefined,
            undefined,
            false,
        );
    });

    it('auto-downloads an ABA file on ready state transition with abaFile secureType', async () => {
        // Given a Pay via ABA export the modal watched go from preparing to ready
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing'});
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // When the backend marks it ready with the .aba file name
        await Onyx.merge(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: ABA_FILE_NAME});
        await waitForBatchedUpdatesWithAct();

        // Then it downloads with the abaFile secureType
        const expectedURLPart = `secure?secureType=abaFile&filename=${encodeURIComponent(ABA_FILE_NAME)}&downloadName=${encodeURIComponent(ABA_FILE_NAME)}`;
        expect(mockFileDownload).toHaveBeenCalledWith(
            expect.anything(),
            expect.stringContaining(expectedURLPart),
            ABA_FILE_NAME,
            expect.anything(),
            expect.anything(),
            undefined,
            undefined,
            undefined,
            undefined,
            false,
        );
    });

    it('does not auto-download on a non-leader tab, but the manual Download button still works', async () => {
        mockIsClientTheLeader.mockReturnValue(false);
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Only the leader tab auto-downloads, so a non-leader tab must not trigger a duplicate download.
        expect(mockFileDownload).not.toHaveBeenCalled();

        // The manual Download button is not leader-gated, so a deliberate click still downloads.
        fireEvent.press(screen.getByText('exportDownload.downloadFile'));
        expect(mockFileDownload).toHaveBeenCalled();
    });

    it('does not auto-download a flagged ready export, but the manual Download button still works', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing', shouldSendFromConcierge: true});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        await Onyx.merge(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});
        await waitForBatchedUpdatesWithAct();

        expect(mockFileDownload).not.toHaveBeenCalled();

        fireEvent.press(screen.getByText('exportDownload.downloadFile'));
        expect(mockFileDownload).toHaveBeenCalled();
    });

    it('shows ready state with a Download button and no Close button', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.readyBody')).toBeTruthy();
        expect(screen.getByText('exportDownload.downloadFile')).toBeTruthy();
        // The Close button is removed in the ready state. The modal is dismissible and Download closes it.
        expect(screen.queryByText('exportDownload.close')).toBeNull();
    });

    it('shows failed state with correct failedBody prop', async () => {
        const failedBody = 'The CSV export encountered an error.';
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'failed'});

        renderModal({failedBody});
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.failedTitle')).toBeTruthy();
        expect(screen.getByText(failedBody)).toBeTruthy();
        expect(screen.getByText('exportDownload.close')).toBeTruthy();
    });

    it.each([
        [CONST.EXPORT_DOWNLOAD.FAILURE_REASON.REPORTS_ON_DIFFERENT_WORKSPACES, 'iou.payViaABADifferentWorkspaces'],
        [CONST.EXPORT_DOWNLOAD.FAILURE_REASON.MISSING_DEPOSIT_ACCOUNT, 'iou.submittersMissingABADepositAccount'],
        [CONST.EXPORT_DOWNLOAD.FAILURE_REASON.NOTHING_TO_PAY, 'iou.nothingToPayViaABA'],
    ])('explains a Pay via ABA export that failed because of %s', async (failureReason, expectedBody) => {
        // Given a Pay via ABA export that the backend failed for a reason the user can fix
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'failed', exportType: CONST.EXPORT_DOWNLOAD.TYPE.ABA, failureReason});

        // When the modal shows the failed state
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then it says why, so the user knows what to change before trying again, instead of the generic failure copy
        expect(screen.getByText('exportDownload.failedTitle')).toBeTruthy();
        expect(screen.getByText(expectedBody)).toBeTruthy();
        expect(screen.queryByText('exportDownload.pdfFailedBody')).toBeNull();
    });

    it('tells the user to narrow a CSV export the backend rejected as too large', async () => {
        // Given a CSV export the backend refused because it exceeds the size it can deliver
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'failed',
            exportType: CONST.EXPORT_DOWNLOAD.TYPE.CSV,
            failureReason: CONST.EXPORT_DOWNLOAD.FAILURE_REASON.EXPORT_TOO_LARGE,
        });

        // When the modal shows the failed state
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then it says to select fewer expenses, instead of the generic CSV copy that leaves the user with nothing to change
        expect(screen.getByText('exportDownload.tooLargeBody')).toBeTruthy();
        expect(screen.queryByText('exportDownload.csvFailedBody')).toBeNull();
    });

    it('shows the generic failure copy for a Pay via ABA export that failed without a reason', async () => {
        // Given a Pay via ABA export that failed for a reason the backend doesn't report, like a timeout
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'failed', exportType: CONST.EXPORT_DOWNLOAD.TYPE.ABA});

        // When the modal shows the failed state
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then the generic copy is shown, since there's nothing specific for the user to change
        expect(screen.getByText('exportDownload.pdfFailedBody')).toBeTruthy();
    });

    it('renders nothing when the Onyx record is cleared from another tab', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();

        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, null);
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText('exportDownload.readyTitle')).toBeNull();
    });

    it('"Go to Concierge" closes the modal and then opens the Concierge side panel', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'preparing', shouldSendFromConcierge: true});

        renderModal();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText('exportDownload.goToConcierge'));

        // The side panel is opened through Modal.close's after-hide callback so it does not race the closing modal.
        expect(mockModalClose).toHaveBeenCalled();
        expect(mockOpenConciergeAnywhere).toHaveBeenCalledWith({forceConcierge: true});
    });

    it('shows partial failure body when failedReportCount > 0 in ready state', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'ready',
            fileName: PDF_FILE_NAME,
            reportCount: 3,
            failedReportCount: 2,
        });

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();
        expect(screen.queryByText('exportDownload.readyBody')).toBeNull();
    });

    it('shows standard ready body when failedReportCount is 0', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'ready',
            fileName: PDF_FILE_NAME,
            reportCount: 5,
            failedReportCount: 0,
        });

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();
        expect(screen.getByText('exportDownload.readyBody')).toBeTruthy();
    });

    it('shows a truncation warning when the export was limited', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'ready',
            fileName: CSV_FILE_NAME,
            truncated: true,
        });

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.getByText('exportDownload.truncatedBody')).toBeTruthy();
        expect(screen.getByText('exportDownload.readyBody')).toBeTruthy();
    });

    it('does not show a truncation warning for a complete export', async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'ready',
            fileName: CSV_FILE_NAME,
            truncated: false,
        });

        renderModal();
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText('exportDownload.truncatedBody')).toBeNull();
    });

    it('lists why reports were left out of a ready ABA file', async () => {
        // Given a ready Pay via ABA export where some submitters had no deposit account and some reports had nothing to pay
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'ready',
            fileName: ABA_FILE_NAME,
            skippedReportIDs: {
                [CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: ['1'],
                [CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: ['2'],
            },
        });

        // When the modal shows the ready state
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then each reason is shown, and only the missing deposit account one links to its reports since the admin can't do anything about reports with nothing to pay
        expect(screen.getByText('exportDownload.readyTitle')).toBeTruthy();
        expect(screen.getByText('iou.submittersMissingABADepositAccount', {exact: false})).toBeTruthy();
        expect(screen.getByText('iou.reportsWithNothingToPayViaABA')).toBeTruthy();
        expect(screen.getAllByText('common.viewReports')).toHaveLength(1);
        expect(screen.getByText('exportDownload.readyBody')).toBeTruthy();
    });

    it('opens the reports left out for a reason in Search when its link is pressed', async () => {
        // Given a ready Pay via ABA export that left out reports for two reasons
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {
            state: 'ready',
            fileName: ABA_FILE_NAME,
            skippedReportIDs: {
                [CONST.ABA_SKIPPED_REPORT_REASON.MISSING_DEPOSIT_ACCOUNT]: ['1'],
                [CONST.ABA_SKIPPED_REPORT_REASON.NOTHING_TO_PAY]: ['2'],
            },
        });
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // When the link after the missing deposit account reason is pressed
        const [missingDepositAccountLink] = screen.getAllByText('common.viewReports');
        fireEvent.press(missingDepositAccountLink, {preventDefault: jest.fn()});

        // Then the modal closes and Search opens on only the report left out for that reason
        expect(mockModalClose).toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: buildExpenseReportsSearchQuery(['1'])}));
    });

    it('does not mention left-out reports when every report made it into the ABA file', async () => {
        // Given a ready Pay via ABA export that skipped no reports
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: ABA_FILE_NAME, skippedReportIDs: {}});

        // When the modal shows the ready state
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then only the standard ready copy is shown
        expect(screen.getByText('exportDownload.readyBody')).toBeTruthy();
        expect(screen.queryByText('iou.submittersMissingABADepositAccount')).toBeNull();
        expect(screen.queryByText('iou.reportsWithNothingToPayViaABA')).toBeNull();
        expect(screen.queryByText('iou.reportsLeftOutOfABAFile')).toBeNull();
    });

    it('Download file button downloads and closes the modal, delegating the clear to the parent', async () => {
        const onClose = jest.fn();
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'ready', fileName: CSV_FILE_NAME});

        renderModal({onClose});
        await waitForBatchedUpdatesWithAct();

        // Ignore the automatic download that fires when the export becomes ready, so we only assert the button's effect.
        mockFileDownload.mockClear();

        fireEvent.press(screen.getByText('exportDownload.downloadFile'));

        expect(mockFileDownload).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();
        // Clearing the export download is owned by the parent's onClose handler, so the modal must not clear it itself (avoids a duplicate write).
        expect(mockClearExportDownload).not.toHaveBeenCalled();
    });

    it('Close button in the failed state closes the modal and delegates the clear to the parent', async () => {
        const onClose = jest.fn();
        await Onyx.set(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${EXPORT_ID}`, {state: 'failed'});

        renderModal({onClose});
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByText('exportDownload.close'));

        expect(onClose).toHaveBeenCalled();
        expect(mockClearExportDownload).not.toHaveBeenCalled();
    });
});
