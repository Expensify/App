import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOpenConciergeAnywhere from '@hooks/useOpenConciergeAnywhere';
import usePreviousDefined from '@hooks/usePreviousDefined';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {isClientTheLeader} from '@libs/ActiveClientManager';
import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import {isMobileSafari} from '@libs/Browser';
import {getOldDotURLFromEnvironment} from '@libs/Environment/Environment';
import fileDownload from '@libs/fileDownload';
import {getSkippedABAReportsMessages} from '@libs/PaymentUtils';
import {buildSecureDownloadURL} from '@libs/UrlUtils';

import {sendExportFileFromConcierge} from '@userActions/Export';
import {close} from '@userActions/Modal';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Session} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import ActivityIndicator from './ActivityIndicator';
import Button from './Button';
import HeaderTitle from './HeaderTitle';
import Modal from './Modal';
import RenderHTML from './RenderHTML';
import Text from './Text';

const selectEncryptedAuthToken = (session: OnyxEntry<Session>) => session?.encryptedAuthToken;

/**
 * Determines the secure download type from the file extension, as the backend also chooses the bucket based on the
 * file's extension.
 */
function getSecureDownloadType(fileName: string): ValueOf<typeof CONST.SECURE_DOWNLOAD_TYPE> {
    if (fileName.endsWith('.csv')) {
        return CONST.SECURE_DOWNLOAD_TYPE.CSV_EXPORT;
    }
    if (fileName.endsWith('.aba')) {
        return CONST.SECURE_DOWNLOAD_TYPE.ABA_FILE;
    }
    return CONST.SECURE_DOWNLOAD_TYPE.PDF_REPORT;
}

type ExportDownloadStatusModalProps = {
    /** The export ID to subscribe to */
    exportID: string;

    isVisible: boolean;

    /** Callback when the modal is closed */
    onClose: () => void;

    /** Body text for the failed state — PDF and CSV use different copy */
    failedBody?: string;
};

