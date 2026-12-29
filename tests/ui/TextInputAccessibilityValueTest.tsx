import {render, screen} from '@testing-library/react-native';

import FSClassView from '@components/FSClassView';
import TextInput from '@components/TextInput';

import CONST from '@src/CONST';

import React from 'react';

const VALUE = '123456789';

function renderInput(props: Partial<React.ComponentProps<typeof TextInput>> = {}) {
    return (
        <TextInput
            label="Field"
            accessibilityLabel="Field"
            value={VALUE}
            onChangeText={() => {}}
            {...props}
        />
    );
}

/** The accessibility value VoiceOver reads for the input, which FullStory can record on iOS */
function getAccessibilityValue(): unknown {
    return screen.getByDisplayValue(VALUE).props.accessibilityValue;
}

describe('TextInput accessibility value (iOS)', () => {
    it('exposes the value of an unmasked input', () => {
        // Given an input outside any masked container
        // When it renders with a value
        render(renderInput());

        // Then VoiceOver can announce the value when the input is focused again
        expect(getAccessibilityValue()).toEqual({text: VALUE});
    });

    it('hides the value of an input masked by its container', () => {
        // Given an input inside a masked container, like a bank account number field
        // When it renders with a value
        render(<FSClassView forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{renderInput()}</FSClassView>);

        // Then the value stays out of its accessibility value, which FullStory could record
        expect(getAccessibilityValue()).toBeUndefined();
    });

    it('hides the value of a secret input', () => {
        // Given a password-like input
        // When it renders with a value
        render(renderInput({secureTextEntry: true}));

        // Then VoiceOver keeps the field's own handling and doesn't read the secret
        expect(getAccessibilityValue()).toBeUndefined();
    });
});
