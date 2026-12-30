import type {OdooAccount} from '@src/types/onyx/Policy';

type UpdateOdooCreditCardAccountParams = {
    policyID: string;
    creditCardAccountID: OdooAccount['id'];
};

export default UpdateOdooCreditCardAccountParams;
