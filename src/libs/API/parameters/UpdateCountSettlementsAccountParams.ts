import type {CountAccount} from '@src/types/onyx/Policy';

type UpdateCountSettlementsAccountParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The COUNT bank account that Expensify Card settlements are paid from. */
    settlementsBankAccountID: CountAccount['id'];
};

export default UpdateCountSettlementsAccountParams;
