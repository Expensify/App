import type {OdooVendor} from '@src/types/onyx/Policy';

type UpdateOdooDefaultVendorParams = {
    policyID: string;
    vendorID: OdooVendor['id'];
};

export default UpdateOdooDefaultVendorParams;
