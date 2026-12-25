import type {CampfireAccount, SettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateCampfireSettlementStreamCardAccountParams = {
    policyID: string;
    settlementStream: SettlementStreamKey;
    settlementsCardAccountID: CampfireAccount['id'];
};

export default UpdateCampfireSettlementStreamCardAccountParams;
