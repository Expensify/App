import type {SettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateCampfireSettlementStreamEnabledParams = {
    policyID: string;
    settlementStream: SettlementStreamKey;
    enabled: boolean;
};

export default UpdateCampfireSettlementStreamEnabledParams;
