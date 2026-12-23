import type {CountAccount} from '@src/types/onyx/Policy';

type UpdateCountBillPaymentAccountParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The COUNT bank account that pays the bills of reimbursed reports. */
    billPaymentAccountID: CountAccount['id'];
};

export default UpdateCountBillPaymentAccountParams;
