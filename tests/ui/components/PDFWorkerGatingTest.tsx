import {render, screen} from '@testing-library/react-native';

import type PDFThumbnailProps from '@components/PDFThumbnail/types';
import type {PDFViewProps} from '@components/PDFView/types';
import type LocalPDFReceiptPreviewProps from '@components/ReportActionItem/LocalPDFReceiptPreview/types';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

jest.mock('react-pdf', () => {
    const {Text: MockText} = jest.requireActual<{Text: ComponentType<{children: ReactNode}>}>('react-native');
    return {
        Document: () => <MockText>pdf-document</MockText>,
        Thumbnail: () => null,
        pdfjs: {GlobalWorkerOptions: {workerSrc: ''}},
    };
});
jest.mock('react-fast-pdf', () => {
    const {Text: MockText} = jest.requireActual<{Text: ComponentType<{children: ReactNode}>}>('react-native');
    return {PDFPreviewer: () => <MockText>pdf-document</MockText>};
});
jest.mock('@userActions/CanvasSize', () => ({
    retrieveMaxCanvasArea: jest.fn(),
    retrieveMaxCanvasHeight: jest.fn(),
    retrieveMaxCanvasWidth: jest.fn(),
}));
// Jest resolves the native PDFThumbnail; LocalPDFReceiptPreview needs the web one.
jest.mock('@components/PDFThumbnail', () => jest.requireActual<Record<string, unknown>>('@components/PDFThumbnail/index.web.tsx'));
jest.mock('@components/PDFThumbnail/PDFThumbnailError', () => {
    const {Text: MockText} = jest.requireActual<{Text: ComponentType<{children: ReactNode}>}>('react-native');
    return () => <MockText>pdf-error</MockText>;
});
jest.mock('@components/LoadingIndicator', () => {
    const {Text: MockText} = jest.requireActual<{Text: ComponentType<{children: ReactNode}>}>('react-native');
    return () => <MockText>loading</MockText>;
});

const mockPDFWorker = {status: 'ready'};
jest.mock('@hooks/usePDFWorker', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    function useMockPDFWorker(_source: string, onLoadError?: () => void) {
        useEffect(() => {
            if (mockPDFWorker.status !== 'failed') {
                return;
            }
            onLoadError?.();
            // Report once, like a download that failed
            // eslint-disable-next-line react-hooks/exhaustive-deps
        }, []);
        return mockPDFWorker.status;
    }
    return {__esModule: true, default: useMockPDFWorker};
});

const {default: PDFThumbnail} = jest.requireActual<{default: ComponentType<PDFThumbnailProps>}>('@components/PDFThumbnail/index.web.tsx');
const {default: PDFView} = jest.requireActual<{default: ComponentType<PDFViewProps>}>('@components/PDFView/index.web.tsx');
const {default: LocalPDFReceiptPreview} = jest.requireActual<{default: ComponentType<LocalPDFReceiptPreviewProps>}>('@components/ReportActionItem/LocalPDFReceiptPreview/index.web.tsx');

const SOURCE = 'blob:receipt.pdf';

// PDFView leaves the failure UI to its parent.
const components: Array<[string, (onError: () => void) => React.ReactElement, string | null]> = [
    [
        'PDFThumbnail',
        (onError) => (
            <PDFThumbnail
                previewSourceURL={SOURCE}
                onLoadError={onError}
            />
        ),
        'pdf-error',
    ],
    [
        'PDFView',
        (onError) => (
            <PDFView
                sourceURL={SOURCE}
                onLoadComplete={() => {}}
                onLoadError={onError}
            />
        ),
        null,
    ],
    [
        'LocalPDFReceiptPreview',
        (onError) => (
            <LocalPDFReceiptPreview
                sourceURL={SOURCE}
                onLoadFailure={onError}
            />
        ),
        'pdf-error',
    ],
];

it('reports a PDFThumbnail worker failure with the worker reason', () => {
    // Given a worker that can't be downloaded
    mockPDFWorker.status = 'failed';
    const onLoadError = jest.fn();

    // When the worker can't be loaded
    render(
        <PDFThumbnail
            previewSourceURL={SOURCE}
            onLoadError={onLoadError}
        />,
    );

    // Then the failure is reported as the worker's, not a broken PDF
    expect(onLoadError).toHaveBeenCalledWith('worker');
});

describe.each(components)('%s', (_name, renderComponent, failureText) => {
    it.each([
        ['loading', 'loading', 0],
        ['failed', failureText, 1],
        ['ready', 'pdf-document', 0],
    ])('when the PDF.js worker is %s, shows %s', (status, shownText, errorCalls) => {
        // Given the worker download state
        mockPDFWorker.status = status;
        const onError = jest.fn();

        // When the PDF is shown
        render(renderComponent(onError));

        // Then PDF.js renders only when ready, and a failure is reported
        if (shownText) {
            expect(screen.getByText(shownText)).toBeTruthy();
        }
        expect(screen.queryByText('pdf-document') !== null).toBe(status === 'ready');
        expect(onError).toHaveBeenCalledTimes(errorCalls);
    });
});
