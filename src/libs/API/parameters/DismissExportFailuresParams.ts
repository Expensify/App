type DismissExportFailuresParams = {
    policyID: string;

    /** The IDs of the reports whose failed exports the admin ignores, separated by commas */
    reportIDList: string;
};

export default DismissExportFailuresParams;
