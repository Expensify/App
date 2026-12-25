import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';

import CONST from '@src/CONST';

import React from 'react';

import {translateLocal} from '../../utils/TestHelper';

describe('ButtonWithDropdownMenu (single option)', () => {
    const mockOnSelected = jest.fn();
    const mockOnOptionSelected = jest.fn();
    const mockOnSubItemSelected = jest.fn();
    const mockOnPress = jest.fn();
    const {result: icons} = renderHook(() => useMemoizedLazyExpensifyIcons(['Checkbox']));
    const option = {
        value: 'test',
        text: 'Test Option',
        icon: icons.current.Checkbox,
        onSelected: mockOnSelected,
        sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL,
    };

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('renders a button (not a dropdown) when only one option is present', () => {
        render(
            <ButtonWithDropdownMenu
                options={[option]}
                onPress={mockOnPress}
                onOptionSelected={mockOnOptionSelected}
                onSubItemSelected={mockOnSubItemSelected}
                shouldUseOptionIcon
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );
        expect(screen.getByText('Test Option')).toBeTruthy();
    });

    it('calls all relevant callbacks when the button is pressed', () => {
        render(
            <ButtonWithDropdownMenu
                options={[option]}
                onPress={mockOnPress}
                onOptionSelected={mockOnOptionSelected}
                onSubItemSelected={mockOnSubItemSelected}
                shouldUseOptionIcon
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );
        fireEvent.press(screen.getByText('Test Option'));
        expect(mockOnSelected).toHaveBeenCalled();
        expect(mockOnOptionSelected).not.toHaveBeenCalled(); // onSelected takes precedence
        expect(mockOnSubItemSelected).toHaveBeenCalledWith(expect.objectContaining(option), 0, undefined);
        expect(mockOnPress).not.toHaveBeenCalled(); // onPress should not be called when onSelected exists to prevent double execution
    });

    it('renders the icon from the option along with the text', () => {
        render(
            <ButtonWithDropdownMenu
                options={[option]}
                onPress={mockOnPress}
                onOptionSelected={mockOnOptionSelected}
                onSubItemSelected={mockOnSubItemSelected}
                shouldUseOptionIcon
                testID={CONST.ICON_TEST_ID}
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );
        const iconNodes = screen.getAllByTestId(CONST.ICON_TEST_ID);
        expect(iconNodes.length).toBeGreaterThan(0);
        expect(screen.getByText('Test Option')).toBeTruthy();
    });
});

describe('ButtonWithDropdownMenu (dropdown arrow flip)', () => {
    const mockOnPress = jest.fn();
    const {result: icons} = renderHook(() => useMemoizedLazyExpensifyIcons(['Checkbox']));
    const options = [
        {value: 'one', text: 'Option One', icon: icons.current.Checkbox, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
        {value: 'two', text: 'Option Two', icon: icons.current.Checkbox, sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
    ];

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('flips the arrow icon when the dropdown menu is opened in split button mode', () => {
        render(
            <ButtonWithDropdownMenu
                options={options}
                onPress={mockOnPress}
                isSplitButton
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );

        const arrowIcon = screen.getByTestId('dropdown-arrow-icon', {includeHiddenElements: true});
        expect(arrowIcon).not.toHaveStyle({transform: [{rotate: '180deg'}]});

        const buttons = screen.getAllByRole('button');
        const buttonToPress = buttons?.at(1);
        if (buttonToPress) {
            fireEvent.press(buttonToPress);
        }
        expect(arrowIcon).toHaveStyle({transform: [{rotate: '180deg'}]});
    });

    it('reverts the arrow icon when the dropdown menu is closed', () => {
        render(
            <ButtonWithDropdownMenu
                options={options}
                onPress={mockOnPress}
                isSplitButton
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );

        const arrowIcon = screen.getByTestId('dropdown-arrow-icon', {includeHiddenElements: true});
        const buttons = screen.getAllByRole('button');
        const buttonToPress = buttons?.at(1);
        if (buttonToPress) {
            fireEvent.press(buttonToPress);
        }
        expect(arrowIcon).toHaveStyle({transform: [{rotate: '180deg'}]});

        if (buttonToPress) {
            fireEvent.press(buttonToPress);
        }
        expect(arrowIcon).not.toHaveStyle({transform: [{rotate: '180deg'}]});
    });

    it('names the split arrow after the main button so it does not read as a bare "More"', () => {
        // Given a split button whose main button shows the first option, like the Submit split button in a report header
        render(
            <ButtonWithDropdownMenu
                options={options}
                onPress={mockOnPress}
                isSplitButton
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
            {wrapper: LocaleContextProvider},
        );

        // When a screen reader reads the arrow half of the split button
        // Then it hears which button the extra options belong to, so it differs from a nearby generic "More" menu
        expect(screen.getByRole('button', {name: translateLocal('accessibilityHints.moreButtonOptions', 'Option One')})).toBeOnTheScreen();
        expect(screen.queryByRole('button', {name: translateLocal('common.more')})).not.toBeOnTheScreen();
    });
});
