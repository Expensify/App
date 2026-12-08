import type {CampfireAccount, CampfireSettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateCampfireSettlementStreamCardAccountParams = {
    policyID: string;
    settlementStream: CampfireSettlementStreamKey;
    settlementsCardAccountID: CampfireAccount['id'];
};

export default UpdateCampfireSettlementStreamCardAccountParams;
