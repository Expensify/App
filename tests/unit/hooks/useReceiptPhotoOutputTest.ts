import {act, renderHook} from '@testing-library/react-native';

import useReceiptPhotoOutput from '@hooks/useReceiptPhotoOutput';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {CameraPhotoOutput, Size} from 'react-native-vision-camera';

import {usePhotoOutput} from 'react-native-vision-camera';

jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 402, windowHeight: 874})));

let mockIsTablet = false;
jest.mock('@libs/isTablet', () => jest.fn(() => mockIsTablet));

function mockOutput(currentResolution: Size | undefined) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    jest.mocked(usePhotoOutput).mockReturnValue({currentResolution} as CameraPhotoOutput);
}

function mockWindow(windowWidth: number, windowHeight: number) {
    jest.mocked(useWindowDimensions).mockReturnValue({windowWidth, windowHeight});
}

describe('useReceiptPhotoOutput', () => {
    it('requests a 4:3 JPEG so iOS does not save HEIC', () => {
        // Given a receipt camera
        mockOutput(undefined);

        // When the output is created
        renderHook(() => useReceiptPhotoOutput('quality', false));

        // Then it asks for the receipt size in a JPEG container, since v5 defaults to HEIC on iOS
        expect(usePhotoOutput).toHaveBeenLastCalledWith({targetResolution: {width: 2880, height: 2160}, containerFormat: 'jpeg', qualityPrioritization: 'quality'});
    });

    it('frames the requested 4:3 size until the session reports the real one', () => {
        // Given a session that has not configured yet
        mockOutput(undefined);
        const {result} = renderHook(() => useReceiptPhotoOutput('quality', false));

        // When nothing has been reported
        // Then the portrait viewfinder uses the requested 4:3 size
        expect(result.current.cameraAspectRatio).toBeCloseTo(3 / 4);
    });

    it('switches to the size the camera actually saves once configured', () => {
        // Given an Android device whose closest supported size is 16:9
        mockOutput({width: 1920, height: 1080});
        const {result} = renderHook(() => useReceiptPhotoOutput('quality', false));

        // When the session reports its configuration
        act(() => result.current.updatePhotoResolution());

        // Then the viewfinder frames the 16:9 photo it will save
        expect(result.current.cameraAspectRatio).toBeCloseTo(9 / 16);
    });

    it('ignores the 0x0 size iOS reports before the output is configured', () => {
        // Given an output that still reports 0x0
        mockOutput({width: 0, height: 0});
        const {result} = renderHook(() => useReceiptPhotoOutput('quality', false));

        // When the size is read
        act(() => result.current.updatePhotoResolution());

        // Then the viewfinder keeps the requested size instead of a broken ratio
        expect(result.current.cameraAspectRatio).toBeCloseTo(3 / 4);
    });

    describe('viewfinder shape', () => {
        afterEach(() => {
            mockWindow(402, 874);
            mockIsTablet = false;
        });

        it.each([
            ['an unfolded iPhone Duo in landscape', 951, 669, 3 / 4],
            ['an unfolded iPhone Duo in portrait', 669, 951, 4 / 3],
        ])('shapes the viewfinder across the window on %s', (_device, windowWidth, windowHeight, aspectRatio) => {
            // Given a phone with a tablet-sized window: the iPhone Duo's inner display is mounted a quarter turn from the
            // camera, so its photos are tall in a landscape window and wide in a portrait one
            mockWindow(windowWidth, windowHeight);
            mockOutput(undefined);

            // When the receipt camera is shown
            const {result} = renderHook(() => useReceiptPhotoOutput('quality', false));

            // Then the viewfinder takes the photo's shape, which is across the window, and fits inside its area
            expect(result.current.cameraAspectRatio).toBeCloseTo(aspectRatio);
            expect(result.current.shouldFitViewfinder).toBe(true);
        });

        it.each([
            ['a phone held upright', 402, 874, false, false, 3 / 4],
            ['a phone held sideways', 874, 402, true, false, 4 / 3],
            ['an iPad in portrait', 820, 1180, false, true, 3 / 4],
            ['an iPad in landscape', 1180, 820, false, true, 3 / 4],
        ])('keeps the photo-shaped viewfinder on %s', (_device, windowWidth, windowHeight, isInLandscapeMode, isTabletDevice, aspectRatio) => {
            // Given a phone or an iPad, whose camera is aligned with its display, so the photo's shape follows the orientation
            // (a tablet never reports landscape mode, as before this change)
            mockIsTablet = isTabletDevice;
            mockWindow(windowWidth, windowHeight);
            mockOutput(undefined);

            // When the receipt camera is shown
            const {result} = renderHook(() => useReceiptPhotoOutput('quality', isInLandscapeMode));

            // Then the viewfinder is shaped like the photo, as before
            expect(result.current.cameraAspectRatio).toBeCloseTo(aspectRatio);
            expect(result.current.shouldFitViewfinder).toBe(false);
        });
    });
});
