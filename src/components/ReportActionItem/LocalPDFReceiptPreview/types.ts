import type {ReactNode} from 'react';

type LocalPDFReceiptPreviewProps = {
    /** Web-only content mounted once the PDF document is ready. */
    children?: ReactNode;

    /** Local URL of the PDF file to preview */
    sourceURL: string;

    /** Whether the preview should fill the full available height of its container */
    shouldUseFullHeight?: boolean;

    /** Called when the PDF fails to load */
    onLoadFailure?: () => void;

    /** Called when the PDF is password protected. If omitted on web, react-pdf asks for the password with a browser prompt */
    onPassword?: () => void;

    /** Called when the PDF loads successfully, with the document's page count when the renderer provides it */
    onLoadSuccess?: (pageCount?: number) => void;
};

export default LocalPDFReceiptPreviewProps;
