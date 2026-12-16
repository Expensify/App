import {buildSubStepValues, getSavedValue} from '@pages/ReimbursementAccount/utils/getSubStepValues';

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
    return buildSubStepValues(inputKeys, (value) => {
        switch (value) {
            case INPUT_IDS.ADDITIONAL_DATA.ROUTING_CODE:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.BANK_INFO_STEP.ROUTING_NUMBER] ?? '';
            case INPUT_IDS.ADDITIONAL_DATA.CORPAY.SWIFT_BIC_CODE:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.BANK_INFO_STEP.ROUTING_NUMBER] ?? '';
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_NAME:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_NAME] ?? '';
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_ADDRESS_1:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_STREET] ?? '';
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_CITY:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_CITY] ?? '';
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_REGION:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_STATE] ?? '';
            case INPUT_IDS.ADDITIONAL_DATA.ACCOUNT_HOLDER_POSTAL:
                return reimbursementAccountDraft?.[value] ?? reimbursementAccount?.achData?.[INPUT_IDS.ADDITIONAL_DATA.ADDRESS_ZIP_CODE] ?? '';
            default:
                return reimbursementAccountDraft?.[value] ?? getSavedValue(reimbursementAccount, value) ?? '';
        }
    });
}

export {getBankInfoStepValues};
export type {SubStepValues};
