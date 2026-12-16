import AddressSearch from '@components/AddressSearch';
import CheckboxWithLabel from '@components/CheckboxWithLabel';
import DatePicker from '@components/DatePicker';
import FormFields from '@components/Form/FormFields';
import FormHeader from '@components/Form/FormHeader';
import FormProvider from '@components/Form/FormProvider';
import type {FormProviderProps} from '@components/Form/FormProvider';
import FormPushRow from '@components/Form/FormPushRow';
import FormSection from '@components/Form/FormSection';
import InputWrapper from '@components/Form/InputWrapper';
import Picker from '@components/Picker';
import StateSelector from '@components/StateSelector';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';

import {isRequiredFulfilled} from '@libs/ValidationUtils';

import HelpLinks from '@pages/ReimbursementAccount/USD/Requestor/PersonalInfo/HelpLinks';

import {clearErrors, setDraftValues, setErrors, setIsLoading} from '@userActions/FormActions';

import CONST from '@src/CONST';
import type {OnyxFormValuesMapping} from '@src/ONYXKEYS';
import styles from '@src/styles';
import formSpacingStyles from '@src/styles/formSpacingStyles';
import {defaultTheme} from '@src/styles/theme';
import type {Form} from '@src/types/form';

import type {ComponentType} from 'react';
import type {OnyxEntry} from 'react-native-onyx';
import type {Meta, StoryFn} from 'storybook-react-rsbuild';

import React, {useState} from 'react';
import {View} from 'react-native';

const defaultStyles = styles(defaultTheme);

type FormStory = StoryFn<FormProviderProps & FormProviderOnyxProps>;

type StorybookFormValues = {
    routingNumber?: string;
    accountNumber?: string;
    street?: string;
    dob?: string;
    pickFruit?: string;
    pickAnotherFruit?: string;
    state?: string;
    checkbox?: boolean;
};

type FormProviderOnyxProps = {
    /** Contains the form state that must be accessed outside the component */
    formState: OnyxEntry<Form>;

    /** Contains draft values for each input in the form */
    draftValues: OnyxEntry<Form>;
};

type StorybookFormErrors = Partial<Record<keyof StorybookFormValues, string>>;

const STORYBOOK_FORM_ID = 'TestForm' as keyof OnyxFormValuesMapping;

const story: Meta<typeof FormProvider> = {
    title: 'Components/Form',
    component: FormProvider,
    subcomponents: {
        InputWrapper: InputWrapper as ComponentType<unknown>,
        TextInput: TextInput as ComponentType<unknown>,
        AddressSearch: AddressSearch as ComponentType<unknown>,
        CheckboxWithLabel: CheckboxWithLabel as ComponentType<unknown>,
        Picker: Picker as ComponentType<unknown>,
        StateSelector: StateSelector as ComponentType<unknown>,
        DatePicker: DatePicker as ComponentType<unknown>,
    },
};

function Template(props: FormProviderProps & FormProviderOnyxProps) {
    const {translate} = useLocalize();

    // Form consumes data from Onyx, so we initialize Onyx with the necessary data here
    setIsLoading(props.formID, !!props.formState?.isLoading);
    setDraftValues(props.formID, props.draftValues);

    if (props.formState?.error) {
        setErrors(props.formID, {error: props.formState.error as string});
    } else {
        clearErrors(props.formID);
    }

    return (
        <FormProvider {...props}>
            <View>
                <InputWrapper
                    InputComponent={TextInput}
                    role={CONST.ROLE.PRESENTATION}
                    accessibilityLabel="Routing number"
                    label="Routing number"
                    inputID="routingNumber"
                    shouldSaveDraft
                />
            </View>
            <InputWrapper
                InputComponent={TextInput}
                role={CONST.ROLE.PRESENTATION}
                label="Account number"
                accessibilityLabel="Account number"
                inputID="accountNumber"
                containerStyles={defaultStyles.mt4}
            />
            <InputWrapper
                InputComponent={AddressSearch}
                label="Street"
                inputID="street"
                containerStyles={defaultStyles.mt4}
                hint={translate('common.noPO')}
            />
            <InputWrapper
                InputComponent={DatePicker}
                inputID="dob"
                label="Date of Birth"
                containerStyles={defaultStyles.mt4}
            />
            <View>
                <InputWrapper
                    InputComponent={Picker}
                    label="Fruit"
                    inputID="pickFruit"
                    onInputChange={() => {}}
                    containerStyles={defaultStyles.mt4}
                    shouldSaveDraft
                    items={[
                        {
                            label: 'Select a Fruit',
                            value: '',
                        },
                        {
                            label: 'Orange',
                            value: 'orange',
                        },
                        {
                            label: 'Apple',
                            value: 'apple',
                        },
                    ]}
                />
            </View>
            <InputWrapper
                InputComponent={Picker}
                label="Another Fruit"
                inputID="pickAnotherFruit"
                onInputChange={() => {}}
                containerStyles={defaultStyles.mt4}
                items={[
                    {
                        label: 'Select a Fruit',
                        value: '',
                    },
                    {
                        label: 'Orange',
                        value: 'orange',
                    },
                    {
                        label: 'Apple',
                        value: 'apple',
                    },
                ]}
            />
            <View style={defaultStyles.mt4}>
                <InputWrapper
                    InputComponent={StateSelector}
                    inputID="state"
                    shouldSaveDraft
                />
            </View>
            <InputWrapper
                InputComponent={CheckboxWithLabel}
                inputID="checkbox"
                style={[defaultStyles.mb4, defaultStyles.mt5]}
                // eslint-disable-next-line react/no-unstable-nested-components
                LabelComponent={() => <Text>I accept the Expensify Terms of Service</Text>}
            />
        </FormProvider>
    );
}

