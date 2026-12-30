import {renderHook} from '@testing-library/react-native';

import useHasFixedWidth from '@components/FeatureTraining/hooks/useHasFixedWidth';
import ModalContext from '@components/Modal/ModalContext';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';
import useWindowDimensions from '@hooks/useWindowDimensions';

import type {ReactNode} from 'react';

import {createElement} from 'react';

jest.mock('@hooks/useWindowDimensions', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());

const NATIVE_LAYOUT: ResponsiveLayoutResult = {
    shouldUseNarrowLayout: true,
    isSmallScreenWidth: true,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isExtraSmallScreenWidth: false,
    isMediumScreenWidth: false,
    onboardingIsMediumOrLargerScreenWidth: false,
    isLargeScreenWidth: false,
    isSmallScreen: true,
    isExtraLargeScreenWidth: false,
    isInLandscapeMode: false,
};

function mockLayout(windowWidth: number, windowHeight: number, layout: Partial<ResponsiveLayoutResult>) {
    jest.mocked(useWindowDimensions).mockReturnValue({windowWidth, windowHeight});
    jest.mocked(useResponsiveLayout).mockReturnValue({...NATIVE_LAYOUT, ...layout});
}

function InModal({children}: {children: ReactNode}) {
    return createElement(ModalContext.Provider, {value: {default: false}}, children);
}

describe('useHasFixedWidth', () => {
    it.each([
        ['an iPad', 1180, 820],
        ['an unfolded iPhone Duo', 951, 669],
    ])('is true on %s held sideways, where the training is a card', (_device, windowWidth, windowHeight) => {
        // Given a native tablet-sized window held sideways, which is wider than the mobile breakpoint and shows bottom docked
        // modals as a card in its middle
        mockLayout(windowWidth, windowHeight, {onboardingIsMediumOrLargerScreenWidth: true});

        // When the training in FeatureTrainingModal asks whether it has a fixed width
        const {result} = renderHook(() => useHasFixedWidth(), {wrapper: InModal});

        // Then it does, so the card wraps the content instead of stretching it
        expect(result.current).toBe(true);
    });

    it.each([
        ['an iPad', 820, 1180, true],
        ['an unfolded iPhone Duo', 669, 951, false],
        ['a phone', 402, 874, false],
    ])('is false on %s held upright, where the training is a sheet across the window', (_device, windowWidth, windowHeight, onboardingIsMediumOrLargerScreenWidth) => {
        // Given a native window held upright, which shows bottom docked modals as a sheet across it. An iPad's is wider than
        // the mobile breakpoint, and a fixed width there would leave the content in a column at the sheet's left side.
        mockLayout(windowWidth, windowHeight, {onboardingIsMediumOrLargerScreenWidth});

        // When the training in FeatureTrainingModal asks whether it has a fixed width
        const {result} = renderHook(() => useHasFixedWidth(), {wrapper: InModal});

        // Then it doesn't, so the content fills the sheet
        expect(result.current).toBe(false);
    });

    it('is false on a phone held sideways', () => {
        // Given a phone in landscape mode, whose bottom docked modals stay a sheet across the window
        mockLayout(874, 402, {isInLandscapeMode: true});

        // When the training in FeatureTrainingModal asks whether it has a fixed width
        const {result} = renderHook(() => useHasFixedWidth(), {wrapper: InModal});

        // Then it doesn't
        expect(result.current).toBe(false);
    });

    it('is true in a wide web window, where the training is a centered modal', () => {
        // Given a web window wider than the mobile breakpoint, which is not a small screen width layout
        mockLayout(1440, 900, {shouldUseNarrowLayout: false, isSmallScreenWidth: false, isSmallScreen: false, isLargeScreenWidth: true, onboardingIsMediumOrLargerScreenWidth: true});

        // When the training asks whether it has a fixed width
        const {result} = renderHook(() => useHasFixedWidth());

        // Then it does, as the centered modal wraps the content
        expect(result.current).toBe(true);
    });

    it('is true on an iPad held upright outside a modal, where CenteredModalLayout shows a card', () => {
        // Given an upright iPad window wider than the mobile breakpoint, in which CenteredModalLayout shows a centered card
        // because it checks onboardingIsMediumOrLargerScreenWidth
        mockLayout(820, 1180, {onboardingIsMediumOrLargerScreenWidth: true});

        // When the training laid out by such a screen asks whether it has a fixed width
        const {result} = renderHook(() => useHasFixedWidth());

        // Then it does, so the illustration keeps its padding and the text its card spacing inside that card
        expect(result.current).toBe(true);
    });
});
