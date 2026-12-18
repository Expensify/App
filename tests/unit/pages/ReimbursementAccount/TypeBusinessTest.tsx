import {act, render, screen} from '@testing-library/react-native';

import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';

import ConfirmationBusiness from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/ConfirmationBusiness';
import BusinessTypePicker from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/BusinessTypePicker';
import TypeBusiness from '@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/TypeBusiness';
import getInitialSubStepForBusinessInfo from '@pages/ReimbursementAccount/USD/utils/getInitialSubStepForBusinessInfo';
import isIncorporationType from '@pages/ReimbursementAccount/USD/utils/isIncorporationType';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CompanyStepProps} from '@src/types/form/ReimbursementAccountForm';
import type {ReimbursementAccount} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../utils/createMock';
import {translateLocal} from '../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../utils/waitForBatchedUpdatesWithAct';

type ValidateFn = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>) => FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>;

type MockFormProviderProps = {
    children: React.ReactNode;
    validate?: ValidateFn;
    shouldHideFixErrorsAlert?: boolean;
};

type MockInputWrapperProps = {
    InputComponent: React.ComponentType<{
        value?: string;
        label: string;
        wrapperStyle: StyleProp<ViewStyle>;
    }>;
    defaultValue?: string | boolean;
    label?: string;
    wrapperStyle?: StyleProp<ViewStyle>;
};

let mockValidate: ValidateFn | undefined;
let mockDefaultValue: string | boolean | undefined;
let mockShouldHideFixErrorsAlert: boolean | undefined;

jest.mock('@pages/ReimbursementAccount/USD/BusinessInfo/subSteps/TypeBusiness/BusinessTypePicker/BusinessTypeSelectorModal', () => jest.fn(() => null));
jest.mock('@userActions/Session', () => ({
    callIfAuthenticated: jest.fn((callback: () => void) => callback),
    getLinkRouteIfAuthenticated: jest.fn((route: string | undefined) => route),
}));
jest.mock('@components/ScrollView', () => {
    function MockScrollView({children}: {children: React.ReactNode}) {
        return children;
    }

    return MockScrollView;
});

// Capture the form's validate callback and alert flag while still rendering the real step content.
jest.mock('@components/Form/FormProvider', () => {
    function MockFormProvider({children, validate, shouldHideFixErrorsAlert}: MockFormProviderProps) {
        mockValidate = validate;
        mockShouldHideFixErrorsAlert = shouldHideFixErrorsAlert;
        return children;
    }

    return MockFormProvider;
});

// Forward string defaultValue directly to BusinessTypePicker so tests verify the default value and rendered label together.
jest.mock('@components/Form/InputWrapper', () => {
    function MockInputWrapper({InputComponent, defaultValue, label, wrapperStyle}: MockInputWrapperProps) {
        mockDefaultValue = defaultValue;
        if (typeof defaultValue === 'string' && label !== undefined) {
            return (
                <InputComponent
                    value={defaultValue}
                    label={label}
                    wrapperStyle={wrapperStyle}
                />
            );
        }
        return null;
    }

    return MockInputWrapper;
});

function createFilledCompanyStep(incorporationType: string): CompanyStepProps {
    return {
        companyName: 'Test Co',
        companyTaxID: '12-3456789',
        website: 'https://example.com',
        companyPhone: '555-555-5555',
        addressStreet: '123 Main St',
        addressCity: 'San Francisco',
        addressState: 'CA',
        addressZipCode: '94105',
        incorporationType,
        incorporationDate: '2020-01-01',
        incorporationState: 'CA',
        industryCode: '111130',
        hasNoConnectionToCannabis: true,
    };
}

async function renderTypeBusiness(incorporationType?: string) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.REIMBURSEMENT_ACCOUNT, createMock<ReimbursementAccount>({achData: {incorporationType}}));
    });
    render(
        <LocaleContextProvider>
            <TypeBusiness
                onNext={jest.fn()}
                onMove={jest.fn()}
                isEditing={false}
            />
        </LocaleContextProvider>,
    );
    await waitForBatchedUpdatesWithAct();

    if (!mockValidate) {
        throw new Error('TypeBusiness must pass a validate callback to FormProvider');
    }
    return mockValidate;
}

