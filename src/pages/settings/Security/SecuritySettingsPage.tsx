import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import LottieAnimations from '@components/LottieAnimations';
import type {MenuItemProps} from '@components/MenuItem';
import MenuItemList from '@components/MenuItemList';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';

import useConfirmModal from '@hooks/useConfirmModal';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useIsAgentAccount from '@hooks/useIsAgentAccount';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useRuleBotGuardModal from '@hooks/useRuleBotGuardModal';
import useSectionIllustrationWithMotion from '@hooks/useSectionIllustrationWithMotion';
import useThemeStyles from '@hooks/useThemeStyles';
import useTwoFactorAuthRoute from '@hooks/useTwoFactorAuthRoute';
import useWaitForNavigation from '@hooks/useWaitForNavigation';

import {deleteAgent} from '@libs/actions/Agent';
import {DISCONNECT_RESULT, disconnect, openSecuritySettingsPage} from '@libs/actions/Delegate';
import {clearDraftValues} from '@libs/actions/FormActions';
import {getRuleBotEnforcedPolicy} from '@libs/AgentRulesUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getPersonalDetail} from '@libs/PersonalDetailsStore';
import {hasDeviceManagementError} from '@libs/UserUtils';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

import {mfaCredentialIDsSelector} from '@selectors/Account';
import React, {useEffect} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type BaseMenuItemType = WithRequiredSentryLabel & {
    translationKey: TranslationPaths;
    icon: IconAsset;
    iconRight?: IconAsset;
    action: () => Promise<void> | void;
    linkRoute?: Route;
    link?: string;
    wrapperStyle?: StyleProp<ViewStyle>;
    brickRoadIndicator?: MenuItemProps['brickRoadIndicator'];
};

