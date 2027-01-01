/**
 * Waits for the ABA file to generate when reports are paid via ABA, then downloads it. There is also a Download button
 * so that the user can manually download the file in case the automatic download didn't work.
 */
import useLocalize from '@hooks/useLocalize';

import HttpsError from '@libs/Errors/HttpsError';
import MissingStoragePermissionError from '@libs/Errors/MissingStoragePermissionError';
import {getErrorCode} from '@libs/ErrorUtils';
import {showGeneralErrorAlert, showPermissionErrorAlert} from '@libs/fileDownload/FileUtils';
import Log from '@libs/Log';
import saveTextFile from '@libs/saveTextFile';
import showFileSavedAlert from '@libs/saveTextFile/showFileSavedAlert';

import type {PayViaABAResult} from '@userActions/IOU/PayMoneyRequest';

import CONST from '@src/CONST';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect, useRef, useState} from 'react';

import type {ModalProps} from './Modal/Global/ModalContext';

import FileDownloadModalWrapper from './Modal/Global/FileDownloadModalWrapper';
import SkippedABAReportsMessages from './SkippedABAReportsMessages';

type PayViaABADownloadModalProps = ModalProps & {
    abaFileRequest: Promise<PayViaABAResult>;

    getDownloadFailedMessage: (error?: HttpsError) => string;
};

function PayViaABADownloadModal({abaFileRequest, getDownloadFailedMessage, closeModal, resolveModal}: PayViaABADownloadModalProps) {
    const {translate} = useLocalize();
    const [payViaABAResult, setPayViaABAResult] = useState<PayViaABAResult>();
    const abaFile = payViaABAResult?.abaFile;
    const [downloadFailedMessage, setDownloadFailedMessage] = useState<string>();
    const isSavingRef = useRef(false);

    useEffect(() => {
        abaFileRequest
            .then((result) => setPayViaABAResult(result))
            .catch((error: unknown) => setDownloadFailedMessage(getDownloadFailedMessage(error instanceof HttpsError ? error : undefined)));
    }, [abaFileRequest, getDownloadFailedMessage]);

    const status = (() => {
        if (downloadFailedMessage) {
            return CONST.FILE_DOWNLOAD_STATUS.FAILED;
        }
        return abaFile ? CONST.FILE_DOWNLOAD_STATUS.READY : CONST.FILE_DOWNLOAD_STATUS.GENERATING;
    })();

    const message = (() => {
        if (downloadFailedMessage) {
            return downloadFailedMessage;
        }
        if (!abaFile) {
            return translate('iou.waitForABAFile');
        }
        return translate('iou.successABAFile');
    })();

    return (
        <FileDownloadModalWrapper
            closeModal={closeModal}
            resolveModal={resolveModal}
            title={translate('iou.payViaABA')}
            status={status}
            message={message}
            shouldTreatModalAsCovering
            shouldPreventDismissWhileGenerating
            onDownload={() => {
                // Overlapping saves share one cache file, so one could delete it while the other still needs it
                if (!abaFile || isSavingRef.current) {
                    return;
                }
                isSavingRef.current = true;

                // Re-requesting the file again would pay the reports again, so this saves the copy from the first request
                saveTextFile(abaFile)
                    .then(() => showFileSavedAlert(translate))
                    .catch((error: unknown) => {
                        // The message can hold the file's path and name, so only the code and error name are logged
                        Log.warn('[PayViaABADownloadModal] Failed to save the ABA file', {
                            errorCode: getErrorCode(error),
                            errorName: error instanceof Error ? error.name : undefined,
                        });
                        if (error instanceof MissingStoragePermissionError) {
                            showPermissionErrorAlert(translate);
                            return;
                        }
                        showGeneralErrorAlert(translate);
                    })
                    .finally(() => {
                        isSavingRef.current = false;
                    });
            }}
        >
            {!!abaFile && !isEmptyObject(payViaABAResult?.skippedReportIDs) && <SkippedABAReportsMessages skippedReportIDs={payViaABAResult?.skippedReportIDs} />}
        </FileDownloadModalWrapper>
    );
}

export default PayViaABADownloadModal;
export type {PayViaABADownloadModalProps};
