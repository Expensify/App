import useBeforeRemove from '@hooks/useBeforeRemove';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {openReport} from '@libs/actions/Report';
import {getValidatedImageSource} from '@libs/AvatarUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {canUserPerformWriteAction, isReportNotFound} from '@libs/ReportUtils';
import revokeBlobURL from '@libs/revokeBlobURL';

import type {AttachmentModalBaseContentProps} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/types';
import AttachmentModalContainer from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';
import useDownloadAttachment from '@pages/media/AttachmentModalScreen/routes/hooks/useDownloadAttachment';
import useNavigateToReportOnRefresh from '@pages/media/AttachmentModalScreen/routes/hooks/useNavigateToReportOnRefresh';
import useReportAttachmentModalType from '@pages/media/AttachmentModalScreen/routes/hooks/useReportAttachmentModalType';
import type {AttachmentModalScreenProps} from '@pages/media/AttachmentModalScreen/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
import type {View} from 'react-native';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import React, {useContext, useEffect, useRef} from 'react';

import AddAttachmentModalCarouselView from './AddAttachmentModalCarouselView';

function ReportAddAttachmentModalContent({route, navigation}: AttachmentModalScreenProps<typeof SCREENS.REPORT_ADD_ATTACHMENT>) {
    const {
        attachmentID,
        file: fileParam,
        source: sourceParam,
        isAuthTokenRequired,
        attachmentLink,
        originalFileName,
        accountID = CONST.DEFAULT_NUMBER_ID,
        reportID,
        shouldDisableSendButton,
        headerTitle,
        onConfirm: onConfirmParam,
        onShow,
        onClose,
    } = route.params;

    const {getCurrentAttachment} = useContext(AttachmentModalContext);
    const confirmLeavesScreen = getCurrentAttachment<typeof SCREENS.REPORT_ADD_ATTACHMENT>()?.confirmLeavesScreen;

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const [reportLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`);
    const reportPolicyID = report?.policyID;
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${getNonEmptyStringOnyxID(reportPolicyID)}`, {
        selector: fullPolicySnapshotLastModifiedSelector,
    });
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const isReportArchived = useReportIsArchived(reportID);
    const canPerformWriteAction = canUserPerformWriteAction(report, isReportArchived);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const {isOffline} = useNetwork();

    const submitRef = useRef<ComponentRef<typeof View> | HTMLElement>(null);

    // Extract the reportActionID from the attachmentID (format: reportActionID_index)
    const reportActionID = attachmentID?.split('_')?.[0];

    const hasReportActions = !!reportActions;

    // A picked file has no report action to look up, so its preview doesn't need OpenReport when the chat is already in Onyx.
    // A missing chat, or one the user can't post in, still fetches.
    const hasPickedFile = Array.isArray(fileParam) ? fileParam.length > 0 : !!fileParam;
    const canPreviewLocalFile = hasPickedFile && !attachmentID && canPerformWriteAction && !isEmptyObject(report);
    const shouldFetchReport = !canPreviewLocalFile && isEmptyObject(reportActions?.[reportActionID ?? CONST.DEFAULT_NUMBER_ID]);

    const fetchReport = () => {
        openReport({
            reportID,
            introSelected,
            conciergeChat,
            reportActionID,
            hasReportActions,
            currentUserAccountID,
            isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
            hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            fullPolicySnapshot: reportPolicyID && fullPolicySnapshotLastModified ? {policyID: reportPolicyID, lastModified: fullPolicySnapshotLastModified} : undefined,
        });
    };

    // Close the modal if user loses write access (e.g., admin switches "Who can post" to Admins only)
    useEffect(() => {
        if (canPerformWriteAction || !report || isEmptyObject(report)) {
            return;
        }
        Navigation.dismissModal();
    }, [canPerformWriteAction, report]);

    useEffect(() => {
        if (!reportID || !shouldFetchReport) {
            return;
        }

        fetchReport();
    }, [reportID, fetchReport, shouldFetchReport]);

    // Files reaching this screen were already validated, HEIC-converted and resized by useFilesValidation
    // before navigation (useAttachmentPicker's onFilesValidated is the only entry point to this route).
    // Re-running validateAttachmentFile here decodes every image a second time and allocates a duplicate
    // set of object URLs at the exact moment the carousel decodes the same images for display — on
    // memory-constrained mobile Safari that doubled peak is enough to kill the WebContent process and
    // reload the tab, silently dropping the attachments. Trust the validated params and derive directly.
    let validFiles: FileObject[] | undefined;
    if (!fileParam) {
        validFiles = undefined;
    } else {
        validFiles = Array.isArray(fileParam) ? fileParam : [fileParam];
    }

    const source = validFiles ? validFiles.at(0)?.uri : getValidatedImageSource(sourceParam);

    const modalType = useReportAttachmentModalType(source, validFiles);
    useNavigateToReportOnRefresh({source: sourceParam, file: validFiles, reportID});

    let isLoading;
    if (isOffline || isReportNotFound(report) || !reportID) {
        isLoading = false;
    } else {
        const isEmptyReport = isEmptyObject(report);
        isLoading =
            !!isLoadingApp || isEmptyReport || (reportLoadingState?.isLoadingInitialReportActions !== false && shouldFetchReport) || (Array.isArray(validFiles) && validFiles.length === 0);
    }

    const isConfirmedRef = useRef(false);
    const markAsConfirmed = () => {
        isConfirmedRef.current = true;
    };

    // Each picked file carries a blob URL that only this preview reads until the file is sent. When the preview is dismissed
    // without sending, nothing reads those URLs again, so release them. Sent files keep theirs, because the optimistic
    // message and the offline queue still read them.
    const releaseUnsentFiles = () => {
        if (isConfirmedRef.current) {
            return;
        }
        for (const file of validFiles ?? []) {
            revokeBlobURL(file.uri);
        }
    };
    useBeforeRemove(releaseUnsentFiles);

    const onConfirm = (f: FileObject | FileObject[]) => {
        if (Array.isArray(validFiles) && validFiles.length > 0) {
            onConfirmParam?.(validFiles);
        } else {
            onConfirmParam?.(f);
        }
    };

    const {downloadAttachment: onDownloadAttachment, downloadingSources} = useDownloadAttachment({
        isAuthTokenRequired,
    });

    const contentProps: AttachmentModalBaseContentProps =
        validFiles === undefined || (Array.isArray(validFiles) && validFiles.length === 0)
            ? {
                  isLoading: true,
              }
            : {
                  file: validFiles,
                  source,
                  isLoading,
                  isAuthTokenRequired,
                  attachmentLink,
                  originalFileName,
                  attachmentID,
                  accountID,
                  headerTitle,
                  shouldDisableSendButton,
                  confirmLeavesScreen,
                  submitRef,
                  onConfirm,
                  onWillConfirm: markAsConfirmed,
                  onDownloadAttachment,
                  downloadingSources,
                  AttachmentContent: AddAttachmentModalCarouselView,
              };

    return (
        <AttachmentModalContainer
            navigation={navigation}
            contentProps={contentProps}
            modalType={modalType}
            onShow={onShow}
            onClose={onClose}
        />
    );
}

export default ReportAddAttachmentModalContent;
