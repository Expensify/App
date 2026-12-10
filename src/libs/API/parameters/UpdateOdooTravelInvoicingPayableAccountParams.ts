import type {OdooAccount} from '@src/types/onyx/Policy';

type UpdateOdooTravelInvoicingPayableAccountParams = {
    policyID: string;
    travelInvoicingPayableAccountID: OdooAccount['id'];
};

export default UpdateOdooTravelInvoicingPayableAccountParams;
