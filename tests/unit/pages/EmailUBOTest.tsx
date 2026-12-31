import {act, render} from '@testing-library/react-native';

import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';

import {setDraftValues} from '@libs/actions/FormActions';

import EmailUBO from '@pages/ReimbursementAccount/USD/BeneficialOwnerInfo/subSteps/BeneficialOwnerDetailsFormSubSteps/EmailUBO';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import createMock from '../../utils/createMock';

type FormValues = FormOnyxValues<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>;
type MockStepProps = {
    isEditing: boolean;
    defaultValue: string;
    validate: (values: FormValues) => FormInputErrors<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>;
    onSubmit: (values: FormValues) => void;
};

let mockStepProps: MockStepProps;
let mockEmailDraft: string | undefined;

jest.mock('@components/SubStepForms/SingleFieldStep', () => ({
    __esModule: true,
    default: (props: MockStepProps) => {
        mockStepProps = props;
        return null;
    },
}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useOnyx', () => ({__esModule: true, default: () => [mockEmailDraft]}));
jest.mock('@libs/actions/FormActions', () => ({setDraftValues: jest.fn()}));

const OWNER_ID = 'owner-id';
const {PREFIX, EMAIL} = CONST.BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;
const EMAIL_KEY = `${PREFIX}_${OWNER_ID}_${EMAIL}` as const;

describe('Beneficial owner email step', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockEmailDraft = undefined;
    });

    it('validates email and advances the new-owner flow', () => {
        // Given a new owner who has not entered an email
        const onNext = jest.fn();
        render(
            <EmailUBO
                beneficialOwnerBeingModifiedID={OWNER_ID}
                isEditing={false}
                onNext={onNext}
                onMove={jest.fn()}
            />,
        );

        // When the user submits an empty or malformed address
        const emptyErrors = mockStepProps.validate(createMock<FormValues>({[EMAIL_KEY]: ''}));
        const invalidErrors = mockStepProps.validate(createMock<FormValues>({[EMAIL_KEY]: 'not-an-email'}));

        // Then validation blocks both, while a valid address advances normally
        expect(emptyErrors[EMAIL_KEY]).toBeTruthy();
        expect(invalidErrors[EMAIL_KEY]).toBeTruthy();
        expect(mockStepProps.validate(createMock<FormValues>({[EMAIL_KEY]: 'owner@example.com'}))).toEqual({});
        act(() => mockStepProps.onSubmit(createMock<FormValues>({[EMAIL_KEY]: ' owner@example.com '})));
        expect(onNext).toHaveBeenCalledTimes(1);
        expect(setDraftValues).not.toHaveBeenCalled();
    });

    it('saves a corrected legacy email before returning from edit mode', () => {
        // Given a previously saved owner whose email must be corrected
        mockEmailDraft = 'old@example.com';
        const onNext = jest.fn();
        render(
            <EmailUBO
                beneficialOwnerBeingModifiedID={OWNER_ID}
                isEditing
                onNext={onNext}
                onMove={jest.fn()}
            />,
        );
        expect(mockStepProps.defaultValue).toBe('old@example.com');
        expect(mockStepProps.isEditing).toBe(true);

        // When the corrected address is confirmed
        act(() => mockStepProps.onSubmit(createMock<FormValues>({[EMAIL_KEY]: ' owner@example.com '})));

        // Then only the trimmed email is saved and the edit flow can return to confirmation
        expect(setDraftValues).toHaveBeenCalledWith(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {[EMAIL_KEY]: 'owner@example.com'});
        expect(onNext).toHaveBeenCalledWith({[EMAIL_KEY]: 'owner@example.com'});
    });
});
