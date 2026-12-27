import type {BusinessCentralSync} from '@src/types/onyx/Policy';

type UpdateBusinessCentralTravelBillingSettlementsBankAccountParams = {
    policyID: string;
    travelBillingSettlementsBankAccountID: BusinessCentralSync['travelInvoicingSettlementsBankAccountID'];
};

export default UpdateBusinessCentralTravelBillingSettlementsBankAccountParams;
