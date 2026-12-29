import type * as OnyxCommon from './OnyxCommon';

/** Model of policy tag */
type PolicyTag = OnyxCommon.OnyxValueWithOfflineFeedback<{
    name: string;

    /** Flag that determines if a tag is active and able to be selected */
    enabled: boolean;

    /** The old tag name of the tag when we edit the tag name */
    previousTagName?: string;

    /** "General Ledger code" that corresponds to this tag in an accounting system. Similar to an ID. */
    // eslint-disable-next-line @typescript-eslint/naming-convention
    'GL Code'?: string;

    /** A list of errors keyed by microtime */
    errors?: OnyxCommon.Errors | null;

    /** The rules applied to the policy tag */
    rules?: {
        /**
         * String representation of regex to match against parent tag. Eg, if San Francisco is a child tag of California
         * its parentTagsFilter will be ^California$
         */
        parentTagsFilter?: string;
    };

    /**
     * String representation of regex to match against parent tag. Eg, if San Francisco is a child tag of California
     * its parentTagsFilter will be ^California$
     */
    parentTagsFilter?: string;

    /** The members who can use this tag, keyed by accountID. Null or missing means every member can use it */
    visibleTo?: Record<string, boolean> | null;
}>;

/** Record of policy tags, indexed by their name */
type PolicyTags = Record<string, PolicyTag>;

/** Single policy tag list */
type PolicyTagList = {
    /** Name of the tag list */
    name: string;

    /** Flag that determines if tags are required */
    required: boolean;

    tags: PolicyTags;

    /** Index by which the tag appears in the hierarchy of tags */
    orderWeight: number;

    /** A list of errors keyed by microtime */
    errors?: OnyxCommon.Errors;

    /** Error objects keyed by field name containing errors keyed by microtime */
    errorFields?: OnyxCommon.ErrorFields;
};

/** Record of policy tag lists, index by the name of the tag list */
type PolicyTagLists = Record<string, OnyxCommon.OnyxValueWithOfflineFeedback<PolicyTagList>>;

/** Record of policy tag lists, indexed by policyID */
type ParticipantsPolicyTags = Record<string, PolicyTagLists>;

/** Tag filter result item returned in flat searchTagFiltersResults array */
type SearchTagFilterItem = {
    /** Name of the tag */
    tagName: string;

    /** Name of the tag list */
    tagListName: string;
};

export type {PolicyTag, PolicyTags, PolicyTagLists, ParticipantsPolicyTags, SearchTagFilterItem};
