import {act, fireEvent, render, screen} from '@testing-library/react-native';

import AttachmentViewImage from '@components/Attachments/AttachmentView/AttachmentViewImage';
import FSClassView from '@components/FSClassView';
import ImageLoadEventContext from '@components/ImageLoadEventContext';
import type ImageViewProps from '@components/ImageView/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';

import type ReactNative from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';

import {translateLocal} from '../utils/TestHelper';

// Load the web implementation explicitly, since Jest resolves the native one by default
const ImageView = jest.requireActual<{default: React.ComponentType<ImageViewProps>}>('@components/ImageView/index.tsx').default;

const IMAGE_URL = 'https://example.com/receipt.jpg';

let mockIsOffline = false;

// The tests check the web, where FullStory records accessibility labels; Jest resolves the native file otherwise
jest.mock('@libs/Fullstory/canRecordAccessibilityLabels', () => () => true);
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));

const mockCanUseTouchScreen = jest.fn(() => false);
jest.mock('@libs/DeviceCapabilities', () => ({canUseTouchScreen: () => mockCanUseTouchScreen()}));

// Records what a touch screen hands to the zoom view, which draws the thumbnail there
const mockLightboxRenders: Array<Record<string, unknown>> = [];
jest.mock('@components/Lightbox', () => ({
    __esModule: true,
    default: (props: Record<string, unknown>) => {
        mockLightboxRenders.push(props);
        return null;
    },
}));

// AttachmentViewImage imports ImageView by its folder, which Jest would resolve to the native file
jest.mock('@components/ImageView', () => jest.requireActual<{default: React.ComponentType<ImageViewProps>}>('@components/ImageView/index.tsx'));

jest.mock('@components/Image', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: (props: Record<string, unknown>) => MockReact.createElement(View, {testID: 'full-image', ...props})};
});

jest.mock('@components/LoadingIndicator', () => {
    const MockReact = jest.requireActual<typeof React>('react');
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: () => MockReact.createElement(View, {testID: 'loading-indicator'})};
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

beforeEach(() => {
    // A test that runs the touch-screen path must not leave it on for the tests after it
    mockCanUseTouchScreen.mockReturnValue(false);
});

function renderImageView() {
    const onError = jest.fn();
    render(
        <ImageView
            url={IMAGE_URL}
            fileName="receipt.jpg"
            onError={onError}
        />,
    );
    return {onError};
}

describe('ImageView (web)', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockIsOffline = false;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('stops the spinner and offers a retry when the load runs past the timeout', () => {
        // Given a full-size image that never emits onLoad or onError
        const {onError} = renderImageView();
        expect(screen.getByTestId('loading-indicator')).toBeTruthy();

        // When the spinner has been on screen for the whole timeout
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then the spinner is replaced by a retry option, and the parent is not told the load failed
        expect(screen.queryByTestId('loading-indicator')).toBeNull();
        expect(screen.getByTestId('retry-button')).toBeTruthy();
        expect(onError).not.toHaveBeenCalled();
    });

    it('still shows an image that loads after the timeout', () => {
        // Given a load that already timed out
        const {onError} = renderImageView();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });
        expect(screen.getByTestId('retry-button')).toBeTruthy();

        // When the slow load finally finishes
        fireEvent(screen.getByTestId('full-image'), 'load', {nativeEvent: {width: 100, height: 100}});

        // Then the timeout notice goes away and no failure is reported
        expect(screen.queryByTestId('retry-button')).toBeNull();
        expect(screen.queryByTestId('loading-indicator')).toBeNull();
        expect(onError).not.toHaveBeenCalled();
    });

    it('restarts the load and the timer when retry is pressed', () => {
        // Given a load that already timed out
        const {onError} = renderImageView();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // When the user presses retry
        fireEvent.press(screen.getByTestId('retry-button'));

        // Then the spinner shows again on a remounted image and gets a fresh timeout
        expect(screen.getByTestId('loading-indicator')).toBeTruthy();
        expect(screen.queryByTestId('retry-button')).toBeNull();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });
        expect(screen.getByTestId('retry-button')).toBeTruthy();
        expect(onError).not.toHaveBeenCalled();
    });

    it('keeps the timeout notice when a stalled load later errors', () => {
        // Given a load that already timed out
        const {onError} = renderImageView();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // When the transport finally gives up and the image reports an error
        fireEvent(screen.getByTestId('full-image'), 'error');

        // Then the user still sees the timeout notice, since a slow load is not a missing attachment
        expect(screen.getByTestId('retry-button')).toBeTruthy();
        expect(onError).not.toHaveBeenCalled();
    });

    it('hides the spinner when the image fails to load', () => {
        // Given a full-size image that is loading
        const {onError} = renderImageView();

        // When the image reports an error
        fireEvent(screen.getByTestId('full-image'), 'error');

        // Then the spinner goes away instead of spinning over the parent's error UI
        expect(onError).toHaveBeenCalledTimes(1);
        expect(screen.queryByTestId('loading-indicator')).toBeNull();
    });

    it('does not report a timeout for an image that loads before the timeout', () => {
        // Given a full-size image that is loading
        const {onError} = renderImageView();

        // When the image loads and the timeout then passes
        fireEvent(screen.getByTestId('full-image'), 'load', {nativeEvent: {width: 100, height: 100}});
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then the timer was cleared with the spinner and never reports an error
        expect(screen.queryByTestId('loading-indicator')).toBeNull();
        expect(onError).not.toHaveBeenCalled();
    });

    it('does not report a timeout while offline', () => {
        // Given the device is offline while the image is loading
        mockIsOffline = true;
        const {onError} = renderImageView();

        // When the timeout passes
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then no timeout notice is offered, so the image can still load once the device is back online
        expect(screen.queryByTestId('retry-button')).toBeNull();
        expect(onError).not.toHaveBeenCalled();
    });
});

