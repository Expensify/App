type DismissExportFailuresParams = {
    policyID: string;
    /**
     * Stringified JSON object with type of following structure:
     * Array<{
     *   reportID: string;
     *   optimisticReportActionID: string;
     * }>
     */
    data: string;
};

export default DismissExportFailuresParams;
