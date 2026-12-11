import type {ReimbursementAccountForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';
import type {ReimbursementAccount} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

type SubStepValues<TProps extends keyof ReimbursementAccountForm> = {
    [TKey in TProps]: ReimbursementAccountForm[TKey];
};

/** Some values are send under certain key and saved under different key by BE.
 * This is forced on BE side which is asking us to send it under certain keys but then saves it and returns under different keys.
 * This is why we need a separate util just for this step, so we can correctly gather default values for such cases */
function getBankInfoStepValues<TProps extends keyof ReimbursementAccountForm>(
    inputKeys: Record<string, TProps>,
    reimbursementAccountDraft: OnyxEntry<ReimbursementAccountForm>,
    reimbursementAccount: OnyxEntry<ReimbursementAccount>,
): SubStepValues<TProps> {
    const achData: Partial<Record<string, unknown>> | undefined = reimbursementAccount?.achData;
    const corpay: Partial<Record<string, unknown>> | undefined = reimbursementAccount?.achData?.corpay;
    const values = Object.entries(inputKeys).reduce<Partial<Record<string, unknown>>>((acc, [, value]) => {
        switch (value) {
            case INPUT_IDS.ADDITIONAL_DATA.ROUTING_CODE:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.BANK_INFO_STEP.ROUTING_NUMBER] ?? '';
                break;
            case INPUT_IDS.ADDITIONAL_DATA.CORPAY.SWIFT_BIC_CODE:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.BANK_INFO_STEP.ROUTING_NUMBER] ?? '';
                break;
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_NAME:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_NAME] ?? '';
                break;
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_ADDRESS_1:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_STREET] ?? '';
                break;
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_CITY:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_CITY] ?? '';
                break;
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_REGION:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_STATE] ?? '';
                break;
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_POSTAL:
                acc[value] = reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_ZIP_CODE] ?? '';
                break;
            default:
                acc[value] = reimbursementAccountDraft?.[value] ?? achData?.[value] ?? corpay?.[value] ?? '';
                break;
        }
        return acc;
    }, {});
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the keys are Corpay field IDs from the server and a missing value gets '', so the form type of each value cannot be proven; an honest result type would change the 4 callers and getInitialSubStepForBankInfoStep
    return values as SubStepValues<TProps>;
}

export {getBankInfoStepValues};
export type {SubStepValues};
