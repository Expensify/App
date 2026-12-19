import {act, render} from '@testing-library/react-native';

import {updateBeneficialOwnersForBankAccount} from '@libs/actions/BankAccounts';
import {setDraftValues} from '@libs/actions/FormActions';
import Navigation from '@libs/Navigation/Navigation';

import BeneficialOwnersStep from '@pages/ReimbursementAccount/USD/BeneficialOwnerInfo/BeneficialOwnersStep';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ReimbursementAccountForm} from '@src/types/form';

import type {ReactNode} from 'react';

import React from 'react';

import createMock from '../../utils/createMock';

let mockDraft: ReimbursementAccountForm;
let mockConfirm: () => void;
const mockMarkSubmitting = jest.fn();
const mockDraftKey = ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT;

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string) => [key === mockDraftKey ? mockDraft : undefined],
}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useReimbursementAccountSubmitCallback', () => ({__esModule: true, default: () => mockMarkSubmitting}));
jest.mock('@components/InteractiveStepWrapper', () => ({__esModule: true, default: ({children}: {children: ReactNode}) => children}));
jest.mock('@components/SubStepForms/YesNoStep', () => ({__esModule: true, default: () => null}));
jest.mock('@pages/ReimbursementAccount/USD/BeneficialOwnerInfo/BeneficialOwnerDetailsFormPages', () => ({__esModule: true, default: () => null}));
jest.mock('@pages/ReimbursementAccount/USD/BeneficialOwnerInfo/subSteps/CompanyOwnersListUBO', () => ({
    __esModule: true,
    default: ({handleUBOsConfirmation}: {handleUBOsConfirmation: () => void}) => {
        mockConfirm = handleUBOsConfirmation;
        return null;
    },
}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn(), goBack: jest.fn(), setParams: jest.fn()}}));
jest.mock('@libs/ReimbursementAccountUtils', () => ({getBankAccountIDAsNumber: () => 123}));
jest.mock('@libs/actions/BankAccounts', () => ({updateBeneficialOwnersForBankAccount: jest.fn()}));
jest.mock('@libs/actions/FormActions', () => ({setDraftValues: jest.fn()}));

const OWNER_ID = 'owner-id';
const POLICY_ID = 'policy-id';
const BACK_TO = 'settings';
const {PREFIX, EMAIL, FIRST_NAME, LAST_NAME} = CONST.BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA;
const SUB_PAGES = CONST.BANK_ACCOUNT.BENEFICIAL_OWNERS_STEP.SUB_PAGE_NAMES;
const FIRST_NAME_KEY = `${PREFIX}_${OWNER_ID}_${FIRST_NAME}` as const;
const LAST_NAME_KEY = `${PREFIX}_${OWNER_ID}_${LAST_NAME}` as const;
const EMAIL_KEY = `${PREFIX}_${OWNER_ID}_${EMAIL}` as const;

function renderOwners() {
    return render(
        <BeneficialOwnersStep
            onBackButtonPress={jest.fn()}
            currentSubPage={SUB_PAGES.UBOS_LIST}
            policyID={POLICY_ID}
            backTo={BACK_TO}
        />,
    );
}

describe('Beneficial owner email recovery', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockDraft = createMock<ReimbursementAccountForm>({
            beneficialOwnerKeys: [OWNER_ID],
            [FIRST_NAME_KEY]: 'Alex',
            [LAST_NAME_KEY]: 'Smith',
        });
    });

    it.each([undefined, 'invalid', '   '])('opens an existing owner in email edit mode for email %s', (email) => {
        // Given an older or incomplete owner draft that cannot be submitted
        if (email !== undefined) {
            mockDraft = {...mockDraft, [EMAIL_KEY]: email};
        }
        renderOwners();

        // When the user confirms the owner list
        act(() => mockConfirm());

        // Then recovery targets that owner in edit mode without submitting the bank account
        expect(setDraftValues).toHaveBeenCalledWith(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM, {ownerBeingModifiedID: OWNER_ID, isEditingCreatedOwner: true});
        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.BANK_ACCOUNT_USD_SETUP.getRoute({
                policyID: POLICY_ID,
                page: CONST.BANK_ACCOUNT.PAGE_NAMES.BENEFICIAL_OWNERS,
                subPage: SUB_PAGES.EMAIL,
                action: 'edit',
                backTo: BACK_TO,
            }),
        );
        expect(updateBeneficialOwnersForBankAccount).not.toHaveBeenCalled();
        expect(mockMarkSubmitting).not.toHaveBeenCalled();
    });

    it('submits the canonical owner values with a trimmed email', () => {
        // Given a completed owner with whitespace around the email in the saved draft
        mockDraft = {...mockDraft, [EMAIL_KEY]: ' owner@example.com '};
        renderOwners();

        // When the user confirms the owner list
        act(() => mockConfirm());

        // Then the API receives the matching owner data and the flow advances
        expect(updateBeneficialOwnersForBankAccount).toHaveBeenCalledWith(
            123,
            expect.objectContaining({
                beneficialOwnerKeys: [OWNER_ID],
                beneficialOwners: JSON.stringify([{firstName: 'Alex', lastName: 'Smith', email: 'owner@example.com', dob: '', ssnLast4: '', street: '', city: '', state: '', zipCode: ''}]),
            }),
            POLICY_ID,
        );
        expect(mockMarkSubmitting).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
