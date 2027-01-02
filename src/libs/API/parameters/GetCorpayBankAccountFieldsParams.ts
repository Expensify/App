type GetCorpayBankAccountFieldsParams = {
    countryISO: string;
    currency?: string;
    isWithdrawal?: boolean;
    isBusinessBankAccount?: boolean;
    accountHolderCountry?: string;
};

export default GetCorpayBankAccountFieldsParams;
