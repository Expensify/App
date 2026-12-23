import {act, render} from '@testing-library/react-native';

import FormContext from '@components/Form/FormContext';
import type {RegisterInput} from '@components/Form/FormContext';
import type {FormProviderProps} from '@components/Form/FormProvider';
import type * as FormProviderModule from '@components/Form/FormProvider';
import type {InputComponentBaseProps} from '@components/Form/types';

import useOnyx from '@hooks/useOnyx';

import AccountHolderDetails from '@pages/ReimbursementAccount/NonUSD/BankInfo/subSteps/AccountHolderDetails';
import type BankInfoSubStepProps from '@pages/ReimbursementAccount/NonUSD/BankInfo/types';

import {setDraftValues} from '@userActions/FormActions';

import type {Country} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReimbursementAccountForm} from '@src/types/form';
import type {CorpayFields, CorpayFormField} from '@src/types/onyx/CorpayFields';

import type {GestureResponderEvent} from 'react-native';

import React, {useState} from 'react';

import createMock from '../../../utils/createMock';

type CapturedInput = InputComponentBaseProps<'string'> & {optionsList?: Record<string, string>; disabled?: boolean};
const mockInputs: Record<string, CapturedInput> = {};
const mockRegisteredInputs: Record<string, ReturnType<RegisterInput>> = {};
let mockUseRealForm = false;
let mockFormProps: FormProviderProps<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM> | undefined;
const mockCaptureRegisteredInput = jest.fn((inputID: string, props: ReturnType<RegisterInput>) => {
    mockRegisteredInputs[inputID] = props;
});

function MockRegisteredInput(props: InputComponentBaseProps<'string'>) {
    const {registerInput} = React.useContext(FormContext);
    mockCaptureRegisteredInput(
        props.inputID,
        registerInput(props.inputID, false, {
            ...props,
            onValueChange: (value, key) => {
                if (typeof value !== 'string') {
                    return;
                }
                props.onValueChange?.(value, key);
            },
        }),
    );
    return null;
}

