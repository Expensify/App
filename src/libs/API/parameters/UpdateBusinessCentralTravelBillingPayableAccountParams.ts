import type {BusinessCentralExport} from '@src/types/onyx/Policy';

type UpdateBusinessCentralTravelBillingPayableAccountParams = {
    policyID: string;
    travelBillingPayableAccountID: BusinessCentralExport['travelInvoicingPayableAccountID'];
};

export default UpdateBusinessCentralTravelBillingPayableAccountParams;
