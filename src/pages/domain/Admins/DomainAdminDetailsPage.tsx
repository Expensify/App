import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import {temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import BaseDomainMemberDetailsComponent from '@pages/domain/BaseDomainMemberDetailsComponent';

import {revokeDomainAdminAccess} from '@userActions/Domain';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {adminAccountIDsSelector, domainSettingsPrimaryContactSelector} from '@selectors/Domain';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useId} from 'react';

type DomainAdminDetailsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.ADMIN_DETAILS>;

function DomainAdminDetailsPage({route}: DomainAdminDetailsPageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {domainAccountID, accountID} = route.params;

    const {translate, formatPhoneNumber} = useLocalize();
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const icons = useMemoizedLazyExpensifyIcons(['Info', 'ClosedSign']);

    const [primaryContact] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`, {
        selector: domainSettingsPrimaryContactSelector,
    });

    const [adminAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: adminAccountIDsSelector,
    });

    const [adminPersonalDetails] = usePersonalDetail(accountID);

    const domainHasOnlyOneAdmin = adminAccountIDs?.length === 1;
    const isTargetAdmin = !!adminAccountIDs?.includes(accountID);
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: adminPersonalDetails, translate, formatPhoneNumber});
    const memberLogin = adminPersonalDetails?.login ?? '';
    const isCurrentUserPrimaryContact = primaryContact === memberLogin;

    const {showConfirmModal, closeModalByID} = useConfirmModal();
    const revokeAdminModalID = useId();

    useEffect(() => {
        // The global confirmation outlives the page content replaced by Not Found.
        if (isTargetAdmin) {
            return;
        }
        closeModalByID(revokeAdminModalID);
    }, [isTargetAdmin, closeModalByID, revokeAdminModalID]);

    const handleRevokeAdminAccess = async () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        const confirmResult = await showConfirmModal({
            id: revokeAdminModalID,
            title: translate('domain.admins.revokeAdminAccess'),
            prompt: translate('workspace.people.removeMemberPrompt', displayName),
            confirmText: translate('common.remove'),
            cancelText: translate('common.cancel'),

            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        if (confirmResult.action !== ModalActions.CONFIRM) {
            return;
        }

        revokeDomainAdminAccess(route.params.domainAccountID, route.params.accountID);
        Navigation.dismissModal();
    };

    return (
        <BaseDomainMemberDetailsComponent
            domainAccountID={domainAccountID}
            accountID={accountID}
            shouldBeBlocked={!isTargetAdmin}
            fullPageNotFoundViewProps={{onBackButtonPress: () => Navigation.goBack(ROUTES.DOMAIN_ADMINS.getRoute(domainAccountID))}}
        >
            {domainHasOnlyOneAdmin && (
                <MenuItemAction
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.ADMINS.RESET_DOMAIN}
                    title={translate('domain.admins.resetDomain')}
                    icon={icons.ClosedSign}
                    onPress={() => {
                        if (isAccountLocked) {
                            showLockedAccountModal();
                            return;
                        }
                        Navigation.navigate(ROUTES.DOMAIN_RESET_DOMAIN.getRoute(domainAccountID, accountID));
                    }}
                    linkRoute={ROUTES.DOMAIN_RESET_DOMAIN.getRoute(domainAccountID, accountID)}
                />
            )}
            {!domainHasOnlyOneAdmin && (
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.ADMINS.REVOKE_ADMIN_ACCESS}
                    isDisabled={isCurrentUserPrimaryContact}
                    onPress={callIfAuthenticated(handleRevokeAdminAccess, session)}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.ClosedSign} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title>{translate('domain.admins.revokeAdminAccess')}</MenuItem.Title>
                        </MenuItem.Content>
                    </MenuItem.Row>
                    {isCurrentUserPrimaryContact && <MenuItem.HelpText message={translate('domain.admins.cantRevokeAdminAccess')} />}
                </MenuItem.Root>
            )}
        </BaseDomainMemberDetailsComponent>
    );
}

export default DomainAdminDetailsPage;