describe('ImageView (web) load events and source changes', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockIsOffline = false;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('reports a stall and the recovery after it', () => {
        // Given a receipt screen that listens for load events, and an image that never sends a byte
        const reportImageLoadEvent = jest.fn();
        render(
            <ImageLoadEventContext.Provider value={reportImageLoadEvent}>
                <ImageView
                    url={IMAGE_URL}
                    fileName="receipt.jpg"
                />
            </ImageLoadEventContext.Provider>,
        );
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // When the slow load finally finishes
        fireEvent(screen.getByTestId('full-image'), 'load', {nativeEvent: {width: 100, height: 100}});

        // Then the stall and the recovery are both reported, which tells a slow load from a stuck one
        expect(reportImageLoadEvent).toHaveBeenNthCalledWith(1, {type: 'stall', reason: 'ceiling', component: 'ImageView', source: IMAGE_URL});
        expect(reportImageLoadEvent).toHaveBeenNthCalledWith(2, {type: 'recovered', component: 'ImageView', source: IMAGE_URL});
    });

    it('starts a fresh load with a spinner when the source changes, like after rotating a receipt', () => {
        // Given a receipt image that has loaded
        const {rerender} = render(
            <AttachmentViewImage
                url={IMAGE_URL}
                isAuthTokenRequired={false}
                loadComplete={false}
                isImage
            />,
        );
        fireEvent(screen.getByTestId('full-image'), 'load', {nativeEvent: {width: 100, height: 100}});
        expect(screen.queryByTestId('loading-indicator')).toBeNull();

        // When the modal swaps in the rotated image
        rerender(
            <AttachmentViewImage
                url="https://example.com/receipt-rotated.jpg"
                isAuthTokenRequired={false}
                loadComplete={false}
                isImage
            />,
        );

        // Then the new image shows its own spinner instead of the previous image's loaded state, and its stall is caught
        expect(screen.getByTestId('loading-indicator')).toBeTruthy();
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });
        expect(screen.getByTestId('retry-button')).toBeTruthy();
    });
});

