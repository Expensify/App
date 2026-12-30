import {useFullScreenLoaderActions} from '@components/FullScreenLoaderContext';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import useFilesValidation from '@hooks/useFilesValidation';
import {precacheReceiptImage} from '@hooks/useLocalReceiptThumbnail';
import usePermissions from '@hooks/usePermissions';

import type {ReceiptCaptureSource} from '@libs/telemetry/ReceiptObservability';
import {getPickerCaptureSource} from '@libs/telemetry/ReceiptObservability';

import type {ReceiptFile} from '@pages/iou/request/step/IOURequestStepScan/types';
import buildReceiptFiles from '@pages/iou/request/step/IOURequestStepScan/utils/buildReceiptFiles';
import getFileSource from '@pages/iou/request/step/IOURequestStepScan/utils/getFileSource';
import type {ScanTransactionKey} from '@pages/iou/request/step/IOURequestStepScan/utils/getScanStepTransactionKey';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import type {ReceiptCameraMode} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import React, {useRef} from 'react';

import type {ScanDraftSnapshot} from './ScanDraftSubscriber';

import Camera from './Camera';
import {useMultiScanState} from './MultiScanContext';
import {NavigateGlobalCreateProvider, useNavigateGlobalCreate} from './NavigateGlobalCreateContext';
import ScanDraftSubscriber, {EMPTY_SCAN_DRAFT_SNAPSHOT} from './ScanDraftSubscriber';

type ScanGlobalCreateProps = WithCurrentUserPersonalDetailsProps & {
    iouType: IOUType;
    reportID: string;
    transactionID: string;
    /** Onyx key of the expense, read in full when a receipt is captured */
    transactionKey: ScanTransactionKey;
    backToReport: string | undefined;
};

/**
 * ScanGlobalCreate — initiated from the FAB (+) button (no specific report).
 * Uses default expense policy to auto-select workspace, or navigates to participant picker.
 *
 * Wrapper renders NavigateGlobalCreateProvider so post-capture Onyx reads stay
 * off the camera-mount critical path. See NavigateGlobalCreateContext.tsx.
 */
function ScanGlobalCreate({iouType, backToReport, ...innerProps}: ScanGlobalCreateProps) {
    return (
        <NavigateGlobalCreateProvider
            iouType={iouType}
            backToReport={backToReport}
            {...innerProps}
        >
            <ScanGlobalCreateInner {...innerProps} />
        </NavigateGlobalCreateProvider>
    );
}

type ScanGlobalCreateInnerProps = Omit<ScanGlobalCreateProps, 'iouType' | 'backToReport'>;

function ScanGlobalCreateInner({reportID, transactionID, transactionKey}: ScanGlobalCreateInnerProps) {
    const navigateGlobalCreate = useNavigateGlobalCreate();
    // The drafts are read through a ref filled by ScanDraftSubscriber, so writing a receipt doesn't re-render the camera
    const draftSnapshotRef = useRef<ScanDraftSnapshot>(EMPTY_SCAN_DRAFT_SNAPSHOT);
    const {isMultiScanEnabled} = useMultiScanState();
    const {setIsLoaderVisible} = useFullScreenLoaderActions();
    const {isBetaEnabled} = usePermissions();
    const isMultiPageReceiptsEnabled = isBetaEnabled(CONST.BETAS.MULTI_PAGE_RECEIPTS);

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

        navigateGlobalCreate(
            receiptFiles.map((rf: ReceiptFile) => rf.transactionID),
            isMultiScanEnabled,
        );
    };

    const submitMultiScan = () => {
        const ids = draftSnapshotRef.current.transactions.map((t) => t.transactionID).filter((id): id is string => !!id);
        if (ids.length === 0) {
            return;
        }
        navigateGlobalCreate(ids, isMultiScanEnabled);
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

ScanGlobalCreate.displayName = 'ScanGlobalCreate';

export default withCurrentUserPersonalDetails(ScanGlobalCreate);
