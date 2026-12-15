import {renderHook} from '@testing-library/react-native';

import type useResponsiveLayout from '@hooks/useResponsiveLayout';
import useWindowDimensions from '@hooks/useWindowDimensions';

jest.mock('@hooks/useWindowDimensions', () => jest.fn());
// The device reports itself as a phone, like a foldable phone does even when it is unfolded.
jest.mock('@libs/isTablet', () => ({
    __esModule: true,
    default: () => false,
}));

/** Jest resolves the hook to the native file, the one the onboarding modal's layout comes from on a phone or a tablet. */
function getOnboardingIsMediumOrLargerScreenWidth(windowWidth: number, windowHeight: number): boolean {
    jest.mocked(useWindowDimensions).mockReturnValue({windowWidth, windowHeight});
    const {result} = renderHook(() => jest.requireActual<{default: typeof useResponsiveLayout}>('@hooks/useResponsiveLayout').default());
    return result.current.onboardingIsMediumOrLargerScreenWidth;
}

describe('useResponsiveLayout onboardingIsMediumOrLargerScreenWidth on native', () => {
    it('is false on a phone in portrait', () => {
        // Given a phone window that is narrower than the breakpoint and too small for a tablet's layout
        // When the layout is read
        // Then onboarding fills the screen, as there is no room for a centered modal
        expect(getOnboardingIsMediumOrLargerScreenWidth(393, 852)).toBe(false);
    });

    it('is false on a phone in landscape', () => {
        // Given a phone window that is wider than the breakpoint but short, which is the landscape layout's window
        // When the layout is read
        // Then onboarding still fills the screen, as a centered modal would not fit its height
        expect(getOnboardingIsMediumOrLargerScreenWidth(932, 430)).toBe(false);
    });

    it('is true on an unfolded foldable phone in portrait', () => {
        // Given an unfolded foldable phone held in portrait, whose window is narrower than the breakpoint but as big as a tablet's
        // When the layout is read
        // Then onboarding is a centered modal, like on a tablet, because the window has room for it
        expect(getOnboardingIsMediumOrLargerScreenWidth(669, 951)).toBe(true);
    });

    it('is true on an unfolded foldable phone in landscape', () => {
        // Given an unfolded foldable phone held in landscape, whose window is wider than the breakpoint and as big as a tablet's
        // When the layout is read
        // Then onboarding is a centered modal
        expect(getOnboardingIsMediumOrLargerScreenWidth(951, 669)).toBe(true);
    });
});
