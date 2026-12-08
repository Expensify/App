import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

/** A message Wise puts on a quote for the payer to read before paying */
type WiseQuoteNotice = {
    /** The message in Wise's own words, shown as sent */
    text: string;

    /** A web address with more details. Null or missing when Wise gives none */
    link?: string | null;
};

/** Wise's price for paying a report through a global provider, held for 30 minutes. Amounts are in cents */
type WiseQuote = {
    /** Wise's quote UUID, sent back with Pay */
    wiseQuoteID: string;

    /** Total fees, in `currency` */
    fee: number;

    /** Units of `paymentCurrency` per one unit of `currency` */
    rate: number;

    /** Amount taken from the company's bank account, in `currency` */
    debitedAmount: number;

    /** Amount the employee receives, in `paymentCurrency` */
    creditedAmount: number;

    /** Currency of the company's bank account */
    currency: string;

    /** Currency of the employee's bank account */
    paymentCurrency: string;

    /** When the money is expected to reach the employee */
    expectedDate: string;

    /** When Wise stops honoring this price */
    expiresAt: string;

    /** Tax Wise charges on the payment in some corridors, in `currency` */
    tax?: number;

    /** True when Wise doesn't guarantee the rate to `paymentCurrency`, so `creditedAmount` is an estimate */
    isFloatingRate?: boolean;

    /** What Wise wants the payer to know about the payment. Missing when the server doesn't send notices */
    notices?: WiseQuoteNotice[];
};

/** The payment a quote was asked for, kept on the device so a saved quote is reused only for the same payment */
type WiseQuoteRequest = {
    /** False when the admin pays only the expenses that are not on hold */
    full: boolean;

    /** The amount being paid, in the report currency, in cents */
    amount: number;

    /** The account the admin pays from */
    bankAccountID: number;

    /** Whether the company pays the FX conversion costs instead of the employee, which changes the fees Wise prices */
    isFXCostPaidByCompany?: boolean;

    /** Whether the server answered the request. An answer with no `wiseQuote` means the payment doesn't go through Wise and is paid without a quote */
    hasResponse?: boolean;
};

/** Why the payment can't be priced, sent by the server in place of a quote. Wise refuses most of them, and the server refuses a report over the per-report reimbursement limit before asking Wise */
type WiseQuoteError = {
    /** Which check the payment failed */
    code: ValueOf<typeof CONST.WISE.QUOTE_ERROR_CODE>;

    /** The maximum or minimum the payment broke, in cents of `limitCurrency`. Missing when Wise gives no minimum */
    limit?: number;

    /** Sent exactly when `limit` is */
    limitCurrency?: string;

    /** Currency of the employee's bank account */
    paymentCurrency: string;
};

export default WiseQuote;
export type {WiseQuoteError, WiseQuoteNotice, WiseQuoteRequest};
