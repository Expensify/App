import type {CountAccount} from '@src/types/onyx/Policy';

type UpdateCountTravelBillingSettlementsAccountParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The COUNT bank account that Consolidated Travel Billing settlements are paid from. */
    travelBillingSettlementsBankAccountID: CountAccount['id'];
};

export default UpdateCountTravelBillingSettlementsAccountParams;