/**
 * Story to exhibit the native event handlers for TextInput in the Form Component
 */
function WithNativeEventHandler(props: FormProviderProps & FormProviderOnyxProps) {
    const [log, setLog] = useState('');

    // Form consumes data from Onyx, so we initialize Onyx with the necessary data here
    setIsLoading(props.formID, !!props.formState?.isLoading);
    setDraftValues(props.formID, props.draftValues);

    if (props.formState?.error) {
        setErrors(props.formID, {error: props.formState.error as string});
    } else {
        clearErrors(props.formID);
    }

    return (
        <FormProvider {...props}>
            <InputWrapper
                InputComponent={TextInput}
                role={CONST.ROLE.PRESENTATION}
                accessibilityLabel="Routing number"
                label="Routing number"
                inputID="routingNumber"
                onChangeText={setLog}
                shouldSaveDraft
            />
            <Text>{`Entered routing number: ${log}`}</Text>
        </FormProvider>
    );
}

type SharedSpacingProps = FormProviderProps &
    FormProviderOnyxProps & {
        /** Shows the account number field, to check that a field rendered under a condition keeps the same gaps */
        shouldShowAccountNumber: boolean;
    };

/**
 * A form built only with the shared form spacing components, so every gap comes from `formSpacing`. Use it to check the
 * spacing rules from contributingGuides/FORMS.md on screens that are hard to reach in the app.
 */
function SharedSpacingTemplate({shouldShowAccountNumber, ...props}: SharedSpacingProps) {
    // Form consumes data from Onyx, so we initialize Onyx with the necessary data here
    setIsLoading(props.formID, !!props.formState?.isLoading);
    setDraftValues(props.formID, props.draftValues);
    clearErrors(props.formID);

    return (
        <FormProvider
            {...props}
            submitButtonStyles={formSpacingStyles.submitButton}
        >
            <FormHeader>
                <FormHeader.Title>Add your bank account</FormHeader.Title>
                <FormHeader.Description>We use these details to send you money.</FormHeader.Description>
            </FormHeader>
            <FormSection>
                <FormSection.Title>Account</FormSection.Title>
                <FormFields>
                    <InputWrapper
                        InputComponent={TextInput}
                        role={CONST.ROLE.PRESENTATION}
                        label="Routing number"
                        accessibilityLabel="Routing number"
                        inputID="routingNumber"
                        hint="9 digits, printed on your checks"
                        shouldSaveDraft
                    />
                    {shouldShowAccountNumber && (
                        <InputWrapper
                            InputComponent={TextInput}
                            role={CONST.ROLE.PRESENTATION}
                            label="Account number"
                            accessibilityLabel="Account number"
                            inputID="accountNumber"
                        />
                    )}
                    <InputWrapper
                        InputComponent={DatePicker}
                        inputID="dob"
                        label="Date of birth"
                        wrapperStyle={defaultStyles.mv0}
                    />
                </FormFields>
            </FormSection>
            <FormSection>
                <FormSection.Divider />
                <FormSection.Title>Home address</FormSection.Title>
                <FormFields>
                    {/* AddressSearch renders several sibling views, so it needs one wrapper or FormFields would put its gap between them */}
                    <View>
                        <InputWrapper
                            InputComponent={AddressSearch}
                            label="Street"
                            inputID="street"
                        />
                    </View>
                    <FormPushRow>
                        <InputWrapper
                            InputComponent={StateSelector}
                            inputID="state"
                            shouldSaveDraft
                        />
                    </FormPushRow>
                    <HelpLinks />
                </FormFields>
            </FormSection>
        </FormProvider>
    );
}

