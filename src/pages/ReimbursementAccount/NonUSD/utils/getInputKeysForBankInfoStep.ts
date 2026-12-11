import type {FormOnyxKeys} from '@components/Form/types';

import type ONYXKEYS from '@src/ONYXKEYS';
import type {CorpayFields} from '@src/types/onyx';

function getInputKeysForBankInfoStep(corpayFields: CorpayFields | undefined): Record<string, FormOnyxKeys<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>> {
    const keys: Record<string, FormOnyxKeys<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>> = {};
    if (corpayFields?.formFields) {
        for (const field of corpayFields.formFields) {
            // Corpay sends each field id as a plain string, and the form saves the field's value under that id
            keys[field.id] = field.id as FormOnyxKeys<typeof ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM>;
        }
    }
    return keys;
}

export default getInputKeysForBankInfoStep;
