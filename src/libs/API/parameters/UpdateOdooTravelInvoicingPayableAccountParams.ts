import type {OdooAccount} from '@src/types/onyx/Policy';

type UpdateOdooTravelInvoicingPayableAccountParams = {
    policyID: string;
    travelBillingPayableAccountID: OdooAccount['id'];
};

export default UpdateOdooTravelInvoicingPayableAccountParams;
