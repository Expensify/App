import {render} from '@testing-library/react-native';

import TextFieldForm from '@components/Form/TextFieldForm';
import type {TextFieldFormProps} from '@components/Form/TextFieldForm';

import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceTaxCustomName';

import React from 'react';

type CapturedForm = {
    onSubmit: (values: Record<string, string>) => void;
    validate: (values: Record<string, string>) => Record<string, string>;
};

let capturedForm: CapturedForm | undefined;

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, ...params: unknown[]) => [key, ...params].join(' '),
    })),
);
jest.mock('@hooks/useAutoFocusInput', () => jest.fn(() => ({inputCallbackRef: jest.fn()})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@components/Form/InputWrapper', () => () => null);
jest.mock('@components/TextInput', () => () => null);
jest.mock('@components/AutoGrowHeightInputContainer', () => () => null);
jest.mock('@components/Form/FormProvider', () => {
    function MockFormProvider({onSubmit, validate}: CapturedForm) {
        capturedForm = {onSubmit, validate};
        return null;
    }
    return MockFormProvider;
});

const onSave = jest.fn();
const onClose = jest.fn();

function renderForm(props: Partial<TextFieldFormProps<typeof ONYXKEYS.FORMS.WORKSPACE_TAX_CUSTOM_NAME>> = {}) {
    render(
        <TextFieldForm
            formID={ONYXKEYS.FORMS.WORKSPACE_TAX_CUSTOM_NAME}
            inputID={INPUT_IDS.NAME}
            label="Name"
            defaultValue="VAT"
            onSave={onSave}
            onClose={onClose}
            // eslint-disable-next-line react/jsx-props-no-spreading -- each test overrides only the props it is about
            {...props}
        />,
    );
}

describe('TextFieldForm', () => {
    beforeEach(() => {
        capturedForm = undefined;
        onSave.mockClear();
        onClose.mockClear();
    });

    it('closes without saving when the value did not change', () => {
        // Given a field that already holds "VAT"
        renderForm();

        // When the admin presses Save without editing it, apart from stray spaces
        capturedForm?.onSubmit({[INPUT_IDS.NAME]: ' VAT '});

        // Then no API call is made, so the field never shows as pending, and the page still closes
        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('closes without saving when the saved value has spaces around it and the field was not edited', () => {
        // Given a name saved with spaces around it, from before values were trimmed
        renderForm({defaultValue: ' VAT '});

        // When the admin presses Save without editing it
        capturedForm?.onSubmit({[INPUT_IDS.NAME]: ' VAT '});

        // Then nothing is saved, because the admin did not change the value
        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('saves the trimmed value when it changed', () => {
        // Given a field that holds "VAT"
        renderForm();

        // When the admin types a new name with spaces around it and presses Save
        capturedForm?.onSubmit({[INPUT_IDS.NAME]: '  GST  '});

        // Then the new name is saved without the spaces, and the page closes
        expect(onSave).toHaveBeenCalledWith('GST');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('saves a pasted line break as a space', () => {
        // Given a field that holds "VAT"; the input grows over several lines, so a pasted value can bring line breaks
        renderForm();

        // When the admin pastes a name split over two lines and presses Save
        capturedForm?.onSubmit({[INPUT_IDS.NAME]: 'Sales\ntax'});

        // Then the name is saved on one line, as main's auto-grow change did for this page
        expect(onSave).toHaveBeenCalledWith('Sales tax');
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('treats an empty field with no saved value as unchanged', () => {
        // Given a field that was never set
        renderForm({defaultValue: undefined});

        // When the admin presses Save on the empty input
        capturedForm?.onSubmit({[INPUT_IDS.NAME]: ''});

        // Then nothing is saved, because there is nothing new to save
        expect(onSave).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('shows the character limit error for a value that is too long after trimming', () => {
        // Given a field limited to 3 characters
        renderForm({characterLimit: 3});

        // When the admin enters 4 characters, and separately 3 characters with spaces around them
        const tooLong = capturedForm?.validate({[INPUT_IDS.NAME]: 'ABCD'});
        const paddedButShortEnough = capturedForm?.validate({
            [INPUT_IDS.NAME]: ' ABC ',
        });

        // Then only the 4-character value is rejected, because spaces are trimmed before saving
        expect(tooLong).toEqual({
            [INPUT_IDS.NAME]: 'common.error.characterLimitExceedCounter 4 3',
        });
        expect(paddedButShortEnough).toEqual({});
    });

    it("shows the page's own error before the character limit", () => {
        // Given a page that requires a value and limits it to 3 characters
        const validate = jest.fn((value: string) => (value ? undefined : 'required'));
        renderForm({characterLimit: 3, validate});

        // When the admin clears the field
        const errors = capturedForm?.validate({[INPUT_IDS.NAME]: '   '});

        // Then the page's check gets the trimmed value and its message is shown
        expect(validate).toHaveBeenCalledWith('');
        expect(errors).toEqual({[INPUT_IDS.NAME]: 'required'});
    });
});
