import {fireEvent, render, screen} from '@testing-library/react-native';

import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';

import CONST from '@src/CONST';

import React from 'react';

const mockPopoverMenu = jest.fn<null, [{menuItems: PopoverMenuItem[]}]>();

jest.mock('@components/PopoverMenu', () => ({
    __esModule: true,
    default: (props: {menuItems: PopoverMenuItem[]}) => {
        mockPopoverMenu(props);
        return null;
    },
}));

describe('ButtonWithDropdownMenu (when an option asks for the hide promise)', () => {
    it("hands the option the menu's hide promise", () => {
        // Given an option that reads Onyx, so it runs at the press and waits on the menu's hide promise
        const onSelected = jest.fn();
        render(
            <ButtonWithDropdownMenu
                options={[
                    {value: 'atPress', text: 'At Press Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, shouldPassMenuHidden: true, onSelected},
                    {value: 'other', text: 'Other Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, onSelected: jest.fn()},
                ]}
                onPress={jest.fn()}
                isSplitButton
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );
        const dropdownButton = screen.getAllByRole('button').at(1);
        if (dropdownButton) {
            fireEvent.press(dropdownButton);
        }
        const atPressOption = mockPopoverMenu.mock.lastCall?.at(0)?.menuItems.at(0);

        // When the menu runs the option with its hide promise
        const menuHidden = Promise.resolve();
        atPressOption?.onSelected?.(menuHidden);

        // Then the menu knows the option asks for the promise, and the option gets that same promise
        expect(atPressOption?.shouldPassMenuHidden).toBe(true);
        expect(onSelected).toHaveBeenCalledWith(menuHidden);
    });
});
