import type {CountVendor} from '@src/types/onyx/Policy';

type UpdateCountDefaultVendorParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The COUNT vendor that company card expenses fall back to, or an empty string to clear it. */
    vendorID: CountVendor['id'];
};

export default UpdateCountDefaultVendorParams;