jest.mock('@components/Form/FormProvider', () =>
    jest.fn((props: FormProviderProps<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>) => {
        mockFormProps = props;
        if (mockUseRealForm) {
            const ActualFormProvider = jest.requireActual<typeof FormProviderModule>('@components/Form/FormProvider').default;
            return <ActualFormProvider {...props} />;
        }
        return typeof props.children === 'function' ? null : props.children;
    }),
);
jest.mock('@components/Form/InputWrapper', () =>
    jest.fn((props: CapturedInput) => {
        mockInputs[props.inputID] = props;
        return mockUseRealForm ? <MockRegisteredInput {...props} /> : null;
    }),
);
jest.mock('@components/AddressSearch', () => jest.fn(() => null));
jest.mock('@components/PushRowWithModal', () => jest.fn(() => null));
jest.mock('@components/TextInput', () => jest.fn(() => null));
jest.mock('@components/Text', () => 'Text');
jest.mock(
    '@components/Form/FormWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useIsFocusedRef', () => () => ({current: true}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@userActions/FormActions', () => ({setDraftValues: jest.fn()}));

const mockDraft = createMock<ReimbursementAccountForm>({country: 'CA', accountHolderCountry: 'CA', accountHolderRegion: 'ON', accountHolderPostal: 'M5V2H1', accountNumber: '1234567'});

function buildFields(country: Country = 'CA', isLoading = false) {
    const region = country === 'US' ? 'NY' : 'ON';
    return createMock<CorpayFields>({
        isLoading,
        formFields: [
            createMock<CorpayFormField>({id: 'accountHolderCountry', label: 'Country', isRequired: true, validationRules: []}),
            createMock<CorpayFormField>({
                id: 'accountHolderRegion',
                label: 'Region',
                isRequired: true,
                validationRules: [],
                valueSet: [{id: region, code: region, text: country === 'US' ? 'NEW YORK' : 'ONTARIO'}],
            }),
            createMock<CorpayFormField>({
                id: 'accountHolderPostal',
                label: 'Postal code',
                isRequired: true,
                validationRules: [{regEx: country === 'US' ? '^\\d{5}$' : '^[A-Z]\\d[A-Z]\\d[A-Z]\\d$', errorMessage: 'Invalid postal code'}],
            }),
            createMock<CorpayFormField>({id: 'accountHolderAddress1', label: 'Address', validationRules: []}),
        ],
    });
}

type HolderFormProps = {fields?: CorpayFields; isEditing?: boolean};

function HolderForm({fields = buildFields(), isEditing = false}: HolderFormProps) {
    const [country, setCountry] = useState<Country | ''>('CA');
    return (
        <AccountHolderDetails
            {...createMock<BankInfoSubStepProps>({onNext: jest.fn(), isEditing})}
            corpayFields={fields}
            accountHolderCountry={country}
            onAccountHolderCountryChange={setCountry}
        />
    );
}

describe('Corpay account holder details', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseRealForm = false;
        jest.mocked(useOnyx).mockReturnValue([mockDraft, {status: 'loaded'}]);
    });

    it('clears the region and replaces Canadian options with US options', () => {
        // Given a Canadian holder region already selected
        const screen = render(<HolderForm />);
        expect(mockInputs.accountHolderRegion.value).toBe('ON');

        // When the holder changes country and the new rules arrive
        act(() => mockInputs.accountHolderCountry.onValueChange?.('US', 'accountHolderCountry'));
        screen.rerender(<HolderForm fields={buildFields('US')} />);

        // Then only US regions are offered and the old selection is blank
        expect(mockInputs.accountHolderCountry.value).toBe('US');
        expect(mockInputs.accountHolderRegion.value).toBe('');
        expect(mockInputs.accountHolderRegion.optionsList).toEqual({NY: 'New York'});
        expect(setDraftValues).toHaveBeenCalledWith(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {accountHolderRegion: ''});
        expect(mockDraft.accountNumber).toBe('1234567');
    });

    it('retains edit values outside the draft until confirmation', () => {
        // Given an edit of saved Canadian holder details
        render(<HolderForm isEditing />);

        // When changing the country without confirming
        act(() => mockInputs.accountHolderCountry.onValueChange?.('US', 'accountHolderCountry'));

        // Then the saved draft remains unchanged
        expect(setDraftValues).not.toHaveBeenCalled();
        expect(mockDraft.accountHolderCountry).toBe('CA');
        expect(mockDraft.accountHolderRegion).toBe('ON');
    });

    it('restores the saved holder values after abandoning an edit', () => {
        // Given an unconfirmed country edit
        const screen = render(<HolderForm isEditing />);
        act(() => mockInputs.accountHolderCountry.onValueChange?.('US', 'accountHolderCountry'));

        // When leaving the edit and opening the holder form again
        screen.unmount();
        render(<HolderForm isEditing />);

        // Then the saved country and region are restored
        expect(mockInputs.accountHolderCountry.value).toBe('CA');
        expect(mockInputs.accountHolderRegion.value).toBe('ON');
        expect(setDraftValues).not.toHaveBeenCalled();
    });

    it('clears the US region when switching back to Canada', () => {
        // Given a US holder region selected after changing country
        const screen = render(<HolderForm />);
        act(() => mockInputs.accountHolderCountry.onValueChange?.('US', 'accountHolderCountry'));
        screen.rerender(<HolderForm fields={buildFields('US')} />);
        act(() => mockInputs.accountHolderRegion.onValueChange?.('NY', 'accountHolderRegion'));

        // When switching the holder back to Canada
        act(() => mockInputs.accountHolderCountry.onValueChange?.('CA', 'accountHolderCountry'));
        screen.rerender(<HolderForm />);

        // Then Canadian options return without retaining the US region
        expect(mockInputs.accountHolderRegion.value).toBe('');
        expect(mockInputs.accountHolderRegion.optionsList).toEqual({ON: 'Ontario'});
    });

    it('saves edited holder values only when confirmed', () => {
        // Given new US holder details in edit mode
        render(
            <HolderForm
                isEditing
                fields={buildFields('US')}
            />,
        );
        const values = createMock<ReimbursementAccountForm>({accountHolderCountry: 'US', accountHolderRegion: 'NY', accountHolderPostal: '10001', accountHolderAddress1: '123 Test Street'});

        // When confirming the edit
        act(() => mockFormProps?.onSubmit(values));

        // Then only the holder step values are saved
        expect(setDraftValues).toHaveBeenCalledWith(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, values);
    });

    it.each([false, true])('restores the latest saved region after advancing (editing: %s)', (isEditing) => {
        // Given a holder form that advances after confirming New York
        const values = {...mockDraft, accountHolderCountry: 'US' as const, accountHolderRegion: 'NY', accountHolderPostal: '10001'};
        jest.mocked(useOnyx).mockReturnValue([values, {status: 'loaded'}]);
        const props = createMock<BankInfoSubStepProps>({onNext: jest.fn(), isEditing, accountHolderCountry: 'US', corpayFields: buildFields('US')});
        const screen = render(<AccountHolderDetails {...props} />);
        act(() => mockInputs.accountHolderRegion.onValueChange?.('NY', 'accountHolderRegion'));
        act(() => mockFormProps?.onSubmit(values));

        // When a summary edit saves Ontario before this form is shown again
        jest.mocked(useOnyx).mockReturnValue([mockDraft, {status: 'loaded'}]);
        screen.rerender(
            <AccountHolderDetails
                {...props}
                accountHolderCountry="CA"
                corpayFields={buildFields('CA')}
            />,
        );

        // Then the confirmed country, region, and postal code stay consistent
        expect(mockInputs.accountHolderCountry.value).toBe('CA');
        expect(mockInputs.accountHolderRegion.value).toBe('ON');
        expect(mockInputs.accountHolderPostal.defaultValue).toBe('M5V2H1');
        expect(props.onNext).toHaveBeenCalledWith(expect.objectContaining({accountHolderRegion: 'NY'}));
    });

    it('validates the preserved postal code against the new country rules', () => {
        // Given a Canadian postal code already entered
        const screen = render(<HolderForm />);

        // When US holder rules replace Canadian rules
        screen.rerender(<HolderForm fields={buildFields('US')} />);
        const values = createMock<ReimbursementAccountForm>({accountHolderCountry: 'US', accountHolderRegion: 'NY', accountHolderPostal: 'M5V2H1'});
        const translate = jest.fn(() => '');
        const errors = mockFormProps?.validate?.(values, translate);

        // Then the postal code is preserved but rejected by US validation
        expect(mockInputs.accountHolderPostal.defaultValue).toBe('M5V2H1');
        expect(errors?.accountHolderPostal).toBe('Invalid postal code');
        expect(mockFormProps?.validate?.({...values, accountHolderPostal: '10001'}, translate)).toEqual({});
    });

    it('disables region selection and submission while rules are loading', () => {
        // Given an in-flight rules refresh
        // When rendering the holder form
        render(<HolderForm fields={buildFields('CA', true)} />);

        // Then stale region options cannot be selected or submitted
        expect(mockInputs.accountHolderCountry.disabled).toBe(true);
        expect(mockInputs.accountHolderRegion.disabled).toBe(true);
        expect(mockFormProps?.isSubmitDisabled).toBe(true);
        expect(mockFormProps?.isLoading).toBe(true);
        expect(mockFormProps?.validationKey).toBeUndefined();
    });

    it('does not apply previous postal rules while replacement rules are loading', () => {
        // Given a Canadian postal code while US holder rules are being replaced
        const screen = render(<HolderForm fields={buildFields('US', true)} />);
        const translate = jest.fn(() => '');

        // When validation runs before the Canadian rules arrive
        const loadingErrors = mockFormProps?.validate?.(mockDraft, translate);

        // Then stale US rules do not reject the retained Canadian value
        expect(loadingErrors).toEqual({});
        const canadianFields = buildFields('CA');
        screen.rerender(<HolderForm fields={canadianFields} />);
        expect(mockFormProps?.validationKey).toBe(canadianFields.formFields);
        expect(mockFormProps?.validate?.(mockDraft, translate)).toEqual({});
        expect(mockFormProps?.validate?.({...mockDraft, accountHolderPostal: '10001'}, translate)?.accountHolderPostal).toBe('Invalid postal code');
    });

    it.each([false, true])('revalidates retained postal input after Canada to US to Canada (editing: %s)', (isEditing) => {
        // Given a touched Canadian postal code in the real form provider
        mockUseRealForm = true;
        const screen = render(<HolderForm isEditing={isEditing} />);
        act(() => mockRegisteredInputs.accountHolderPostal.onTouched?.(createMock<GestureResponderEvent>({})));
        act(() => mockRegisteredInputs.accountHolderPostal.onInputChange?.('M5V2H1', 'accountHolderPostal'));

        // When US rules reject it and Canadian rules subsequently replace them
        act(() => mockRegisteredInputs.accountHolderCountry.onInputChange?.('US', 'accountHolderCountry'));
        screen.rerender(
            <HolderForm
                isEditing={isEditing}
                fields={buildFields('US')}
            />,
        );
        expect(mockRegisteredInputs.accountHolderPostal.errorText).toBe('Invalid postal code');
        act(() => mockRegisteredInputs.accountHolderCountry.onInputChange?.('CA', 'accountHolderCountry'));
        screen.rerender(
            <HolderForm
                isEditing={isEditing}
                fields={buildFields('US', true)}
            />,
        );
        screen.rerender(
            <HolderForm
                isEditing={isEditing}
                fields={buildFields('CA')}
            />,
        );

        // Then the stale error clears without losing the value or accepting an invalid Canadian code
        expect(mockRegisteredInputs.accountHolderPostal.value).toBe('M5V2H1');
        expect(mockRegisteredInputs.accountHolderPostal.errorText).toBe('');
        act(() => mockRegisteredInputs.accountHolderPostal.onInputChange?.('10001', 'accountHolderPostal'));
        expect(mockRegisteredInputs.accountHolderPostal.errorText).toBe('Invalid postal code');
    });

    it('handles a holder country supplied by address autocomplete', () => {
        // Given a Canadian holder address
        render(<HolderForm />);

        // When an address suggestion changes the holder country
        act(() => mockInputs.accountHolderAddress1.onValueChange?.('US', 'accountHolderCountry'));

        // Then the active holder country changes and its region is cleared
        expect(mockInputs.accountHolderCountry.value).toBe('US');
        expect(mockInputs.accountHolderRegion.value).toBe('');
    });
});