describe('ImageView (web) chat thumbnail', () => {
    const PREVIEW = {uri: 'https://example.com/receipt.jpg.1024.jpg', fullImageLongerSide: 4000};

    beforeEach(() => {
        jest.useFakeTimers();
        mockIsOffline = false;
        mockCanUseTouchScreen.mockReturnValue(false);
        mockLightboxRenders.length = 0;
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    function findImage(uri: string) {
        return screen.queryAllByTestId('full-image').find((element) => (element.props as {source?: {uri?: string}}).source?.uri === uri);
    }

    function getImage(uri: string) {
        const image = findImage(uri);
        if (!image) {
            throw new Error(`No image rendered for ${uri}`);
        }
        return image;
    }

    function renderWithPreview() {
        render(
            <ImageView
                url={IMAGE_URL}
                preview={PREVIEW}
                fileName="receipt.jpg"
            />,
        );
    }

    it('shows the cached thumbnail instead of the spinner until the full image loads', () => {
        // Given an image the chat already showed as a thumbnail, whose full file is still downloading
        renderWithPreview();
        expect(findImage(PREVIEW.uri)).toBeTruthy();

        // Then the spinner shows until the thumbnail has its size, so the user never sees an empty screen
        expect(screen.getByTestId('loading-indicator')).toBeTruthy();

        // When the cached thumbnail loads
        fireEvent(getImage(PREVIEW.uri), 'load', {nativeEvent: {width: 768, height: 1024}});

        // Then the user sees the thumbnail without a spinner over it
        expect(screen.queryByTestId('loading-indicator')).toBeNull();

        // When the full image loads
        fireEvent(getImage(IMAGE_URL), 'load', {nativeEvent: {width: 3000, height: 4000}});
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY);
        });

        // Then the thumbnail stays, because the browser can draw a large image a frame or more after it loads
        expect(findImage(PREVIEW.uri)).toBeTruthy();

        // When the full image is drawn
        fireEvent(getImage(IMAGE_URL), 'display');

        // Then the thumbnail stays for the whole removal delay, and is removed after it, so only the full image is left on screen
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.ATTACHMENT_PREVIEW_REMOVAL_DELAY - 1);
        });
        expect(findImage(PREVIEW.uri)).toBeTruthy();
        act(() => {
            jest.advanceTimersByTime(1);
        });
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('keeps the source of the thumbnail when the view renders again', () => {
        // Given a thumbnail on screen while the full image downloads
        renderWithPreview();
        fireEvent(getImage(PREVIEW.uri), 'load', {nativeEvent: {width: 768, height: 1024}});
        const thumbnailSource = (getImage(PREVIEW.uri).props as {source?: unknown}).source;

        // When the view renders again, here because the full image loads
        fireEvent(getImage(IMAGE_URL), 'load', {nativeEvent: {width: 3000, height: 4000}});

        // Then the thumbnail keeps the same source, because on the web a new one loads the thumbnail again and blanks it
        // in the meantime, right when the full image is about to replace it
        expect((getImage(PREVIEW.uri).props as {source?: unknown}).source).toBe(thumbnailSource);
    });

    it('keeps the spinner and the retry notice when the thumbnail itself cannot load', () => {
        // Given an image whose thumbnail never loads and whose full file never sends a byte
        renderWithPreview();

        // When the download runs past the timeout
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then the user can retry, the same way as without a thumbnail, since there is nothing on screen to look at,
        // and a thumbnail that loads late doesn't cover the notice
        expect(screen.getByTestId('retry-button')).toBeTruthy();
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('hands the thumbnail to the zoom view on a touch screen', () => {
        // Given a touch screen, where the image opens in the zoom view that also runs on iOS and Android
        mockCanUseTouchScreen.mockReturnValue(true);

        // When an image with a cached chat thumbnail opens
        render(
            <ImageView
                url={IMAGE_URL}
                preview={PREVIEW}
                isAuthTokenRequired
                fileName="receipt.jpg"
            />,
        );

        // Then the zoom view gets the thumbnail, so mobile web shows it while the full image downloads
        expect(mockLightboxRenders.at(-1)?.preview).toEqual(PREVIEW);
    });

    it('draws the thumbnail with the token and at the size the full image will take', () => {
        // Given a chat attachment, which only loads with the user's token
        render(
            <ImageView
                url={IMAGE_URL}
                preview={PREVIEW}
                isAuthTokenRequired
                fileName="receipt.jpg"
            />,
        );

        // When the thumbnail loads
        fireEvent(getImage(PREVIEW.uri), 'load', {nativeEvent: {width: 768, height: 1024}});

        // Then it is requested with the token, and its box is no longer the invisible placeholder, so it shows where the
        // full image will be
        expect((getImage(PREVIEW.uri).props as {isAuthTokenRequired?: boolean}).isAuthTokenRequired).toBe(true);
        let wrapper = getImage(PREVIEW.uri).parent;
        while (wrapper && (wrapper.props as {pointerEvents?: string}).pointerEvents !== 'none') {
            wrapper = wrapper.parent;
        }
        const wrapperStyle = StyleSheet.flatten((wrapper?.props as {style?: ReactNative.StyleProp<ReactNative.ViewStyle>} | undefined)?.style);
        expect(wrapperStyle?.opacity).not.toBe(0);
    });

    it('removes the thumbnail when the full image fails to load', () => {
        // Given a thumbnail on screen while the full image downloads
        renderWithPreview();
        fireEvent(getImage(PREVIEW.uri), 'load', {nativeEvent: {width: 768, height: 1024}});

        // When the full image fails
        fireEvent(getImage(IMAGE_URL), 'error');

        // Then the thumbnail goes away, so it doesn't hide that the attachment could not be opened
        expect(findImage(PREVIEW.uri)).toBeUndefined();
    });

    it('keeps the thumbnail instead of the retry notice when the download is slow', () => {
        // Given a thumbnail on screen while the full image never sends a byte
        renderWithPreview();
        fireEvent(getImage(PREVIEW.uri), 'load', {nativeEvent: {width: 768, height: 1024}});

        // When the download runs past the timeout
        act(() => {
            jest.advanceTimersByTime(CONST.TIMING.IMAGE_LOAD_CEILING_TIMEOUT);
        });

        // Then the user keeps seeing the thumbnail, which is readable while the full image is still on its way, and no timeout notice covers it
        expect(screen.queryByTestId('load-timeout-notice')).toBeNull();
        expect(findImage(PREVIEW.uri)).toBeTruthy();
    });
});

describe('ImageView FullStory masking', () => {
    it('names a masked image generically instead of after its file', () => {
        // Given an image from a masked chat, whose file name can hold personal data
        render(
            <LocaleContextProvider>
                <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                    <ImageView
                        url={IMAGE_URL}
                        fileName="passport-scan.jpg"
                        onError={jest.fn()}
                    />
                </FSClassView>
            </LocaleContextProvider>,
        );

        // When screen readers look at the image
        const image = screen.getByRole(CONST.ROLE.IMG);

        // Then it keeps a name, since it has no text inside to be named from, but the file name stays out of the label FullStory records
        expect(image.props.accessibilityLabel).toBe(translateLocal('common.attachment'));
    });
});
