import type {ValueOf} from 'type-fest';

import type Form from './Form';

const INPUT_IDS = {
    AMOUNT: 'amount',
    VENDOR_EMAIL: 'vendorEmail',
    MERCHANT: 'merchant',
    DATE: 'date',
} as const;

type InputID = ValueOf<typeof INPUT_IDS>;

type CreateBillForm = Form<
    InputID,
    {
        /** Amount typed by the user, in the major unit of the bill currency */
        [INPUT_IDS.AMOUNT]: string;
        [INPUT_IDS.VENDOR_EMAIL]: string;
        [INPUT_IDS.MERCHANT]: string;
        [INPUT_IDS.DATE]: string;
    }
>;

export type {CreateBillForm};
export default INPUT_IDS;
