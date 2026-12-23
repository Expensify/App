import {useFullScreenLoaderActions} from '@components/FullScreenLoaderContext';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import useFilesValidation from '@hooks/useFilesValidation';
import {precacheReceiptImage} from '@hooks/useLocalReceiptThumbnail';
import usePermissions from '@hooks/usePermissions';

import {navigateToConfirmationPage} from '@libs/IOUUtils';
import type {ReceiptCaptureSource} from '@libs/telemetry/ReceiptObservability';
import {getPickerCaptureSource} from '@libs/telemetry/ReceiptObservability';

import type {ReceiptFile} from '@pages/iou/request/step/IOURequestStepScan/types';
import buildReceiptFiles from '@pages/iou/request/step/IOURequestStepScan/utils/buildReceiptFiles';
import getFileSource from '@pages/iou/request/step/IOURequestStepScan/utils/getFileSource';
import type {ScanTransactionKey} from '@pages/iou/request/step/IOURequestStepScan/utils/getScanStepTransactionKey';
import startScanProcessSpan from '@pages/iou/request/step/IOURequestStepScan/utils/startScanProcessSpan';

import {setMultipleMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import type {Report} from '@src/types/onyx';
import type {ReceiptCameraMode} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useRef} from 'react';

import type {ScanDraftSnapshot} from './ScanDraftSubscriber';

import Camera from './Camera';
import {useMultiScanState} from './MultiScanContext';
import ScanDraftSubscriber, {EMPTY_SCAN_DRAFT_SNAPSHOT} from './ScanDraftSubscriber';

type ScanFromReportProps = WithCurrentUserPersonalDetailsProps & {
    report: OnyxEntry<Report>;
    iouType: IOUType;
    reportID: string;
    transactionID: string;
    /** Onyx key of the expense, read in full when a receipt is captured */
    transactionKey: ScanTransactionKey;
    backToReport: string | undefined;
};

/**
 * ScanFromReport — initiated from a report's (+) button.
 * Sets participants from the report and navigates to the confirmation page.
 */
function ScanFromReport({report, iouType, reportID, transactionID, transactionKey, backToReport, currentUserPersonalDetails}: ScanFromReportProps) {
    // The drafts are read through a ref filled by ScanDraftSubscriber, so writing a receipt doesn't re-render the camera
    const draftSnapshotRef = useRef<ScanDraftSnapshot>(EMPTY_SCAN_DRAFT_SNAPSHOT);
    const {isMultiScanEnabled} = useMultiScanState();
    const {setIsLoaderVisible} = useFullScreenLoaderActions();

    const {isBetaEnabled} = usePermissions();
    const isMultiPageReceiptsEnabled = isBetaEnabled(CONST.BETAS.MULTI_PAGE_RECEIPTS);

    const navigateFromReport = (fileTransactionIDs: string[]) => {
        startScanProcessSpan(isMultiScanEnabled);
        setMultipleMoneyRequestParticipantsFromReport(fileTransactionIDs, report, currentUserPersonalDetails.accountID).then(() =>
            navigateToConfirmationPage(iouType, transactionID, reportID, backToReport),
        );
    };

    const processReceipts = (files: FileObject[], captureSource: ReceiptCaptureSource, cameraMode?: ReceiptCameraMode) => {
        const {transaction, transactions, draftTransactionIDs} = draftSnapshotRef.current;
        const receiptFiles = buildReceiptFiles({
            files,
            getFileSource,
            initialTransaction: transaction,
            initialTransactionID: transactionID,
            reportID,
            shouldAcceptMultipleFiles: true,
            isMultiScanEnabled,
            transactions,
            draftTransactionIDsToCleanUp: draftTransactionIDs,
            captureSource,
            // Only receipts that can take more pages keep the camera mode, so without the beta they edit as plain receipts
            cameraMode: isMultiPageReceiptsEnabled ? cameraMode : undefined,
        });

        if (receiptFiles.length === 0) {
            return;
        }

        if (isMultiScanEnabled) {
            return;
        }

        navigateFromReport(receiptFiles.map((rf: ReceiptFile) => rf.transactionID));
    };

    const submitMultiScan = () => {
        const ids = draftSnapshotRef.current.transactions.map((t) => t.transactionID).filter((id): id is string => !!id);
        if (ids.length === 0) {
            return;
        }
        navigateFromReport(ids);
    };

    const {validateFiles, PDFValidationComponent} = useFilesValidation((files: FileObject[]) => {
        processReceipts(files, getPickerCaptureSource());
    });

    return (
        <>
            <ScanDraftSubscriber
                transactionKey={transactionKey}
                snapshotRef={draftSnapshotRef}
            />
            {PDFValidationComponent}
            <Camera
                onCapture={(file, source, cameraMode) => {
                    if (isMultiScanEnabled) {
                        processReceipts([file], 'camera', cameraMode);
                        return;
                    }
                    // Seed the receipt-image cache before navigating so the confirm page can resolve
                    // the receipt synchronously instead of generating a thumbnail asynchronously.
                    precacheReceiptImage(source);
                    processReceipts([file], 'camera', cameraMode);
                }}
                onPicked={validateFiles}
                onAttachmentPickerStatusChange={setIsLoaderVisible}
                onMultiScanSubmit={submitMultiScan}
                shouldAcceptMultipleFiles
            />
        </>
    );
}

ScanFromReport.displayName = 'ScanFromReport';

export default withCurrentUserPersonalDetails(ScanFromReport);
