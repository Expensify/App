/* eslint-disable hosted/require-jsdoc */
type BillingItem = {
    description: string;

    amount: number;

    formattedAmount: string;

    type: string;

    percentage: number;
};

type BillingReceiptDetails = {
    subtotal: number;

    receiptsWithoutDiscount: BillingItem[];

    discounts: BillingItem[];

    salesTax: BillingItem;

    billingMonth: string;

    formattedSubtotal: string;

    averageYearlyUserPrice: number;

    monthlyCorpBasePrice: number;

    monthlyTeamBasePrice: number;

    errors?: string;

    /** Set by the client when PayAndDowngrade fails, since not every failure comes with an error from the server, such as a non-200 response with no Onyx data or a request that keeps failing until it stops retrying */
    hasPaymentFailed?: boolean;

    isLoading?: boolean;
};

export default BillingReceiptDetails;
