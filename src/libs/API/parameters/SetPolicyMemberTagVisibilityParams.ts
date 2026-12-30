type SetPolicyMemberTagVisibilityParams = {
    policyID: string;

    /** A JSON-encoded array of the account IDs of the members whose tag visibility is being set */
    accountIDList: string;

    /** The name of the tag list the tags belong to */
    tagListName: string;

    /** A JSON-encoded array of the names of the list's tags the members can use */
    tags: string;
};

export default SetPolicyMemberTagVisibilityParams;
