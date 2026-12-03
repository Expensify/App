import {fireEvent, render, screen} from '@testing-library/react-native';

import useNonPersonalCardList from '@hooks/useNonPersonalCardList';

import {activatePhysicalExpensifyCard} from '@libs/actions/Card';
import Navigation from '@libs/Navigation/Navigation';

import ActivatePhysicalCardPageBase from '@pages/settings/Wallet/ActivatePhysicalCardPageBase';

import CONST from '@src/CONST';

import React from 'react';
import {TextInput} from 'react-native';

import {createRandomExpensifyCard} from '../utils/collections/card';

type NativeComponents = Record<
    string,
    React.ComponentType<{children?: React.ReactNode; onPress?: () => void; accessibilityRole?: 'button'; value?: string; onChangeText?: (text: string) => void}>
>;

jest.mock('@hooks/useNonPersonalCardList');
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useTheme', () => () => ({PAGE_THEMES: new Proxy({}, {get: () => ({backgroundColor: ''})})}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({}));
jest.mock('@libs/actions/Card', () => ({activatePhysicalExpensifyCard: jest.fn(), clearCardListErrors: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@components/LottieAnimations', () => ({}));
jest.mock('@pages/ErrorPage/NotFoundPage', () => () => null);
jest.mock('@pages/settings/Wallet/ActivatePhysicalCardSuccess/ActivatePhysicalCardSuccess', () => {
    const {Text} = jest.requireActual<NativeComponents>('react-native');
    return () => <Text>Activation success</Text>;
});
jest.mock(
    '@components/IllustratedHeaderPageLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Text', () => jest.requireActual<NativeComponents>('react-native').Text);
jest.mock('@components/Button', () => ({KeyboardShortcut: () => null, Text: jest.requireActual<NativeComponents>('react-native').Text}));
jest.mock('@components/Button/composed/ButtonDisabledWhenOffline', () => {
    const {Pressable} = jest.requireActual<NativeComponents>('react-native');
    return ({onPress, children}: {onPress: () => void; children: React.ReactNode}) => (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
        >
            {children}
        </Pressable>
    );
});
jest.mock('@components/ValidateCodeInput', () => {
    const {Text, TextInput: Input, View} = jest.requireActual<NativeComponents>('react-native');
    return ({value, onChangeText, errorText}: {value: string; onChangeText: (text: string) => void; errorText: string}) => (
        <View>
            <Input
                value={value}
                onChangeText={onChangeText}
            />
            <Text>{errorText}</Text>
        </View>
    );
});

const CARD_ID = 123;
const ERROR_TIMESTAMP = '12345';
const inactiveCard = createRandomExpensifyCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED});

function submitActivation() {
    fireEvent.changeText(screen.UNSAFE_getByType(TextInput), '1234');
    fireEvent.press(screen.getByText('activateCardPage.activatePhysicalCard'));
}

describe('ActivatePhysicalCardPageBase', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useNonPersonalCardList).mockReturnValue({[CARD_ID]: inactiveCard});
    });

    it('waits for the activation response before celebrating an open card', () => {
        // Given a valid local submission
        const {rerender} = render(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);
        submitActivation();
        expect(activatePhysicalExpensifyCard).toHaveBeenCalledWith('1234', CARD_ID);

        // When OPEN arrives while the activation request is pending
        jest.mocked(useNonPersonalCardList).mockReturnValue({
            [CARD_ID]: {...inactiveCard, state: CONST.EXPENSIFY_CARD.STATE.OPEN, pendingFields: {isActivationSuccessful: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
        });
        rerender(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);

        // Then shared loading changes and OPEN alone cannot celebrate or navigate away
        expect(screen.queryByText('Activation success')).toBeNull();
        expect(Navigation.goBack).not.toHaveBeenCalled();

        // When the activation request succeeds
        jest.mocked(useNonPersonalCardList).mockReturnValue({[CARD_ID]: {...inactiveCard, state: CONST.EXPENSIFY_CARD.STATE.OPEN, isActivationSuccessful: true}});
        rerender(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);

        // Then confirmation replaces the form without leaving the page
        expect(screen.getByText('Activation success')).toBeTruthy();
        expect(screen.queryByText('activateCardPage.activatePhysicalCard')).toBeNull();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('preserves errors on failure and allows a successful retry', () => {
        // Given a submitted activation
        const {rerender} = render(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);
        submitActivation();

        // When the server rejects the digits
        jest.mocked(useNonPersonalCardList).mockReturnValue({[CARD_ID]: {...inactiveCard, errors: {[ERROR_TIMESTAMP]: 'Incorrect digits'}, isActivationSuccessful: false}});
        rerender(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);

        // Then the existing error remains visible without a celebration
        expect(screen.getByText('Incorrect digits')).toBeTruthy();
        expect(screen.queryByText('Activation success')).toBeNull();

        // When a later retry succeeds
        submitActivation();
        jest.mocked(useNonPersonalCardList).mockReturnValue({[CARD_ID]: {...inactiveCard, state: CONST.EXPENSIFY_CARD.STATE.OPEN, isActivationSuccessful: true}});
        rerender(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);

        // Then the successful retry can celebrate
        expect(activatePhysicalExpensifyCard).toHaveBeenCalledTimes(2);
        expect(screen.getByText('Activation success')).toBeTruthy();
    });

    it('does not celebrate a stale link even with a persisted success flag', () => {
        // Given an already active card
        jest.mocked(useNonPersonalCardList).mockReturnValue({[CARD_ID]: {...inactiveCard, state: CONST.EXPENSIFY_CARD.STATE.OPEN, isActivationSuccessful: true}});

        // When the screen mounts without a new submission
        render(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);

        // Then it preserves the existing redirect without celebrating or submitting
        expect(Navigation.goBack).toHaveBeenCalled();
        expect(screen.queryByText('Activation success')).toBeNull();
        expect(activatePhysicalExpensifyCard).not.toHaveBeenCalled();
    });

    it('does not submit while activation is pending', () => {
        // Given an activation queued for this card
        jest.mocked(useNonPersonalCardList).mockReturnValue({[CARD_ID]: {...inactiveCard, pendingFields: {isActivationSuccessful: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}});
        render(<ActivatePhysicalCardPageBase cardID={String(CARD_ID)} />);

        // When the user tries activating again
        submitActivation();

        // Then no duplicate request or celebration is produced
        expect(activatePhysicalExpensifyCard).not.toHaveBeenCalled();
        expect(screen.queryByText('Activation success')).toBeNull();
    });
});
