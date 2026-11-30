import type {Report, WiseQuote} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

/** Amounts shown for a Wise payment. The reimbursement row stores them under the same names as the quote, and only a quote has the expected date */
type WisePaymentAmounts = Pick<WiseQuote, 'fee' | 'rate' | 'debitedAmount' | 'creditedAmount' | 'currency' | 'paymentCurrency' | 'tax'> & Partial<Pick<WiseQuote, 'expectedDate'>>;

type WisePaymentSummaryRow = {
    label: string;
    value: string;
};

type WisePaymentSummaryProps = {
    reportID: string | undefined;

    /** Used instead of the report in Onyx when the caller already has it */
    report?: Report;
    rows: WisePaymentSummaryRow[];

    /** Empty rows after the real ones, used to size the space a fully loaded card takes */
    placeholderRowCount?: number;

    errors?: Errors;
};

export type {WisePaymentAmounts, WisePaymentSummaryRow, WisePaymentSummaryProps};
