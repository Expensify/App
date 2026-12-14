import {renderHook} from '@testing-library/react-native';

import useIsDisplayRotatedFromCamera from '@hooks/useIsDisplayRotatedFromCamera';
import useWindowDimensions from '@hooks/useWindowDimensions';

jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 402, windowHeight: 874})));

let mockIsTablet = false;
jest.mock('@libs/isTablet', () => jest.fn(() => mockIsTablet));

function mockWindow(windowWidth: number, windowHeight: number) {
    jest.mocked(useWindowDimensions).mockReturnValue({windowWidth, windowHeight});
}

describe('useIsDisplayRotatedFromCamera', () => {
    afterEach(() => {
        mockWindow(402, 874);
        mockIsTablet = false;
    });

    it.each([
        ['an unfolded iPhone Duo in landscape', 951, 669, false, true],
        ['an unfolded iPhone Duo in portrait', 669, 951, false, true],
        ['a phone held upright', 402, 874, false, false],
        ['a phone held sideways', 874, 402, false, false],
        ['an iPad in portrait', 820, 1180, true, false],
        ['an iPad in landscape', 1180, 820, true, false],
    ])('reads the display as rotated only on the unfolded iPhone Duo, here %s', (_device, windowWidth, windowHeight, isTabletDevice, expected) => {
        // Given a device on iOS, where a phone with a tablet-sized window is the iPhone Duo's inner display, mounted a quarter
        // turn from the camera
        mockIsTablet = isTabletDevice;
        mockWindow(windowWidth, windowHeight);

        // When a camera screen reads it to shape the viewfinder
        const {result} = renderHook(() => useIsDisplayRotatedFromCamera());

        // Then only the Duo fits the viewfinder inside its area instead of filling it
        expect(result.current).toBe(expected);
    });
});
