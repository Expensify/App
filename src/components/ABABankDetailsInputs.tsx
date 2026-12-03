import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ABA_BANK_DETAILS_INPUT_IDS from '@src/types/form/ABABankDetailsInputIDs';

import React from 'react';

import InputWrapper from './Form/InputWrapper';
import TextInput from './TextInput';

/** The BSB and account number inputs of an ABA bank account form, focusing the BSB when the page opens and masking both in FullStory */
function ABABankDetailsInputs() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput();

    return (
        <>
            <InputWrapper
                InputComponent={TextInput}
                ref={inputCallbackRef}
                inputID={ABA_BANK_DETAILS_INPUT_IDS.BSB_NUMBER}
                label={translate('abaWithdrawalDetailsStep.bsbNumber')}
                aria-label={translate('abaWithdrawalDetailsStep.bsbNumber')}
                role={CONST.ROLE.PRESENTATION}
                containerStyles={styles.mt3}
                shouldSaveDraft
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
            <InputWrapper
                InputComponent={TextInput}
                inputID={ABA_BANK_DETAILS_INPUT_IDS.ACCOUNT_NUMBER}
                label={translate('bankAccount.accountNumber')}
                aria-label={translate('bankAccount.accountNumber')}
                role={CONST.ROLE.PRESENTATION}
                inputMode={CONST.INPUT_MODE.NUMERIC}
                containerStyles={styles.mt6}
                shouldSaveDraft
                forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
            />
        </>
    );
}

export default ABABankDetailsInputs;
