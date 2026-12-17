/** Member removal blocked by outstanding Expensify Card expenses */
type BlockedMemberRemoval = {
    policyID: string;
    emails: string[];
};

export default BlockedMemberRemoval;
