import {act, render} from '@testing-library/react-native';

import type PDFThumbnailProps from '@components/PDFThumbnail/types';
import type {PDFViewProps} from '@components/PDFView/types';

import {getRulesDocumentSourceURL} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import type {ComponentType} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const MOCK_JWT_AUTH_TOKEN = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';
const AUTHORIZATION_HEADER = {Authorization: `Bearer ${MOCK_JWT_AUTH_TOKEN}`};
const mockDocument = jest.fn<null, [{options?: {httpHeaders?: Record<string, string>}}]>(() => null);
const mockPDFPreviewer = jest.fn<null, [{options?: {httpHeaders?: Record<string, string>}}]>(() => null);
const mockNativePDF = jest.fn<null, [{source: {headers?: Record<string, string>}}]>(() => null);

jest.mock('pdfjs-dist/legacy/build/pdf.worker.min.mjs', () => '', {virtual: true});
jest.mock('react-pdf', () => ({
    pdfjs: {GlobalWorkerOptions: {}, PDFDataRangeTransport: class {}},
    Document: (props: {options?: {httpHeaders?: Record<string, string>}}) => mockDocument(props),
    Thumbnail: () => null,
}));
jest.mock('react-fast-pdf', () => ({PDFPreviewer: (props: {options?: {httpHeaders?: Record<string, string>}}) => mockPDFPreviewer(props)}));
jest.mock('react-native-pdf', () => (props: {source: {headers?: Record<string, string>}}) => mockNativePDF(props));
jest.mock('@components/PDFView/PDFPasswordForm', () => () => null);
jest.mock('@userActions/CanvasSize', () => ({retrieveMaxCanvasArea: jest.fn(), retrieveMaxCanvasHeight: jest.fn(), retrieveMaxCanvasWidth: jest.fn()}));

global.URL.createObjectURL = jest.fn(() => 'blob:pdf-worker');

const RULES_DOCUMENT_URL = getRulesDocumentSourceURL('https://s3.amazonaws.com/policy-documents/rules.pdf', '1', 'encryptedAuthToken');
const ATTACHMENT_URL = 'https://example.com/receipt.pdf';

beforeAll(() => Onyx.init({keys: ONYXKEYS}));

beforeEach(async () => {
    jest.clearAllMocks();
    await Onyx.set(ONYXKEYS.SESSION, {authToken: MOCK_JWT_AUTH_TOKEN});
    await waitForBatchedUpdates();
});

describe('PDFThumbnail authorization', () => {
    // Jest resolves the native implementation by default, so the web one is loaded by its explicit file name
    const WebPDFThumbnail = jest.requireActual<{default: ComponentType<PDFThumbnailProps>}>('@components/PDFThumbnail/index.web.tsx').default;
    const NativePDFThumbnail = jest.requireActual<{default: ComponentType<PDFThumbnailProps>}>('@components/PDFThumbnail/index.native.tsx').default;

    it.each([
        ['the rules document', RULES_DOCUMENT_URL, AUTHORIZATION_HEADER],
        ['a PDF outside the API', ATTACHMENT_URL, undefined],
    ])('sends the expected Authorization header for %s', (_case, previewSourceURL, expectedHeaders) => {
        // Given a session whose authToken is a JWT
        // When a PDF thumbnail is rendered on the web and on native
        render(<WebPDFThumbnail previewSourceURL={previewSourceURL} />);
        render(<NativePDFThumbnail previewSourceURL={previewSourceURL} />);

        // Then only the API request carries the JWT, so Cloudflare can validate it at the edge and other hosts never see it
        expect(mockDocument).toHaveBeenCalled();
        expect(mockDocument.mock.calls.at(-1)?.[0].options?.httpHeaders).toEqual(expectedHeaders);
        expect(mockNativePDF).toHaveBeenCalled();
        expect(mockNativePDF.mock.calls.at(-1)?.[0].source.headers).toEqual(expectedHeaders);
    });
});

describe('PDFView authorization on web', () => {
    const PDFView = jest.requireActual<{default: ComponentType<PDFViewProps>}>('@components/PDFView/index.web.tsx').default;

    it.each([
        ['the rules document', RULES_DOCUMENT_URL, AUTHORIZATION_HEADER],
        ['a PDF outside the API', ATTACHMENT_URL, undefined],
    ])('sends the expected Authorization header for %s', (_case, sourceURL, expectedHeaders) => {
        // Given a session whose authToken is a JWT
        // When a PDF is opened in the web viewer
        render(
            <PDFView
                sourceURL={sourceURL}
                onLoadComplete={jest.fn()}
            />,
        );

        // Then only the API request carries the JWT, so Cloudflare can validate it at the edge and other hosts never see it
        expect(mockPDFPreviewer).toHaveBeenCalled();
        expect(mockPDFPreviewer.mock.calls.at(-1)?.[0].options?.httpHeaders).toEqual(expectedHeaders);
    });

    it('keeps the same document options across rerenders of the same PDF', () => {
        // Given the rules document open in the web viewer
        const {rerender} = render(
            <PDFView
                sourceURL={RULES_DOCUMENT_URL}
                onLoadComplete={jest.fn()}
            />,
        );
        const initialOptions = mockPDFPreviewer.mock.calls.at(-1)?.[0].options;

        // When the viewer rerenders for a prop unrelated to the file
        rerender(
            <PDFView
                sourceURL={RULES_DOCUMENT_URL}
                onLoadComplete={jest.fn()}
                rotation={90}
            />,
        );

        // Then react-pdf gets the same options object, because a new one makes it reload the document
        expect(mockPDFPreviewer.mock.calls.length).toBeGreaterThan(1);
        expect(mockPDFPreviewer.mock.calls.at(-1)?.[0].options).toBe(initialOptions);
    });

    it('rebuilds the document options with the new token when the session token changes', async () => {
        // Given the rules document open in the web viewer
        render(
            <PDFView
                sourceURL={RULES_DOCUMENT_URL}
                onLoadComplete={jest.fn()}
            />,
        );
        const initialOptions = mockPDFPreviewer.mock.calls.at(-1)?.[0].options;

        // When the session gets a new authToken
        const refreshedAuthToken = `${MOCK_JWT_AUTH_TOKEN}.refreshed`;
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: refreshedAuthToken});
        });

        // Then react-pdf gets new options carrying the new token, so the PDF reloads with a valid JWT
        const updatedOptions = mockPDFPreviewer.mock.calls.at(-1)?.[0].options;
        expect(updatedOptions).not.toBe(initialOptions);
        expect(updatedOptions?.httpHeaders).toEqual({Authorization: `Bearer ${refreshedAuthToken}`});
    });
});
