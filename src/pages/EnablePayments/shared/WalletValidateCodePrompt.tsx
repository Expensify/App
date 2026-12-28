import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';

import {getLatestErrorMessageField} from '@libs/ErrorUtils';

import {requestValidateCodeAction} from '@userActions/User';
import {clearWalletAdditionalDetailsErrors} from '@userActions/Wallet';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

type WalletValidateCodePromptProps = {
    /** Called with the entered validateCode to confirm the phone number change */
    onConfirm: (validateCode: string) => void;

    /** Called when the prompt is dismissed */
    onClose: () => void;
};

/** ValidateCode prompt shown in the wallet KYC flows when changing the phone number used for card 3DS verification */
function WalletValidateCodePrompt({onConfirm, onClose}: WalletValidateCodePromptProps) {
    const {translate} = useLocalize();
    const [walletAdditionalDetails] = useOnyx(ONYXKEYS.WALLET_ADDITIONAL_DETAILS);
    const [formData] = useOnyx(ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS);
    const primaryLogin = usePrimaryContactMethod();

    return (
        <ValidateCodeActionContent
            validateCodeActionErrorField={CONST.WALLET.VALIDATE_CODE_ERROR_FIELD}
            handleSubmitForm={onConfirm}
            isLoading={formData?.isLoading}
            title={translate('delegate.makeSureItIsYou')}
            descriptionPrimary={translate('contacts.enterSecurityCode', primaryLogin ?? '')}
            sendValidateCode={() => requestValidateCodeAction({email: primaryLogin, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS})}
            validateCodeReasonCode={COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_PERSONAL_DETAILS}
            validateError={getLatestErrorMessageField(walletAdditionalDetails)}
            clearError={() => clearWalletAdditionalDetailsErrors(walletAdditionalDetails?.errorCode)}
            onClose={onClose}
        />
    );
}

export default WalletValidateCodePrompt;
