import {render} from '@testing-library/react-native';

import type BaseImageNative from '@components/Image/BaseImage.native';

import type {ImageSource} from 'expo-image';

import React from 'react';

// Jest resolves the bare module name to the .native file, so the web file is loaded by its full name
const BaseImageWeb = jest.requireActual<{default: typeof BaseImageNative}>('@components/Image/BaseImage.web.tsx').default;

const RECEIPT_URI = 'https://www.expensify.com/receipts/w_receipt.jpg';
const OTHER_RECEIPT_URI = 'https://www.expensify.com/receipts/w_other.jpg';
const PENDING_RECEIPT_URI = 'https://www.expensify.com/receipts/w_pending.jpg';

jest.mock('expo-image', () => ({
    Image: () => null,
}));

// An auth image shows one blob URL per receipt URI, whatever the headers object, like the real hook
jest.mock('@hooks/useCachedImageSource', () => ({
    __esModule: true,
    default: (source: ImageSource | undefined) => {
        if (!source?.headers) {
            return source;
        }
        // A receipt that isn't read yet has no blob URL, so the real hook returns null
        if (source.uri === PENDING_RECEIPT_URI) {
            return null;
        }
        return {uri: `blob:${source.uri}`};
    },
}));

function authSource(uri: string): ImageSource {
    return {uri, cacheKey: uri, headers: {encryptedAuthToken: 'token'}};
}

describe('BaseImage onLoadStart on web', () => {
    it('does not start loading again when the auth source is rebuilt for the same receipt', () => {
        // Given a receipt shown with auth headers
        const onLoadStart = jest.fn();
        const {rerender} = render(
            <BaseImageWeb
                source={authSource(RECEIPT_URI)}
                onLoadStart={onLoadStart}
            />,
        );
        expect(onLoadStart).toHaveBeenCalledTimes(1);

        // When the app goes offline, Image builds a new source object with new headers for the same receipt
        rerender(
            <BaseImageWeb
                source={authSource(RECEIPT_URI)}
                onLoadStart={onLoadStart}
            />,
        );

        // Then onLoadStart is not called again, because the view keeps the same blob URL and no onLoad would follow to end the spinner
        expect(onLoadStart).toHaveBeenCalledTimes(1);
    });

    it('starts loading again when the auth source points to another receipt', () => {
        // Given a receipt shown with auth headers
        const onLoadStart = jest.fn();
        const {rerender} = render(
            <BaseImageWeb
                source={authSource(RECEIPT_URI)}
                onLoadStart={onLoadStart}
            />,
        );

        // When the same view shows another receipt, as after replacing it
        rerender(
            <BaseImageWeb
                source={authSource(OTHER_RECEIPT_URI)}
                onLoadStart={onLoadStart}
            />,
        );

        // Then onLoadStart is called for the new file, which the view loads
        expect(onLoadStart).toHaveBeenCalledTimes(2);
    });

    it('starts loading as soon as an auth receipt mounts, while its file is still being read', () => {
        // Given a receipt whose file is still downloading, so it has no blob URL yet
        const onLoadStart = jest.fn();

        // When it mounts
        render(
            <BaseImageWeb
                source={authSource(PENDING_RECEIPT_URI)}
                onLoadStart={onLoadStart}
            />,
        );

        // Then onLoadStart is called right away, so the caller shows its spinner during the download instead of a blank image
        expect(onLoadStart).toHaveBeenCalledTimes(1);
    });

    it('starts loading again when an image without auth gets a new source object', () => {
        // Given an image that needs no auth token, so it has no blob URL
        const onLoadStart = jest.fn();
        const {rerender} = render(
            <BaseImageWeb
                source={{uri: RECEIPT_URI}}
                onLoadStart={onLoadStart}
            />,
        );

        // When it gets a new source object
        rerender(
            <BaseImageWeb
                source={{uri: RECEIPT_URI}}
                onLoadStart={onLoadStart}
            />,
        );

        // Then it behaves as before: each new source starts a load
        expect(onLoadStart).toHaveBeenCalledTimes(2);
    });

    it('does not start loading again when a cached copy is shown and the auth source is rebuilt', () => {
        // Given a receipt whose caller already has a local cached copy, so the view shows that copy instead of loading the source
        const onLoadStart = jest.fn();
        const {rerender} = render(
            <BaseImageWeb
                source={authSource(RECEIPT_URI)}
                cachedUri="blob:local-copy"
                onLoadStart={onLoadStart}
            />,
        );
        expect(onLoadStart).toHaveBeenCalledTimes(1);

        // When the app goes offline and the source is rebuilt with new headers, while the cached copy stays the same
        rerender(
            <BaseImageWeb
                source={authSource(RECEIPT_URI)}
                cachedUri="blob:local-copy"
                onLoadStart={onLoadStart}
            />,
        );

        // Then onLoadStart is not called again, because the view still shows the same cached copy and no onLoad would follow
        expect(onLoadStart).toHaveBeenCalledTimes(1);
    });
});
