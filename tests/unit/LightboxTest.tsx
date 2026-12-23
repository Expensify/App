import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import {AttachmentCarouselPagerActionsContext, AttachmentCarouselPagerStateContext} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import type {AttachmentCarouselPagerActionsContextType, AttachmentCarouselPagerStateContextType} from '@components/Attachments/AttachmentCarousel/Pager/types';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import Lightbox from '@components/Lightbox';

import {cacheThumbnailSize} from '@libs/AttachmentThumbnailUtils';
import type {AttachmentPreview} from '@libs/AttachmentThumbnailUtils';

import CONST from '@src/CONST';

import type ReactNative from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';

import createSharedValueMock from '../utils/createSharedValueMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Image', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    function MockImage({priority, testID, ...props}: {priority?: string; testID?: string}) {
        return MockReact.createElement(View, {
            testID: testID ?? 'image',
            accessibilityHint: priority ?? 'none',
            ...props,
        });
    }
    // Same comparator as the real Image: it only renders again when the source, the width or the recycling key changes,
    // so a test fails when the Lightbox relies on other props reaching an image it already rendered
    return {
        __esModule: true,
        default: MockReact.memo(
            MockImage,
            (prevProps: Record<string, unknown>, nextProps: Record<string, unknown>) =>
                prevProps.source === nextProps.source && prevProps.imageWidthToCalculateHeight === nextProps.imageWidthToCalculateHeight && prevProps.recyclingKey === nextProps.recyclingKey,
        ),
    };
});

jest.mock('@components/ActivityIndicator', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: () => MockReact.createElement(View, {testID: 'activity-indicator'})};
});

jest.mock('@components/ImageLoadTimeoutNotice', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View, Pressable} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: ({onRetry}: {onRetry: () => void}) =>
            MockReact.createElement(View, {testID: 'load-timeout-notice'}, MockReact.createElement(Pressable, {testID: 'retry-button', onPress: onRetry})),
    };
});

let mockIsOffline = false;

jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));

jest.mock('@components/Lightbox/numberOfConcurrentLightboxes', () => ({
    __esModule: true,
    default: 3,
}));

// The size the zoom canvas was last given, which sets how a pinch scales its content
let mockCanvasContentSize: {width: number; height: number} | undefined;

jest.mock('@components/MultiGestureCanvas', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: ({children, contentSize}: {children: React.ReactNode; contentSize?: {width: number; height: number}}) => {
            mockCanvasContentSize = contentSize;
            return MockReact.createElement(View, {testID: 'multi-gesture-canvas'}, children);
        },
        DEFAULT_ZOOM_RANGE: {min: 1, max: 5},
    };
});

function createPagerItems(count: number) {
    return Array.from({length: count}, (_, i) => ({
        source: `https://example.com/image-${i}.png`,
        previewSource: `https://example.com/image-${i}-preview.png`,
        index: i,
        isActive: false,
        attachmentID: `attachment-${i}`,
    }));
}

function createStateValue(activePage: number, itemCount: number): AttachmentCarouselPagerStateContextType {
    return {
        pagerItems: createPagerItems(itemCount),
        activePage,
        isPagerScrolling: createSharedValueMock(false),
        isScrollEnabled: createSharedValueMock(true),
        pagerRef: {current: null},
    };
}

function createActionsValue(): AttachmentCarouselPagerActionsContextType {
    return {
        onTap: jest.fn(),
        onScaleChanged: jest.fn(),
        onSwipeDown: jest.fn(),
    };
}

async function renderLightboxInCarousel(
    attachmentID: string | undefined,
    uri: string,
    stateValue: AttachmentCarouselPagerStateContextType,
    actionsValue: AttachmentCarouselPagerActionsContextType,
    preview?: AttachmentPreview,
) {
    render(
        <AttachmentCarouselPagerStateContext.Provider value={stateValue}>
            <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                <Lightbox
                    attachmentID={attachmentID}
                    uri={uri}
                    preview={preview}
                />
            </AttachmentCarouselPagerActionsContext.Provider>
        </AttachmentCarouselPagerStateContext.Provider>,
    );

    await waitForBatchedUpdatesWithAct();

    fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {
        nativeEvent: {layout: {width: 400, height: 800}},
    });

    await waitForBatchedUpdatesWithAct();
}

