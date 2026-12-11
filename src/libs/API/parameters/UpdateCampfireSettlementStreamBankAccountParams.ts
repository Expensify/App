import type {CampfireAccount, CampfireSettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateCampfireSettlementStreamBankAccountParams = {
    policyID: string;
    settlementStream: CampfireSettlementStreamKey;
    settlementsBankAccountID: CampfireAccount['id'];
};

export default UpdateCampfireSettlementStreamBankAccountParams;
