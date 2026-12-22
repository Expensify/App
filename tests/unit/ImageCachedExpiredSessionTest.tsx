import {act, render, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import Image from '@components/Image';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import activateReauthenticator from '@libs/actions/Session/AttachmentImageReauthenticator';

import {AttachmentStateContext} from '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ImageProps as ExpoImageProps} from 'expo-image';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const mockExpoImage = jest.fn<null, [props: ExpoImageProps]>(() => null);
jest.mock('expo-image', () => ({
    get Image() {
        return mockExpoImage;
    },
}));

jest.mock('@libs/actions/Session/AttachmentImageReauthenticator', () => ({__esModule: true, default: jest.fn()}));

// Jest picks the native files, and only web reads the cache
jest.mock('@components/Image/BaseImage', () => jest.requireActual<Record<string, unknown>>('@components/Image/BaseImage.web.tsx'));
jest.mock('@hooks/useCachedAuthImage', () => jest.requireActual<Record<string, unknown>>('@hooks/useCachedAuthImage/index.web.ts'));

const RECEIPT_SOURCE = {uri: `${CONFIG.EXPENSIFY.EXPENSIFY_URL}receipts/w_receipt.jpg.320.jpg`};
const CACHED_URI = 'blob:cached-receipt';

let mockCacheMatch: jest.Mock;
let mockRevokeObjectURL: jest.Mock;

function ThemeProviderWithLight({children}: {children: React.ReactNode}) {
    return <ThemeProvider theme="light">{children}</ThemeProvider>;
}

function renderReceipt(waitForSession: () => void) {
    return render(
        <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider, OnyxListItemProvider, LocaleContextProvider]}>
            {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- The custom Image wrapper does not support this prop. */}
            <Image
                source={RECEIPT_SOURCE}
                isAuthTokenRequired
                waitForSession={waitForSession}
            />
        </ComposeProviders>,
    );
}

const shownSource = () => mockExpoImage.mock.calls.at(-1)?.[0].source;

describe('Image with an expired session', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        mockCacheMatch = jest.fn().mockResolvedValue({blob: jest.fn().mockResolvedValue(new Blob(['image-data']))});
        Object.defineProperty(window, 'caches', {value: {open: jest.fn().mockResolvedValue({match: mockCacheMatch})}, writable: true, configurable: true});
        global.URL.createObjectURL = jest.fn(() => CACHED_URI);
        mockRevokeObjectURL = jest.fn();
        global.URL.revokeObjectURL = mockRevokeObjectURL;
        await Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'old', creationDate: Date.now() - CONST.SESSION_EXPIRATION_TIME_MS});
        await waitForBatchedUpdates();
    });

    it('shows a cached receipt right away and still asks for a new session', async () => {
        // Given a receipt downloaded earlier and a session too old to download it again
        const waitForSession = jest.fn();

        // When the receipt is shown
        renderReceipt(waitForSession);

        // Then the cached copy appears without a spinner, and the refresh still starts because other images may need it
        await waitFor(() => expect(shownSource()).toEqual({uri: CACHED_URI}));
        expect(waitForSession).not.toHaveBeenCalled();
        expect(activateReauthenticator).toHaveBeenCalledTimes(1);
    });

    it('reports the original URL as loaded', async () => {
        // Given a cached receipt opened in the attachment viewer
        const setAttachmentLoaded = jest.fn();
        render(
            <AttachmentStateContext.Provider value={{setAttachmentLoaded, clearAttachmentLoaded: jest.fn(), isAttachmentLoaded: () => false}}>
                <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider, OnyxListItemProvider, LocaleContextProvider]}>
                    {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- The custom Image wrapper does not support this prop. */}
                    <Image
                        source={RECEIPT_SOURCE}
                        isAuthTokenRequired
                        onLoad={jest.fn()}
                    />
                </ComposeProviders>
            </AttachmentStateContext.Provider>,
        );
        await waitFor(() => expect(shownSource()).toEqual({uri: CACHED_URI}));

        // When the image finishes loading
        const event = {cacheType: 'none' as const, source: {url: CACHED_URI, width: 100, height: 200, mediaType: null, isAnimated: false}};
        act(() => mockExpoImage.mock.calls.at(-1)?.[0].onLoad?.(event));

        // Then the viewer hears about the URL it knows, because it only offers Download for an image it knows has loaded
        expect(setAttachmentLoaded).toHaveBeenLastCalledWith(RECEIPT_SOURCE, true);
    });

    it('waits for a new session when the receipt is not cached', async () => {
        // Given a receipt that was never downloaded and an expired session
        mockCacheMatch.mockResolvedValue(undefined);
        const waitForSession = jest.fn();

        // When the receipt is shown
        renderReceipt(waitForSession);

        // Then it waits, because the server could reject the old token
        await waitFor(() => expect(waitForSession).toHaveBeenCalled());
        expect(mockExpoImage).not.toHaveBeenCalled();
        expect(activateReauthenticator).toHaveBeenCalledTimes(1);
    });

    it('keeps the cached receipt when the new session arrives', async () => {
        // Given a cached receipt on screen
        renderReceipt(jest.fn());
        await waitFor(() => expect(shownSource()).toEqual({uri: CACHED_URI}));

        // When the session is refreshed
        await Onyx.merge(ONYXKEYS.SESSION, {encryptedAuthToken: 'new', creationDate: Date.now()});
        await waitForBatchedUpdates();

        // Then the same copy stays, so the receipt doesn't blink or download again
        expect(shownSource()).toEqual({uri: CACHED_URI});
        expect(mockRevokeObjectURL).not.toHaveBeenCalled();
    });
});
