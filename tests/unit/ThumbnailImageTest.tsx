import {act, render} from '@testing-library/react-native';

import ThumbnailImage from '@components/ThumbnailImage';

import {cacheThumbnailSize, getCachedThumbnailSize} from '@libs/AttachmentThumbnailUtils';

import React from 'react';

const mockUseThumbnailDimensions = jest.fn((width: number, height: number) => ({thumbnailDimensionsStyles: {width, height}}));
let mockOnMeasure: ((dimensions: {width: number; height: number}) => void) | undefined;

jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useStyleUtils', () => () => ({}));
jest.mock('@hooks/useTheme', () => () => ({border: '#000'}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useThumbnailDimensions', () => (width: number, height: number) => mockUseThumbnailDimensions(width, height));
jest.mock('@components/ImageWithSizeCalculation', () => ({
    __esModule: true,
    default: ({onMeasure}: {onMeasure: typeof mockOnMeasure}) => {
        mockOnMeasure = onMeasure;
        return null;
    },
}));

describe('ThumbnailImage', () => {
    beforeEach(() => {
        mockUseThumbnailDimensions.mockClear();
        mockOnMeasure = undefined;
    });

    it('uses dimensions for the current URL when a recycled row shows another image', () => {
        // Given a measured thumbnail for the first image.
        const view = render(
            <ThumbnailImage
                previewSourceURL="https://example.com/first.png"
                isAuthTokenRequired={false}
            />,
        );
        act(() => mockOnMeasure?.({width: 400, height: 100}));
        expect(mockUseThumbnailDimensions).toHaveBeenLastCalledWith(400, 100);

        // When the same component instance is reused for a second image.
        view.rerender(
            <ThumbnailImage
                previewSourceURL="https://example.com/second.png"
                isAuthTokenRequired={false}
            />,
        );

        // Then the second image starts with its own dimensions, rather than the first image's.
        expect(mockUseThumbnailDimensions).toHaveBeenLastCalledWith(200, 200);

        // When the first image returns, its measured dimensions are restored from the URL cache.
        view.rerender(
            <ThumbnailImage
                previewSourceURL="https://example.com/first.png"
                isAuthTokenRequired={false}
            />,
        );
        expect(mockUseThumbnailDimensions).toHaveBeenLastCalledWith(400, 100);
    });

    it('remembers the thumbnail size even when it matches the size from the message', () => {
        // Given a small image whose thumbnail is drawn at the size the message already gives
        const url = 'https://example.com/small.jpg';
        render(
            <ThumbnailImage
                previewSourceURL={url}
                isAuthTokenRequired={false}
                imageWidth={768}
                imageHeight={1024}
            />,
        );

        // When the thumbnail loads and is measured
        act(() => mockOnMeasure?.({width: 768, height: 1024}));

        // Then its size is kept for the attachment view, which uses it to start the full download at its final size
        expect(getCachedThumbnailSize(url)).toEqual({width: 768, height: 1024});
    });

    it('starts a thumbnail that was measured before at its measured size', () => {
        // Given a thumbnail measured earlier in the session, for example before its row scrolled away and was unmounted
        const url = 'https://example.com/measured-before.jpg';
        cacheThumbnailSize(url, {width: 400, height: 100});

        // When it is drawn again
        render(
            <ThumbnailImage
                previewSourceURL={url}
                isAuthTokenRequired={false}
            />,
        );

        // Then it starts at the measured size, instead of the default one, so it doesn't jump once it loads
        expect(mockUseThumbnailDimensions).toHaveBeenLastCalledWith(400, 100);
    });
});
