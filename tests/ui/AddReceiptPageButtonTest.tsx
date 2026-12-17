import {fireEvent, render, screen} from '@testing-library/react-native';

import AddReceiptPageButton from '@components/MoneyRequestConfirmationListFooter/AddReceiptPageButton';

import Navigation from '@libs/Navigation/Navigation';

import type {NavigationProp, ParamListBase} from '@react-navigation/native';

import {NavigationContext} from '@react-navigation/native';
import React from 'react';

import createMock from '../utils/createMock';

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: jest.fn((key: string) => key)})));
jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: () => true})));
jest.mock('@hooks/useOnyx', () => jest.fn(() => [undefined]));
jest.mock('@libs/ReceiptUtils', () => ({canAddReceiptPage: () => true}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => (route: string) => route);
jest.mock('@components/MoneyRequestConfirmationFields/context', () => ({
    useConfirmationFields: () => ({action: 'create', transactionID: '1'}),
}));

function renderButton(isFocused: boolean) {
    const navigation = createMock<NavigationProp<ParamListBase>>({isFocused: () => isFocused});
    render(
        <NavigationContext.Provider value={navigation}>
            <AddReceiptPageButton />
        </NavigationContext.Provider>,
    );
}

describe('AddReceiptPageButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('opens the camera to add a page while Confirm details is on screen', () => {
        // Given Confirm details is the focused screen
        renderButton(true);

        // When Add image is pressed
        fireEvent.press(screen.getByText('receipt.addImage'));

        // Then the camera page opens for this expense
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it('ignores a press made while another screen, like the receipt preview, is opening on top', () => {
        // Given a tap on the receipt already moved focus to its preview, which is still sliding in
        renderButton(false);

        // When Add image is pressed before the preview covers it
        fireEvent.press(screen.getByText('receipt.addImage'));

        // Then nothing is opened, since the route would be built on the preview and land on "Not Here"
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
