/** Signal to show the modal blocking a tag disable, set when the backend rejects one the App's own check missed */
type MembersNeedTagModal = {
    /** The workspace whose tags couldn't be disabled, used to look up the members' emails */
    policyID: string;

    /** The members who would have been left without a tag they can use */
    accountIDs: number[];

    /** The tags the rejected request tried to disable, so a single one can be named in the title */
    tagNames: string[];

    /** The orderWeight of the tags' list, used to name the list the members would have no tags in */
    tagListIndex: number;

    /** True when the request removed members from the tags rather than disabling them, which changes the title */
    isRemovingAccess?: boolean;
};

export default MembersNeedTagModal;
