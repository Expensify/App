import {act, render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';

import useOnyx from '@hooks/useOnyx';

import {setDraftValues} from '@libs/actions/FormActions';

import PrivatePersonalDetailsPage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';

import React from 'react';

jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/usePrivatePersonalDetailsDiscardConfirmation', () => jest.fn());
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@react-navigation/native', () => ({useRoute: () => ({params: {}})}));
jest.mock('@libs/actions/FormActions', () => ({setDraftValues: jest.fn(), clearDraftValues: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
jest.mock('@components/Form/FormProvider', () => jest.fn(({children}: React.PropsWithChildren) => children));
jest.mock('@components/Form/InputWrapper', () => jest.fn(() => null));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock(
    '@components/DelegateNoAccessWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/AddressSearch', () => () => null);
jest.mock('@components/CountrySelector', () => () => null);
jest.mock('@components/DatePicker', () => () => null);
jest.mock('@components/StateSelector', () => () => null);
jest.mock('@components/TextInput', () => () => null);
jest.mock('@components/Text', () => () => null);
jest.mock('@components/FullscreenLoadingIndicator', () => () => null);

function getInputProps(inputID: string) {
    return jest.mocked(InputWrapper).mock.calls.findLast(([props]) => props.inputID === inputID)?.[0];
}

describe('PrivatePersonalDetailsPage state validation', () => {
    let ipCountryCode = 91;

    beforeEach(() => {
        jest.clearAllMocks();
        ipCountryCode = 91;
        jest.mocked(useOnyx).mockImplementation((key) => {
            if (key === ONYXKEYS.IS_LOADING_APP) {
                return [false, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT) {
                return [{country: 'US', state: 'CA'}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COUNTRY_CODE) {
                return [ipCountryCode, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
    });

    it.each([48, 380])('accepts the reported US number with IP calling code %s', (countryCode) => {
        // Given a location whose calling code makes the reported US number fail validation
        ipCountryCode = countryCode;
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When a US address and the reported number are entered
        const errors = validate?.({country: 'US', phoneNumber: '9833330123'}, jest.fn());

        // Then the address country determines validation rather than location
        expect(errors).not.toHaveProperty(INPUT_IDS.PHONE_NUMBER);
    });

    it.each([
        ['US', '9833330123'],
        ['GB', '020 7123 4567'],
        ['US', '+442071234567'],
    ])('accepts phone %s / %s independently of the IP country', (country, phoneNumber) => {
        // Given a form opened from India, with a different selected address country
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When the current form values are validated, before any country change handler runs
        const errors = validate?.({country, phoneNumber}, jest.fn());

        // Then a local number or an explicit international number is accepted
        expect(errors).not.toHaveProperty(INPUT_IDS.PHONE_NUMBER);
    });

    it.each(['123', '9833330123abc', '983--333-0123'])('rejects invalid phone input "%s" with a US address', (phoneNumber) => {
        // Given a US address on an Indian IP
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When the number is incomplete or contains invalid characters or repeated separators
        const errors = validate?.({country: 'US', phoneNumber}, jest.fn());

        // Then parsing must not turn malformed input into an accepted number
        expect(errors).toHaveProperty(INPUT_IDS.PHONE_NUMBER, 'common.error.phoneNumber');
    });

    it('clears a foreign state from the selector and draft when switching back to the US', () => {
        // Given a US address that the user changes to a UK address with a free-text state
        render(<PrivatePersonalDetailsPage />);
        act(() => getInputProps(INPUT_IDS.COUNTRY)?.onValueChange?.('GB', INPUT_IDS.COUNTRY));
        act(() => getInputProps(INPUT_IDS.STATE)?.onValueChange?.('London', INPUT_IDS.STATE));
        expect(getInputProps(INPUT_IDS.STATE)?.value).toBe('London');

        // When the country changes back to US without selecting a US state
        act(() => getInputProps(INPUT_IDS.COUNTRY)?.onValueChange?.('US', INPUT_IDS.COUNTRY));

        // Then neither the selector nor the submission draft retains the hidden UK value
        expect(getInputProps(INPUT_IDS.STATE)?.value).toBe('');
        expect(setDraftValues).toHaveBeenLastCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {[INPUT_IDS.STATE]: ''});
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;
        expect(validate?.({country: 'US', state: ''}, jest.fn())).toHaveProperty(INPUT_IDS.STATE, 'common.error.fieldRequired');
    });

    it.each(['CA', 'California'])('preserves %s as a valid US code in the selector and draft', (state) => {
        // Given a non-US address whose state can resolve to a US state
        render(<PrivatePersonalDetailsPage />);
        act(() => getInputProps(INPUT_IDS.COUNTRY)?.onValueChange?.('GB', INPUT_IDS.COUNTRY));
        act(() => getInputProps(INPUT_IDS.STATE)?.onValueChange?.(state, INPUT_IDS.STATE));

        // When Country validates before its handler normalizes the state
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;
        const errors = validate?.({country: 'US', state}, jest.fn());
        act(() => getInputProps(INPUT_IDS.COUNTRY)?.onValueChange?.('US', INPUT_IDS.COUNTRY));

        // Then the early validation cannot leave an error on the normalized selection
        expect(errors).not.toHaveProperty(INPUT_IDS.STATE);
        expect(getInputProps(INPUT_IDS.STATE)?.value).toBe('CA');
        expect(setDraftValues).toHaveBeenLastCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {[INPUT_IDS.STATE]: 'CA'});
    });

    it('still clears the US state when switching to a non-US country', () => {
        // Given a selected US state
        render(<PrivatePersonalDetailsPage />);

        // When the user changes the country to UK
        act(() => getInputProps(INPUT_IDS.COUNTRY)?.onValueChange?.('GB', INPUT_IDS.COUNTRY));

        // Then the previous US selection cannot leak into the UK address
        expect(getInputProps(INPUT_IDS.STATE)?.value).toBe('');
        expect(setDraftValues).toHaveBeenLastCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {[INPUT_IDS.STATE]: ''});
    });

    it.each(['', 'London', 'toString'])('rejects the invalid US state "%s" before submission', (state) => {
        // Given a form whose state may contain an invalid persisted or draft value
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When validating it as a US address
        const errors = validate?.({country: 'US', state}, jest.fn());

        // Then validation flags the state instead of allowing the verification-code flow
        expect(errors).toHaveProperty(INPUT_IDS.STATE, 'common.error.fieldRequired');
    });

    it.each([
        [CONST.COUNTRY.US, 'CA'],
        [CONST.COUNTRY.US, 'California'],
        ['GB', 'London'],
    ])('accepts state %s / %s', (country, state) => {
        // Given a valid state for the selected country
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When validating the address
        const errors = validate?.({country, state}, jest.fn());

        // Then US codes and non-US free text remain supported
        expect(errors).not.toHaveProperty(INPUT_IDS.STATE);
    });

    it.each([
        [CONST.COUNTRY.US, 'California', 'CA'],
        [CONST.COUNTRY.US, 'CA', 'CA'],
        ['GB', 'California', 'California'],
        ['GB', 'London', 'London'],
    ])('submits %s / %s as %s', (country, state, expectedState) => {
        // Given state input that validation accepts for the selected country
        render(<PrivatePersonalDetailsPage />);
        const values = {country, state};
        const onSubmit = jest.mocked(FormProvider).mock.lastCall?.[0].onSubmit;

        // When the form opens verification
        act(() => onSubmit?.(values));

        // Then verification receives a US code without changing non-US input or mutating the form
        expect(setDraftValues).toHaveBeenLastCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {...values, state: expectedState});
        expect(values.state).toBe(state);
    });

    it.each([
        ['', 'common.error.fieldRequired'],
        ['Jane, Doe', 'privatePersonalDetails.error.cannotIncludeCommaOrSemicolon'],
        ['a'.repeat(CONST.LEGAL_NAME.MAX_LENGTH + 1), 'common.error.characterLimitExceedCounter'],
        ['Expensify', 'personalDetails.error.containsReservedWord'],
    ])('rejects the legal name "%s"', (name, error) => {
        // Given the personal details form
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When both names have the same problem
        const errors = validate?.({[INPUT_IDS.LEGAL_FIRST_NAME]: name, [INPUT_IDS.LEGAL_LAST_NAME]: name}, jest.fn());

        // Then each field gets its own error, so an invalid name never reaches the security code step
        expect(errors).toHaveProperty(INPUT_IDS.LEGAL_FIRST_NAME, error);
        expect(errors).toHaveProperty(INPUT_IDS.LEGAL_LAST_NAME, error);
    });

    it.each([
        [CONST.COUNTRY.US, '', 'common.error.fieldRequired'],
        [CONST.COUNTRY.US, 'ABC', 'privatePersonalDetails.error.incorrectZipFormat'],
    ])('rejects the %s postal code "%s"', (country, zipPostCode, error) => {
        // Given the personal details form
        render(<PrivatePersonalDetailsPage />);
        const validate = jest.mocked(FormProvider).mock.lastCall?.[0].validate;

        // When the postal code is missing or doesn't match the country
        const errors = validate?.({country, zipPostCode}, jest.fn());

        // Then the message tells a missing code from a badly formatted one
        expect(errors).toHaveProperty(INPUT_IDS.ZIP_POST_CODE, error);
    });
});
