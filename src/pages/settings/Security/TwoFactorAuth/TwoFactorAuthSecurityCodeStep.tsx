/**
 * The 2FA setup step that emails a security code to the account and asks for it. The server only turns on 2FA when it also
 * gets this code, so someone holding only a stolen session can't lock the owner out with their own authenticator app.
 */
import ScrollView from '@components/ScrollView';
import ValidateCodeActionForm from '@components/ValidateCodeActionForm';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getContactMethod} from '@libs/UserUtils';

import {clearAccountMessages} from '@userActions/Session';
import {setEnteredSecurityCode} from '@userActions/TwoFactorAuthActions';
import {requestValidateCodeAction} from '@userActions/User';

import CONST from '@src/CONST';
import type {StepCounterParams} from '@src/languages/params';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import {primaryLoginSelector} from '@selectors/Account';
import {accountIDSelector, emailSelector} from '@selectors/Session';
import React from 'react';

import TwoFactorAuthWrapper from './TwoFactorAuthWrapper';

type TwoFactorAuthSecurityCodeStepProps = {
    /** TwoFactorAuthWrapper uses it to decide when to show a not-found page, e.g. VERIFY needs the recovery codes to be copied first */
    stepName: ValueOf<typeof CONST.TWO_FACTOR_AUTH_STEPS>;

    stepCounter: StepCounterParams;
    onBackButtonPress: () => void;

    /** Shown under the input when the step opens, e.g. when the server rejected the code entered earlier */
    initialValidateCodeError?: TranslationPaths;

    /** Called after the code is saved in memory for the verify step, which sends it with the authenticator code */
    onSubmit: (securityCode: string) => void;
};

function TwoFactorAuthSecurityCodeStep({stepName, stepCounter, onBackButtonPress, initialValidateCodeError, onSubmit}: TwoFactorAuthSecurityCodeStepProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [primaryLogin] = useOnyx(ONYXKEYS.ACCOUNT, {selector: primaryLoginSelector});
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [accountID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});

    return (
        <TwoFactorAuthWrapper
            stepName={stepName}
            title={translate('twoFactorAuth.headerTitle')}
            stepCounter={stepCounter}
            onBackButtonPress={onBackButtonPress}
        >
            <ScrollView
                style={[styles.w100, styles.h100, styles.flex1]}
                contentContainerStyle={styles.flexGrow1}
            >
                <ValidateCodeActionForm
                    descriptionPrimary={translate('twoFactorAuth.enterSecurityCode', getContactMethod(primaryLogin, sessionEmail))}
                    initialValidateCodeError={initialValidateCodeError}
                    sendValidateCode={() => requestValidateCodeAction({reasonCode: CONST.ENABLE_TWO_FACTOR_AUTH_VALIDATE_CODE_REASON})}
                    handleSubmitForm={(code) => {
                        setEnteredSecurityCode(accountID, code);
                        onSubmit(code);
                    }}
                    clearError={clearAccountMessages}
                    submitButtonText={translate('common.next')}
                />
            </ScrollView>
        </TwoFactorAuthWrapper>
    );
}

export default TwoFactorAuthSecurityCodeStep;
