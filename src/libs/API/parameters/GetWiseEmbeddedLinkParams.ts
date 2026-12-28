type GetWiseEmbeddedLinkParams = {
    bankAccountID: number;

    /** Where Wise sends the user when its page ends. Wise adds the outcome as the `status` query param, and the direct-debit page also the instrument's ID */
    redirectURL: string;
};

export default GetWiseEmbeddedLinkParams;
