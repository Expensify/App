/** Member removal blocked by outstanding Expensify Card expenses */
type BlockedMemberRemoval = {
    policyID: string;

    /** Members blocked from removal by outstanding Expensify Card expenses */
    emails: string[];
};

export default BlockedMemberRemoval;
