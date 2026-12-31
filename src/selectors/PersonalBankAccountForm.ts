import CONST from '@src/CONST';
import type {PersonalBankAccountForm} from '@src/types/form';

import type {OnyxEntry} from 'react-native-onyx';

const isPlaidSetupTypeSelector = (form: OnyxEntry<PersonalBankAccountForm>) => form?.setupType === CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID;

/** The submitted address as one string, so a component can tell when it changed */
const submittedAddressSelector = (form: OnyxEntry<PersonalBankAccountForm>) =>
    JSON.stringify([form?.addressStreet, form?.addressStreet2, form?.addressCity, form?.addressState, form?.addressZipCode, form?.country]);

export {isPlaidSetupTypeSelector, submittedAddressSelector};
