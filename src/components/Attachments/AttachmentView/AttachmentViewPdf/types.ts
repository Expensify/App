import type {RotationDegrees} from 'react-fast-pdf';

import type {AttachmentViewProps} from '..';

type AttachmentViewPdfProps = Pick<AttachmentViewProps, 'file' | 'onPress' | 'isFocused' | 'onToggleKeyboard' | 'isUsedInAttachmentModal'> & {
    encryptedSourceUrl: string;

    /** URL of the picture of page 1 that the chat shows */
    previewSourceURL?: string;

    onLoadComplete: (path: string) => void;

    /** Triggered when the PDF's onScaleChanged event is triggered */
    onScaleChanged?: (scale: number) => void;

    /** Triggered when the PDF fails to load */
    onLoadError?: () => void;

    isUsedAsChatAttachment?: boolean;

    /** Controlled rotation angle for the PDF */
    rotation?: RotationDegrees;
};

export default AttachmentViewPdfProps;
