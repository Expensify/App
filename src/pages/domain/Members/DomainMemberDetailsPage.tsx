import Button from '@components/Button';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import VacationDelegateMenuItem from '@components/VacationDelegateMenuItem';

import useCloseDomainAccountModal from '@hooks/useCloseDomainAccountModal';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsSupportalSession from '@hooks/useIsSupportalSession';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useSignOutAllDevicesConfirmation from '@hooks/useSignOutAllDevicesConfirmation';
import useThemeStyles from '@hooks/useThemeStyles';

import {showSupportalPermissionDenied} from '@libs/actions/App';
import {
    clearChangeDomainSecurityGroupError,
    clearTwoFactorAuthExemptEmailsErrors,
    clearValidateDomainTwoFactorCodeError,
    closeUserAccount,
    revokeDomainMemberSessions,
    setTwoFactorAuthExemptEmailForDomain,
} from '@libs/actions/Domain';
import {clearDraftValues} from '@libs/actions/FormActions';
import {clearUnlockAccountError, requestUnlockAccount} from '@libs/actions/User';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';
import {getLatestError} from '@libs/ErrorUtils';

import Navigation from '@navigation/Navigation';
import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@navigation/types';

import BaseDomainMemberDetailsComponent from '@pages/domain/BaseDomainMemberDetailsComponent';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {clearVacationDelegateError} from '@userActions/Domain';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Domain} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {requiresTwoFactorAuthSelector} from '@selectors/Account';
import {
    accountLockSelector,
    domainMemberSettingsSelector,
    domainNameSelector,
    domainValidatedSelector,
    selectSecurityGroupForAccount,
    unlockRequestedSelector,
    vacationDelegateSelector,
} from '@selectors/Domain';
import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

type DomainMemberDetailsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.DOMAIN.MEMBER_DETAILS>;

