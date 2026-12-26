import ValidateCodeActionContent from '@components/ValidateCodeActionModal/ValidateCodeActionContent';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {getPrimaryContactMethod} from '@hooks/usePrimaryContactMethod';

import AccountUtils from '@libs/AccountUtils';
import {requestValidateCodeAction} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {clearDelegateErrorsByField, updateDelegateRole} from '@userActions/Delegate';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {DelegateRole} from '@src/types/onyx/Account';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect} from 'react';

import DelegateRoleAccountValidation from './DelegateRoleAccountValidation';

type UpdateDelegateValidateCodePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.DELEGATE.UPDATE_DELEGATE_ROLE_CONFIRM_VALIDATE_CODE>;

type UpdateDelegateValidateCodePageContentProps = UpdateDelegateValidateCodePageProps & {
    newRole: DelegateRole;
};

function UpdateDelegateValidateCodePageContent({route, newRole}: UpdateDelegateValidateCodePageContentProps) {
    const {translate} = useLocalize();
    const login = route.params.login;
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [validateCodeAction] = useOnyx(ONYXKEYS.VALIDATE_ACTION_CODE);
    const currentDelegate = account?.delegatedAccess?.delegates?.find((d) => d.email === login);
    const updateDelegateErrors = account?.delegatedAccess?.errorFields?.updateDelegateRole?.[login];
    useEffect(() => {
        if (currentDelegate?.role !== newRole || !!currentDelegate.pendingFields?.role || !!updateDelegateErrors) {
            return;
        }

        // Dismiss modal on successful validateCode verification
        Navigation.goBack(ROUTES.SETTINGS_COPILOT);
    }, [login, currentDelegate?.role, currentDelegate?.pendingFields?.role, updateDelegateErrors, newRole]);

    const primaryContact = getPrimaryContactMethod(account?.primaryLogin, session?.email);

    const clearError = () => {
        if (isEmptyObject(updateDelegateErrors) && isEmptyObject(validateCodeAction?.errorFields)) {
            return;
        }
        clearDelegateErrorsByField({email: currentDelegate?.email ?? '', fieldName: 'updateDelegateRole', delegatedAccess: account?.delegatedAccess});
    };

    return (
        <ValidateCodeActionContent
            clearError={clearError}
            validateCodeActionErrorField="updateDelegateRole"
            onClose={() => Navigation.goBack(ROUTES.SETTINGS_UPDATE_DELEGATE_ROLE.getRoute(login, currentDelegate?.role ?? ''))}
            validateError={updateDelegateErrors}
            title={translate('delegate.makeSureItIsYou')}
            sendValidateCode={() => requestValidateCodeAction({email: primaryContact, reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_DELEGATE, reasonTargetEmail: login})}
            validateCodeReasonCode={COMMON_CONST.VALIDATE_CODE_REASONS.UPDATE_DELEGATE}
            handleSubmitForm={(validateCode) => updateDelegateRole({email: login, role: newRole, validateCode, delegatedAccess: account?.delegatedAccess})}
            descriptionPrimary={translate('delegate.enterSecurityCode', primaryContact)}
        />
    );
}

function UpdateDelegateValidateCodePage(props: UpdateDelegateValidateCodePageProps) {
    const newRole = AccountUtils.getDelegateRole(props.route.params.newRole);
    if (!newRole) {
        return <NotFoundPage onBackButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_COPILOT)} />;
    }

    return (
        <DelegateRoleAccountValidation navigateForwardTo={ROUTES.SETTINGS_UPDATE_DELEGATE_ROLE_CONFIRM_VALIDATE_CODE.getRoute(props.route.params.login, newRole)}>
            <UpdateDelegateValidateCodePageContent
                {...props}
                newRole={newRole}
            />
        </DelegateRoleAccountValidation>
    );
}

export default UpdateDelegateValidateCodePage;
