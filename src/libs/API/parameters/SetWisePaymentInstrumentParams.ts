type SetWisePaymentInstrumentParams = {
    bankAccountID: number;

    /** The ID Wise added to the redirect URL when the admin authorized direct debit on its hosted page */
    paymentInstrumentID: string;
};

export default SetWisePaymentInstrumentParams;
