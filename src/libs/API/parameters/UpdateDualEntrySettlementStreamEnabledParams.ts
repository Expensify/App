import type {SettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateDualEntrySettlementStreamEnabledParams = {
    policyID: string;
    settlementStream: SettlementStreamKey;
    enabled: boolean;
};

export default UpdateDualEntrySettlementStreamEnabledParams;
