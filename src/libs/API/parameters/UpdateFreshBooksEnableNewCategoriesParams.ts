type UpdateFreshBooksEnableNewCategoriesParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** Whether categories newly created in FreshBooks are enabled when they're imported. */
    enabled: boolean;
};

export default UpdateFreshBooksEnableNewCategoriesParams;
