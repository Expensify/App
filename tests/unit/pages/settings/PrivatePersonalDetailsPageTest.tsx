import {act, render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';

import useOnyx from '@hooks/useOnyx';

import {clearDraftValues, setDraftValues} from '@libs/actions/FormActions';
import {SettingsModalStackNavigator} from '@libs/Navigation/AppNavigator/ModalStackNavigators';
import Navigation from '@libs/Navigation/Navigation';

import PrivatePersonalDetailsPage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsPage';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';

import {useFocusEffect, useRoute} from '@react-navigation/native';
import React from 'react';

const mockStackScreen = jest.fn<null, [{name: string; getComponent: () => React.ComponentType}]>(() => null);
const mockInputCallbackRef = jest.fn();

jest.mock('@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator', () => () => ({
    Navigator: ({children}: React.PropsWithChildren) => children,
    Screen: (props: {name: string; getComponent: () => React.ComponentType}) => mockStackScreen(props),
}));
jest.mock('@libs/Navigation/AppNavigator/withAgentAccessDenied', () => (component: React.ComponentType) => component);
jest.mock('@libs/Navigation/AppNavigator/ModalStackNavigators/useModalStackScreenOptions', () => () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => () => ({isSmallScreenWidth: false}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useAutoFocusInput', () => () => ({inputCallbackRef: mockInputCallbackRef}));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({modalStackNavigatorContainerWidth: () => undefined})));
jest.mock('@react-navigation/native', () => ({useRoute: jest.fn(), useFocusEffect: jest.fn()}));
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
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(useRoute).mockReturnValue({key: 'private-details', name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS, params: {}});
        jest.mocked(useOnyx).mockImplementation((key) => {
            if (key === ONYXKEYS.IS_LOADING_APP) {
                return [false, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM_DRAFT) {
                return [{country: 'US', state: 'CA'}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
    });

    it('requires verification for edits from the Preferences home address route', () => {
        // Given the Preferences alias, which must not bypass private-details verification
        jest.mocked(useRoute).mockReturnValue({key: 'home-address', name: SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS});
        render(<SettingsModalStackNavigator />);
        const HomeAddressPage = mockStackScreen.mock.calls.find(([props]) => props.name === SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS)?.[0].getComponent();
        if (!HomeAddressPage) {
            throw new Error('Home address route is not registered');
        }
        render(<HomeAddressPage />);
        const form = jest.mocked(FormProvider).mock.lastCall?.[0];

        // When an address change is saved
        act(() => form?.onSubmit({country: 'US', state: 'CA', addressLine1: '123 Main St'}));

        // Then the full draft goes to verification, and offline submission is not enabled
        expect(setDraftValues).toHaveBeenLastCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM, {country: 'US', state: 'CA', addressLine1: '123 Main St'});
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_HOME_ADDRESS_CONFIRM_VALIDATE_CODE);
        expect(form?.enabledWhenOffline).not.toBe(true);
        expect(getInputProps(INPUT_IDS.ADDRESS_LINE_1)).toEqual(expect.objectContaining({ref: mockInputCallbackRef}));
        expect(getInputProps(INPUT_IDS.ADDRESS_LINE_1)).not.toEqual(expect.objectContaining({autoFocus: true}));
    });

    it.each([INPUT_IDS.ADDRESS_LINE_1, INPUT_IDS.LEGAL_FIRST_NAME])('preserves %s focus when opened from Profile', (fieldToFocus) => {
        // Given a Profile entry point requesting a specific field
        jest.mocked(useRoute).mockReturnValue({
            key: 'private-details',
            name: SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS,
            params: {fieldToFocus},
        });

        // When the form opens
        render(<PrivatePersonalDetailsPage />);

        // Then only the requested input receives focus
        if (fieldToFocus === INPUT_IDS.ADDRESS_LINE_1) {
            expect(getInputProps(fieldToFocus)).toEqual(expect.objectContaining({ref: mockInputCallbackRef}));
        } else {
            expect(getInputProps(fieldToFocus)).toEqual(expect.objectContaining({autoFocus: true}));
        }
        const otherField = fieldToFocus === INPUT_IDS.ADDRESS_LINE_1 ? INPUT_IDS.LEGAL_FIRST_NAME : INPUT_IDS.ADDRESS_LINE_1;
        expect(getInputProps(otherField)).not.toEqual(expect.objectContaining({autoFocus: true}));
        expect(getInputProps(otherField)).not.toEqual(expect.objectContaining({ref: mockInputCallbackRef}));
    });

    it('does not default to address focus when Profile has no requested field', () => {
        // Given the default Profile route without fieldToFocus
        // When the form opens
        render(<PrivatePersonalDetailsPage />);

        // Then the Preferences default does not change Profile focus behavior
        for (const [props] of jest.mocked(InputWrapper).mock.calls) {
            expect(props).not.toEqual(expect.objectContaining({autoFocus: true}));
            expect(props).not.toEqual(expect.objectContaining({ref: mockInputCallbackRef}));
        }
    });

    it('clears discarded edits after returning from verification', () => {
        // Given a mounted form that handed its draft to verification
        const page = render(<PrivatePersonalDetailsPage />);
        act(() => jest.mocked(FormProvider).mock.lastCall?.[0].onSubmit({country: 'US', state: 'CA', addressLine1: '123 Main St'}));
        expect(clearDraftValues).not.toHaveBeenCalled();

        // When cancellation refocuses the same form and the user edits again before leaving
        act(() => jest.mocked(useFocusEffect).mock.lastCall?.[0]());
        act(() => getInputProps(INPUT_IDS.STATE)?.onValueChange?.('NY', INPUT_IDS.STATE));
        page.unmount();

        // Then the later abandoned draft cannot seed the next visit
        expect(clearDraftValues).toHaveBeenCalledWith(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM);
    });

    it('preserves the submission draft when verification unmounts the form', () => {
        // Given a form with a changed address
        const page = render(<PrivatePersonalDetailsPage />);

        // When Save transfers the draft to verification and unmounts the form
        act(() => jest.mocked(FormProvider).mock.lastCall?.[0].onSubmit({country: 'US', state: 'CA', addressLine1: '123 Main St'}));
        page.unmount();

        // Then verification can still read its payload
        expect(clearDraftValues).not.toHaveBeenCalled();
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
        ['US', 'CA'],
        ['US', 'California'],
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
        ['US', 'California', 'CA'],
        ['US', 'CA', 'CA'],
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
});
