import {renderHook} from '@testing-library/react-native';

import useShouldUseCameraLandscapeLayout from '@hooks/useShouldUseCameraLandscapeLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

import isDisplayRotatedFromCamera from '@libs/cameraCapture/isDisplayRotatedFromCamera';
import type IsDisplayRotatedFromCamera from '@libs/cameraCapture/isDisplayRotatedFromCamera/types';

jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 402, windowHeight: 874})));

let mockIsTablet = false;
jest.mock('@libs/isTablet', () => jest.fn(() => mockIsTablet));

// Jest resolves the iOS file. Wrapping it lets a test stand in for Android, where no display is rotated from the camera.
jest.mock('@libs/cameraCapture/isDisplayRotatedFromCamera', () => {
    const actual = jest.requireActual<{default: IsDisplayRotatedFromCamera}>('@libs/cameraCapture/isDisplayRotatedFromCamera');
    return {__esModule: true, default: jest.fn(actual.default)};
});

function mockWindow(windowWidth: number, windowHeight: number) {
    jest.mocked(useWindowDimensions).mockReturnValue({windowWidth, windowHeight});
}

describe('useShouldUseCameraLandscapeLayout', () => {
    afterEach(() => {
        mockWindow(402, 874);
        mockIsTablet = false;
    });

    it.each([
        ['a phone held upright', 402, 874, false, false],
        ['a phone held sideways', 874, 402, false, true],
        ['an iPad in landscape', 1180, 820, true, false],
        ['an unfolded iPhone Duo in landscape', 951, 669, false, false],
        ['an unfolded iPhone Duo in portrait', 669, 951, false, false],
    ])('matches the app layout on %s', (_device, windowWidth, windowHeight, isTabletDevice, expected) => {
        // Given a device whose camera layout should follow the app's landscape layout: the Duo's inner display leaves it, since
        // its photo is tall in a landscape window
        mockIsTablet = isTabletDevice;
        mockWindow(windowWidth, windowHeight);

        // When a camera screen reads its layout
        const {result} = renderHook(() => useShouldUseCameraLandscapeLayout());

        // Then it uses the landscape layout only on a phone held sideways
        expect(result.current).toBe(expected);
    });

    it('keeps the landscape layout on an unfolded Android foldable phone held sideways', () => {
        // Given an Android foldable unfolded after the app started: it still reports itself as a phone and its window is as big
        // as a tablet's, but its camera is aligned with its display, so the camera should look as it did before
        jest.mocked(isDisplayRotatedFromCamera).mockReturnValueOnce(false);
        mockWindow(951, 669);

        // When a camera screen reads its layout
        const {result} = renderHook(() => useShouldUseCameraLandscapeLayout());

        // Then it keeps the landscape layout, with the controls beside the preview
        expect(result.current).toBe(true);
    });
});
