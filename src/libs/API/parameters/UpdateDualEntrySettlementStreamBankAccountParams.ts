import type {DualEntryAccount, SettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateDualEntrySettlementStreamBankAccountParams = {
    policyID: string;
    settlementStream: SettlementStreamKey;
    settlementsBankAccountID: DualEntryAccount['id'];
};

export default UpdateDualEntrySettlementStreamBankAccountParams;
