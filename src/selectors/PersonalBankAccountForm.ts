import CONST from '@src/CONST';
import type {PersonalBankAccountForm} from '@src/types/form';

import type {OnyxEntry} from 'react-native-onyx';

const isPlaidSetupTypeSelector = (form: OnyxEntry<PersonalBankAccountForm>) => form?.setupType === CONST.BANK_ACCOUNT.SETUP_TYPE.PLAID;

// eslint-disable-next-line import/prefer-default-export -- Selectors for one Onyx key share a file and export by name.
export {isPlaidSetupTypeSelector};
