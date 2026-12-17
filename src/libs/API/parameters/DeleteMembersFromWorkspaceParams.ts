type DeleteMembersFromWorkspaceParams = {
    emailList: string;
    policyID: string;

    /** Submits the members' outstanding Expensify Card expenses first, so they don't block the removal */
    shouldSubmitExpensifyCardReports: boolean;
};

export default DeleteMembersFromWorkspaceParams;