describe('Lightbox', () => {
    describe('page resolution with missing attachmentID', () => {
        it('should resolve page correctly using source fallback when attachmentID is undefined', async () => {
            const stateValue: AttachmentCarouselPagerStateContextType = {
                pagerItems: [
                    {source: 'https://example.com/a.png', index: 0, isActive: false, attachmentID: undefined},
                    {source: 'https://example.com/b.png', index: 1, isActive: false, attachmentID: undefined},
                    {source: 'https://example.com/c.png', index: 2, isActive: true, attachmentID: undefined},
                ],
                activePage: 2,
                isPagerScrolling: createSharedValueMock(false),
                isScrollEnabled: createSharedValueMock(true),
                pagerRef: {current: null},
            };
            const actionsValue = createActionsValue();

            // Lightbox for the 3rd image (index 2) should resolve to page 2, not page 0
            await renderLightboxInCarousel(undefined, 'https://example.com/c.png', stateValue, actionsValue);

            // The active page lightbox should render the multi-gesture-canvas
            expect(screen.getByTestId('multi-gesture-canvas')).toBeTruthy();
        });
    });

    describe('page resolution when attachment is not found in pagerItems', () => {
        it('should fall back to page 0 and still render when findIndex returns -1', async () => {
            const stateValue = createStateValue(0, 5);
            const actionsValue = createActionsValue();

            // Use an attachmentID and uri that don't match any pagerItem — findIndex returns -1, should fallback to page 0
            await renderLightboxInCarousel('non-existent-id', 'https://example.com/unknown.png', stateValue, actionsValue);

            // Page 0 === activePage 0, so this should be active and render the lightbox
            expect(screen.getByTestId('multi-gesture-canvas')).toBeTruthy();
            expect(screen.getAllByTestId('image').length).toBeGreaterThan(0);
        });
    });

    describe('fallback rendering range', () => {
        it('should not render any image for distant pages outside FALLBACK_OFFSET range', async () => {
            const stateValue = createStateValue(15, 30);
            const actionsValue = createActionsValue();

            await renderLightboxInCarousel('attachment-0', 'https://example.com/image-0.png', stateValue, actionsValue);

            expect(screen.queryAllByTestId('image')).toHaveLength(0);
        });

        it('should render fallback image for pages within FALLBACK_OFFSET range', async () => {
            const stateValue = createStateValue(15, 30);
            const actionsValue = createActionsValue();

            await renderLightboxInCarousel('attachment-13', 'https://example.com/image-13.png', stateValue, actionsValue);

            expect(screen.getAllByTestId('image').length).toBeGreaterThan(0);
        });

        it('should render lightbox image for the active page', async () => {
            const stateValue = createStateValue(15, 30);
            const actionsValue = createActionsValue();

            await renderLightboxInCarousel('attachment-15', 'https://example.com/image-15.png', stateValue, actionsValue);

            expect(screen.getByTestId('multi-gesture-canvas')).toBeTruthy();
            expect(screen.getAllByTestId('image').length).toBeGreaterThan(0);
        });
    });

    describe('image priority', () => {
        it('should assign HIGH priority to the active page image', async () => {
            const stateValue = createStateValue(5, 30);
            const actionsValue = createActionsValue();

            await renderLightboxInCarousel('attachment-5', 'https://example.com/image-5.png', stateValue, actionsValue);

            const images = screen.getAllByTestId('image');
            expect(images.length).toBeGreaterThan(0);
            for (const image of images) {
                expect(image.props.accessibilityHint).toBe(CONST.IMAGE_LOADING_PRIORITY.HIGH);
            }
        });

        it('should assign NORMAL priority to non-active pages within the lightbox visible range', async () => {
            const stateValue = createStateValue(5, 30);
            const actionsValue = createActionsValue();

            // attachment-4 is one page before active (5), within lightbox window (NUMBER_OF_CONCURRENT_LIGHTBOXES=3, offset=1)
            await renderLightboxInCarousel('attachment-4', 'https://example.com/image-4.png', stateValue, actionsValue);

            const images = screen.getAllByTestId('image');
            expect(images.length).toBeGreaterThan(0);
            for (const image of images) {
                expect(image.props.accessibilityHint).toBe(CONST.IMAGE_LOADING_PRIORITY.NORMAL);
            }
        });

        it('should assign LOW priority to fallback images outside the lightbox window', async () => {
            const stateValue = createStateValue(15, 30);
            const actionsValue = createActionsValue();

            // attachment-13 is 2 pages away from active (15), within FALLBACK_OFFSET but outside lightbox window (offset=1)
            await renderLightboxInCarousel('attachment-13', 'https://example.com/image-13.png', stateValue, actionsValue);

            const images = screen.getAllByTestId('image');
            expect(images.length).toBeGreaterThan(0);
            for (const image of images) {
                expect(image.props.accessibilityHint).toBe(CONST.IMAGE_LOADING_PRIORITY.LOW);
            }
        });
    });

    describe('image that never finishes loading', () => {
        beforeEach(() => {
            jest.useFakeTimers();
            mockIsOffline = false;
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        function renderStandaloneLightbox() {
            const onError = jest.fn();
            render(
                <Lightbox
                    uri="https://example.com/receipt.jpg"
                    onError={onError}
                />,
            );
            fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {
                nativeEvent: {layout: {width: 400, height: 800}},
            });
            return {onError};
        }

        it('stops the spinner and offers a retry when the load runs past the timeout', () => {
            // Given a lightbox whose image never emits onLoad or onError
            const {onError} = renderStandaloneLightbox();
            expect(screen.getByTestId('activity-indicator')).toBeTruthy();

            // When the spinner has been on screen for the whole timeout
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });

            // Then the spinner is replaced by a retry option, and the parent is not told the load failed
            expect(screen.queryByTestId('activity-indicator')).toBeNull();
            expect(screen.getByTestId('retry-button')).toBeTruthy();
            expect(onError).not.toHaveBeenCalled();
        });

        it('still shows an image that loads after the timeout', () => {
            // Given a load that already timed out
            const {onError} = renderStandaloneLightbox();
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });
            expect(screen.getByTestId('retry-button')).toBeTruthy();

            // When the slow load finally finishes
            fireEvent(screen.getByTestId('image'), 'load', {nativeEvent: {width: 100, height: 100}});

            // Then the timeout notice goes away and no failure is reported
            expect(screen.queryByTestId('retry-button')).toBeNull();
            expect(onError).not.toHaveBeenCalled();
        });

        it('restarts the load and the timer when retry is pressed', () => {
            // Given a load that already timed out
            const {onError} = renderStandaloneLightbox();
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });

            // When the user presses retry
            fireEvent.press(screen.getByTestId('retry-button'));

            // Then the spinner shows again on a remounted image and gets a fresh timeout
            expect(screen.getByTestId('activity-indicator')).toBeTruthy();
            expect(screen.queryByTestId('retry-button')).toBeNull();
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });
            expect(screen.getByTestId('retry-button')).toBeTruthy();
            expect(onError).not.toHaveBeenCalled();
        });

        it('keeps the timeout notice when a stalled load later errors', () => {
            // Given a load that already timed out
            const {onError} = renderStandaloneLightbox();
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });

            // When the transport finally gives up and the image reports an error
            fireEvent(screen.getByTestId('image'), 'error');

            // Then the user still sees the timeout notice, since a slow load is not a missing attachment
            expect(screen.getByTestId('retry-button')).toBeTruthy();
            expect(onError).not.toHaveBeenCalled();
        });

        it('hides the spinner when the image fails to load', () => {
            // Given a lightbox whose image is loading
            const {onError} = renderStandaloneLightbox();

            // When the image reports an error
            fireEvent(screen.getByTestId('image'), 'error');

            // Then the spinner goes away instead of spinning over the parent's error UI
            expect(onError).toHaveBeenCalledTimes(1);
            expect(screen.queryByTestId('activity-indicator')).toBeNull();
        });

        it('does not report a timeout for an image that loads before the timeout', () => {
            // Given a lightbox whose image is loading
            const {onError} = renderStandaloneLightbox();

            // When the image loads and the timeout then passes
            fireEvent(screen.getByTestId('image'), 'load', {nativeEvent: {width: 100, height: 100}});
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });

            // Then the timer was cleared with the spinner and never reports an error
            expect(screen.queryByTestId('activity-indicator')).toBeNull();
            expect(onError).not.toHaveBeenCalled();
        });

        it('does not report a timeout while offline', () => {
            // Given the device is offline while the lightbox image is loading
            mockIsOffline = true;
            const {onError} = renderStandaloneLightbox();

            // When the timeout passes
            act(() => {
                jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
            });

            // Then no timeout notice is offered, so the image can still load once the device is back online
            expect(screen.queryByTestId('retry-button')).toBeNull();
            expect(onError).not.toHaveBeenCalled();
        });
    });
});

