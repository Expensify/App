type UpdateFreshBooksSyncTaxRatesParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether taxes are imported from FreshBooks. */
    enabled: boolean;
};

export default UpdateFreshBooksSyncTaxRatesParams;
