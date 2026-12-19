import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {clearPendingContactActionErrors, requestValidateCodeAction, verifyAddSecondaryLoginCode} from '@libs/actions/User';
import {getLatestErrorField} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getContactMethod} from '@libs/UserUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect, useRef} from 'react';

type DynamicNewContactMethodConfirmValidateCodePageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.SETTINGS.PROFILE.DYNAMIC_NEW_CONTACT_METHOD_CONFIRM_VALIDATE_CODE
>;

function DynamicNewContactMethodConfirmValidateCodePage({route}: DynamicNewContactMethodConfirmValidateCodePageProps) {
    const {translate} = useLocalize();
    const listPath = useDynamicBackPath(DYNAMIC_ROUTES.NEW_CONTACT_METHOD_CONFIRM_VALIDATE_CODE.path);
    const shouldConnectWhatsApp = route?.params?.shouldConnectWhatsApp === 'true';
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const contactMethod = getContactMethod(account?.primaryLogin, session?.email);
    const [pendingContactAction] = useOnyx(ONYXKEYS.PENDING_CONTACT_ACTION);
    const validateCodeError = getLatestErrorField(pendingContactAction, 'addedLogin');

    // Guards against firing twice: once this screen is replaced, useDynamicBackPath (reactive to
    // navigation state) recomputes listPath against the NEW screen, so a second effect run would
    // navigate forward again on top of an already-stale base path.
    const hasNavigatedForwardRef = useRef(false);
    useEffect(() => {
        if (hasNavigatedForwardRef.current || !pendingContactAction?.isVerifiedValidateActionCode) {
            return;
        }
        hasNavigatedForwardRef.current = true;
        // forceReplace so this transient confirm-validate-code step isn't left in the stack under
        // the next screen - its back path assumes it sits directly on the contact methods list.
        const nextRoutePath = shouldConnectWhatsApp ? DYNAMIC_ROUTES.CONNECT_WHATSAPP.path : DYNAMIC_ROUTES.NEW_CONTACT_METHOD.path;
        Navigation.navigate(createDynamicRoute(nextRoutePath, listPath), {forceReplace: true});
    }, [listPath, pendingContactAction?.isVerifiedValidateActionCode, shouldConnectWhatsApp]);

    return (
        <ValidateCodeActionContent
            title={translate('delegate.makeSureItIsYou')}
            sendValidateCode={() => requestValidateCodeAction({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.ADD_CONTACT_METHOD})}
            validateCodeReasonCode={COMMON_CONST.VALIDATE_CODE_REASONS.ADD_CONTACT_METHOD}
            descriptionPrimary={translate('contacts.enterSecurityCode', contactMethod)}
            validateCodeActionErrorField="addedLogin"
            validateError={validateCodeError}
            handleSubmitForm={verifyAddSecondaryLoginCode}
            clearError={() => {
                clearPendingContactActionErrors();
            }}
            onClose={() => {
                Navigation.goBack(listPath);
            }}
            isLoading={pendingContactAction?.isLoading}
        />
    );
}

export default DynamicNewContactMethodConfirmValidateCodePage;
