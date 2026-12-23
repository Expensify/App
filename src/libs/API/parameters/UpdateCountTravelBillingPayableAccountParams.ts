import type {CountAccount} from '@src/types/onyx/Policy';

type UpdateCountTravelBillingPayableAccountParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The COUNT account Consolidated Travel Billing charges are payable to. */
    travelBillingPayableAccountID: CountAccount['id'];
};

export default UpdateCountTravelBillingPayableAccountParams;
