import type {FileObject} from '@src/types/utils/Attachment';

type CreateBillParams = {
    /** Optimistic ID of the bill, which the server keeps */
    reportID: string;

    /** Optimistic ID of the vendor's invoice that the bill links to */
    invoiceReportID: string;

    /** Optimistic ID of the bill's CREATED action */
    createdReportActionID: string;

    /** Optimistic ID of the bill's SUBMITTED action */
    submittedReportActionID: string;

    /** Optimistic ID of the bill's transaction */
    transactionID: string;

    /** Optimistic ID of the bill's expense action */
    reportActionID: string;

    /** Optimistic ID of the transaction thread for the bill's expense */
    transactionThreadReportID: string;

    /** Optimistic ID of the transaction thread's CREATED action */
    createdReportActionIDForThread: string;

    /** Email domain of the user, whose technical contact receives the bill */
    domain: string;

    /** Email of the vendor who sent the invoice */
    submitterEmail: string;

    merchant: string;

    /** Amount in the smallest unit of the currency, for example cents */
    amount: number;

    currency: string;

    /** Invoice date, in the yyyy-MM-dd format */
    date: string;

    /** Optional PDF invoice attached to the bill */
    file?: FileObject;
};

export default CreateBillParams;
