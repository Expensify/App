import {fireEvent, render, screen} from '@testing-library/react-native';

import type {KeyboardAvoidingViewProps} from '@components/KeyboardAvoidingView/types';
import getPDFCacheFileName from '@components/PDFView/getPDFCacheFileName';
import PDFView from '@components/PDFView/index.native';

import {openTravelDotLink} from '@libs/openTravelDotLink';
import {getRulesDocumentSourceURL} from '@libs/PolicyUtils';
import shouldEnableAttachmentModalKeyboardAvoidance from '@libs/shouldEnableAttachmentModalKeyboardAvoidance';

import type ReactNative from 'react-native';
import type {PdfProps} from 'react-native-pdf';

import React from 'react';
import {Linking} from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';

const MOCK_JWT_AUTH_TOKEN = 'eyJhbGciOiJFUzI1NiJ9.eyJzdWIiOiIxIn0.c2Vzc2lvbg';

jest.mock('react-native-pdf', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    return function MockPDF({source, onPressLink, enableDoubleTapZoom, onError}: PdfProps) {
        return ReactModule.createElement('PDF', {testID: 'pdf', source, onPressLink, enableDoubleTapZoom, onError});
    };
});

jest.mock('@components/KeyboardAvoidingView', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return function MockKeyboardAvoidingView(props: KeyboardAvoidingViewProps) {
        return ReactModule.createElement(View, {...props, testID: 'password-keyboard-avoiding-view'});
    };
});
jest.mock('@components/LoadingIndicator', () => () => null);
jest.mock('@components/Pressable/PressableWithoutFeedback', () => () => null);
jest.mock('@components/PDFView/PDFPasswordForm', () => () => null);
jest.mock('@hooks/useKeyboardState', () => ({__esModule: true, default: () => ({isKeyboardShown: false})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => [key === jest.requireActual<{default: {SESSION: string}}>('@src/ONYXKEYS').default.SESSION ? MOCK_JWT_AUTH_TOKEN : '123'],
}));
jest.mock('@hooks/useResponsiveLayout', () => ({__esModule: true, default: () => ({shouldUseNarrowLayout: true})}));
jest.mock('@hooks/useSafeAreaPaddings', () => ({__esModule: true, default: () => ({insets: {top: 0, bottom: 0, left: 0, right: 0}})}));
jest.mock('@hooks/useStyleUtils', () => ({__esModule: true, default: () => ({getPDFViewStyle: () => ({})})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useWindowDimensions', () => ({__esModule: true, default: () => ({windowWidth: 400, windowHeight: 800})}));
jest.mock('@libs/openTravelDotLink', () => ({openTravelDotLink: jest.fn()}));
jest.mock('@libs/shouldEnableAttachmentModalKeyboardAvoidance', () => ({__esModule: true, default: jest.fn(() => true)}));

describe('native PDF annotation links', () => {
    let openURLSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        openURLSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it.each([
        'new-expensify://transition',
        'new-expensify://transition?email=stranger@example.com',
        'https://new.expensify.com/transition',
        // eslint-disable-next-line no-script-url -- Verify that untrusted script annotations are rejected.
        'javascript:alert(1)',
    ])('does not open annotation URL %s', (url) => {
        // Given a PDF rendered in the native attachment viewer
        render(
            <PDFView
                sourceURL="https://example.com/receipt.pdf"
                onLoadComplete={jest.fn()}
            />,
        );

        // When the reader presses an unsafe annotation
        fireEvent(screen.getByTestId('pdf'), 'pressLink', url);

        // Then neither operating-system nor travel navigation is triggered
        expect(openURLSpy).not.toHaveBeenCalled();
        expect(openTravelDotLink).not.toHaveBeenCalled();
    });

    it('opens an external web annotation', () => {
        // Given a PDF rendered in the native attachment viewer
        render(
            <PDFView
                sourceURL="https://example.com/receipt.pdf"
                onLoadComplete={jest.fn()}
            />,
        );

        // When the reader presses an external web link
        fireEvent(screen.getByTestId('pdf'), 'pressLink', 'https://example.com/receipt');

        // Then the existing URL-opening behavior is preserved
        expect(openURLSpy).toHaveBeenCalledWith('https://example.com/receipt');
    });

    it('preserves authenticated travel links', () => {
        // Given a PDF rendered with an active workspace
        render(
            <PDFView
                sourceURL="https://example.com/receipt.pdf"
                onLoadComplete={jest.fn()}
            />,
        );

        // When the reader presses an external travel link
        fireEvent(screen.getByTestId('pdf'), 'pressLink', 'https://travel.expensify.com/trips/123');

        // Then the existing travel authentication flow is used
        expect(openTravelDotLink).toHaveBeenCalledWith('123', '/trips/123');
        expect(openURLSpy).not.toHaveBeenCalled();
    });
});

describe('native PDF zoom', () => {
    it('enables double-tap zoom', () => {
        // Given a PDF rendered in the native attachment viewer
        render(
            <PDFView
                sourceURL="https://example.com/receipt.pdf"
                onLoadComplete={jest.fn()}
            />,
        );

        // When the native PDF component receives its props
        const pdf = screen.getByTestId('pdf');

        // Then double-tap zoom is explicitly enabled, because on the New Architecture an omitted prop is read as false
        expect(pdf.props.enableDoubleTapZoom).toBe(true);
    });
});

describe('native PDF password keyboard avoidance', () => {
    it.each([
        {context: 'iOS modal', shouldEnableScreenAvoidance: false, isUsedInAttachmentModal: true, expectedBehavior: 'padding', expectedAutomaticOffset: true},
        {context: 'iOS inline preview', shouldEnableScreenAvoidance: false, isUsedInAttachmentModal: false, expectedBehavior: undefined, expectedAutomaticOffset: false},
        {context: 'Android modal', shouldEnableScreenAvoidance: true, isUsedInAttachmentModal: true, expectedBehavior: undefined, expectedAutomaticOffset: false},
    ])('scopes password-form keyboard avoidance for $context', ({shouldEnableScreenAvoidance, isUsedInAttachmentModal, expectedBehavior, expectedAutomaticOffset}) => {
        // Given a PDF in a context that either retains screen avoidance or needs form-local avoidance
        jest.mocked(shouldEnableAttachmentModalKeyboardAvoidance).mockReturnValue(shouldEnableScreenAvoidance);
        render(
            <PDFView
                sourceURL="https://example.com/protected.pdf"
                onLoadComplete={jest.fn()}
                isUsedInAttachmentModal={isUsedInAttachmentModal}
            />,
        );

        // When the native reader requests a password
        fireEvent(screen.getByTestId('pdf'), 'error', new Error('Password required or incorrect password.'));

        // Then only iOS modal forms accommodate the keyboard locally, including the modal header offset
        const passwordKeyboardAvoidingView = screen.getByTestId('password-keyboard-avoiding-view');
        expect(passwordKeyboardAvoidingView.props.behavior).toBe(expectedBehavior);
        expect(passwordKeyboardAvoidingView.props.automaticOffset).toBe(expectedAutomaticOffset);
    });
});

describe('native PDF authorization', () => {
    it('sends a JWT authToken in the Authorization header for the rules document', () => {
        // Given a session whose authToken is a JWT
        // When the workspace rules document, which comes from the API, is opened
        render(
            <PDFView
                sourceURL={getRulesDocumentSourceURL('https://s3.amazonaws.com/policy-documents/rules.pdf', '1', 'encryptedAuthToken')}
                onLoadComplete={jest.fn()}
            />,
        );

        // Then the PDF request carries the JWT in the header, so Cloudflare can validate it at the edge
        expect(screen.getByTestId('pdf')).toHaveProp('source', expect.objectContaining({headers: {Authorization: `Bearer ${MOCK_JWT_AUTH_TOKEN}`}}));
    });

    it('sends no Authorization header for a PDF outside the API', () => {
        // Given a session whose authToken is a JWT
        // When a PDF attachment from another host is opened
        render(
            <PDFView
                sourceURL="https://example.com/receipt.pdf"
                onLoadComplete={jest.fn()}
            />,
        );

        // Then the request has no header, so the token only goes to the API
        expect(screen.getByTestId('pdf')).toHaveProp('source', expect.objectContaining({headers: undefined}));
    });
});

describe('native PDF storage', () => {
    const RECEIPT_URL = 'https://www.expensify.com/receipts/w_1.pdf';
    const getStoredPath = (sourceURL: string) => `${ReactNativeBlobUtil.fs.dirs.CacheDir}/${getPDFCacheFileName(sourceURL)}`;
    let unlinkSpy: jest.SpyInstance;

    beforeEach(() => {
        jest.clearAllMocks();
        unlinkSpy = jest.spyOn(ReactNativeBlobUtil.fs, 'unlink').mockResolvedValue(undefined);
    });

    it.each([
        ['a receipt', (token: string) => `${RECEIPT_URL}?encryptedAuthToken=${token}`, undefined],
        [
            'the rules document',
            (token: string) => getRulesDocumentSourceURL('https://s3.amazonaws.com/policy-documents/rules.pdf', '1', token),
            {Authorization: `Bearer ${MOCK_JWT_AUTH_TOKEN}`},
        ],
    ])('names the stored copy of %s without the session token', (_case, getSourceURL, headers) => {
        // Given a PDF that is open when the session changes
        const {rerender} = render(
            <PDFView
                sourceURL={getSourceURL('old')}
                onLoadComplete={jest.fn()}
            />,
        );
        const cacheFileName = getPDFCacheFileName(getSourceURL('old'));
        expect(screen.getByTestId('pdf')).toHaveProp('source', expect.objectContaining({uri: getSourceURL('old'), cacheFileName, headers}));

        // When its address gets the new token
        rerender(
            <PDFView
                sourceURL={getSourceURL('new')}
                onLoadComplete={jest.fn()}
            />,
        );

        // Then a download would use the new token and the same headers, but the stored copy keeps its name
        expect(screen.getByTestId('pdf')).toHaveProp('source', expect.objectContaining({uri: getSourceURL('new'), cacheFileName, headers}));
    });

    it('removes a stored file that is not a PDF', () => {
        // Given a PDF for which the server answered with an error page, which react-native-pdf stored
        const sourceURL = `${RECEIPT_URL}?encryptedAuthToken=expired`;
        const onLoadError = jest.fn();
        render(
            <PDFView
                sourceURL={sourceURL}
                onLoadComplete={jest.fn()}
                onLoadError={onLoadError}
            />,
        );

        // When the viewer can't open it
        fireEvent(screen.getByTestId('pdf'), 'error', new Error(`Load pdf failed. path=${getStoredPath(sourceURL)}`));

        // Then the file is removed, so the next session downloads the PDF instead of finding the error page again
        expect(unlinkSpy).toHaveBeenCalledTimes(1);
        expect(unlinkSpy).toHaveBeenCalledWith(getStoredPath(sourceURL));
        expect(onLoadError).toHaveBeenCalledTimes(1);
    });

    it('keeps the stored file of a protected PDF', () => {
        // Given a stored PDF that needs a password
        const onLoadError = jest.fn();
        render(
            <PDFView
                sourceURL={`${RECEIPT_URL}?encryptedAuthToken=token`}
                onLoadComplete={jest.fn()}
                onLoadError={onLoadError}
            />,
        );

        // When the viewer asks for the password
        fireEvent(screen.getByTestId('pdf'), 'error', new Error('Password required or incorrect password.'));

        // Then the file stays, because it opens as soon as the password is entered
        expect(unlinkSpy).not.toHaveBeenCalled();
        expect(onLoadError).not.toHaveBeenCalled();
    });

    it('never removes a PDF that the user picked', () => {
        // Given a PDF that is still a local file, because it was not sent yet
        const localURL = 'file:///documents/invoice.pdf';
        render(
            <PDFView
                sourceURL={localURL}
                onLoadComplete={jest.fn()}
            />,
        );

        // When the viewer can't open it
        fireEvent(screen.getByTestId('pdf'), 'error', new Error('Load pdf failed. path=/documents/invoice.pdf'));

        // Then only the name in the cache folder is cleared, where no copy of a local file exists
        expect(unlinkSpy).toHaveBeenCalledTimes(1);
        expect(unlinkSpy).toHaveBeenCalledWith(getStoredPath(localURL));
    });
});
