import type {ValueOf} from 'type-fest';

import type Form from './Form';

import ABA_BANK_DETAILS_INPUT_IDS from './ABABankDetailsInputIDs';

const INPUT_IDS = {
    ...ABA_BANK_DETAILS_INPUT_IDS,
    FIRST_NAME: 'firstName',
    LAST_NAME: 'lastName',
    BILLING_ADDRESS: 'billingAddress',
    CITY: 'city',
    ACCEPT_TERMS: 'acceptTerms',
} as const;

type InputID = ValueOf<typeof INPUT_IDS>;

type ABADepositAccountForm = Form<
    InputID,
    {
        [INPUT_IDS.BSB_NUMBER]: string;
        [INPUT_IDS.ACCOUNT_NUMBER]: string;
        [INPUT_IDS.FIRST_NAME]: string;
        [INPUT_IDS.LAST_NAME]: string;
        [INPUT_IDS.BILLING_ADDRESS]: string;
        [INPUT_IDS.CITY]: string;
        [INPUT_IDS.ACCEPT_TERMS]: boolean;
    }
> & {isSuccess?: boolean};

export type {ABADepositAccountForm};
export default INPUT_IDS;
