import ImageView from '@components/ImageView';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {AttachmentPreview} from '@libs/AttachmentThumbnailUtils';

import CONST from '@src/CONST';

import React from 'react';

import type {AttachmentViewProps} from '..';

type AttachmentViewImageProps = Pick<AttachmentViewProps, 'attachmentID' | 'isAuthTokenRequired' | 'file' | 'onPress'> & {
    url: string | number;

    /** Thumbnail shown until the full image loads */
    preview?: AttachmentPreview;

    loadComplete: boolean;

    isImage: boolean;
    onError?: () => void;
};

function AttachmentViewImage({attachmentID, url, preview, file, isAuthTokenRequired, loadComplete, onPress, onError, isImage}: AttachmentViewImageProps) {
    // On the web, file names from a masked chat stay out of the label, which FullStory would record
    const isFileNameMasked = useIsFSLabelMasked();
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const children = (
        // Remount on a new source so a rotated receipt gets its own spinner and stall timer
        <ImageView
            key={url}
            attachmentID={attachmentID}
            onError={onError}
            url={url}
            preview={preview}
            fileName={file?.name ?? ''}
            isAuthTokenRequired={isImage && isAuthTokenRequired}
        />
    );

    return onPress ? (
        <PressableWithoutFeedback
            onPress={onPress}
            disabled={loadComplete}
            style={[styles.flex1, styles.flexRow, styles.alignSelfStretch]}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={isFileNameMasked ? translate('common.attachment') : file?.name || translate('attachmentView.unknownFilename')}
            sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_CAROUSEL.ITEM}
        >
            {children}
        </PressableWithoutFeedback>
    ) : (
        children
    );
}

export default AttachmentViewImage;
