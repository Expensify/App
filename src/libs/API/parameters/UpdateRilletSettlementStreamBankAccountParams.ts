import type {RilletBankAccount, RilletSettlementStreamKey} from '@src/types/onyx/Policy';

type UpdateRilletSettlementStreamBankAccountParams = {
    policyID: string;
    settlementStream: RilletSettlementStreamKey;
    settlementsBankAccountID: RilletBankAccount['id'];
};

export default UpdateRilletSettlementStreamBankAccountParams;
