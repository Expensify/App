import {fireEvent, isHiddenFromAccessibility, render, screen, within} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import RadioButton from '@components/RadioButton';
import RadioButtonWithLabel from '@components/RadioButtonWithLabel';

import CONST from '@src/CONST';

import React from 'react';

// Jest runs the native platform file. The web one keeps the circle as the radio, which a test switches to below.
const mockShouldUseOptionRowAsMaskedRadio = jest.fn(() => true);
jest.mock('@libs/Accessibility/shouldUseOptionRowAsMaskedRadio', () => ({
    __esModule: true,
    default: () => mockShouldUseOptionRowAsMaskedRadio(),
}));

const OPTION = 'Checking account 1234';
const QUESTION = 'Choose an account';

function renderRadio(forwardedFSClass?: typeof CONST.FULLSTORY.CLASS.MASK) {
    const onPress = jest.fn();
    render(
        <RadioButtonWithLabel
            label={OPTION}
            groupAccessibilityLabel={QUESTION}
            isChecked
            onPress={onPress}
            forwardedFSClass={forwardedFSClass}
        />,
    );
    return onPress;
}

describe('RadioButtonWithLabel', () => {
    afterEach(() => {
        mockShouldUseOptionRowAsMaskedRadio.mockReturnValue(true);
    });

    it('names an unmasked radio with its option', () => {
        // Given a radio whose option isn't sensitive
        // When it renders
        renderRadio();

        // Then the circle is the radio and its label carries the option, so screen readers announce it
        const radio = screen.getByRole(CONST.ROLE.RADIO);
        expect(radio.props.accessibilityLabel).toContain(OPTION);
    });

    it('keeps a masked option out of the accessibility label while the row stays a named radio', () => {
        // Given a radio whose option is sensitive, like an account in the Plaid account chooser
        const onPress = renderRadio(CONST.FULLSTORY.CLASS.MASK);

        // When screen readers look for the radio (getByRole fails if the circle is still one too)
        const row = screen.getByRole(CONST.ROLE.RADIO);

        // Then only the option row is a radio: it carries no label, so it is named from its own text (which works on iOS too,
        // unlike accessibilityLabelledBy), the option never reaches a recorded attribute, and the question becomes the hint
        expect(row.props.accessibilityLabel).toBe('');
        expect(row.props.accessibilityHint).toBe(QUESTION);
        expect(row.props.accessibilityState).toEqual(expect.objectContaining({checked: true}));
        expect(within(row).getByText(OPTION)).toBeOnTheScreen();

        // And pressing it still selects the option
        fireEvent.press(row);
        expect(onPress).toHaveBeenCalled();
    });

    it('hides the circle of a masked radio from screen readers', () => {
        // Given a masked radio, whose option row is the radio
        renderRadio(CONST.FULLSTORY.CLASS.MASK);

        // When looking at the circle, which role queries skip since it isn't accessible
        const circle = screen.UNSAFE_getByType(RadioButton);

        // Then it is hidden, since on the web accessible={false} leaves its radio role in place and it would be read as a second,
        // unnamed radio
        expect(isHiddenFromAccessibility(circle)).toBe(true);
    });

    it('masks a radio inside a masked view that is not given a class itself', () => {
        // Given a radio inside a masked view, with no class of its own
        render(
            <FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                <RadioButtonWithLabel
                    label={OPTION}
                    groupAccessibilityLabel={QUESTION}
                    isChecked
                    onPress={jest.fn()}
                />
            </FSClassView>,
        );

        // When screen readers look for the radio
        const row = screen.getByRole(CONST.ROLE.RADIO);

        // Then it takes the class of the view, so its option stays out of the label as if the radio were masked itself
        expect(row.props.accessibilityLabel).toBe('');
        expect(within(row).getByText(OPTION)).toBeOnTheScreen();
    });

    it('keeps the circle as the focusable radio on the web, named from the masked option text', () => {
        // Given a masked radio on the web, which supports aria-labelledby
        mockShouldUseOptionRowAsMaskedRadio.mockReturnValue(false);
        const onPress = renderRadio(CONST.FULLSTORY.CLASS.MASK);

        // When screen readers look for the radio
        const circle = screen.getByRole(CONST.ROLE.RADIO);

        // Then the circle is the radio, as on unmasked radios, so it keeps the keyboard focus. Its label stays empty, and
        // aria-labelledby, which only holds an ID, names it from the option text, so the option never reaches a recorded attribute
        expect(circle.props.accessibilityLabel).toBe('');
        expect(isHiddenFromAccessibility(circle)).toBe(false);
        const optionRow = screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.RADIO_BUTTON_WITH_LABEL.LABEL});
        expect(circle.props.accessibilityLabelledBy).toBe(optionRow.props.nativeID);
        expect(within(optionRow).getByText(OPTION)).toBeOnTheScreen();

        // And pressing it still selects the option
        fireEvent.press(circle);
        expect(onPress).toHaveBeenCalled();
    });
});
