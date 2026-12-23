import type {ReimbursementAccountForm} from '@src/types/form';
import type {BaseForm} from '@src/types/form/Form';
import type {CorpayFields} from '@src/types/onyx';

/** A reimbursement form input key; form state such as isLoading or errors is never a Corpay field */
type BankInfoInputKey = Exclude<keyof ReimbursementAccountForm, keyof BaseForm>;

function getInputKeysForBankInfoStep(corpayFields: CorpayFields | undefined): Record<string, BankInfoInputKey> {
    const keys: Record<string, BankInfoInputKey> = {};
    if (corpayFields?.formFields) {
        for (const field of corpayFields.formFields) {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Corpay sends each field id as a server string, and the form saves the field's value under that id
            keys[field.id] = field.id as BankInfoInputKey;
        }
    }
    return keys;
}

export default getInputKeysForBankInfoStep;
export type {BankInfoInputKey};
