import type {Attachment} from '@components/Attachments/types';
import type {ZoomRange} from '@components/MultiGestureCanvas/types';

import type {StyleProp, ViewStyle} from 'react-native';

type ImageViewProps = Pick<Attachment, 'attachmentID'> & {
    /** False for off-screen carousel items, which must not expose zoom controls. */
    isFocused?: boolean;
    /** Whether source url requires authentication */
    isAuthTokenRequired?: boolean;

    /** URL to full-sized image, or a static image asset on native */
    url: string | number;

    fileName: string;

    /** Handles errors while displaying the image */
    onError?: () => void;

    style?: StyleProp<ViewStyle>;

    /** Range of zoom that can be applied to the content by pinching or double tapping. */
    zoomRange?: ZoomRange;
};

export default ImageViewProps;
