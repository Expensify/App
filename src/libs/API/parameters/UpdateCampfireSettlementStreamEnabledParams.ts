import type {CampfireSettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateCampfireSettlementStreamEnabledParams = {
    policyID: string;
    settlementStream: CampfireSettlementStreamKey;
    enabled: boolean;
};

export default UpdateCampfireSettlementStreamEnabledParams;
