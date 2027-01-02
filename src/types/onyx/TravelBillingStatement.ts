import type {Errors} from './OnyxCommon';

/** Model of travel billing statement */
type TravelBillingStatement = {
    /** Whether we are currently generating a PDF version of the statement */
    isGenerating: boolean;

    /** Why the last PDF or CSV export failed. Cleared when another export starts. */
    errors?: Errors | null;

    /**
     * Cache key format: "{policyID}_{startDate}_{endDate}" with filename as value.
     * The other value types are for the isGenerating and errors keys.
     */
    [cacheKey: string]: string | boolean | Errors | null | undefined;
};

export default TravelBillingStatement;
