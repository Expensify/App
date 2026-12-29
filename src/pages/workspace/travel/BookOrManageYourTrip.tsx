import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import Section from '@components/Section';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultWorkspaceTravelGuard from '@hooks/useDefaultWorkspaceTravelGuard';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearPolicyErrorField} from '@libs/actions/Policy/Policy';
import {setPolicyTravelSettings} from '@libs/actions/Policy/Travel';
import {openTravelDotLink} from '@libs/openTravelDotLink';
import {canMemberRead} from '@libs/PolicyUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import colors from '@styles/theme/colors';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {isTravelOptedOutSelector} from '@src/selectors/Account';

import React from 'react';
import {View} from 'react-native';

import WorkspaceTravelBillingSection from './WorkspaceTravelBillingSection';

type BookOrManageYourTripProps = {
    policyID: string;
};

function BookOrManageYourTrip({policyID}: BookOrManageYourTripProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const policy = usePolicy(policyID);
    const {canWrite: canWriteMoreFeatures, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.MORE_FEATURES);
    const {canWrite: canWriteTravel, withReadOnlyFallback: withTravelReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TRAVEL);
    const icons = useMemoizedLazyExpensifyIcons(['LuggageWithLines']);
    const illustrations = useMemoizedLazyIllustrations(['RocketDude']);
    const {showConfirmModal} = useConfirmModal();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();

    // Travel admins only see who can book travel, so the workspace settings stay with the members who can read them
    const canReadMoreFeatures = canMemberRead(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.MORE_FEATURES);
    const blockIfTravelUnavailable = useDefaultWorkspaceTravelGuard();
    const [isTravelOptedOut] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isTravelOptedOutSelector});

    const autoAddTripName = policy?.travelSettings?.autoAddTripName !== false;

    const bookTravelText = translate('workspace.moreFeatures.travel.bookOrManageYourTrip.ctaText');

    const toggleAutoAddTripName = (enabled: boolean) => {
        setPolicyTravelSettings(policy, {autoAddTripName: enabled});
    };

    const isCodingSyncEnabled = policy?.travelSettings?.isCodingSyncEnabled ?? false;

    const toggleCodingSync = (enabled: boolean) => {
        setPolicyTravelSettings(policy, {isCodingSyncEnabled: enabled});
    };

    const handleManageTravel = () => {
        if (isTravelOptedOut) {
            showConfirmModal({
                title: translate('travel.blockedFeatureModal.title'),
                titleStyles: styles.textHeadlineH1,
                titleContainerStyles: styles.mb2,
                image: illustrations.RocketDude,
                imageStyles: StyleUtils.getBackgroundColorStyle(colors.ice600),
                prompt: translate('travel.blockedFeatureModal.message'),
                promptStyles: styles.mb2,
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }

        if (blockIfTravelUnavailable()) {
            return;
        }

        openTravelDotLink(policyID);
    };

    return (
        <>
            <Section
                title={translate('workspace.moreFeatures.travel.bookOrManageYourTrip.title')}
                subtitle={translate('workspace.moreFeatures.travel.bookOrManageYourTrip.subtitle')}
                titleStyles={[styles.accountSettingsSectionTitle]}
                subtitleMuted
                isCentralPane
            >
                <View style={[styles.mt3, !canWriteTravel && styles.buttonOpacityDisabled]}>
                    <MenuItemSectionRoot
                        onPress={withTravelReadOnlyFallback(handleManageTravel)}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.BOOK_TRAVEL_BUTTON}
                    >
                        <MenuItem.Row>
                            <MenuItem.Icon src={icons.LuggageWithLines} />
                            <MenuItem.Content>
                                <MenuItem.Title>{bookTravelText}</MenuItem.Title>
                            </MenuItem.Content>
                            {canWriteTravel && (
                                <MenuItem.Trailing>
                                    <MenuItem.NewWindowIcon />
                                </MenuItem.Trailing>
                            )}
                        </MenuItem.Row>
                    </MenuItemSectionRoot>
                </View>
                {canReadMoreFeatures && (
                    <ToggleSettingOptionRow
                        title={translate('workspace.moreFeatures.travel.settings.autoAddTripName.title')}
                        subtitle={translate('workspace.moreFeatures.travel.settings.autoAddTripName.subtitle')}
                        shouldPlaceSubtitleBelowSwitch
                        switchAccessibilityLabel={translate('workspace.moreFeatures.travel.settings.autoAddTripName.title')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.AUTO_ADD_TRIP_NAME_SWITCH}
                        isActive={autoAddTripName}
                        onToggle={toggleAutoAddTripName}
                        disabled={!canWriteMoreFeatures}
                        disabledAction={withReadOnlyFallback()}
                        showLockIcon={!canWriteMoreFeatures}
                        pendingAction={policy?.pendingFields?.autoAddTripName}
                        errors={policy?.errorFields?.autoAddTripName ?? undefined}
                        onCloseError={() => clearPolicyErrorField(policyID, 'autoAddTripName')}
                        wrapperStyle={styles.mt3}
                    />
                )}
                {canReadMoreFeatures && (
                    <ToggleSettingOptionRow
                        title={translate('workspace.moreFeatures.travel.settings.codingSync.title')}
                        subtitle={translate('workspace.moreFeatures.travel.settings.codingSync.subtitle')}
                        shouldPlaceSubtitleBelowSwitch
                        switchAccessibilityLabel={translate('workspace.moreFeatures.travel.settings.codingSync.title')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TRAVEL.CODING_SYNC_SWITCH}
                        isActive={isCodingSyncEnabled}
                        onToggle={toggleCodingSync}
                        disabled={!canWriteMoreFeatures}
                        disabledAction={withReadOnlyFallback()}
                        showLockIcon={!canWriteMoreFeatures}
                        pendingAction={policy?.pendingFields?.isCodingSyncEnabled}
                        errors={policy?.errorFields?.isCodingSyncEnabled ?? undefined}
                        onCloseError={() => clearPolicyErrorField(policyID, 'isCodingSyncEnabled')}
                        wrapperStyle={styles.mt3}
                    />
                )}
            </Section>
            {canReadMoreFeatures && <WorkspaceTravelBillingSection policyID={policyID} />}
        </>
    );
}

export default BookOrManageYourTrip;