function ExportDownloadStatusModal({exportID, isVisible, onClose, failedBody}: ExportDownloadStatusModalProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    // isSmallScreenWidth is needed here because the modal type depends on actual screen width, not layout mode
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {environment} = useEnvironment();

    const [encryptedAuthToken] = useOnyx(ONYXKEYS.SESSION, {selector: selectEncryptedAuthToken});

    const [exportDownload] = useOnyx(`${ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD}${exportID}`);
    const displayedExport = usePreviousDefined(exportDownload);
    const wasRecordCleared = !exportDownload && !!displayedExport;

    const state = displayedExport?.state;
    const shouldSendFromConcierge = displayedExport?.shouldSendFromConcierge;
    const fileName = displayedExport?.fileName;
    const exportType = displayedExport?.exportType;
    const failureReason = displayedExport?.failureReason;
    const failedReportCount = displayedExport?.failedReportCount ?? 0;
    const reportCount = displayedExport?.reportCount ?? 0;
    const receiptCount = displayedExport?.receiptCount;
    const failedReceiptCount = displayedExport?.failedReceiptCount ?? 0;
    const isTruncated = !!displayedExport?.truncated;
    const isPreparing = state === CONST.EXPORT_DOWNLOAD.STATE.PREPARING && !shouldSendFromConcierge;
    const isConcierge = !!shouldSendFromConcierge && state !== CONST.EXPORT_DOWNLOAD.STATE.READY;
    const isReady = state === CONST.EXPORT_DOWNLOAD.STATE.READY;
    const isFailed = state === CONST.EXPORT_DOWNLOAD.STATE.FAILED;
    const isEmptyReceipts = isReady && exportType === CONST.EXPORT_DOWNLOAD.TYPE.RECEIPTS && receiptCount === 0;

    const wasPreparingRef = useRef(false);
    useEffect(() => {
        if (state !== CONST.EXPORT_DOWNLOAD.STATE.PREPARING) {
            return;
        }

        wasPreparingRef.current = true;
    }, [state]);

    // Build the secure download URL the same way downloadReportPDF does, so the host always follows
    // the app's current environment (instead of the env baked into a backend-built URL) and authenticates
    // via the encryptedAuthToken, so no separate OldDot sign-in is needed.
    const downloadFile = () => {
        if (!fileName || !currentUserLogin) {
            return;
        }
        const baseURL = getOldDotURLFromEnvironment(environment);
        const url = buildSecureDownloadURL({baseURL, secureType: getSecureDownloadType(fileName), fileName, downloadName: fileName, email: currentUserLogin});
        fileDownload(translate, addEncryptedAuthTokenToURL(url, encryptedAuthToken ?? '', true), fileName, '', isMobileSafari(), undefined, undefined, undefined, undefined, false);
    };

    useEffect(() => {
        // Only the leader tab auto-downloads, so a ready export isn't downloaded once per open tab.
        if (!isReady || !fileName || shouldSendFromConcierge || isEmptyReceipts || !isClientTheLeader() || !wasPreparingRef.current) {
            return;
        }
        downloadFile();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isReady, fileName, shouldSendFromConcierge, isEmptyReceipts]);

    const handleSendFromConcierge = () => {
        sendExportFileFromConcierge(exportID, displayedExport ?? undefined);
    };
    const {openConciergeAnywhere} = useOpenConciergeAnywhere();
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: isSmallScreenWidth, addOfflineIndicatorBottomSafeAreaPadding: false, style: styles.m5});

    if (wasRecordCleared) {
        return null;
    }

    const handleGoToConcierge = () => {
        close(() => openConciergeAnywhere({forceConcierge: true}));
    };

    const handleDownloadFile = () => {
        downloadFile();
        // Clearing the export download is owned by the parent's onClose handler (it runs on every dismissal and
        // skips the clear for the Concierge path). Clearing here too would queue a duplicate ClearExportDownload write.
        onClose();
    };

    const isNonDismissible = isPreparing;

    const renderContent = () => {
        if (isPreparing) {
            return (
                <>
                    <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.mb2]}>
                        <HeaderTitle.Text
                            style={styles.flexShrink1}
                            numberOfLines={0}
                        >
                            {translate('exportDownload.preparingTitle')}
                        </HeaderTitle.Text>
                        <ActivityIndicator size="small" />
                    </View>
                    <Text style={styles.mb5}>{translate('exportDownload.preparingBody')}</Text>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_DOWNLOAD_STATUS_MODAL.SEND_FROM_CONCIERGE}
                        onPress={handleSendFromConcierge}
                        style={styles.w100}
                    >
                        <Button.Text>{translate('exportDownload.sendFromConcierge')}</Button.Text>
                    </Button>
                </>
            );
        }

        if (isConcierge) {
            return (
                <>
                    <HeaderTitle.Text
                        style={styles.mb2}
                        numberOfLines={0}
                    >
                        {translate('exportDownload.conciergeTitle')}
                    </HeaderTitle.Text>
                    <Text style={styles.mb5}>{translate('exportDownload.conciergeBody')}</Text>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_DOWNLOAD_STATUS_MODAL.GO_TO_CONCIERGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={handleGoToConcierge}
                        style={styles.w100}
                    >
                        <Button.Text>{translate('exportDownload.goToConcierge')}</Button.Text>
                    </Button>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_DOWNLOAD_STATUS_MODAL.CLOSE}
                        onPress={onClose}
                        style={[styles.w100, styles.mt3]}
                    >
                        <Button.Text>{translate('exportDownload.dismiss')}</Button.Text>
                    </Button>
                </>
            );
        }

        if (isEmptyReceipts) {
            return (
                <>
                    <HeaderTitle.Text
                        style={styles.mb2}
                        numberOfLines={0}
                    >
                        {translate('exportDownload.noReceiptsTitle')}
                    </HeaderTitle.Text>
                    <Text style={styles.mb5}>{translate('exportDownload.noReceiptsBody')}</Text>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_DOWNLOAD_STATUS_MODAL.CLOSE}
                        onPress={onClose}
                        style={styles.w100}
                    >
                        <Button.Text>{translate('exportDownload.close')}</Button.Text>
                    </Button>
                </>
            );
        }

        if (isReady) {
            const renderPartialBody = () => {
                if (exportType === CONST.EXPORT_DOWNLOAD.TYPE.RECEIPTS && failedReceiptCount > 0) {
                    return (
                        <Text style={styles.mb5}>
                            {translate('exportDownload.receiptsPartialBody', {
                                count: (receiptCount ?? 0) - failedReceiptCount,
                                total: receiptCount ?? 0,
                            })}
                        </Text>
                    );
                }
                if (failedReportCount > 0) {
                    return (
                        <View style={styles.mb5}>
                            <RenderHTML
                                html={translate('exportDownload.readyPartialBody', {
                                    count: reportCount,
                                    total: reportCount + failedReportCount,
                                })}
                            />
                        </View>
                    );
                }
                return <Text style={styles.mb5}>{translate('exportDownload.readyBody')}</Text>;
            };

            return (
                <>
                    <HeaderTitle.Text
                        style={styles.mb2}
                        numberOfLines={0}
                    >
                        {translate('exportDownload.readyTitle')}
                    </HeaderTitle.Text>
                    {isTruncated && <Text style={styles.mb2}>{translate('exportDownload.truncatedBody')}</Text>}
                    {getSkippedABAReportsMessages(displayedExport?.skippedReportIDs, translate).map((message) => (
                        <Text
                            key={message}
                            style={styles.mb2}
                        >
                            {message}
                        </Text>
                    ))}
                    {renderPartialBody()}
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_DOWNLOAD_STATUS_MODAL.DOWNLOAD_FILE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        onPress={handleDownloadFile}
                        style={styles.w100}
                    >
                        <Button.Text>{translate('exportDownload.downloadFile')}</Button.Text>
                    </Button>
                </>
            );
        }

        if (isFailed) {
            const getDefaultFailedBody = () => {
                if (failureReason === CONST.EXPORT_DOWNLOAD.FAILURE_REASON.EXPORT_TOO_LARGE) {
                    return translate('exportDownload.tooLargeBody');
                }
                if (failureReason === CONST.EXPORT_DOWNLOAD.FAILURE_REASON.REPORTS_ON_DIFFERENT_WORKSPACES) {
                    return translate('iou.payViaABADifferentWorkspaces');
                }
                if (failureReason === CONST.EXPORT_DOWNLOAD.FAILURE_REASON.MISSING_DEPOSIT_ACCOUNT) {
                    return translate('iou.submittersMissingABADepositAccount');
                }
                if (failureReason === CONST.EXPORT_DOWNLOAD.FAILURE_REASON.NOTHING_TO_PAY) {
                    return translate('iou.nothingToPayViaABA');
                }
                if (exportType === CONST.EXPORT_DOWNLOAD.TYPE.CSV) {
                    return translate('exportDownload.csvFailedBody');
                }
                if (exportType === CONST.EXPORT_DOWNLOAD.TYPE.RECEIPTS) {
                    return translate('exportDownload.receiptsFailedBody');
                }
                return translate('exportDownload.pdfFailedBody');
            };
            const resolvedFailedBody = failedBody ?? getDefaultFailedBody();
            return (
                <>
                    <HeaderTitle.Text
                        style={styles.mb2}
                        numberOfLines={0}
                    >
                        {translate('exportDownload.failedTitle')}
                    </HeaderTitle.Text>
                    {!!resolvedFailedBody && <Text style={styles.mb5}>{resolvedFailedBody}</Text>}
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_DOWNLOAD_STATUS_MODAL.CLOSE}
                        onPress={onClose}
                        style={styles.w100}
                    >
                        <Button.Text>{translate('exportDownload.close')}</Button.Text>
                    </Button>
                </>
            );
        }

        return null;
    };

    return (
        <Modal
            isVisible={isVisible}
            onClose={isNonDismissible ? () => {} : onClose}
            onBackdropPress={isNonDismissible ? () => {} : undefined}
            shouldTreatModalAsCovering
            type={isSmallScreenWidth ? CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED : CONST.MODAL.MODAL_TYPE.CONFIRM}
            innerContainerStyle={styles.pv0}
            enableEdgeToEdgeBottomSafeAreaPadding
        >
            <View style={bottomSafeAreaPaddingStyle}>{renderContent()}</View>
        </Modal>
    );
}

ExportDownloadStatusModal.displayName = 'ExportDownloadStatusModal';

export default ExportDownloadStatusModal;