async function renderConfirmationBusiness(incorporationType?: string) {
    await act(async () => {
        await Onyx.set(
            ONYXKEYS.REIMBURSEMENT_ACCOUNT,
            createMock<ReimbursementAccount>({
                achData: createFilledCompanyStep(incorporationType ?? ''),
            }),
        );
    });
    render(
        <LocaleContextProvider>
            <ConfirmationBusiness
                onNext={jest.fn()}
                onMove={jest.fn()}
                isEditing={false}
            />
        </LocaleContextProvider>,
    );
    await waitForBatchedUpdatesWithAct();

    if (!mockValidate) {
        throw new Error('ConfirmationBusiness must pass a validate callback to FormProvider');
    }
    return mockValidate;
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

describe('getInitialSubStepForBusinessInfo', () => {
    it.each([
        ['a known saved incorporation type', 'LLC', 9],
        ['an empty incorporation type', '', 5],
        ['an unknown saved incorporation type', 'UNKNOWN_TYPE', 5],
        ['an inherited prototype key', 'toString', 5],
    ] as const)('resumes at the expected substep for %s', (_label, incorporationType, expectedSubStep) => {
        // Given a saved USD business info step where all other fields are complete
        const values = createFilledCompanyStep(incorporationType);

        // When deciding which substep to open when resuming setup
        const initialSubStep = getInitialSubStepForBusinessInfo(values);

        // Then invalid or unknown saved incorporation types route back to the picker instead of jumping to confirmation
        expect(initialSubStep).toBe(expectedSubStep);
    });
});

describe('TypeBusiness, BusinessTypePicker, and ConfirmationBusiness', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockValidate = undefined;
        mockDefaultValue = undefined;
        mockShouldHideFixErrorsAlert = undefined;
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('clears an unknown saved incorporation type so the picker display and form validation agree', async () => {
        // Given a saved reimbursement account whose incorporationType is not in CONST.INCORPORATION_TYPES
        const validate = await renderTypeBusiness('UNKNOWN_TYPE');

        // When the step renders and validates empty, unknown, or inherited draft values
        const emptyErrors = validate(createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>({incorporationType: ''}));
        const unknownErrors = validate(createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>({incorporationType: 'UNKNOWN_TYPE'}));
        const inheritedErrors = validate(createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>({incorporationType: 'toString'}));

        // Then the default value is cleared, no raw translation key is shown, and validation rejects unknown values as required
        expect(mockDefaultValue).toBe('');
        expect(screen.getByText(translateLocal('businessInfoStep.companyType'))).toBeTruthy();
        expect(screen.queryByText(/UNKNOWN_TYPE/)).toBeNull();
        expect(emptyErrors).toEqual({incorporationType: translateLocal('common.error.fieldRequired')});
        expect(unknownErrors).toEqual({incorporationType: translateLocal('common.error.fieldRequired')});
        expect(inheritedErrors).toEqual({incorporationType: translateLocal('common.error.fieldRequired')});
    });

    it('prefills and accepts a known saved incorporation type', async () => {
        // Given a saved reimbursement account with a known incorporation type key
        const validate = await renderTypeBusiness('LLC');

        // When the step renders and validates the saved value
        const errors = validate(createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>({incorporationType: 'LLC'}));

        // Then the picker shows the localized label and form validation passes
        expect(mockDefaultValue).toBe('LLC');
        expect(screen.getByText(translateLocal('businessInfoStep.incorporationType.LLC'))).toBeTruthy();
        expect(errors).toEqual({});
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

    it.each([
        ['unknown saved value', 'UNKNOWN_TYPE'],
        ['inherited prototype key', 'toString'],
    ] as const)('blocks confirmation when saved incorporationType is an %s', async (_label, incorporationType) => {
        // Given ConfirmationBusiness opened with an invalid saved incorporation type and the restricted-business checkbox checked
        const validate = await renderConfirmationBusiness(incorporationType);

        // When confirming the business info step
        const errors = validate(createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>({hasNoConnectionToCannabis: true}));

        // Then confirmation leaves the company type blank, unhides the form error alert, and requires a valid incorporation type
        expect(screen.queryByText(new RegExp(incorporationType))).toBeNull();
        expect(mockShouldHideFixErrorsAlert).toBe(false);
        expect(errors).toEqual({incorporationType: translateLocal('common.error.fieldRequired')});
    });

    it('allows confirmation when saved incorporationType is a known key', async () => {
        // Given ConfirmationBusiness opened with a known incorporation type and the restricted-business checkbox checked
        const validate = await renderConfirmationBusiness('LLC');

        // When confirming the business info step
        const errors = validate(createMock<FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>>({hasNoConnectionToCannabis: true}));

        // Then the localized label is shown, the alert stays hidden, and validation passes
        expect(screen.getByText(translateLocal('businessInfoStep.incorporationType.LLC'))).toBeTruthy();
        expect(mockShouldHideFixErrorsAlert).toBe(true);
        expect(errors).toEqual({});
    });
});
