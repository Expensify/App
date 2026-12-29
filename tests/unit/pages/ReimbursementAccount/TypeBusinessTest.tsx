import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import type FormWrapper from '@components/Form/FormWrapper';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import BusinessTypePicker from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/BusinessTypePicker';
import TypeBusiness from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/TypeBusiness';
import isIncorporationType from '@pages/ReimbursementAccount/USD/utils/isIncorporationType';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReimbursementAccount} from '@src/types/onyx';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../utils/createMock';
import {translateLocal} from '../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

type MockFormWrapperProps = React.ComponentProps<typeof FormWrapper>;

// Keep real FormProvider and InputWrapper so validation, error filtering, and submit gating run as in production.
jest.mock('@components/Form/FormWrapper', () => {
    const reactNative = jest.requireActual<typeof ReactNative>('react-native');
    return {
        __esModule: true,
        default: ({children, errors, onSubmit}: MockFormWrapperProps) => (
            <reactNative.View>
                <reactNative.Pressable
                    testID="submit"
                    onPress={() => {
                        onSubmit();
                    }}
                />
                <reactNative.Text testID="form-errors">{JSON.stringify(errors)}</reactNative.Text>
                {children}
            </reactNative.View>
        ),
    };
});

jest.mock('@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/BusinessTypePicker/BusinessTypeSelectorModal', () => jest.fn(() => null));
jest.mock('@userActions/Session', () => ({
    callIfAuthenticated: jest.fn((callback: () => void) => callback),
}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useIsFocusedRef', () => () => ({current: true}));
jest.mock('@hooks/usePressLoading', () => () => ({isLoading: false, startWithLoading: (callback: () => void) => callback()}));
jest.mock('@src/utils/keyboard', () => ({dismiss: () => Promise.resolve(), dismissKeyboardAndExecute: (callback: () => void) => callback()}));

async function renderTypeBusiness(incorporationType?: string, draftIncorporationType?: string) {
    const onNext = jest.fn();
    await act(async () => {
        await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, createMock<ReimbursementAccount>({achData: {incorporationType}}));
        if (draftIncorporationType !== undefined) {
            await Onyx.set(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT, {incorporationType: draftIncorporationType});
        }
    });
    render(
        <LocaleContextProvider>
            <TypeBusiness
                onNext={onNext}
                onMove={jest.fn()}
                isEditing={false}
            />
        </LocaleContextProvider>,
    );
    await waitForBatchedUpdatesWithAct();
    return onNext;
}

describe('isIncorporationType', () => {
    it.each([
        ['LLC', 'LLC', true],
        ['CORPORATION', 'CORPORATION', true],
        ['PARTNERSHIP', 'PARTNERSHIP', true],
        ['COOPERATIVE', 'COOPERATIVE', true],
        ['SOLE_PROPRIETORSHIP', 'SOLE_PROPRIETORSHIP', true],
        ['OTHER', 'OTHER', true],
        ['undefined', undefined, false],
        ['empty string', '', false],
        ['display value instead of key', CONST.INCORPORATION_TYPES.CORPORATION, false],
        ['unknown saved value', 'UNKNOWN_TYPE', false],
        ['inherited Object.prototype key toString', 'toString', false],
        ['inherited Object.prototype key constructor', 'constructor', false],
    ] as const)('returns %s -> %s', (_label, value, expected) => {
        // Given a candidate incorporation type string from saved ACH data or form values
        // When checking whether it is a known own key on CONST.INCORPORATION_TYPES
        const result = isIncorporationType(value);

        // Then only own CONST.INCORPORATION_TYPES keys are accepted so translation keys and form validation stay valid
        expect(result).toBe(expected);
    });
});

describe('TypeBusiness and BusinessTypePicker', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        ['unknown saved ACH value', 'UNKNOWN_TYPE', undefined],
        ['unknown draft value', undefined, 'UNKNOWN_TYPE'],
        ['inherited prototype draft key', undefined, 'toString'],
        ['space-padded draft value', undefined, ' LLC '],
        ['zero-width-prefixed draft value', undefined, '\u200BLLC'],
    ] as const)('renders blank and blocks Next on TypeBusiness for a %s', async (_label, savedType, draftType) => {
        // Given TypeBusiness with an invalid, inherited, or padded saved or draft incorporation type
        const onNext = await renderTypeBusiness(savedType, draftType);

        // When pressing Next through the real FormProvider without trimming the draft value
        fireEvent.press(screen.getByTestId('submit'));

        // Then no raw translation key or valid label is displayed, required validation fails, and Next does not advance
        expect(screen.getByText(translateLocal('businessInfoStep.companyType'))).toBeTruthy();
        expect(screen.queryByText(/UNKNOWN_TYPE|toString/)).toBeNull();
        expect(screen.queryByText(translateLocal('businessInfoStep.incorporationType.LLC'))).toBeNull();
        await waitFor(() => expect(screen.getByTestId('form-errors')).toHaveTextContent(JSON.stringify({incorporationType: translateLocal('common.error.fieldRequired')})));
        expect(onNext).not.toHaveBeenCalled();
    });

    it('prefills and submits a known saved incorporation type on TypeBusiness', async () => {
        // Given TypeBusiness with a known saved incorporation type key
        const onNext = await renderTypeBusiness('LLC');

        // When pressing Next through the real FormProvider
        fireEvent.press(screen.getByTestId('submit'));

        // Then the localized label is shown and Next advances without errors
        expect(screen.getByText(translateLocal('businessInfoStep.incorporationType.LLC'))).toBeTruthy();
        await waitFor(() => expect(onNext).toHaveBeenCalledTimes(1));
    });

    it('renders an empty value when BusinessTypePicker receives an unknown draft value directly', async () => {
        // Given an unknown string passed directly to BusinessTypePicker from a stale draft
        render(
            <LocaleContextProvider>
                <BusinessTypePicker
                    value="UNKNOWN_TYPE"
                    label={translateLocal('businessInfoStep.companyType')}
                    wrapperStyle={{}}
                />
            </LocaleContextProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When checking the rendered field row
        // Then the label is shown without falling through to a missing translation key
        expect(screen.getByText(translateLocal('businessInfoStep.companyType'))).toBeTruthy();
        expect(screen.queryByText(/UNKNOWN_TYPE/)).toBeNull();
    });
});
