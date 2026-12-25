import type {StyleProp, ViewStyle} from 'react-native';

type PDFThumbnailProps = {
    /** Source URL for the preview PDF */
    previewSourceURL: string;

    style?: StyleProp<ViewStyle>;

    /** Whether the PDF thumbnail can be loaded */
    enabled?: boolean;

    /** Fit policy for the PDF thumbnail */
    fitPolicy?: 0 | 1 | 2;

    /** Callback to call if PDF is password protected */
    onPassword?: () => void;

    /** Callback to call if PDF can't be loaded: `document` if it is corrupted, `worker` if the PDF.js worker couldn't be downloaded (web), so it was never checked */
    onLoadError?: (reason: 'document' | 'worker') => void;

    /** Callback to call if PDF is loaded, with the document's page count when the renderer provides it */
    onLoadSuccess?: (pageCount?: number) => void;
};

export default PDFThumbnailProps;
