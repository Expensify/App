type AcceptSpotnanaTermsParams = {
    domainName?: string;
    policyID?: string;
    taxID?: string;

    /** Whether the admin relies on their domain having accepted the terms instead of accepting them now */
    isAcceptedByDomain?: boolean;
};

export default AcceptSpotnanaTermsParams;