function SecuritySettingsPage() {
    const icons = useMemoizedLazyExpensifyIcons(['ArrowCollapse', 'ClosedSign', 'Fingerprint', 'Monitor', 'Shield', 'UserLock']);
    const styles = useThemeStyles();
    const securitySettingsIllustration = useSectionIllustrationWithMotion(LottieAnimations.Safe, 'Safe', styles.securitySettingsStaticIllustration);
    const {translate} = useLocalize();
    const waitForNavigate = useWaitForNavigation();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    useDocumentTitle(translate('initialSettingsPage.security'));
    const [mfaCredentialIDs] = useOnyx(ONYXKEYS.ACCOUNT, {selector: mfaCredentialIDsSelector});
    const [hasDeviceManagementErrorValue] = useOnyx(ONYXKEYS.LOGINS, {selector: hasDeviceManagementError});
    const {isOffline} = useNetwork();
    const {getTwoFactorAuthRoute} = useTwoFactorAuthRoute();
    const {showConfirmModal} = useConfirmModal();
    const showRuleBotGuardModal = useRuleBotGuardModal();

    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const isAgentAccount = useIsAgentAccount();

    // "Copiloting into an agent" means we're acting as a delegate for an agent account. In this mode the
    // account being managed is the agent itself, so device management and merge accounts don't apply, and
    // "close account" should delete the agent and end the copilot session instead of closing a real account.
    const isCopilotingIntoAgent = isAgentAccount === true && isActingAsDelegate;

    const hasEverRegisteredForMultifactorAuthentication = mfaCredentialIDs !== CONST.MULTIFACTOR_AUTHENTICATION.PUBLIC_KEYS_AUTHENTICATION_NEVER_REGISTERED;

    useEffect(() => {
        openSecuritySettingsPage();
    }, []);

    const baseMenuItems: BaseMenuItemType[] = [];

    // Agent accounts can't have two-factor/multifactor authentication, so hide those options for them.
    if (isAgentAccount === false) {
        baseMenuItems.push({
            translationKey: 'twoFactorAuth.headerTitle',
            icon: icons.Shield,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.TWO_FACTOR_AUTH,
            action: () => {
                if (isActingAsDelegate) {
                    showDelegateNoAccessModal();
                    return;
                }
                if (isAccountLocked) {
                    showLockedAccountModal();
                    return;
                }
                Navigation.navigate(getTwoFactorAuthRoute());
            },
        });
    }
    if (isAgentAccount === false && hasEverRegisteredForMultifactorAuthentication) {
        baseMenuItems.push({
            translationKey: 'multifactorAuthentication.revoke.title',
            icon: icons.Fingerprint,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.REVOKE_MFA,
            linkRoute: ROUTES.MULTIFACTOR_AUTHENTICATION_REVOKE,
            action: () => {
                Navigation.navigate(ROUTES.MULTIFACTOR_AUTHENTICATION_REVOKE);
            },
        });
    }

    // Merging accounts doesn't apply to agent accounts, so hide it when copiloting into an agent.
    if (!isCopilotingIntoAgent) {
        baseMenuItems.push({
            translationKey: 'mergeAccountsPage.mergeAccount',
            icon: icons.ArrowCollapse,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.MERGE_ACCOUNTS,
            action: async () => {
                if (isAccountLocked) {
                    showLockedAccountModal();
                    return;
                }
                const [privateSubscription, session] = await Onyx.multiGet([ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, ONYXKEYS.SESSION]);
                const currentUserPersonalDetails = getPersonalDetail(session?.accountID);
                if (privateSubscription?.type === CONST.SUBSCRIPTION.TYPE.INVOICING) {
                    Navigation.navigate(
                        ROUTES.SETTINGS_MERGE_ACCOUNTS_RESULT.getRoute(
                            currentUserPersonalDetails?.login ?? '',
                            CONST.MERGE_ACCOUNT_RESULTS.ERR_INVOICING,
                            ROUTES.SETTINGS_SECURITY.getRoute(),
                        ),
                    );
                    return;
                }
                Navigation.navigate(ROUTES.SETTINGS_MERGE_ACCOUNTS.route);
            },
        });
    }
    if (isAccountLocked) {
        baseMenuItems.push({
            translationKey: 'lockAccountPage.unlockAccount',
            icon: icons.UserLock,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.LOCK_UNLOCK_ACCOUNT,
            linkRoute: ROUTES.SETTINGS_UNLOCK_ACCOUNT,
            action: waitForNavigate(() => Navigation.navigate(ROUTES.SETTINGS_UNLOCK_ACCOUNT)),
        });
    } else {
        baseMenuItems.push({
            translationKey: 'lockAccountPage.reportSuspiciousActivity',
            icon: icons.UserLock,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.LOCK_UNLOCK_ACCOUNT,
            linkRoute: ROUTES.SETTINGS_LOCK_ACCOUNT,
            action: waitForNavigate(() => Navigation.navigate(ROUTES.SETTINGS_LOCK_ACCOUNT)),
        });
    }

    // Device management applies to a real user's own logged-in devices, not to an agent, so hide it when copiloting into an agent.
    if (!isCopilotingIntoAgent) {
        const deviceManagementBrickRoadIndicator = hasDeviceManagementErrorValue ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined;
        baseMenuItems.push({
            translationKey: 'deviceManagementPage.title',
            icon: icons.Monitor,
            brickRoadIndicator: deviceManagementBrickRoadIndicator,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.DEVICE_MANAGEMENT,
            linkRoute: ROUTES.SETTINGS_DEVICE_MANAGEMENT,
            action: () => Navigation.navigate(ROUTES.SETTINGS_DEVICE_MANAGEMENT),
        });
    }
    baseMenuItems.push({
        translationKey: 'closeAccountPage.closeAccount',
        icon: icons.ClosedSign,
        sentryLabel: CONST.SENTRY_LABEL.SETTINGS_SECURITY.CLOSE_ACCOUNT,
        action: async () => {
            // Copiloting into an agent is also a delegate session and must fall through to the
            // agent-delete flow below, so only plain delegates are blocked here.
            if (isActingAsDelegate && !isCopilotingIntoAgent) {
                showDelegateNoAccessModal();
                return;
            }
            if (isAccountLocked) {
                showLockedAccountModal();
                return;
            }
            // When copiloting into an agent, "close account" deletes the agent and ends the copilot session
            // instead of running the usual close-account flow (which targets a real user's account).
            if (isCopilotingIntoAgent) {
                // Ending the copilot session is a network side-effect request (DisconnectAsDelegate) that isn't
                // persisted to the SequentialQueue, so it can't be queued and retried while offline. Require a
                // connection before starting the flow instead of letting it stall.
                if (isOffline) {
                    showConfirmModal({
                        title: translate('common.youAppearToBeOffline'),
                        prompt: translate('common.thisFeatureRequiresInternet'),
                        confirmText: translate('common.buttonConfirm'),
                        shouldShowCancelButton: false,
                    });
                    return;
                }
                // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the Search snapshot redirection only applies inside a SearchScopeProvider, and this page is never rendered in one
                const [session, stashedCredentials = CONST.EMPTY_OBJECT, stashedSession, allPolicies] = await Onyx.multiGet([
                    ONYXKEYS.SESSION,
                    ONYXKEYS.STASHED_CREDENTIALS,
                    ONYXKEYS.STASHED_SESSION,
                    ONYXKEYS.COLLECTION.POLICY,
                ]);
                const currentUserPersonalDetails = getPersonalDetail(session?.accountID);
                const ruleBotEnforcedPolicy = getRuleBotEnforcedPolicy(session?.accountID, allPolicies);
                if (ruleBotEnforcedPolicy) {
                    showRuleBotGuardModal('deleteAgent', ruleBotEnforcedPolicy.id);
                    return;
                }
                const result = await showConfirmModal({
                    title: translate('editAgentPage.deleteAgentTitle'),
                    prompt: translate('editAgentPage.deleteAgentMessage'),
                    confirmText: translate('common.delete'),
                    cancelText: translate('common.cancel'),
                    buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                });
                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }
                // The DeleteAgent command must be issued by the agent's owner, but while copiloting the session is
                // authenticated as the agent itself. So capture the agent's identity, end the copilot session
                // (which restores the owner's session and auth token), and only then delete the agent as the
                // owner. Skip the delete unless the owner was restored with fresh tokens.
                const agentAccountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
                const agentLogin = currentUserPersonalDetails?.login;
                const disconnectResult = await disconnect({
                    stashedCredentials,
                    stashedSession,
                });
                if (disconnectResult !== DISCONNECT_RESULT.RESTORED) {
                    return;
                }
                deleteAgent(agentAccountID, agentLogin, allPolicies, false);
                return;
            }
            clearDraftValues(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM);
            Navigation.navigate(ROUTES.SETTINGS_CLOSE);
        },
    });
    const securityMenuItems = baseMenuItems.map((item) => ({
        key: item.translationKey,
        title: translate(item.translationKey),
        icon: item.icon,
        onPress: item.action,
        linkRoute: item.linkRoute,
        shouldShowRightIcon: true,
        link: item.linkRoute ? undefined : '',
        wrapperStyle: [styles.sectionMenuItemTopDescription],
        sentryLabel: item.sentryLabel,
        brickRoadIndicator: item.brickRoadIndicator,
    }));

    if (isAgentAccount === undefined) {
        return null;
    }

    return (
        <ScreenWrapper
            testID="SecuritySettingsPage"
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderCentralPane
                title={translate('initialSettingsPage.security')}
                shouldDisplaySearchRouter
            />
            <ScrollView contentContainerStyle={styles.pt3}>
                <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                    <Section
                        title={translate('securityPage.title')}
                        subtitle={translate('securityPage.subtitle')}
                        isCentralPane
                        subtitleMuted
                        illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                        illustrationBackgroundColor={colors.ice500}
                        titleStyles={styles.accountSettingsSectionTitle}
                        childrenStyles={styles.pt5}
                        {...securitySettingsIllustration}
                    >
                        <MenuItemList
                            menuItems={securityMenuItems}
                            shouldUseSingleExecution
                        />
                    </Section>
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default SecuritySettingsPage;
