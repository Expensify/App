type UpdateCountExporterParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Email of the workspace admin who exports reports to COUNT. */
    email: string;
};

export default UpdateCountExporterParams;
