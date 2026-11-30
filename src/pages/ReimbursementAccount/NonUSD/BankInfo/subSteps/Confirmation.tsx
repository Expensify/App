import ActivityIndicator from '@components/ActivityIndicator';
import ConfirmationStep from '@components/SubStepForms/ConfirmationStep';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';
import {hasInProgressVBBA} from '@libs/ReimbursementAccountUtils';

import type BankInfoSubStepProps from '@pages/ReimbursementAccount/NonUSD/BankInfo/types';
import {getBankInfoStepValues} from '@pages/ReimbursementAccount/NonUSD/utils/getBankInfoStepValues';
import getInputKeysForBankInfoStep from '@pages/ReimbursementAccount/NonUSD/utils/getInputKeysForBankInfoStep';
import putBankAddressBeforeBankCity from '@pages/ReimbursementAccount/NonUSD/utils/putBankAddressBeforeBankCity';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';

import {SafeString} from 'expensify-common';
import React from 'react';

const {ACCOUNT_HOLDER_COUNTRY} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;
// The country code comes from form data, so read the names as a map where the code can be missing.
const countryNames: Partial<Record<string, string>> = CONST.ALL_COUNTRIES;
function Confirmation({onNext, onMove, isEditing, corpayFields, policyID}: BankInfoSubStepProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);
    const inputKeys = getInputKeysForBankInfoStep(corpayFields);
    const formFields = corpayFields?.formFields ? putBankAddressBeforeBankCity(corpayFields.formFields) : undefined;
    const values = getBankInfoStepValues(inputKeys, reimbursementAccountDraft, reimbursementAccount);
    // Bank details can't be changed once the account is created
    const isBankAccountCreated = hasInProgressVBBA(reimbursementAccount?.achData, true, policyID);

    const summaryItems = (formFields ?? []).map((field) => {
        let title: string | undefined = SafeString(values[inputKeys[field.id]]);

        if (field.id === ACCOUNT_HOLDER_COUNTRY) {
            title = countryNames[title];
        }

        return {
            id: field.id,
            description: field.label,
            title,
            shouldShowRightIcon: !isBankAccountCreated,
            interactive: !isBankAccountCreated,
            onPress: () => {
                if (!field.id.includes(CONST.NON_USD_BANK_ACCOUNT.BANK_INFO_STEP_ACCOUNT_HOLDER_KEY_PREFIX)) {
                    onMove(0);
                } else {
                    onMove(1);
                }
            },
        };
    });

    if (corpayFields?.isLoading) {
        return (
            <ActivityIndicator
                size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                style={styles.flexGrow1}
            />
        );
    }

    return (
        <ConfirmationStep
            isEditing={isEditing}
            onNext={onNext}
            onMove={onMove}
            pageTitle={translate('bankInfoStep.letsDoubleCheck')}
            pageSubtitle={translate('bankInfoStep.thisBankAccount')}
            summaryItems={summaryItems}
            showOnfidoLinks={false}
            isLoading={reimbursementAccount?.isLoading}
            error={getLatestErrorMessage(reimbursementAccount)}
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
        />
    );
}

export default Confirmation;
