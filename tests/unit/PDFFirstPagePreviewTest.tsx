import {act, render, screen} from '@testing-library/react-native';

import AttachmentView from '@components/Attachments/AttachmentView';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import runWhenPDFViewerIsReady from '@components/PDFView/runWhenPDFViewerIsReady.web';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const PDF_URL = 'https://example.com/chat-attachments/1/document.pdf';
const STORED_PREVIEW_URL = `${PDF_URL}.jpg.1024.jpg`;
const OTHER_PREVIEW_URL = 'https://example.com/chat-attachments/2/other.pdf.jpg.1024.jpg';
const PREVIEW_TEST_ID = 'first-page-preview';
const VIEWER_TEST_ID = 'pdf-viewer';

type PDFPreviewerProps = {onLoadError?: () => void};

const mockPDFPreviewer = jest.fn<void, [PDFPreviewerProps]>();

jest.mock('react-fast-pdf', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        PDFPreviewer: (props: PDFPreviewerProps) => {
            mockPDFPreviewer(props);
            return ReactModule.createElement(View, {testID: 'pdf-viewer'});
        },
    };
});
jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => '', {virtual: true});
jest.mock('react-pdf', () => ({pdfjs: {GlobalWorkerOptions: {}}, Document: () => null, Thumbnail: () => null}));

// Jest resolves the native implementations by default, so the web ones are loaded by their explicit file names
jest.mock('@components/Attachments/AttachmentView/AttachmentViewPdf', () =>
    jest.requireActual<Record<string, unknown>>('@components/Attachments/AttachmentView/AttachmentViewPdf/index.tsx'),
);
jest.mock('@components/PDFView', () => jest.requireActual<Record<string, unknown>>('@components/PDFView/index.web.tsx'));
jest.mock('@components/PDFView/PDFPasswordForm', () => () => null);
jest.mock('@components/PDFView/PDFFirstPagePreview.web', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return function MockPDFFirstPagePreview({uri}: {uri: string}) {
        return ReactModule.createElement(Text, {testID: 'first-page-preview'}, uri);
    };
});

// The test renderer has no DOM, so the viewer's container is not an HTML element and the watchers cannot read it
jest.mock('@libs/isHTMLElement', () => () => true);
jest.mock('@components/PDFView/focusPDFScrollerWhenReady.web', () => () => () => {});
jest.mock('@components/PDFView/runWhenPDFViewerIsReady.web', () => jest.fn(() => () => {}));

// Only the first PDF's preview is in the browser cache
jest.mock('@hooks/useCachedAuthImage', () => (uri: string | undefined, isEnabled: boolean) => ({
    cachedUri: isEnabled && uri === 'https://example.com/chat-attachments/1/document.pdf.jpg.1024.jpg' ? 'blob:stored-preview' : undefined,
    isChecking: false,
}));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useFirstRenderRoute', () => () => ({isFocused: false}));
jest.mock('@components/VideoPlayerContexts/PlaybackContext', () => ({
    usePlaybackActionsContext: () => ({updateCurrentURLAndReportID: jest.fn()}),
}));
jest.mock('@userActions/CanvasSize', () => ({retrieveMaxCanvasArea: jest.fn(), retrieveMaxCanvasHeight: jest.fn(), retrieveMaxCanvasWidth: jest.fn()}));

global.URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');

const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockedRunWhenPDFViewerIsReady = jest.mocked(runWhenPDFViewerIsReady);

function setLayout(shouldUseNarrowLayout: boolean) {
    mockedUseResponsiveLayout.mockReturnValue({...CONST.NAVIGATION_TESTS.DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE, shouldUseNarrowLayout});
}

async function openPDF(previewSource?: string) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <AttachmentView
                source={PDF_URL}
                previewSource={previewSource}
                file={{name: 'document.pdf'}}
                isUsedInAttachmentModal
                isFocused
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('preview of page 1 while a chat PDF loads on web', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
        setLayout(false);
    });

    it('shows the stored preview until the viewer is ready', async () => {
        // Given a PDF whose preview the chat has stored
        // When the user opens it on a wide layout
        await openPDF(STORED_PREVIEW_URL);

        // Then page 1 can be read while the viewer loads the PDF
        expect(screen.getByTestId(VIEWER_TEST_ID)).toBeOnTheScreen();
        expect(screen.getByTestId(PREVIEW_TEST_ID)).toHaveTextContent('blob:stored-preview');

        // When the viewer has drawn page 1 or shows the password form
        const onReady = mockedRunWhenPDFViewerIsReady.mock.calls.at(-1)?.[1];
        act(() => onReady?.());

        // Then the preview is gone, so it cannot cover the viewer
        expect(screen.queryByTestId(PREVIEW_TEST_ID)).not.toBeOnTheScreen();
        expect(screen.getByTestId(VIEWER_TEST_ID)).toBeOnTheScreen();
    });

    it('does not show the preview on a narrow layout', async () => {
        // Given a PDF whose preview the chat has stored
        setLayout(true);

        // When the user opens it on a narrow layout
        await openPDF(STORED_PREVIEW_URL);

        // Then only the viewer shows, because the preview could stand in another place than page 1
        expect(screen.getByTestId(VIEWER_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(PREVIEW_TEST_ID)).not.toBeOnTheScreen();
    });

    it.each([
        ['the preview is not stored', OTHER_PREVIEW_URL],
        ['the PDF has no preview source, like a receipt', undefined],
    ])('shows only the viewer when %s', async (_case, previewSource) => {
        // Given a PDF without a stored preview
        // When the user opens it
        await openPDF(previewSource);

        // Then the viewer loads it as before
        expect(screen.getByTestId(VIEWER_TEST_ID)).toBeOnTheScreen();
        expect(screen.queryByTestId(PREVIEW_TEST_ID)).not.toBeOnTheScreen();
        expect(mockedRunWhenPDFViewerIsReady).not.toHaveBeenCalled();
    });

    it('removes the preview when the PDF fails to load', async () => {
        // Given a PDF that shows its stored preview while it loads
        await openPDF(STORED_PREVIEW_URL);
        expect(screen.getByTestId(PREVIEW_TEST_ID)).toBeOnTheScreen();

        // When the PDF cannot be loaded
        act(() => mockPDFPreviewer.mock.calls.at(-1)?.[0].onLoadError?.());

        // Then the file view replaces the viewer and the preview, so the user does not take the picture for the PDF
        expect(screen.queryByTestId(PREVIEW_TEST_ID)).not.toBeOnTheScreen();
        expect(screen.queryByTestId(VIEWER_TEST_ID)).not.toBeOnTheScreen();
        expect(screen.getByText('document.pdf')).toBeOnTheScreen();
    });
});
