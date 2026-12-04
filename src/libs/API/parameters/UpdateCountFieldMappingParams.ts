import type {CountMappingValue} from '@src/types/onyx/Policy';

type UpdateCountFieldMappingParams = {
    /** The workspace where the field mapping is updated. */
    policyID: string;

    /** The ID of the COUNT tag group to map. */
    fieldID: string;

    /** Whether the tag group imports as tags or isn't imported. */
    mapping: CountMappingValue;
};

export default UpdateCountFieldMappingParams;
