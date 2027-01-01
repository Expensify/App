import {act, render} from '@testing-library/react-native';

import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';

import useOnyx from '@hooks/useOnyx';

import {setDraftValues} from '@libs/actions/FormActions';
import TransitionTracker from '@libs/Navigation/TransitionTracker';

import PrivatePersonalDetailsPage from '@pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsPage';

import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';

import React from 'react';

function createNavigationMock() {
    const listeners = new Map<string, Set<() => void>>();
    return {
        addListener: (event: string, callback: () => void) => {
            const callbacks = listeners.get(event) ?? new Set<() => void>();
            listeners.set(event, callbacks);
            callbacks.add(callback);
            return () => {
                callbacks.delete(callback);
            };
        },
        emit: (event: string) => {
            for (const callback of listeners.get(event) ?? []) {
                callback();
            }
        },
    };
}

let mockFieldToFocus: string | undefined;
let mockNavigation: ReturnType<typeof createNavigationMock>;

jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useThemeStyles', () => jest.fn(() => ({})));
jest.mock('@react-navigation/native', () => ({
    useRoute: () => ({params: {fieldToFocus: mockFieldToFocus}}),
    useNavigation: () => mockNavigation,
    useFocusEffect: (effect: React.EffectCallback) => {
        jest.requireActual<typeof React>('react').useEffect(() => {
            let cleanup = effect();
            const unsubscribeBlur = mockNavigation.addListener('blur', () => {
                cleanup?.();
                cleanup = undefined;
            });
            const unsubscribeFocus = mockNavigation.addListener('focus', () => {
                cleanup = effect();
            });
            return () => {
                unsubscribeBlur();
                unsubscribeFocus();
                cleanup?.();
            };
        }, [effect]);
    },
}));
jest.mock('@hooks/useSidePanelState', () => () => ({}));
jest.mock('@hooks/useIsInLandscapeMode', () => () => false);
jest.mock('@libs/Accessibility', () => ({useScreenReaderStatus: () => false}));
jest.mock('@libs/NavigationFocusReturn', () => ({shouldSkipAutoFocusDueToExistingFocus: () => false}));
jest.mock('@src/SplashScreenStateContext', () => ({useSplashScreenState: () => ({splashScreenState: 'hidden'})}));
jest.mock('@libs/actions/FormActions', () => ({setDraftValues: jest.fn(), clearDraftValues: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
jest.mock('@components/Form/FormProvider', () => jest.fn(({children}: React.PropsWithChildren) => children));
jest.mock('@components/Form/InputWrapper', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    return jest.fn(({inputID, ref}: Parameters<typeof InputWrapper>[0]) => ReactMock.createElement('input', {name: inputID, ref}));
});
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

describe('PrivatePersonalDetailsPage', () => {
    let ipCountryCode = 91;

    beforeEach(() => {
        jest.clearAllMocks();
        mockFieldToFocus = undefined;
        mockNavigation = createNavigationMock();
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

    it.each([INPUT_IDS.LEGAL_FIRST_NAME, INPUT_IDS.LEGAL_LAST_NAME, INPUT_IDS.PHONE_NUMBER, INPUT_IDS.ADDRESS_LINE_1])('focuses %s only after the initial transition', async (field) => {
        // Given a profile link to a specific field while the parent panel is still opening
        mockFieldToFocus = field;
        const focus = jest.fn<void, [unknown]>();
        const transition = TransitionTracker.startTransition('navigation');
        try {
            render(<PrivatePersonalDetailsPage />, {
                createNodeMock: ({props}) => ({focus: () => focus(props)}),
            });
            expect(getInputProps(field)).not.toHaveProperty('autoFocus', true);
            expect(focus).not.toHaveBeenCalled();

            // When the child screen finishes opening, the parent transition still blocks the keyboard
            await act(async () => mockNavigation.emit('transitionEnd'));
            expect(focus).not.toHaveBeenCalled();
        } finally {
            await act(async () => TransitionTracker.endTransition(transition));
        }

        // Then only the requested input receives focus once both transitions finish
        expect(focus).toHaveBeenCalledTimes(1);
        expect(focus).toHaveBeenCalledWith(expect.objectContaining({name: field}));

        // When the user picks a country and returns to the same form
        await act(async () => mockNavigation.emit('blur'));
        await act(async () => mockNavigation.emit('focus'));
        act(() => getInputProps(INPUT_IDS.COUNTRY)?.onValueChange?.('GB', INPUT_IDS.COUNTRY));
        await act(async () => mockNavigation.emit('transitionEnd'));

        // Then the original field should not reopen the keyboard or pull the user back up the form
        expect(focus).toHaveBeenCalledTimes(1);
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
