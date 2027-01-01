/**
 * The first step of 2FA setup. It emails a security code to the account and asks for it. The server only turns on 2FA when it
 * also gets this code, so someone holding only a stolen session can't lock the owner out with their own authenticator app.
 */
import ScrollView from '@components/ScrollView';
import ValidateCodeActionForm from '@components/ValidateCodeActionForm';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnteredSecurityCode from '@hooks/useEnteredSecurityCode';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getContactMethod} from '@libs/UserUtils';

import {clearAccountMessages} from '@userActions/Session';
import {quitAndNavigateBack, setEnteredSecurityCode} from '@userActions/TwoFactorAuthActions';
import {requestValidateCodeAction} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import {codesAreCopiedSelector, primaryLoginSelector} from '@selectors/Account';
import {emailSelector} from '@selectors/Session';
import React from 'react';

import TwoFactorAuthWrapper from './TwoFactorAuthWrapper';

function DynamicTwoFactorAuthSecurityCodePage() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [primaryLogin] = useOnyx(ONYXKEYS.ACCOUNT, {selector: primaryLoginSelector});
    const [codesAreCopied] = useOnyx(ONYXKEYS.ACCOUNT, {selector: codesAreCopiedSelector});
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const {accountID, isRejected} = useEnteredSecurityCode();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.TWO_FACTOR_AUTH_SECURITY_CODE.path);

    const goToNextStep = (securityCode: string) => {
        setEnteredSecurityCode(accountID, securityCode);

        // Once the user has saved the recovery codes, they go straight to the authenticator code. That is the case when they
        // come here from the verify step after a reload or a rejected code, or when they reopen an unfinished setup.
        const nextStepPath = codesAreCopied ? DYNAMIC_ROUTES.TWO_FACTOR_AUTH_VERIFY.path : DYNAMIC_ROUTES.TWO_FACTOR_AUTH_ROOT.path;

        // Replace this step, so Back from the next step doesn't return here and email another code
        Navigation.navigate(createDynamicRoute(nextStepPath, backPath), {forceReplace: true});
    };

    return (
        <TwoFactorAuthWrapper
            stepName={CONST.TWO_FACTOR_AUTH_STEPS.SECURITY_CODE}
            title={translate('twoFactorAuth.headerTitle')}
            stepCounter={{
                step: 1,
                text: translate('common.securityCode'),
                total: 3,
            }}
            // The wrapper shows a not found page instead of this step once 2FA is on, so it is always off here
            onBackButtonPress={() => quitAndNavigateBack(false, backPath)}
        >
            <ScrollView
                style={[styles.w100, styles.h100, styles.flex1]}
                contentContainerStyle={styles.flexGrow1}
            >
                <ValidateCodeActionForm
                    descriptionPrimary={translate('twoFactorAuth.enterSecurityCode', getContactMethod(primaryLogin, sessionEmail))}
                    initialValidateCodeError={isRejected ? 'twoFactorAuth.securityCodeRejected' : undefined}
                    sendValidateCode={() => requestValidateCodeAction({reasonCode: CONST.ENABLE_TWO_FACTOR_AUTH_VALIDATE_CODE_REASON})}
                    handleSubmitForm={goToNextStep}
                    clearError={clearAccountMessages}
                    submitButtonText={translate('common.next')}
                />
            </ScrollView>
        </TwoFactorAuthWrapper>
    );
}

export default DynamicTwoFactorAuthSecurityCodePage;
