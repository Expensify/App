import {act, fireEvent, render, screen} from '@testing-library/react-native';

import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import AmountFormKeypad from '@components/AmountFormAdapters/AmountFormKeypad';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormRef} from '@components/Form/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import RULE_INPUT_IDS from '@src/types/form/RulesMaxExpenseAmountForm';

import type * as ReactNavigationNative from '@react-navigation/native';
import type {ReactNode, RefObject} from 'react';

import React, {createRef} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useIsFocused: () => true,
    useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn(), goBack: jest.fn(), isFocused: () => true}),
    useFocusEffect: jest.fn(),
    usePreventRemove: jest.fn(),
}));

const STREET = INPUT_IDS.PERSONAL_INFO_STEP.STREET;
const LABEL = 'Street';
const AMOUNT = RULE_INPUT_IDS.MAX_EXPENSE_AMOUNT;

const onSubmit = jest.fn();

type TestFormProps = {
    storedValue: string | undefined;
    formRef?: RefObject<FormRef | null>;
    validate?: (values: Record<string, unknown>) => Record<string, string>;
    renderValue?: (street: string) => ReactNode;
    shouldSaveDraft?: boolean;
    shouldFollowStoredValue?: boolean;
};

function TestForm({storedValue, formRef, validate, renderValue, shouldSaveDraft, shouldFollowStoredValue = true}: TestFormProps) {
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <FormProvider
                    ref={formRef}
                    formID={ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM}
                    submitButtonText="Save"
                    onSubmit={onSubmit}
                    validate={validate}
                    enabledWhenOffline
                >
                    {({inputValues}) => (
                        <>
                            {renderValue?.(String(inputValues[STREET]))}
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={STREET}
                                label={LABEL}
                                accessibilityLabel={LABEL}
                                role={CONST.ROLE.PRESENTATION}
                                defaultValue={storedValue}
                                shouldFollowStoredValue={shouldFollowStoredValue}
                                shouldSaveDraft={shouldSaveDraft}
                            />
                        </>
                    )}
                </FormProvider>
            </LocaleContextProvider>
        </OnyxListItemProvider>
    );
}

const save = async () => {
    fireEvent.press(screen.getByText('Save'));
    await waitForBatchedUpdatesWithAct();
};

