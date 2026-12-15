import type {CampfireAccount, SettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateCampfireSettlementStreamBankAccountParams = {
    policyID: string;
    settlementStream: SettlementStreamKey;
    settlementsBankAccountID: CampfireAccount['id'];
};

export default UpdateCampfireSettlementStreamBankAccountParams;
