import PDFView from '@components/PDFView';

import React from 'react';

import type AttachmentViewPdfProps from './types';

function AttachmentViewPdf({
    file,
    encryptedSourceUrl,
    isFocused,
    onPress,
    onScaleChanged,
    onToggleKeyboard,
    onLoadComplete,
    isUsedInAttachmentModal,
    isUsedAsChatAttachment,
    onLoadError,
    rotation,
}: AttachmentViewPdfProps) {
    return (
        <PDFView
            onPress={onPress}
            isFocused={isFocused}
            sourceURL={encryptedSourceUrl}
            fileName={file?.name}
            onScaleChanged={onScaleChanged}
            onToggleKeyboard={onToggleKeyboard}
            onLoadComplete={onLoadComplete}
            isUsedInAttachmentModal={isUsedInAttachmentModal}
            isUsedAsChatAttachment={isUsedAsChatAttachment}
            onLoadError={onLoadError}
            rotation={rotation}
        />
    );
}

export default AttachmentViewPdf;
