import {render} from '@testing-library/react-native';

import ModalVerticalBarContext from '@components/Modal/ModalVerticalBar/ModalVerticalBarContext';

import OnboardingModalNavigatorContentWrapper from '@libs/Navigation/AppNavigator/Navigators/OnboardingModalNavigatorContentWrapper';

import type {EdgeInsets} from 'react-native-safe-area-context';

import React, {useContext, useEffect} from 'react';
// eslint-disable-next-line no-restricted-imports -- The test sets the insets of the screen in the library's own context, which the wrapper overrides.
import {SafeAreaInsetsContext} from 'react-native-safe-area-context';

// Jest picks the file for platforms without a vertical bar, so the tests use the iOS one.
jest.mock('@components/Modal/ModalVerticalBar', () => jest.requireActual<Record<string, unknown>>('@components/Modal/ModalVerticalBar/index.ios'));
jest.mock('@hooks/useHasVerticalBar', () => () => true);
// The mocked library always returns zero insets, so this reads them from the nearest provider, like on a device.
jest.mock('@hooks/useSafeAreaInsets', () => () => {
    const {useContext: mockUseContext} = jest.requireActual<typeof React>('react');
    const {SafeAreaInsetsContext: MockSafeAreaInsetsContext} = require<{SafeAreaInsetsContext: React.Context<EdgeInsets | null>}>('react-native-safe-area-context');
    return mockUseContext(MockSafeAreaInsetsContext) ?? {top: 0, right: 0, bottom: 0, left: 0};
});

/** The insets of a screen beside the vertical bar of a foldable iPhone. */
const SCREEN_INSETS_BESIDE_VERTICAL_BAR: EdgeInsets = {top: 0, right: 84, bottom: 34, left: 0};

function Step({onMount}: {onMount: () => void}) {
    useEffect(() => {
        onMount();
    }, [onMount]);
    return null;
}

/** Reports what a header in a step reads from onboarding's vertical bar. */
function Header({onRead}: {onRead: (modalVerticalBar: React.ContextType<typeof ModalVerticalBarContext>) => void}) {
    onRead(useContext(ModalVerticalBarContext));
    return null;
}

describe('OnboardingModalNavigatorContentWrapper', () => {
    it('keeps the steps mounted when onboarding changes between full screen and a centered card', () => {
        // Given onboarding shown full screen, as on a foldable phone that is folded
        const onMount = jest.fn();
        const {rerender} = render(
            <OnboardingModalNavigatorContentWrapper onboardingIsMediumOrLargerScreenWidth={false}>
                <Step onMount={onMount} />
            </OnboardingModalNavigatorContentWrapper>,
        );

        // When the window gets room for a centered card, as when the phone is unfolded
        rerender(
            <OnboardingModalNavigatorContentWrapper onboardingIsMediumOrLargerScreenWidth>
                <Step onMount={onMount} />
            </OnboardingModalNavigatorContentWrapper>,
        );

        // Then the steps were mounted only once, as a remount would clear what the user typed
        expect(onMount).toHaveBeenCalledTimes(1);
    });

    it('lets a header put its back button in the vertical bar while onboarding is full screen beside the bar', () => {
        // Given a foldable iPhone whose screens leave room for the vertical bar
        const onRead = jest.fn<void, [React.ContextType<typeof ModalVerticalBarContext>]>();

        // When onboarding is shown full screen
        render(
            <SafeAreaInsetsContext.Provider value={SCREEN_INSETS_BESIDE_VERTICAL_BAR}>
                <OnboardingModalNavigatorContentWrapper onboardingIsMediumOrLargerScreenWidth={false}>
                    <Header onRead={onRead} />
                </OnboardingModalNavigatorContentWrapper>
            </SafeAreaInsetsContext.Provider>,
        );

        // Then the header can put its back button in onboarding's own bar
        expect(onRead.mock.lastCall?.[0]?.addBackButton).toBeInstanceOf(Function);
    });

    it('leaves the back button in the header of a centered card, which sits away from the vertical bar', () => {
        // Given a foldable iPhone whose screens leave room for the vertical bar
        const onRead = jest.fn<void, [React.ContextType<typeof ModalVerticalBarContext>]>();

        // When onboarding is shown as a centered card
        render(
            <SafeAreaInsetsContext.Provider value={SCREEN_INSETS_BESIDE_VERTICAL_BAR}>
                <OnboardingModalNavigatorContentWrapper onboardingIsMediumOrLargerScreenWidth>
                    <Header onRead={onRead} />
                </OnboardingModalNavigatorContentWrapper>
            </SafeAreaInsetsContext.Provider>,
        );

        // Then the header still knows it is in a modal, but gets no bar for its button and keeps its own
        expect(onRead).toHaveBeenLastCalledWith({addBackButton: undefined});
    });
});
