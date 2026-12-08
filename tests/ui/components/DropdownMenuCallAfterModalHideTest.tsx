import {fireEvent, render, screen} from '@testing-library/react-native';

import BulkActionBarButton from '@components/BulkActionBar/BulkActionBarButton';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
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

const subMenuItems: PopoverMenuItem[] = [
    {text: 'Deferred Sub Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, onSelected: jest.fn()},
    {text: 'At Press Sub Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, shouldCallAfterModalHide: false, onSelected: jest.fn()},
];

function getLastMenuItems() {
    return mockPopoverMenu.mock.lastCall?.at(0)?.menuItems ?? [];
}

describe('ButtonWithDropdownMenu (when an option runs)', () => {
    it('waits for the menu to hide by default, and runs an option or sub-option that opts out right at the press', () => {
        // Given a menu with options and sub-options that keep the default, and ones that opt out because they read Onyx, which must happen at the press
        const options: Array<DropdownOption<string>> = [
            {value: 'deferred', text: 'Deferred Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, onSelected: jest.fn()},
            {value: 'atPress', text: 'At Press Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, shouldCallAfterModalHide: false, onSelected: jest.fn(), subMenuItems},
        ];
        render(
            <ButtonWithDropdownMenu
                options={options}
                onPress={jest.fn()}
                isSplitButton
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );

        // When the menu opens from the split button's caret
        const dropdownButton = screen.getAllByRole('button').at(1);
        if (dropdownButton) {
            fireEvent.press(dropdownButton);
        }
        const [deferredOption, atPressOption] = getLastMenuItems();

        // Then only the ones that opt out run at the press, and the rest still wait for the menu to hide
        expect(deferredOption?.shouldCallAfterModalHide).toBe(true);
        expect(atPressOption?.shouldCallAfterModalHide).toBe(false);
        expect(atPressOption?.subMenuItems?.at(0)?.shouldCallAfterModalHide).toBe(true);
        expect(atPressOption?.subMenuItems?.at(1)?.shouldCallAfterModalHide).toBe(false);
    });

    it("passes the menu's hide promise to the option", () => {
        // Given an option that runs at the press and waits on the menu's hide promise
        const onSelected = jest.fn();
        render(
            <ButtonWithDropdownMenu
                options={[
                    {value: 'atPress', text: 'At Press Option', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, shouldCallAfterModalHide: false, onSelected},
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

        // When the menu runs the option with that promise
        const menuHidden = Promise.resolve();
        getLastMenuItems().at(0)?.onSelected?.(menuHidden);

        // Then the option gets the same promise, so it waits for this menu only
        expect(onSelected).toHaveBeenCalledWith(menuHidden);
    });
});

describe('BulkActionBarButton (when a sub-option runs)', () => {
    it('waits for the menu to hide by default, and runs a sub-option that opts out right at the press', () => {
        // Given a bulk action whose sub-options keep the default, or opt out because they read Onyx, which must happen at the press
        render(<BulkActionBarButton option={{value: 'action', text: 'Action', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL, subMenuItems}} />);

        // When its menu opens
        fireEvent.press(screen.getByRole('button'));
        const [deferredSubOption, atPressSubOption] = getLastMenuItems();

        // Then only the one that opts out runs at the press, and the other still waits for the menu to hide
        expect(deferredSubOption?.shouldCallAfterModalHide).toBe(true);
        expect(atPressSubOption?.shouldCallAfterModalHide).toBe(false);
    });
});
