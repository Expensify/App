type UpdateCountEnableNewCategoriesParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether accounts newly created in COUNT are enabled as categories when they're imported. */
    enabled: boolean;
};

export default UpdateCountEnableNewCategoriesParams;
