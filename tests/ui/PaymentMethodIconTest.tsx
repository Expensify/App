import {render, screen} from '@testing-library/react-native';

import Icon from '@components/Icon';
import {MenuItemInteractionContext} from '@components/MenuItem/MenuItemContext';

import PaymentMethodIcon from '@pages/settings/Wallet/PaymentMethodIcon';

import React from 'react';

function MockIcon() {
    return null;
}

describe('PaymentMethodIcon', () => {
    it('resolves callback colors with row hover while forwarding press state', () => {
        // Given payment methods can choose a different fill when their row is hovered
        const fill = jest.fn((isHovered: boolean) => (isHovered ? 'green' : 'red'));
        const rowIcon = (isHovered: boolean, isPressed: boolean) => (
            <MenuItemInteractionContext.Provider value={{isHovered, isPressed}}>
                <PaymentMethodIcon
                    src={MockIcon}
                    width={40}
                    height={24}
                    fill={fill}
                />
            </MenuItemInteractionContext.Provider>
        );
        const {rerender} = render(rowIcon(false, false));
        expect(fill).toHaveBeenLastCalledWith(false);
        expect(screen.UNSAFE_getByType(Icon).props).toEqual(expect.objectContaining({fill: 'red', hovered: false, pressed: false}));

        // When the row becomes hovered and then pressed without hover
        rerender(rowIcon(true, false));
        expect(fill).toHaveBeenLastCalledWith(true);
        expect(screen.UNSAFE_getByType(Icon).props).toEqual(expect.objectContaining({fill: 'green', hovered: true, pressed: false}));
        rerender(rowIcon(false, true));

        // Then press alone does not select the hover color, and custom dimensions remain intact
        expect(fill).toHaveBeenLastCalledWith(false);
        expect(screen.UNSAFE_getByType(Icon).props).toEqual(expect.objectContaining({src: MockIcon, width: 40, height: 24, fill: 'red', hovered: false, pressed: true}));
    });

    it.each(['blue', undefined])('preserves static fill %s while hovered and pressed', (fill) => {
        // Given an omitted fill must preserve the asset's default colors
        // When the row is hovered and pressed with a static or omitted fill
        render(
            <MenuItemInteractionContext.Provider value={{isHovered: true, isPressed: true}}>
                <PaymentMethodIcon
                    src={MockIcon}
                    fill={fill}
                />
            </MenuItemInteractionContext.Provider>,
        );

        // Then the icon receives the caller's value rather than a derived menu color
        expect(screen.UNSAFE_getByType(Icon).props.fill).toBe(fill);
    });
});
