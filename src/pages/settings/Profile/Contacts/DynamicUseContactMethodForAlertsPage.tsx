/**
 * Asks for the magic code sent to the default contact method before another contact method starts getting action-required alerts.
 */
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import {useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import FullscreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import {useLockedAccountState} from '@components/LockedAccountModalProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import {dismissContactMethodError, requestValidateCodeAction, setAlertContactMethod} from '@libs/actions/User';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {addSMSDomainIfPhoneNumber, isSMSSupportedPhoneNumber} from '@libs/PhoneNumber';
import {expensifyLoginsSelector, getAlertContactMethod, getContactMethod} from '@libs/UserUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {emailSelector} from '@src/selectors/Session';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {primaryLoginSelector} from '@selectors/Account';
import {Str} from 'expensify-common';
import React, {useEffect, useRef} from 'react';

type DynamicUseContactMethodForAlertsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.PROFILE.DYNAMIC_USE_CONTACT_METHOD_FOR_ALERTS>;

function DynamicUseContactMethodForAlertsPage({route}: DynamicUseContactMethodForAlertsPageProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const contactMethod = addSMSDomainIfPhoneNumber(route.params.contactMethod);
    const useWhatsApp = route.params.useWhatsApp === 'true';
    const isPhone = Str.isSMSLogin(contactMethod);
    const e164Phone = isPhone ? Str.removeSMSDomain(contactMethod) : '';
    const [primaryLogin] = useOnyx(ONYXKEYS.ACCOUNT, {selector: primaryLoginSelector});
    const [defaultEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [whatsAppPhoneValue] = useOnyx(ONYXKEYS.NVP_WHATSAPP_PHONES, {
        selector: (whatsAppPhones) => (isPhone && whatsAppPhones && Object.prototype.hasOwnProperty.call(whatsAppPhones, e164Phone) ? whatsAppPhones[e164Phone] : undefined),
    });
    const [isLoadingReportData = true] = useOnyx(ONYXKEYS.IS_LOADING_REPORT_DATA);
    const listPath = useDynamicBackPath(DYNAMIC_ROUTES.USE_CONTACT_METHOD_FOR_ALERTS.path);
    const defaultContactMethod = getContactMethod(primaryLogin, defaultEmail);
    const {isBetaEnabled} = usePermissions();
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {isAccountLocked} = useLockedAccountState();

    const loginData = loginList?.[contactMethod];
    const hasLoginData = !!loginData;
    const hasLoginDataRef = useRef(hasLoginData);
    const alertLoginError = getLatestErrorField(loginData, 'alertLogin');
    const alertContactMethod = getAlertContactMethod(loginList, defaultEmail);
    const isPhoneConnectedToWhatsApp = whatsAppPhoneValue !== undefined;
    const isAlertChannelMatch = useWhatsApp ? whatsAppPhoneValue === true : whatsAppPhoneValue !== true;
    const isAlertContactMethod = !!alertContactMethod && Str.caseInsensitiveEquals(alertContactMethod, contactMethod) && isAlertChannelMatch;

    useEffect(() => {
        hasLoginDataRef.current = hasLoginData;
    }, [hasLoginData]);

    // The alert contact method is only saved once the server accepts the magic code
    useEffect(() => {
        if (!hasLoginData || !isAlertContactMethod || loginData?.pendingFields?.alertLogin) {
            return;
        }
        Navigation.goBack(listPath);
    }, [hasLoginData, isAlertContactMethod, loginData?.pendingFields?.alertLogin, listPath]);

    // Leaving keeps a queued request pending, so its row stays greyed out until the server answers
    useEffect(() => {
        return () => {
            if (!hasLoginDataRef.current) {
                return;
            }
            dismissContactMethodError(contactMethod, ['alertLogin']);
        };
    }, [contactMethod]);

    if (isLoadingReportData && isEmptyObject(loginList)) {
        return <FullscreenLoadingIndicator onGoBack={() => Navigation.goBack(listPath)} />;
    }

    // Opening the form sends a magic code to the owner's default contact method, which a copilot or a locked account can't use
    const isValidAlertChannel = useWhatsApp ? isPhone && isPhoneConnectedToWhatsApp : !isPhone || isSMSSupportedPhoneNumber(contactMethod);
    const canUseForAlerts = isBetaEnabled(CONST.BETAS.SMS_CARD_ALERTS) && !isActingAsDelegate && !isAccountLocked && !!loginData?.validatedDate && isValidAlertChannel;
    if (!canUseForAlerts) {
        return (
            <ScreenWrapper testID="DynamicUseContactMethodForAlertsPage">
                <FullPageNotFoundView
                    shouldShow
                    linkTranslationKey="contacts.goBackContactMethods"
                    onBackButtonPress={() => Navigation.goBack(listPath)}
                    onLinkPress={() => Navigation.goBack(listPath)}
                />
            </ScreenWrapper>
        );
    }

    // It already gets alerts, so go back to the list (see the effect above) without sending a magic code
    if (isAlertContactMethod && !loginData.pendingFields?.alertLogin) {
        return <FullscreenLoadingIndicator onGoBack={() => Navigation.goBack(listPath)} />;
    }

    const targetUseWhatsApp = isPhone && (useWhatsApp || isPhoneConnectedToWhatsApp) ? useWhatsApp : undefined;

    return (
        <ValidateCodeActionContent
            title={translate('delegate.makeSureItIsYou')}
            sendValidateCode={() => requestValidateCodeAction({reasonCode: CONST.CHANGE_ALERT_LOGIN_VALIDATE_CODE_REASON})}
            validateCodeReasonCode={CONST.CHANGE_ALERT_LOGIN_VALIDATE_CODE_REASON}
            descriptionPrimary={translate('contacts.enterSecurityCode', Str.isSMSLogin(defaultContactMethod) ? formatPhoneNumber(defaultContactMethod) : defaultContactMethod)}
            shouldMaskDescription
            validateCodeActionErrorField="alertLogin"
            validateError={alertLoginError}
            handleSubmitForm={(validateCode) => setAlertContactMethod(contactMethod, validateCode, defaultEmail, alertContactMethod, targetUseWhatsApp)}
            isLoading={!!loginData.pendingFields?.alertLogin}
            clearError={() => dismissContactMethodError(contactMethod, ['alertLogin'])}
            onClose={() => Navigation.goBack(listPath)}
        />
    );
}

export default DynamicUseContactMethodForAlertsPage;
