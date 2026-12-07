type GetInsightsParams = {
    /** Stringified JSON holding the dashboard-wide search query and its hash, plus `insightsHashes`, the snapshot hash of every graph shown on the dashboard, and `isHome` on the Home widget's requests. */
    jsonQuery: string;
};

export default GetInsightsParams;
