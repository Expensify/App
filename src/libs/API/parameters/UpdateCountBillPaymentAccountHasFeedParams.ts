type UpdateCountBillPaymentAccountHasFeedParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether the bill payment account has a bank feed in COUNT, so its payments come in through the feed instead of being created. */
    enabled: boolean;
};

export default UpdateCountBillPaymentAccountHasFeedParams;
