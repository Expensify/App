type CalculateExpensifyCardPartialSettlementParams = {
    domainAccountID: number;
    feedCountry?: string;

    /** The amount the admin entered, in cents */
    amount: number;
};

export default CalculateExpensifyCardPartialSettlementParams;
