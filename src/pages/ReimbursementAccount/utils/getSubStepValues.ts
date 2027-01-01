import type {ReimbursementAccountForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {ReimbursementAccount} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type SubStepValues<TProps extends keyof ReimbursementAccountForm> = {
    [TKey in TProps]: ReimbursementAccountForm[TKey];
};

/** Reads the value the server saved under a form key, from achData first, then from achData.corpay. Some of those keys have a different type there than in the form, so the value is unknown. */
function getSavedValue(reimbursementAccount: OnyxEntry<ReimbursementAccount>, key: string): unknown {
    const achData: Partial<Record<string, unknown>> | undefined = reimbursementAccount?.achData;
    const achDataValue = achData?.[key];
    if (achDataValue !== undefined && achDataValue !== null) {
        return achDataValue;
    }
    const corpay: Partial<Record<string, unknown>> | undefined = reimbursementAccount?.achData?.corpay;
    return corpay?.[key];
}

function buildSubStepValues<TProps extends keyof ReimbursementAccountForm>(inputKeys: Record<string, TProps>, readValue: (key: TProps) => unknown): SubStepValues<TProps> {
    const values = Object.entries(inputKeys).reduce<Partial<Record<string, unknown>>>((acc, [, value]) => {
        acc[value] = readValue(value);
        return acc;
    }, {});
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the saved values do not always have the form type (corpay beneficialOwners is an array, not a string; a missing agreement checkbox gets ''), and the bank info keys are Corpay field IDs from the server, so no check proves each value's form type; an honest result type changes the contract of 19 call sites
    return values as SubStepValues<TProps>;
}

function getSubStepValues<TProps extends keyof ReimbursementAccountForm>(
    inputKeys: Record<string, TProps>,
    reimbursementAccountDraft: OnyxEntry<ReimbursementAccountForm>,
    reimbursementAccount: OnyxEntry<ReimbursementAccount>,
): SubStepValues<TProps> {
    return buildSubStepValues(inputKeys, (value) => {
        const fieldValue =
            reimbursementAccountDraft?.[value] ??
            getSavedValue(reimbursementAccount, value) ??
            (value === INPUT_IDS.ADDITIONAL_DATA.CORPAY.ACH_AUTHORIZATION_FORM || value === INPUT_IDS.ADDITIONAL_DATA.CORPAY.BANK_STATEMENT ? [] : '');
        return value === INPUT_IDS.ADDITIONAL_DATA.CORPAY.NUMBER_OF_MONTHLY_TRANSACTION && typeof fieldValue === 'number' ? String(fieldValue) : fieldValue;
    });
}

export default getSubStepValues;
export {buildSubStepValues, getSavedValue};