describe('Lightbox chat thumbnail', () => {
    const PREVIEW = {uri: 'https://example.com/photo.jpg.1024.jpg', fullImageLongerSide: 4000};
    // The Lightbox keeps the size of every image it loaded for the whole session, so each test gets its own URL
    // and starts without a known size
    let FULL_URI = '';
    let imageCount = 0;

    beforeEach(() => {
        jest.useFakeTimers();
        mockIsOffline = false;
        imageCount += 1;
        FULL_URI = `https://example.com/photo-${imageCount}.jpg`;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    function findImage(uri: string) {
        return screen.queryAllByTestId('image').find((element) => (element.props as {source?: {uri?: string}}).source?.uri === uri);
    }

    function getImage(uri: string) {
        const image = findImage(uri);
        if (!image) {
            throw new Error(`No image rendered for ${uri}`);
        }
        return image;
    }

    function renderStandaloneLightbox() {
        render(
            <Lightbox
                uri={FULL_URI}
                preview={PREVIEW}
            />,
        );
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {
            nativeEvent: {layout: {width: 400, height: 800}},
        });
    }

    function getFlatStyle(element: {props: {style?: ReactNative.StyleProp<ReactNative.ViewStyle>}}) {
        return StyleSheet.flatten(element.props.style);
    }

    /** The copy of the full image drawn above the canvas, without gestures, while a carousel page loads */
    function getFallbackImage() {
        const canvasImages = within(screen.getByTestId('multi-gesture-canvas')).queryAllByTestId('image');
        const fallbackImage = screen.queryAllByTestId('image').find((image) => !canvasImages.includes(image));
        if (!fallbackImage) {
            throw new Error('No fallback image rendered');
        }
        return fallbackImage;
    }

    /** Opacity of the view that shows or hides the zoom canvas */
    function getCanvasOpacity() {
        let element = screen.getByTestId('multi-gesture-canvas').parent;
        while (element) {
            const style = getFlatStyle(element);
            if (style?.opacity !== undefined) {
                return style.opacity;
            }
            element = element.parent;
        }
        return undefined;
    }

    function loadThumbnail() {
        fireEvent(getImage(PREVIEW.uri), 'load', {nativeEvent: {width: 768, height: 1024}});
    }

    it('shows the thumbnail instead of the spinner and removes it after the full image is drawn', () => {
        // Given an image the chat already showed as a thumbnail, whose full file is still downloading
        renderStandaloneLightbox();

        // Then the spinner shows until the thumbnail has its size, so the user never sees an empty screen
        expect(screen.getByTestId('activity-indicator')).toBeTruthy();

        // When the cached thumbnail loads
        loadThumbnail();

        // Then the user sees the thumbnail without a spinner over it
        expect(screen.queryByTestId('activity-indicator')).toBeNull();
        expect(findImage(PREVIEW.uri)).toBeTruthy();

        // When the full image loads
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 3000, height: 4000}});
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY);
        });

        // Then the thumbnail stays, because iOS draws a large image a few frames after it loads
        expect(findImage(PREVIEW.uri)).toBeTruthy();

        // When the full image is drawn
        fireEvent(getImage(FULL_URI), 'display');

        // Then the thumbnail stays for the whole removal delay to cover the frames the full image takes to show, and then goes away
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY - 1);
        });
        expect(findImage(PREVIEW.uri)).toBeTruthy();
        act(() => {
            jest.advanceTimersByTime(1);
        });
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('shows an image without a thumbnail at its size once it loads', () => {
        // Given an image with no thumbnail and no known size, such as a PNG opened for the first time
        const uri = 'https://example.com/no-thumbnail.png';
        render(<Lightbox uri={uri} />);
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});

        // When the image loads
        fireEvent(getImage(uri), 'load', {nativeEvent: {width: 3000, height: 4000}});

        // Then it takes its own size instead of staying at the invisible placeholder size, which needs the image to get
        // new props after it first rendered
        expect(getFlatStyle(getImage(uri))).toEqual({width: 3000, height: 4000});
    });

    it('starts the full download at its final size once the thumbnail gives it', () => {
        // Given an image whose thumbnail the chat hasn't measured, so its size is unknown when the attachment view opens
        renderStandaloneLightbox();

        // Then the full image waits for the thumbnail, because starting at a placeholder size and resizing the view later
        // makes iOS and Android start the download again
        expect(findImage(FULL_URI)).toBeUndefined();

        // When the thumbnail loads
        loadThumbnail();

        // Then the full download starts at the size the full image will have
        expect(getFlatStyle(getImage(FULL_URI))).toEqual({width: 3000, height: 4000});
    });

    it('starts the full download without waiting when the thumbnail fails', () => {
        // Given an image whose thumbnail size is unknown
        renderStandaloneLightbox();

        // When the thumbnail fails to load
        fireEvent(getImage(PREVIEW.uri), 'error');

        // Then the full image starts downloading at once, since no size is coming
        expect(findImage(FULL_URI)).toBeTruthy();
    });

    it('keeps the size the full download started with when the thumbnail is slow', () => {
        // Given an image whose thumbnail size is unknown and whose thumbnail takes longer than the full image waits
        renderStandaloneLightbox();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ATTACHMENT_PREVIEW_SIZE_WAIT_TIMEOUT);
        });
        const sizeWhenDownloadStarted = getFlatStyle(getImage(FULL_URI));

        // When the thumbnail loads while the full image is still downloading
        loadThumbnail();

        // Then the full image keeps its size, because resizing it would start the download again, and the thumbnail is not
        // drawn on the canvas, since it couldn't take the full image's size there
        expect(getFlatStyle(getImage(FULL_URI))).toEqual(sizeWhenDownloadStarted);
        expect(screen.getByTestId('activity-indicator')).toBeTruthy();

        // When the full image loads
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 3000, height: 4000}});

        // Then it takes its real size
        expect(getFlatStyle(getImage(FULL_URI))).toEqual({width: 3000, height: 4000});
    });

    it('starts a retried download at the size the thumbnail gave', () => {
        // Given a full image that started without a size because the thumbnail was slow, and then stalled
        renderStandaloneLightbox();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ATTACHMENT_PREVIEW_SIZE_WAIT_TIMEOUT);
        });
        loadThumbnail();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // When the user retries
        fireEvent.press(screen.getByTestId('retry-button'));

        // Then the new download starts at the size the thumbnail now gives, so the thumbnail covers it on the canvas
        expect(getFlatStyle(getImage(FULL_URI))).toEqual({width: 3000, height: 4000});
        expect(screen.queryByTestId('activity-indicator')).toBeNull();
    });

    it('starts the full download at once when the image size is already known', () => {
        // Given an image that was opened before, so the attachment view already knows its size
        const {unmount} = render(<Lightbox uri={FULL_URI} />);
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 3000, height: 4000}});
        unmount();

        // When it opens again with a thumbnail
        renderStandaloneLightbox();

        // Then the full download starts right away at its size, without waiting for the thumbnail
        expect(getFlatStyle(getImage(FULL_URI))).toEqual({width: 3000, height: 4000});
    });

    it('keeps the thumbnail instead of the retry notice when the download is slow', () => {
        // Given a thumbnail on screen while the full image never sends a byte
        renderStandaloneLightbox();
        loadThumbnail();

        // When the download runs past the timeout
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then the user keeps seeing the thumbnail, which is readable while the full image is still on its way, and no timeout notice covers it
        expect(screen.queryByTestId('load-timeout-notice')).toBeNull();
        expect(findImage(PREVIEW.uri)).toBeTruthy();
    });

    it('draws the thumbnail inside the zoom canvas, so pinching zooms it before the full image arrives', () => {
        // Given an image whose full file is still downloading
        renderStandaloneLightbox();

        // When the cached thumbnail loads
        loadThumbnail();

        // Then the thumbnail sits in the same zoom canvas as the full image, so a pinch moves it and the full image takes over at the same zoom
        expect(
            within(screen.getByTestId('multi-gesture-canvas'))
                .queryAllByTestId('image')
                .some((image) => (image.props as {source?: {uri?: string}}).source?.uri === PREVIEW.uri),
        ).toBe(true);
        // Then the canvas is visible and has the full image's size, although it stays hidden for the full image until that one loads
        expect(getCanvasOpacity()).toBe(1);
        expect(mockCanvasContentSize).toEqual({width: 3000, height: 4000});
    });

    it('gives the full image its final size from the start when the chat already measured the thumbnail', () => {
        // Given a thumbnail the chat already drew and measured
        const uri = 'https://example.com/measured.jpg';
        const preview = {uri: 'https://example.com/measured.jpg.1024.jpg', fullImageLongerSide: 4000};
        cacheThumbnailSize(preview.uri, {width: 768, height: 1024});

        // When the attachment view opens while the full image downloads
        render(
            <Lightbox
                uri={uri}
                preview={preview}
            />,
        );
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        const sizeBeforeThumbnailLoads = getFlatStyle(getImage(uri));
        const isSpinnerShownBeforeThumbnailLoads = !!screen.queryByTestId('activity-indicator');
        fireEvent(getImage(preview.uri), 'load', {nativeEvent: {width: 768, height: 1024}});

        // Then the full image has the size of the full file at once and keeps it when the thumbnail loads,
        // because iOS and Android start the download again when the image view is resized
        expect(sizeBeforeThumbnailLoads).toEqual({width: 3000, height: 4000});
        expect(getFlatStyle(getImage(uri))).toEqual({width: 3000, height: 4000});
        // Then the spinner covers the moment before the thumbnail is drawn, since a known size alone shows nothing
        expect(isSpinnerShownBeforeThumbnailLoads).toBe(true);
        expect(screen.queryByTestId('activity-indicator')).toBeNull();
    });

    it('keeps the spinner and the retry notice when the thumbnail itself cannot load', () => {
        // Given an image whose thumbnail never loads and whose full file never sends a byte
        renderStandaloneLightbox();

        // When the download runs past the timeout
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then the user can retry, the same way as without a thumbnail, since there is nothing on screen to look at,
        // and the thumbnail is no longer drawn, so a late one doesn't cover the notice
        expect(screen.getByTestId('retry-button')).toBeTruthy();
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('requests the thumbnail with the token, as chat attachments need it', () => {
        // Given a chat attachment, which only loads with the user's token
        render(
            <Lightbox
                uri={FULL_URI}
                preview={PREVIEW}
                isAuthTokenRequired
            />,
        );
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});

        // When the thumbnail loads
        loadThumbnail();

        // Then it is requested with the token, like the full image, or the server would refuse it and the spinner would come back
        expect((getImage(PREVIEW.uri).props as {isAuthTokenRequired?: boolean}).isAuthTokenRequired).toBe(true);
    });

    it('takes the real size of the full image when it differs from the size estimated from the message', () => {
        // Given a full image that started at the size estimated from its thumbnail and the message
        renderStandaloneLightbox();
        loadThumbnail();
        expect(getFlatStyle(getImage(FULL_URI))).toEqual({width: 3000, height: 4000});

        // When the full image loads with another size, for example because the message carried an outdated one
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 2000, height: 4000}});

        // Then the image takes its real size, so it isn't stretched to the estimate
        expect(getFlatStyle(getImage(FULL_URI))).toEqual({width: 2000, height: 4000});
    });

    it('removes the thumbnail when the full image fails to load', () => {
        // Given a thumbnail on screen while the full image downloads
        renderStandaloneLightbox();
        loadThumbnail();

        // When the full image fails
        fireEvent(getImage(FULL_URI), 'error');

        // Then the thumbnail goes away, so it doesn't hide that the attachment could not be opened
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('shows the thumbnail again when the user comes back to a page that was unloaded', async () => {
        // Given a carousel page that showed its thumbnail and then its full image
        jest.useRealTimers();
        const actionsValue = createActionsValue();
        const renderPage = (activePage: number) => (
            <AttachmentCarouselPagerStateContext.Provider value={createStateValue(activePage, 5)}>
                <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                    <Lightbox
                        attachmentID="attachment-1"
                        uri={FULL_URI}
                        preview={PREVIEW}
                    />
                </AttachmentCarouselPagerActionsContext.Provider>
            </AttachmentCarouselPagerStateContext.Provider>
        );
        const {rerender} = render(renderPage(1));
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        await waitForBatchedUpdatesWithAct();
        loadThumbnail();
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 3000, height: 4000}});
        fireEvent(getImage(FULL_URI), 'display');
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY);
            });
        });
        expect(findImage(PREVIEW.uri)).toBeUndefined();

        // When the user swipes far enough away for the page to unload its full image, and then comes back
        rerender(renderPage(3));
        await waitForBatchedUpdatesWithAct();
        rerender(renderPage(1));
        await waitForBatchedUpdatesWithAct();

        // Then the thumbnail covers the wait for the full image again, instead of a spinner
        expect(findImage(PREVIEW.uri)).toBeTruthy();

        // When the full image loads again but is not drawn yet
        loadThumbnail();
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 3000, height: 4000}});
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY);
            });
        });

        // Then the thumbnail stays until the new full image is drawn, since the first draw was for the unloaded page
        expect(findImage(PREVIEW.uri)).toBeTruthy();
    });

    it('does not show the thumbnail on a neighbor page that already drew its full image', async () => {
        // Given a carousel where this image is the next page and has already preloaded and drawn its full image
        jest.useRealTimers();
        const actionsValue = createActionsValue();
        const renderPage = (activePage: number) => (
            <AttachmentCarouselPagerStateContext.Provider value={createStateValue(activePage, 3)}>
                <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                    <Lightbox
                        attachmentID="attachment-1"
                        uri={FULL_URI}
                        preview={PREVIEW}
                    />
                </AttachmentCarouselPagerActionsContext.Provider>
            </AttachmentCarouselPagerStateContext.Provider>
        );
        const {rerender} = render(renderPage(0));
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        await waitForBatchedUpdatesWithAct();
        fireEvent(getImage(FULL_URI), 'load', {nativeEvent: {width: 3000, height: 4000}});
        fireEvent(getImage(FULL_URI), 'display');

        // When the user swipes to it
        rerender(renderPage(1));
        await waitForBatchedUpdatesWithAct();

        // Then the sharp image is shown at once, and the thumbnail is not drawn at all, since there is no wait left to cover
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('preloads a neighbor page at once and keeps that download when the page becomes active', async () => {
        // Given a carousel where this image is the next page and its thumbnail size is unknown
        jest.useRealTimers();
        const actionsValue = createActionsValue();
        const renderPage = (activePage: number) => (
            <AttachmentCarouselPagerStateContext.Provider value={createStateValue(activePage, 3)}>
                <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                    <Lightbox
                        attachmentID="attachment-1"
                        uri={FULL_URI}
                        preview={PREVIEW}
                    />
                </AttachmentCarouselPagerActionsContext.Provider>
            </AttachmentCarouselPagerStateContext.Provider>
        );
        const {rerender} = render(renderPage(0));
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        await waitForBatchedUpdatesWithAct();

        // Then the neighbor starts its full download at once instead of waiting for a thumbnail it doesn't show
        const canvasImageBefore = within(screen.getByTestId('multi-gesture-canvas'))
            .getAllByTestId('image')
            .find((image) => (image.props as {source?: {uri?: string}}).source?.uri === FULL_URI);
        expect(canvasImageBefore).toBeTruthy();

        // When the user swipes to it while it is still downloading
        rerender(renderPage(1));
        await waitForBatchedUpdatesWithAct();

        // Then the same download keeps running, instead of being dropped to wait for the thumbnail and started again
        const canvasImageAfter = within(screen.getByTestId('multi-gesture-canvas'))
            .getAllByTestId('image')
            .find((image) => (image.props as {source?: {uri?: string}}).source?.uri === FULL_URI);
        expect(canvasImageAfter).toBe(canvasImageBefore);
    });

    it('waits for the thumbnail size again when the user comes back to a page that was unloaded', async () => {
        // Given a carousel page whose full image started without a size because the thumbnail was slow
        jest.useRealTimers();
        const actionsValue = createActionsValue();
        const renderPage = (activePage: number) => (
            <AttachmentCarouselPagerStateContext.Provider value={createStateValue(activePage, 5)}>
                <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                    <Lightbox
                        attachmentID="attachment-1"
                        uri={FULL_URI}
                        preview={PREVIEW}
                    />
                </AttachmentCarouselPagerActionsContext.Provider>
            </AttachmentCarouselPagerStateContext.Provider>
        );
        const {rerender} = render(renderPage(1));
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.TIMING.ATTACHMENT_PREVIEW_SIZE_WAIT_TIMEOUT + 50);
            });
        });
        expect(findImage(FULL_URI)).toBeTruthy();

        // When the user swipes far enough away for the page to unload its full image, and then comes back
        rerender(renderPage(3));
        await waitForBatchedUpdatesWithAct();
        rerender(renderPage(1));
        await waitForBatchedUpdatesWithAct();

        // Then the full image waits for the thumbnail again and starts at its size, instead of starting without one again
        const canvasImages = () => within(screen.getByTestId('multi-gesture-canvas')).queryAllByTestId('image');
        expect(canvasImages().some((image) => (image.props as {source?: {uri?: string}}).source?.uri === FULL_URI)).toBe(false);
        loadThumbnail();
        await waitForBatchedUpdatesWithAct();
        const canvasFullImage = canvasImages().find((image) => (image.props as {source?: {uri?: string}}).source?.uri === FULL_URI);
        expect(canvasFullImage && getFlatStyle(canvasFullImage)).toEqual({width: 3000, height: 4000});
    });

    it('keeps the sharp image of a neighbor page whose fallback already loaded it', async () => {
        // Given a carousel where this image is the next page, its thumbnail size is known from the chat, and the copy of the
        // full image drawn without gestures has already loaded, which is all a neighbor shows on Android and mobile web
        jest.useRealTimers();
        const preview = {uri: `${FULL_URI}.1024.jpg`, fullImageLongerSide: 4000};
        cacheThumbnailSize(preview.uri, {width: 768, height: 1024});
        const actionsValue = createActionsValue();
        const renderPage = (activePage: number) => (
            <AttachmentCarouselPagerStateContext.Provider value={createStateValue(activePage, 3)}>
                <AttachmentCarouselPagerActionsContext.Provider value={actionsValue}>
                    <Lightbox
                        attachmentID="attachment-1"
                        uri={FULL_URI}
                        preview={preview}
                    />
                </AttachmentCarouselPagerActionsContext.Provider>
            </AttachmentCarouselPagerStateContext.Provider>
        );
        const {rerender} = render(renderPage(0));
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {nativeEvent: {layout: {width: 400, height: 800}}});
        await waitForBatchedUpdatesWithAct();
        fireEvent(getFallbackImage(), 'load', {nativeEvent: {width: 3000, height: 4000}});

        // When the user swipes to it
        rerender(renderPage(1));
        await waitForBatchedUpdatesWithAct();

        // Then the sharp image stays on screen and no thumbnail replaces it, since there is no download left to cover
        expect(findImage(preview.uri)).toBeUndefined();
        const imagesAboveCanvas = screen.queryAllByTestId('image').filter((image) => !within(screen.getByTestId('multi-gesture-canvas')).queryAllByTestId('image').includes(image));
        expect(imagesAboveCanvas).toHaveLength(1);
    });

    it('keeps the sharp fallback on screen when the thumbnail was too slow to show', async () => {
        // Given a carousel page whose full image started without a size because the thumbnail was slow, so a spinner shows
        jest.useRealTimers();
        await renderLightboxInCarousel('attachment-1', FULL_URI, createStateValue(1, 3), createActionsValue(), PREVIEW);
        await act(async () => {
            await new Promise((resolve) => {
                setTimeout(resolve, CONST.TIMING.ATTACHMENT_PREVIEW_SIZE_WAIT_TIMEOUT + 50);
            });
        });
        loadThumbnail();
        await waitForBatchedUpdatesWithAct();

        // When the copy of the full image drawn without gestures loads, while it is visible
        fireEvent(getFallbackImage(), 'load', {nativeEvent: {width: 3000, height: 4000}});
        await waitForBatchedUpdatesWithAct();

        // Then the sharp image stays on screen, instead of being hidden again behind the softer thumbnail
        expect(findImage(PREVIEW.uri)).toBeUndefined();
        let fallbackContainer = getFallbackImage().parent;
        while (fallbackContainer && (fallbackContainer.props as {pointerEvents?: string}).pointerEvents === undefined) {
            fallbackContainer = fallbackContainer.parent;
        }
        expect(fallbackContainer && getFlatStyle(fallbackContainer)?.opacity).not.toBe(0);
    });

    it('keeps the thumbnail when the hidden fallback loads before the thumbnail is drawn', async () => {
        // Given a carousel page whose thumbnail size is known from the chat, so the thumbnail is placed before it loads
        jest.useRealTimers();
        const preview = {uri: `${FULL_URI}.1024.jpg`, fullImageLongerSide: 4000};
        cacheThumbnailSize(preview.uri, {width: 768, height: 1024});
        await renderLightboxInCarousel('attachment-1', FULL_URI, createStateValue(1, 3), createActionsValue(), preview);

        // When the hidden copy of the full image loads first, as it can when the file is already cached
        fireEvent(getFallbackImage(), 'load', {nativeEvent: {width: 394, height: 525}});
        await waitForBatchedUpdatesWithAct();
        fireEvent(getImage(preview.uri), 'load', {nativeEvent: {width: 768, height: 1024}});
        await waitForBatchedUpdatesWithAct();

        // Then the thumbnail still covers the wait for the full image on the canvas, instead of a spinner
        expect(findImage(preview.uri)).toBeTruthy();
        expect(screen.queryByTestId('activity-indicator')).toBeNull();
    });

    it('keeps the canvas size when the hidden fallback loads under the thumbnail', async () => {
        // Given a carousel page that shows its thumbnail on the canvas while its full image downloads twice: on the canvas and
        // in the hidden copy drawn without gestures
        jest.useRealTimers();
        await renderLightboxInCarousel('attachment-1', FULL_URI, createStateValue(1, 3), createActionsValue(), PREVIEW);
        loadThumbnail();
        await waitForBatchedUpdatesWithAct();

        // When the hidden copy loads first and reports a small size, which Android does with the size it decoded the image at
        fireEvent(getFallbackImage(), 'load', {nativeEvent: {width: 394, height: 525}});
        await waitForBatchedUpdatesWithAct();

        // Then the canvas and the full image on it keep the size the user is zooming, instead of shrinking under their fingers
        expect(mockCanvasContentSize).toEqual({width: 3000, height: 4000});
        const canvasFullImage = within(screen.getByTestId('multi-gesture-canvas'))
            .getAllByTestId('image')
            .find((image) => (image.props as {source?: {uri?: string}}).source?.uri === FULL_URI);
        expect(canvasFullImage && getFlatStyle(canvasFullImage)).toEqual({width: 3000, height: 4000});
    });

    it('lets a pinch on the thumbnail reach the zoom canvas in a carousel', async () => {
        // Given a carousel image whose full file is still downloading
        jest.useRealTimers();
        await renderLightboxInCarousel('attachment-1', FULL_URI, createStateValue(1, 3), createActionsValue(), PREVIEW);

        // When the thumbnail shows
        loadThumbnail();

        // Then the fallback copy of the full image above the canvas keeps downloading but is hidden and lets touches through,
        // since it would otherwise take the pinch, pan and double tap meant for the thumbnail, and briefly show the full image
        // without the zoom when it loads
        let fallbackContainer = getFallbackImage().parent;
        while (fallbackContainer && (fallbackContainer.props as {pointerEvents?: string}).pointerEvents === undefined) {
            fallbackContainer = fallbackContainer.parent;
        }
        expect((fallbackContainer?.props as {pointerEvents?: string} | undefined)?.pointerEvents).toBe('none');
        expect(fallbackContainer && getFlatStyle(fallbackContainer)?.opacity).toBe(0);
    });

    it('does not show the thumbnail on a page that is not active', async () => {
        // Given a carousel where this image is the next page, not the one on screen
        jest.useRealTimers();

        // When the page renders
        await renderLightboxInCarousel('attachment-1', FULL_URI, createStateValue(0, 3), createActionsValue(), PREVIEW);

        // Then it only preloads the full image, and no thumbnail is drawn for a page the user doesn't see
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });
});

describe('Lightbox load events', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockIsOffline = false;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('reports a stall and a load error that follows it', () => {
        // Given a receipt screen that listens for load events, and a lightbox image that never sends a byte
        const reportImageLoadEvent = jest.fn();
        const uri = 'https://example.com/receipt.jpg';
        render(
            <ImageLoadEventContext.Provider value={reportImageLoadEvent}>
                <Lightbox uri={uri} />
            </ImageLoadEventContext.Provider>,
        );
        fireEvent(screen.getByTestId('lightbox-wrapper'), 'onLayout', {
            nativeEvent: {layout: {width: 400, height: 800}},
        });
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // When the transport later gives up
        fireEvent(screen.getByTestId('image'), 'error');

        // Then both are reported, and the error is flagged as coming after the timeout
        expect(reportImageLoadEvent).toHaveBeenNthCalledWith(1, {type: 'stall', reason: 'ceiling', component: 'Lightbox', source: uri});
        expect(reportImageLoadEvent).toHaveBeenNthCalledWith(2, {type: 'error', afterTimeout: true, component: 'Lightbox', source: uri});
    });
});
