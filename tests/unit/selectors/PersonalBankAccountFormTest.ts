import CONST from '@src/CONST';
import type {PersonalBankAccountForm} from '@src/types/form';

import {isPlaidSetupTypeSelector} from '@selectors/PersonalBankAccountForm';

import createMock from '../../utils/createMock';

describe('isPlaidSetupTypeSelector', () => {
    it('returns false when the form draft has not loaded', () => {
        // Given no form draft, as before the user picks a setup method
        // When the selector runs on it
        // Then the Add Bank Account page shows the setup method choice instead of the Plaid steps
        expect(isPlaidSetupTypeSelector(undefined)).toBe(false);
    });

    it('returns true when the user chose Plaid', () => {
        // Given a draft where the user picked the Plaid setup method
        const form = createMock<PersonalBankAccountForm>({setupType: CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID});

        // When the selector runs on it
        // Then the page moves on to the Plaid steps
        expect(isPlaidSetupTypeSelector(form)).toBe(true);
    });

    it('returns false when the user chose another setup method', () => {
        // Given a draft with the manual setup method, which this page does not walk through
        const form = createMock<PersonalBankAccountForm>({setupType: CONST.BANK_ACCOUNT.SETUP_TYPE.MANUAL});

        // When the selector runs on it
        // Then the page keeps showing the setup method choice
        expect(isPlaidSetupTypeSelector(form)).toBe(false);
    });
});
