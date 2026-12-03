import {fireEvent, render, screen} from '@testing-library/react-native';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';

import Navigation from '@libs/Navigation/Navigation';

import ActivatePhysicalCardSuccess from '@pages/settings/Wallet/ActivatePhysicalCardSuccess/ActivatePhysicalCardSuccess';

import React from 'react';

type NativeComponents = Record<string, React.ComponentType<{children?: React.ReactNode; onPress?: () => void; accessibilityRole?: 'button'; accessibilityLabel?: string}>>;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useAndroidBackButtonHandler', () => jest.fn());
jest.mock('@libs/Navigation/Navigation', () => ({goBackToHome: jest.fn()}));
jest.mock('@pages/settings/Wallet/ActivatePhysicalCardSuccess/ActivationSuccessContent', () => () => null);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/FixedFooter',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header', () => {
    const {Pressable, Text} = jest.requireActual<NativeComponents>('react-native');
    return Object.assign(({children}: {children: React.ReactNode}) => children, {
        BackButton: ({onPress}: {onPress: () => void}) => (
            <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                onPress={onPress}
            />
        ),
        Title: ({title}: {title: string}) => <Text>{title}</Text>,
    });
});
jest.mock('@components/ConfirmationPage', () => {
    const {Pressable, Text} = jest.requireActual<NativeComponents>('react-native');
    return Object.assign(({children}: {children: React.ReactNode}) => children, {
        Content: ({children}: {children: React.ReactNode}) => children,
        PrimaryButton: ({text, onPress}: {text: string; onPress: () => void}) => (
            <Pressable
                accessibilityRole="button"
                onPress={onPress}
            >
                <Text>{text}</Text>
            </Pressable>
        ),
    });
});

describe('ActivatePhysicalCardSuccess dismissal', () => {
    beforeEach(() => jest.clearAllMocks());

    it.each(['common.done', 'Back'])('returns Home when pressing %s', (button) => {
        // Given a confirmed activation success screen
        render(<ActivatePhysicalCardSuccess />);

        // When the user dismisses with either visible navigation control
        fireEvent.press(button === 'Back' ? screen.getByLabelText(button) : screen.getByText(button));

        // Then the flow returns Home rather than the intermediate card details
        expect(Navigation.goBackToHome).toHaveBeenCalledTimes(1);
    });

    it('consumes hardware Back and returns Home', () => {
        // Given the success screen registered its hardware Back handler
        render(<ActivatePhysicalCardSuccess />);
        const dismiss = jest.mocked(useAndroidBackButtonHandler).mock.calls.at(-1)?.[0];

        // When the hardware Back handler fires
        const isHandled = dismiss?.();

        // Then it prevents the default pop to card details and returns Home
        expect(isHandled).toBe(true);
        expect(Navigation.goBackToHome).toHaveBeenCalledTimes(1);
    });
});
