import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {getPrimaryContactMethod} from '@hooks/usePrimaryContactMethod';

import AccountUtils from '@libs/AccountUtils';
import {requestValidateCodeAction} from '@libs/actions/User';
import {getLatestError} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {addDelegate, clearDelegateErrorsByField} from '@userActions/Delegate';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect} from 'react';

type ConfirmDelegateValidateCodePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.DELEGATE.DELEGATE_CONFIRM_VALIDATE_CODE>;

function ConfirmDelegateValidateCodePage({route}: ConfirmDelegateValidateCodePageProps) {
    const {translate} = useLocalize();
    const login = route.params.login;
    const role = AccountUtils.getDelegateRole(route.params.role);
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [validateCodeAction] = useOnyx(ONYXKEYS.VALIDATE_ACTION_CODE);
    const currentDelegate = account?.delegatedAccess?.delegates?.find((d) => d.email === login);
    const addDelegateErrors = account?.delegatedAccess?.errorFields?.addDelegate?.[login];
    const validateLoginError = getLatestError(addDelegateErrors);
    const [session] = useOnyx(ONYXKEYS.SESSION);

    useEffect(() => {
        if (!role || !currentDelegate || !!currentDelegate.pendingFields?.email || !!addDelegateErrors) {
            return;
        }

        // Dismiss modal on successful validateCode verification
        Navigation.goBack(ROUTES.SETTINGS_COPILOT);
    }, [login, currentDelegate, role, addDelegateErrors]);

    if (!role) {
        return <NotFoundPage onBackButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_COPILOT)} />;
    }

    const primaryContact = getPrimaryContactMethod(account?.primaryLogin, session?.email);

    const clearError = () => {
        if (isEmptyObject(validateLoginError) && isEmptyObject(validateCodeAction?.errorFields)) {
            return;
        }
        clearDelegateErrorsByField({email: currentDelegate?.email ?? '', fieldName: 'addDelegate', delegatedAccess: account?.delegatedAccess});
    };

    return (
        <ValidateCodeActionContent
            clearError={clearError}
            validateCodeActionErrorField="addDelegate"
            onClose={() => Navigation.goBack(ROUTES.SETTINGS_DELEGATE_CONFIRM.getRoute(login, role))}
            validateError={validateLoginError}
            title={translate('delegate.makeSureItIsYou')}
            sendValidateCode={() => requestValidateCodeAction({email: primaryContact, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.ADD_DELEGATE, reasonTargetEmail: login})}
            validateCodeReasonCode={COMMON_CONST.VALIDATE_CODE_REASONS.ADD_DELEGATE}
            handleSubmitForm={(validateCode) => addDelegate({email: login, role, validateCode, delegatedAccess: account?.delegatedAccess})}
            descriptionPrimary={translate('delegate.enterSecurityCode', primaryContact)}
        />
    );
}

export default ConfirmDelegateValidateCodePage;
