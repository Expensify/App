import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useThemeStyles from '@hooks/useThemeStyles';

import {bulkUpgradeToCorporate} from '@libs/actions/Policy/Policy';
import {FEATURE_ROWS, getCollectTargetsToUpgrade, getControlOnlySelectedParts} from '@libs/CopyPolicySettingsUtils';
import {formatList} from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {PolicyCopySettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import UpgradeConfirmation from '@pages/workspace/upgrade/UpgradeConfirmation';
import UpgradeIntroView from '@pages/workspace/upgrade/UpgradeIntroView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {useRoute} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';

function CopyPolicySettingsUpgradePage() {
    const route = useRoute<PlatformStackRouteProp<PolicyCopySettingsNavigatorParamList, typeof SCREENS.POLICY_COPY_SETTINGS.UPGRADE>>();
    const sourcePolicyID = route?.params?.policyID;

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const privateSubscription = usePrivateSubscription();
    const illustrations = useMemoizedLazyIllustrations(['ShieldYellow']);

    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [copyPolicySettingsState] = useOnyx(ONYXKEYS.COPY_POLICY_SETTINGS);

    const sourcePolicy = sourcePolicyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicyID}`] : undefined;
    const targetPolicyIDs = copyPolicySettingsState?.targetPolicyIDs ?? [];
    const parts = copyPolicySettingsState?.parts ?? [];

    const targetPolicies = targetPolicyIDs.map((id) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${id}`]);
    const policiesToUpgrade = getCollectTargetsToUpgrade(targetPolicies, parts, sourcePolicy);

    // Don't trust an "all targets are Corporate" reading until every target policy has actually resolved.
    // Otherwise unresolved targets look like `undefined` (not Collect), policiesToUpgrade collapses to 0,
    // and the redirect below skips a required upgrade.
    const areAllTargetPoliciesResolved = targetPolicies.every((policy) => !!policy);

    const controlOnlyFeatures = formatList(
        getControlOnlySelectedParts(targetPolicies, parts, sourcePolicy)
            .map((part) => {
                const labelKey = FEATURE_ROWS.find((row) => row.part === part)?.labelKey;
                return labelKey ? translate(labelKey) : undefined;
            })
            .filter((label): label is string => label !== undefined),
    );

    // Track that the user requested the upgrade and remember the names captured at request time (the
    // targets flip to Corporate optimistically, emptying policiesToUpgrade, so we can't read them later).
    const [hasRequestedUpgrade, setHasRequestedUpgrade] = useState(false);
    const [upgradedWorkspacesName, setUpgradedWorkspacesName] = useState('');
    const [pendingControlOnlyFeatures, setPendingControlOnlyFeatures] = useState('');

    // The bulk upgrade is in flight while any requested target still has isPendingUpgrade set.
    const isUpgradePending = targetPolicies.some((policy) => policy?.isPendingUpgrade);

    // Only show the success view once the requested upgrade settled successfully: no upgrade is pending
    // and none of the targets are Collect anymore. On failure the targets revert to Collect, so
    // policiesToUpgrade becomes non-empty again and the intro stays visible for a retry.
    const showSuccess = hasRequestedUpgrade && !isUpgradePending && policiesToUpgrade.length === 0;

    // Optimistic upgrade clears Collect targets, so live controlOnlyFeatures goes empty while pending.
    const displayedControlOnlyFeatures = isUpgradePending && pendingControlOnlyFeatures ? pendingControlOnlyFeatures : controlOnlyFeatures;

    // The upgrade step only exists when Control-only settings target a Collect workspace. If the user
    // lands here without that condition (e.g. back navigation after upgrading), skip to Confirm. We
    // never auto-redirect once an upgrade has been requested - the success view drives navigation then.
    useEffect(() => {
        if (!sourcePolicyID || !areAllTargetPoliciesResolved || hasRequestedUpgrade || policiesToUpgrade.length > 0) {
            return;
        }
        // This step is no longer valid, so replace it instead of leaving it beneath Confirm in the navigation stack.
        Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS_CONFIRM.getRoute(sourcePolicyID), {forceReplace: true});
    }, [areAllTargetPoliciesResolved, hasRequestedUpgrade, policiesToUpgrade.length, sourcePolicyID]);

    const onUpgrade = () => {
        if (!sourcePolicyID || policiesToUpgrade.length === 0) {
            return;
        }
        setUpgradedWorkspacesName(formatList(policiesToUpgrade.map((policy) => policy.name)));
        setPendingControlOnlyFeatures(controlOnlyFeatures);
        bulkUpgradeToCorporate(policiesToUpgrade, privateSubscription?.type);
        setHasRequestedUpgrade(true);
    };

    const navigateToConfirm = () => {
        if (!sourcePolicyID) {
            return;
        }
        // Upgrade is a one-way step, so replace it to keep a refreshed stack from returning to the stale success view.
        Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS_CONFIRM.getRoute(sourcePolicyID), {forceReplace: true});
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={sourcePolicyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID={CopyPolicySettingsUpgradePage.displayName}
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('common.upgrade')}
                    onBackButtonPress={() => {
                        if (showSuccess) {
                            navigateToConfirm();
                            return;
                        }
                        Navigation.goBack(sourcePolicyID ? ROUTES.POLICY_COPY_SETTINGS_SELECT_FEATURES.getRoute(sourcePolicyID) : undefined);
                    }}
                />
                {showSuccess ? (
                    <UpgradeConfirmation
                        policyName={upgradedWorkspacesName}
                        afterUpgradeAcknowledged={navigateToConfirm}
                        confirmSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.COPY_SETTINGS_CONFIRMATION_CONTINUE}
                        buttonText={translate('common.continue')}
                    />
                ) : (
                    <ScrollView contentContainerStyle={[styles.flexGrow1]}>
                        <UpgradeIntroView
                            iconSrc={illustrations.ShieldYellow}
                            isIllustration
                            title={translate('workspace.copyPolicySettings.upgrade.title')}
                            description={translate('workspace.copyPolicySettings.upgrade.description', {workspaceName: sourcePolicy?.name ?? '', features: displayedControlOnlyFeatures})}
                            buttonText={translate('common.upgrade')}
                            onUpgrade={onUpgrade}
                            upgradeSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.UPGRADE.COPY_SETTINGS_UPGRADE}
                            buttonDisabled={isOffline || policiesToUpgrade.length === 0}
                            loading={isUpgradePending}
                            unlockBadgeText={translate('workspace.upgrade.unlockFeatures')}
                        />
                    </ScrollView>
                )}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

CopyPolicySettingsUpgradePage.displayName = 'CopyPolicySettingsUpgradePage';

export default CopyPolicySettingsUpgradePage;