function DomainMemberDetailsPage({route}: DomainMemberDetailsPageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {domainAccountID, accountID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['RemoveMembers', 'Flag', 'Unlock', 'Hourglass', 'CircularArrowBackwards', 'Exit']);
    const {showConfirmModal} = useConfirmModal();
    const {isOffline} = useNetwork();
    const {showCloseAccountModal: showCloseDomainAccountModal} = useCloseDomainAccountModal();
    const confirmSignOutAllDevices = useSignOutAllDevicesConfirmation();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const isSupportalSession = useIsSupportalSession();

    const securityGroupSelector = (domain: OnyxEntry<Domain>) => selectSecurityGroupForAccount(accountID)(domain);
    const [userSecurityGroup] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: securityGroupSelector,
    });

    const [personalDetails] = usePersonalDetail(accountID);

    const [domainName] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainNameSelector});
    const [isDomainValidated] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: domainValidatedSelector});

    const [vacationDelegate] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {
        selector: vacationDelegateSelector(accountID),
    });

    const [domainSettings] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`, {
        selector: domainMemberSettingsSelector,
    });

    const [accountRequiresTwoFactorAuth] = useOnyx(ONYXKEYS.ACCOUNT, {selector: requiresTwoFactorAuthSelector});

    const [domainPendingActions] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`);
    const [domainErrors] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);

    const memberLogin = personalDetails?.login ?? '';

    const [isAccountLocked] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: accountLockSelector(accountID)});
    const [isUnlockRequested] = useOnyx(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {selector: unlockRequestedSelector(accountID)});
    const unlockAccountPendingAction = domainPendingActions?.member?.[accountID]?.unlockAccount;
    const lockDomainError = getLatestError(domainErrors?.memberErrors?.[accountID]?.lockAccountErrors);
    const lockDomainErrorMessage = Object.values(lockDomainError).at(0);

    const showCloseAccountModal = async () => {
        const shouldForceCloseAccount = await showCloseDomainAccountModal(1);
        if (shouldForceCloseAccount === undefined || !userSecurityGroup) {
            return;
        }
        closeUserAccount(domainAccountID, domainName ?? '', memberLogin, accountID, userSecurityGroup, shouldForceCloseAccount);
        Navigation.dismissModal();
    };

    const avatarButton = (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.CLOSE_ACCOUNT}
            onPress={() => {
                showCloseAccountModal();
            }}
            style={styles.mb5}
        >
            <Button.Icon src={icons.RemoveMembers} />
            <Button.Text>{translate('domain.members.closeAccount', {count: 1})}</Button.Text>
        </Button>
    );

    // An admin who picks their own account signs themselves out too, so they see the self-service copy.
    const isCurrentUser = accountID === currentUserAccountID;
    const signOutMemberOnAllDevices = () => {
        // The server only accepts this from the admin's own session, so a copilot or a support agent would get an error they can't resolve by retrying.
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        if (isSupportalSession) {
            showSupportalPermissionDenied({command: SIDE_EFFECT_REQUEST_COMMANDS.REVOKE_DOMAIN_MEMBER_SESSIONS});
            return;
        }
        confirmSignOutAllDevices({
            prompt: translate(isCurrentUser ? 'deviceManagementPage.signOutAllDevicesConfirmation' : 'domain.members.signOutAllDevicesConfirmation'),
            errorMessage: translate(isCurrentUser ? 'deviceManagementPage.signOutAllDevicesError' : 'domain.members.signOutAllDevicesError'),
            signOut: () => revokeDomainMemberSessions(domainAccountID, accountID, translate),
        });
    };

    const showUnlockAccountModal = () => {
        if (isOffline) {
            return;
        }

        // Reopening the confirmation must not submit another request, including while the first is in flight.
        if (!isUnlockRequested && !unlockAccountPendingAction) {
            requestUnlockAccount(accountID, domainAccountID, domainName);
        }
        showConfirmModal({
            title: translate('lockAccountPage.unlockTitle'),
            prompt: translate('lockAccountPage.unlockDescription'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    return (
        <BaseDomainMemberDetailsComponent
            domainAccountID={domainAccountID}
            accountID={accountID}
            avatarButton={avatarButton}
        >
            <OfflineWithFeedback
                errorRowStyles={styles.mh5}
                pendingAction={domainPendingActions?.member?.[memberLogin]?.changeDomainSecurityGroup}
                errors={getLatestError(domainErrors?.memberErrors?.[memberLogin]?.changeDomainSecurityGroupErrors)}
                onClose={() => clearChangeDomainSecurityGroupError(domainAccountID, memberLogin)}
            >
                <MenuItemField
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.DOMAIN_GROUP}
                    name={translate('domain.members.domainGroup')}
                    onPress={() => Navigation.navigate(ROUTES.DOMAIN_MEMBER_MOVE_TO_GROUP.getRoute(domainAccountID, accountID))}
                    linkRoute={ROUTES.DOMAIN_MEMBER_MOVE_TO_GROUP.getRoute(domainAccountID, accountID)}
                    value={userSecurityGroup?.securityGroup?.name}
                />
            </OfflineWithFeedback>
            <VacationDelegateMenuItem
                vacationDelegate={vacationDelegate}
                timezone={personalDetails?.timezone?.selected}
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.VACATION_DELEGATE}
                onPress={() => {
                    clearDraftValues(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM);
                    Navigation.navigate(ROUTES.DOMAIN_VACATION_DELEGATE.getRoute(domainAccountID, accountID));
                }}
                pendingAction={domainPendingActions?.member?.[memberLogin]?.vacationDelegate}
                errors={getLatestError(domainErrors?.memberErrors?.[memberLogin]?.vacationDelegateErrors)}
                onCloseError={() => clearVacationDelegateError(domainAccountID, accountID, memberLogin, vacationDelegate?.previousDelegate, vacationDelegate?.previousClearAfter)}
            />
            {!!domainSettings?.twoFactorAuthRequired && (
                <ToggleSettingOptionRow
                    wrapperStyle={[styles.mv3, styles.ph5]}
                    switchAccessibilityLabel={translate('domain.common.forceTwoFactorAuth')}
                    switchSentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MEMBER_FORCE_TWO_FACTOR_AUTH_SWITCH}
                    isActive={!domainSettings?.twoFactorAuthExemptEmails?.includes(memberLogin)}
                    onToggle={(value) => {
                        if (!personalDetails?.login) {
                            return;
                        }

                        if (!value && accountRequiresTwoFactorAuth) {
                            clearValidateDomainTwoFactorCodeError();
                            Navigation.navigate(ROUTES.DOMAIN_MEMBER_FORCE_TWO_FACTOR_AUTH.getRoute(domainAccountID, accountID));
                        } else {
                            setTwoFactorAuthExemptEmailForDomain(domainAccountID, accountID, domainSettings?.twoFactorAuthExemptEmails ?? [], personalDetails.login, value);
                        }
                    }}
                    title={translate('domain.common.forceTwoFactorAuth')}
                    pendingAction={domainPendingActions?.member?.[accountID]?.twoFactorAuthExemptEmails}
                    errors={getLatestError(domainErrors?.memberErrors?.[memberLogin]?.twoFactorAuthExemptEmailsError)}
                    onCloseError={() => clearTwoFactorAuthExemptEmailsErrors(domainAccountID, memberLogin)}
                />
            )}
            <View style={styles.mt6} />
            {/* Auth only signs out members of a verified domain, so the action would always fail on an unverified one. */}
            {!!isDomainValidated && (
                <MenuItemAction
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.SIGN_OUT_ALL_DEVICES}
                    title={translate('deviceManagementPage.signOutAllDevices')}
                    icon={icons.Exit}
                    onPress={signOutMemberOnAllDevices}
                />
            )}
            {!!accountRequiresTwoFactorAuth && (
                <MenuItemAction
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.RESET_TWO_FACTOR_AUTH}
                    title={translate('domain.common.resetTwoFactorAuth')}
                    icon={icons.CircularArrowBackwards}
                    onPress={() => {
                        clearValidateDomainTwoFactorCodeError();
                        Navigation.navigate(ROUTES.DOMAIN_MEMBER_RESET_TWO_FACTOR_AUTH.getRoute(domainAccountID, accountID));
                    }}
                />
            )}

            {isAccountLocked ? (
                <OfflineWithFeedback
                    key="UnlockAccount"
                    errorRowStyles={styles.mh5}
                    pendingAction={unlockAccountPendingAction}
                    errors={getLatestError(domainErrors?.memberErrors?.[accountID]?.unlockAccountErrors)}
                    onClose={() => clearUnlockAccountError(domainAccountID, accountID)}
                >
                    <MenuItemAction
                        sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.UNLOCK_ACCOUNT}
                        title={translate(isUnlockRequested ? 'lockAccountPage.pendingUnlockRequest' : 'lockAccountPage.unlockAccount')}
                        icon={isUnlockRequested ? icons.Hourglass : icons.Unlock}
                        isDisabled={isOffline}
                        onPress={showUnlockAccountModal}
                    />
                </OfflineWithFeedback>
            ) : (
                <MenuItem.Root
                    sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.REPORT_SUSPICIOUS_ACTIVITY}
                    key="ReportSuspiciousActivity"
                    onPress={callIfAuthenticated(() => Navigation.navigate(ROUTES.DOMAIN_LOCK_ACCOUNT.getRoute(domainAccountID, accountID)), session)}
                    linkRoute={getLinkRouteIfAuthenticated(ROUTES.DOMAIN_LOCK_ACCOUNT.getRoute(domainAccountID, accountID), session)}
                >
                    <MenuItem.Row>
                        <MenuItem.Leading>
                            <MenuItem.Icon src={icons.Flag} />
                        </MenuItem.Leading>
                        <MenuItem.Content>
                            <MenuItem.Title>{translate('lockAccountPage.reportSuspiciousActivity')}</MenuItem.Title>
                        </MenuItem.Content>
                        {!!lockDomainErrorMessage && (
                            <MenuItem.Trailing>
                                <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />
                            </MenuItem.Trailing>
                        )}
                    </MenuItem.Row>
                    {!!lockDomainErrorMessage && (
                        <MenuItem.HelpText
                            isError
                            message={lockDomainErrorMessage}
                        />
                    )}
                </MenuItem.Root>
            )}
        </BaseDomainMemberDetailsComponent>
    );
}

export default DomainMemberDetailsPage;
