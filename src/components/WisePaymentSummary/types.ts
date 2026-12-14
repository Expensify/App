import type {Report, WiseQuote} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import type {ReactNode} from 'react';

/** Amounts shown for a Wise payment. The reimbursement row stores them under the same names as the quote */
type WisePaymentAmounts = Pick<WiseQuote, 'fee' | 'rate' | 'debitedAmount' | 'creditedAmount' | 'currency' | 'paymentCurrency' | 'tax' | 'isFloatingRate'>;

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

    /** Shown under the amounts, such as why an amount is an estimate */
    children?: ReactNode;

    errors?: Errors;
};

export type {WisePaymentAmounts, WisePaymentSummaryRow, WisePaymentSummaryProps};
