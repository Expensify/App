import type {CountAccount} from '@src/types/onyx/Policy';

type UpdateCountCreditCardAccountParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The COUNT account that company card expenses export to. */
    creditCardAccountID: CountAccount['id'];
};

export default UpdateCountCreditCardAccountParams;
