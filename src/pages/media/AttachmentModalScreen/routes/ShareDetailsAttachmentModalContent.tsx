import tryResolveUrlFromApiRoot from '@libs/tryResolveUrlFromApiRoot';
import {decodeURIComponentSafely} from '@libs/Url';

import type {AttachmentModalBaseContentProps} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/types';
import AttachmentModalContainer from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import type {AttachmentModalScreenProps} from '@pages/media/AttachmentModalScreen/types';

import type SCREENS from '@src/SCREENS';

import React from 'react';

import useDownloadAttachment from './hooks/useDownloadAttachment';
import useReportAttachmentModalType from './hooks/useReportAttachmentModalType';

function ShareDetailsAttachmentModalContent({route, navigation}: AttachmentModalScreenProps<typeof SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT>) {
    const {source: sourceParam, originalFileName: originalFileNameParam, headerTitle, onShow, onClose} = route.params;

    const source = Number(sourceParam) || (typeof sourceParam === 'string' ? tryResolveUrlFromApiRoot(decodeURIComponentSafely(sourceParam)) : undefined);
    const originalFileName = originalFileNameParam ?? '';

    const {downloadAttachment: onDownloadAttachment, downloadingSources} = useDownloadAttachment({});

    const contentProps: AttachmentModalBaseContentProps = {
        source,
        originalFileName,
        headerTitle,
        onDownloadAttachment,
        downloadingSources,
    };

    const modalType = useReportAttachmentModalType(source);
    return (
        <AttachmentModalContainer<typeof SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT>
            navigation={navigation}
            contentProps={contentProps}
            modalType={modalType}
            onShow={onShow}
            onClose={onClose}
        />
    );
}

export default ShareDetailsAttachmentModalContent;
