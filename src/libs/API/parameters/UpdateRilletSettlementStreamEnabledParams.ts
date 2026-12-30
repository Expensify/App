import type {RilletSettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateRilletSettlementStreamEnabledParams = {
    policyID: string;
    settlementStream: RilletSettlementStreamKey;
    enabled: boolean;
};

export default UpdateRilletSettlementStreamEnabledParams;
