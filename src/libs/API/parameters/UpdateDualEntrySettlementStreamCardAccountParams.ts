import type {DualEntryAccount, SettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateDualEntrySettlementStreamCardAccountParams = {
    policyID: string;
    settlementStream: SettlementStreamKey;
    settlementsCardAccountID: DualEntryAccount['id'];
};

export default UpdateDualEntrySettlementStreamCardAccountParams;
