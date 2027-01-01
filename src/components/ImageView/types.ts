import type {Attachment} from '@components/Attachments/types';
import type {ZoomRange} from '@components/MultiGestureCanvas/types';

import type {AttachmentPreview} from '@libs/AttachmentThumbnailUtils';

import type {StyleProp, ViewStyle} from 'react-native';

type ImageViewProps = Pick<Attachment, 'attachmentID'> & {
    /** Whether source url requires authentication */
    isAuthTokenRequired?: boolean;

    /** URL to full-sized image, or a static image asset on native */
    url: string | number;

    /** Already cached thumbnail of the same image, shown instead of a spinner until the full image loads */
    preview?: AttachmentPreview;

    fileName: string;

    /** Handles errors while displaying the image */
    onError?: () => void;

    style?: StyleProp<ViewStyle>;

    /** Range of zoom that can be applied to the content by pinching or double tapping. */
    zoomRange?: ZoomRange;
};

export default ImageViewProps;
