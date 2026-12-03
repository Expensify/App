import {fireEvent, render, screen, within} from '@testing-library/react-native';

import RadioButtonWithLabel from '@components/RadioButtonWithLabel';

import CONST from '@src/CONST';

import React from 'react';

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
});