// Arguments can be passed to the component by binding
// See: https://storybook.js.org/docs/react/writing-stories/introduction#using-args
const Default: FormStory = Template.bind({});
const Loading: FormStory = Template.bind({});
const ServerError: FormStory = Template.bind({});
const InputError: FormStory = Template.bind({});

const defaultArgs = {
    formID: STORYBOOK_FORM_ID,
    submitButtonText: 'Submit',
    validate: (values: StorybookFormValues) => {
        const errors: StorybookFormErrors = {};
        if (!isRequiredFulfilled(values.routingNumber)) {
            errors.routingNumber = 'Please enter a routing number';
        }
        if (!isRequiredFulfilled(values.accountNumber)) {
            errors.accountNumber = 'Please enter an account number';
        }
        if (!isRequiredFulfilled(values.street)) {
            errors.street = 'Please enter an address';
        }
        if (!isRequiredFulfilled(values.dob)) {
            errors.dob = 'Please enter your date of birth';
        }
        if (!isRequiredFulfilled(values.pickFruit)) {
            errors.pickFruit = 'Please select a fruit';
        }
        if (!isRequiredFulfilled(values.pickAnotherFruit)) {
            errors.pickAnotherFruit = 'Please select a fruit';
        }
        if (!isRequiredFulfilled(values.state)) {
            errors.state = 'Please select a state';
        }
        if (!isRequiredFulfilled(values.checkbox)) {
            errors.checkbox = 'You must accept the Terms of Service to continue';
        }
        return errors;
    },
    onSubmit: (values: StorybookFormValues) => {
        setTimeout(() => {
            alert(`Form submitted!\n\nInput values: ${JSON.stringify(values, null, 4)}`);
            setIsLoading(STORYBOOK_FORM_ID, false);
        }, 1000);
    },
    formState: {
        isLoading: false,
        error: '',
    },
    draftValues: {
        routingNumber: '00001',
        accountNumber: '1111222233331111',
        street: '123 Happy St, HappyLand HP 12345',
        dob: '1990-01-01',
        pickFruit: 'orange',
        pickAnotherFruit: 'apple',
        state: 'AL',
        checkbox: false,
    },
};

Default.args = defaultArgs;
Loading.args = {...defaultArgs, formState: {isLoading: true}};
ServerError.args = {...defaultArgs, formState: {isLoading: false, error: 'There was an unexpected error. Please try again later.'}};
InputError.args = {
    ...defaultArgs,
    draftValues: {
        routingNumber: '',
        accountNumber: '',
        street: '',
        pickFruit: '',
        dob: '',
        pickAnotherFruit: '',
        state: '',
        checkbox: false,
    },
};

WithNativeEventHandler.args = {...defaultArgs, draftValues: {routingNumber: '', accountNumber: ''}};

const SharedSpacing: StoryFn<SharedSpacingProps> = SharedSpacingTemplate.bind({});
const SharedSpacingWithErrors: StoryFn<SharedSpacingProps> = SharedSpacingTemplate.bind({});

const sharedSpacingArgs = {
    ...defaultArgs,
    shouldShowAccountNumber: true,
    validate: (values: StorybookFormValues) => {
        const errors: StorybookFormErrors = {};
        if (!isRequiredFulfilled(values.routingNumber)) {
            errors.routingNumber = 'Please enter a routing number';
        }
        if (!isRequiredFulfilled(values.dob)) {
            errors.dob = 'Please enter your date of birth';
        }
        if (!isRequiredFulfilled(values.street)) {
            errors.street = 'Please enter an address';
        }
        if (!isRequiredFulfilled(values.state)) {
            errors.state = 'Please select a state';
        }
        return errors;
    },
    draftValues: {routingNumber: '00001', accountNumber: '1111222233331111', street: '123 Happy St, HappyLand HP 12345', dob: '1990-01-01', state: 'AL'},
};

SharedSpacing.args = sharedSpacingArgs;
// Submitting this one shows every field's error, which is when the gaps under the fields are tallest
SharedSpacingWithErrors.args = {...sharedSpacingArgs, draftValues: {routingNumber: '', accountNumber: '', street: '', dob: '', state: ''}};

export default story;
export {Default, Loading, ServerError, InputError, WithNativeEventHandler, SharedSpacing, SharedSpacingWithErrors};