describe('FormProvider when the stored value changes after the form has opened', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        onSubmit.mockClear();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {before: 'nothing', first: undefined},
        {before: 'an outdated value', first: '1 Old Road'},
    ])('shows and saves the stored value when the form opened with $before', async ({first}) => {
        // Given a form that opened before the stored value had arrived
        const {rerender} = render(<TestForm storedValue={first} />);
        await waitForBatchedUpdatesWithAct();

        // When it arrives and the user saves without changing anything
        rerender(<TestForm storedValue="123 Main St" />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByDisplayValue('123 Main St')).toBeOnTheScreen();
        expect(screen.queryByText(/fix the errors/i)).not.toBeOnTheScreen();
        await save();

        // Then the form saves what is stored, because writing back the first value would overwrite a setting that nobody changed
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({[STREET]: '123 Main St'}));
    });

    it.each([
        {field: 'inline', InputComponent: AmountFormInline},
        {field: 'keypad', InputComponent: AmountFormKeypad},
    ])('shows a stored amount that arrives late in an $field amount field, unless the user has typed another one', async ({InputComponent}) => {
        const getForm = (storedAmount: string) => (
            <OnyxListItemProvider>
                <LocaleContextProvider>
                    <FormProvider
                        formID={ONYXKEYS.FORMS.RULES_MAX_EXPENSE_AMOUNT_FORM}
                        submitButtonText="Save"
                        onSubmit={onSubmit}
                    >
                        <InputWrapper
                            InputComponent={InputComponent}
                            inputID={AMOUNT}
                            currency={CONST.CURRENCY.USD}
                            defaultValue={storedAmount}
                            shouldFollowStoredValue
                        />
                    </FormProvider>
                </LocaleContextProvider>
            </OnyxListItemProvider>
        );

        // Given an amount field that opened before the stored amount had arrived
        const {rerender} = render(getForm(''));
        await waitForBatchedUpdatesWithAct();

        // When it arrives
        rerender(getForm('300.00'));
        await waitForBatchedUpdatesWithAct();

        // Then the field shows it. It keeps its own copy of the value, so without this it would look empty while 300.00 is saved.
        fireEvent.changeText(screen.getByDisplayValue('300.00'), '450.00');
        await waitForBatchedUpdatesWithAct();

        // And when the user then types another amount, a later change of the stored one leaves it alone
        rerender(getForm('500.00'));
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByDisplayValue('450.00')).toBeOnTheScreen();
    });

    it.each([
        {edit: 'typed', text: '9 New Street'},
        {edit: 'emptied', text: ''},
    ])('keeps an input that the user has $edit', async ({text}) => {
        // Given a user who has already changed the input
        const {rerender} = render(<TestForm storedValue="1 Old Road" />);
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByDisplayValue('1 Old Road'), text);
        await waitForBatchedUpdatesWithAct();

        // When the stored value arrives after that
        rerender(<TestForm storedValue="123 Main St" />);
        await waitForBatchedUpdatesWithAct();

        // Then their change stays, because losing it would be just as wrong
        expect(screen.queryByDisplayValue('123 Main St')).not.toBeOnTheScreen();
        await save();
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({[STREET]: text}));
    });

    it('keeps a value that the user has changed and then changed back', async () => {
        // Given a user who edits the input and then decides on the value that was there first
        const {rerender} = render(<TestForm storedValue="1 Old Road" />);
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByDisplayValue('1 Old Road'), '9 New Street');
        fireEvent.changeText(screen.getByDisplayValue('9 New Street'), '1 Old Road');
        await waitForBatchedUpdatesWithAct();

        // When another value arrives after that
        rerender(<TestForm storedValue="123 Main St" />);
        await waitForBatchedUpdatesWithAct();

        // Then their choice stays, because typing the first value again is a decision and not an untouched input
        expect(screen.getByDisplayValue('1 Old Road')).toBeOnTheScreen();
    });

    it('empties an untouched input when the stored value is removed', async () => {
        // Given an untouched input that shows a stored value
        const {rerender} = render(<TestForm storedValue="1 Old Road" />);
        await waitForBatchedUpdatesWithAct();

        // When the value is removed, for example by another admin
        rerender(<TestForm storedValue={undefined} />);
        await waitForBatchedUpdatesWithAct();
        await save();

        // Then saving does not bring the removed value back
        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({[STREET]: ''}));
    });

    it('still follows the stored value after a submit that the page has refused', async () => {
        // Given a form that stays open after Save, for example because two amounts conflict
        const {rerender} = render(<TestForm storedValue="1 Old Road" />);
        await waitForBatchedUpdatesWithAct();
        await save();

        // When the stored value changes after that
        rerender(<TestForm storedValue="123 Main St" />);
        await waitForBatchedUpdatesWithAct();

        // Then the untouched input shows it, because the next Save would otherwise bring the old value back
        expect(screen.getByDisplayValue('123 Main St')).toBeOnTheScreen();
    });

    it('keeps the values that the page has set with resetForm', async () => {
        // Given a page that resets its form
        const formRef = createRef<FormRef>();
        const {rerender} = render(
            <TestForm
                storedValue="1 Old Road"
                formRef={formRef}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        act(() => formRef.current?.resetForm({[STREET]: '5 Reset Lane'}));
        await waitForBatchedUpdatesWithAct();

        // When the stored value changes after that
        rerender(
            <TestForm
                storedValue="123 Main St"
                formRef={formRef}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the value of the page stays, because it was set on purpose
        expect(screen.getByDisplayValue('5 Reset Lane')).toBeOnTheScreen();
    });

    it('clears the error of an input when its stored value arrives', async () => {
        // Given a required input that was submitted while it was still empty
        const validate = (values: Record<string, unknown>): Record<string, string> => (values[STREET] ? {} : {[STREET]: 'Street is required'});
        const {rerender} = render(
            <TestForm
                storedValue={undefined}
                validate={validate}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        await save();
        expect(screen.getByText('Street is required')).toBeOnTheScreen();

        // When the stored value arrives
        rerender(
            <TestForm
                storedValue="123 Main St"
                validate={validate}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the error goes away, because the input is no longer empty
        expect(screen.queryByText('Street is required')).not.toBeOnTheScreen();
        expect(screen.queryByText(/fix the errors/i)).not.toBeOnTheScreen();
    });

    it('gives the new value to children that read the values of the form', async () => {
        // Given a form whose content depends on the value of an input
        const {rerender} = render(
            <TestForm
                storedValue="1 Old Road"
                renderValue={(street) => <Text>{`Current: ${street}`}</Text>}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the stored value arrives
        rerender(
            <TestForm
                storedValue="123 Main St"
                renderValue={(street) => <Text>{`Current: ${street}`}</Text>}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the content matches what the input shows
        expect(screen.getByText('Current: 123 Main St')).toBeOnTheScreen();
    });

    it('leaves an input of a multi-step form alone, because its value belongs to the draft', async () => {
        // Given an input that saves a draft
        const {rerender} = render(
            <TestForm
                storedValue="1 Old Road"
                shouldSaveDraft
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the stored value changes
        rerender(
            <TestForm
                storedValue="123 Main St"
                shouldSaveDraft
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the input keeps its value, the same as before
        expect(screen.getByDisplayValue('1 Old Road')).toBeOnTheScreen();
    });

    it('leaves an input alone when it does not ask to follow the stored value', async () => {
        // Given an input whose default is not a stored setting, for example in an expense form that keeps its own copy of the text
        const {rerender} = render(
            <TestForm
                storedValue="1 Old Road"
                shouldFollowStoredValue={false}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the default changes
        rerender(
            <TestForm
                storedValue="123 Main St"
                shouldFollowStoredValue={false}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the input keeps its value, the same as before
        expect(screen.getByDisplayValue('1 Old Road')).toBeOnTheScreen();
    });
});
