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
    const corpay: Partial<Record<string, unknown>> | undefined = reimbursementAccount?.achData?.corpay;
    return achData?.[key] ?? corpay?.[key];
}

function getSubStepValues<TProps extends keyof ReimbursementAccountForm>(
    inputKeys: Record<string, TProps>,
    reimbursementAccountDraft: OnyxEntry<ReimbursementAccountForm>,
    reimbursementAccount: OnyxEntry<ReimbursementAccount>,
): SubStepValues<TProps> {
    const values = Object.entries(inputKeys).reduce<Partial<Record<string, unknown>>>((acc, [, value]) => {
        acc[value] =
            reimbursementAccountDraft?.[value] ??
            getSavedValue(reimbursementAccount, value) ??
            (value === INPUT_IDS.ADDITIONAL_DATA.CORPAY.ACH_AUTHORIZATION_FORM || value === INPUT_IDS.ADDITIONAL_DATA.CORPAY.BANK_STATEMENT ? [] : '');
        return acc;
    }, {});
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- achData and corpay type some form keys differently (corpay beneficialOwners is an array, not a string) and a missing boolean or file key gets '', so the form types cannot be proven; an honest result type would change all 15 callers
    return values as SubStepValues<TProps>;
}

export default getSubStepValues;
export {getSavedValue};
