import AttachmentView from '@components/Attachments/AttachmentView';
import {useSession} from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import {showContextMenuForReport, useShowContextMenuActions, useShowContextMenuState} from '@components/ShowContextMenuContext';

import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import {isMobileSafari} from '@libs/Browser';
import downloadAttachmentFile from '@libs/fileDownload/downloadAttachmentFile';
import {getDownloadFileName} from '@libs/fileDownload/FileUtils';

import {setDownload} from '@userActions/Download';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';

import type AnchorForAttachmentsOnlyProps from './types';

type BaseAnchorForAttachmentsOnlyProps = AnchorForAttachmentsOnlyProps & {
    /** Press in handler for the link */
    onPressIn?: () => void;

    /** Press out handler for the link */
    onPressOut?: () => void;
};

function BaseAnchorForAttachmentsOnly({style, source = '', displayName = '', onPressIn, onPressOut, isDeleted}: BaseAnchorForAttachmentsOnlyProps) {
    const sourceID = (source.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_SOURCE_ID) ?? [])[1];

    const [download] = useOnyx(`${ONYXKEYS.COLLECTION.DOWNLOAD}${sourceID}`);
    const session = useSession();
    const {translate} = useLocalize();
    // On the web, file names from a masked chat stay out of the label, which FullStory would record
    const isFileNameMasked = useIsFSLabelMasked();

    const {isOffline} = useNetwork();
    const styles = useThemeStyles();

    const isDownloading = download?.isDownloading ?? false;
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';
    const sourceURLWithAuth = addEncryptedAuthTokenToURL(source, encryptedAuthToken);

    const {anchor, report, action, isDisabled, shouldDisplayContextMenu, originalReportID, isInSidePanel} = useShowContextMenuState();
    const {checkIfContextMenuActive} = useShowContextMenuActions();

    return (
        <PressableWithoutFeedback
            style={[style, (isOffline || !sourceID) && styles.cursorDefault]}
            onPress={() => {
                if (isDownloading || isOffline || !sourceID) {
                    return;
                }
                setDownload(sourceID, true);
                downloadAttachmentFile(translate, sourceURLWithAuth, getDownloadFileName(displayName, source), undefined, isMobileSafari()).then(() => setDownload(sourceID, false));
            }}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            onLongPress={(event) => {
                if (isDisabled || !shouldDisplayContextMenu) {
                    return;
                }
                showContextMenuForReport(event, anchor, report?.reportID, action, checkIfContextMenuActive, originalReportID, isInSidePanel);
            }}
            shouldUseHapticsOnLongPress
            accessibilityLabel={isFileNameMasked ? translate('common.attachment') : displayName}
            role={CONST.ROLE.BUTTON}
            sentryLabel={CONST.SENTRY_LABEL.BASE_ANCHOR_FOR_ATTACHMENTS_ONLY.DOWNLOAD_BUTTON}
        >
            <AttachmentView
                source={source}
                file={{name: displayName}}
                shouldShowDownloadIcon={!!sourceID && !isOffline}
                shouldShowLoadingSpinnerIcon={isDownloading}
                isUsedAsChatAttachment
                isDeleted={!!isDeleted}
                isUploading={!sourceID}
                isAuthTokenRequired={!!sourceID}
                isUploaded={!isEmptyObject(report)}
            />
        </PressableWithoutFeedback>
    );
}

export default BaseAnchorForAttachmentsOnly;
