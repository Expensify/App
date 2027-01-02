import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import PolicyCopyTravelTerms from '@components/PolicyCopyTravelTerms';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useControlOnlyCopyReasons from '@hooks/useControlOnlyCopyReasons';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';

import {copyPolicySettings} from '@libs/actions/Policy/CopyPolicySettings';
import {FEATURE_ROWS, shouldRequireTravelTerms, shouldShowCopyPolicySettingsUpgradeStep} from '@libs/CopyPolicySettingsUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {PolicyCopySettingsNavigatorParamList} from '@libs/Navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import {useNavigation, useRoute} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

function CopyPolicySettingsConfirmPage() {
    const route = useRoute<PlatformStackRouteProp<PolicyCopySettingsNavigatorParamList, typeof SCREENS.POLICY_COPY_SETTINGS.CONFIRM>>();
    const sourcePolicyID = route?.params?.policyID;
    const navigation = useNavigation();

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();

    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [copyPolicySettingsState] = useOnyx(ONYXKEYS.COPY_POLICY_SETTINGS);

    const sourcePolicy = sourcePolicyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicyID}`] : undefined;
    const targetPolicyIDs = copyPolicySettingsState?.targetPolicyIDs ?? [];
    const parts = copyPolicySettingsState?.parts ?? [];

    const targetPolicies = targetPolicyIDs.map((id) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${id}`]).filter((policy): policy is Policy => policy !== undefined);

    const controlOnlyReasons = useControlOnlyCopyReasons(sourcePolicy, parts, targetPolicyIDs);

    const areAllTargetPoliciesResolved = targetPolicyIDs.every((id) => !!policies?.[`${ONYXKEYS.COLLECTION.POLICY}${id}`]);

    // Copying travel from a provisioned source re-provisions each target with its own Spotnana
    // entity, which requires accepting Expensify Travel terms. Capture that consent here.
    const requiresTravelTermsConsent = shouldRequireTravelTerms(sourcePolicy, parts);
    const [hasAcceptedTravelTerms, setHasAcceptedTravelTerms] = useState(false);

    useEffect(() => {
        if (!sourcePolicyID) {
            return;
        }

        if (!parts.length && !targetPolicyIDs.length) {
            Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS.getRoute(sourcePolicyID));
            return;
        }

        if (!parts.length && targetPolicyIDs.length) {
            Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS_SELECT_FEATURES.getRoute(sourcePolicyID));
        }
    }, [parts.length, sourcePolicyID, targetPolicyIDs.length]);

    const translatedParts = parts
        .map((part) => {
            const row = FEATURE_ROWS.find((r) => r.part === part);
            return row ? translate(row.labelKey) : '';
        })
        .filter(Boolean)
        .join(', ');

    const confirmCopy = async (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        if (!sourcePolicy || !sourcePolicyID || !areAllTargetPoliciesResolved) {
            return;
        }
        // Editing the workspace selection from this screen can introduce a Collect (Team) target that
        // requires an upgrade for the already-selected Control-only settings, bypassing the Upgrade step.
        // Re-gate at submit time and route to the Upgrade step instead of copying when one is still required.
        if (shouldShowCopyPolicySettingsUpgradeStep(targetPolicies, parts, sourcePolicy, controlOnlyReasons)) {
            Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS_UPGRADE.getRoute(sourcePolicyID));
            return;
        }
        const copyAndClose = async () => {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- the copy replaces the live workspaces, so it can't start from a search snapshot
            const [allPolicies, allPolicyCategories, allPolicyTags, allRules] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.POLICY,
                ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
                ONYXKEYS.COLLECTION.POLICY_TAGS,
                ONYXKEYS.COLLECTION.RULE,
            ]);
            // The copy replaces the whole target workspace, so with the workspaces from the press it would undo a change that arrived since, or bring back a deleted workspace
            const currentTargetPolicies = targetPolicies.flatMap((policy) => allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] ?? []);
            if (currentTargetPolicies.length > 0) {
                copyPolicySettings(sourcePolicy, currentTargetPolicies, parts, allPolicyCategories, allPolicyTags, allRules, isOffline);
            }
            // On a busy device the user can go back before this runs, and closing the panel would also close the step they went back to
            if (navigation.isFocused()) {
                Navigation.dismissModal();
            }
        };
        await (startWithLoading ? startWithLoading(copyAndClose) : copyAndClose());
    };

    const navigateToSelectFeatures = () => {
        if (!sourcePolicyID) {
            return;
        }
        Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS_SELECT_FEATURES.getRoute(sourcePolicyID));
    };

    const navigateToSelectWorkspaces = () => {
        if (!sourcePolicyID) {
            return;
        }
        Navigation.navigate(ROUTES.POLICY_COPY_SETTINGS.getRoute(sourcePolicyID));
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={sourcePolicyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID={CopyPolicySettingsConfirmPage.displayName}
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.copyPolicySettings.title')}
                    onBackButtonPress={() => Navigation.goBack(sourcePolicyID ? ROUTES.POLICY_COPY_SETTINGS_SELECT_FEATURES.getRoute(sourcePolicyID) : undefined)}
                />
                <ScrollView contentContainerStyle={[styles.flexGrow1]}>
                    <View style={[styles.ph5, styles.pv3]}>
                        <Text style={[styles.textHeadline]}>{translate('workspace.copyPolicySettings.confirmSettings.title')}</Text>
                        <View style={styles.mt1}>
                            <RenderHTML
                                html={`<muted-text>${translate('workspace.copyPolicySettings.confirmSettings.description', {workspaceName: sourcePolicy?.name ?? ''})}</muted-text>`}
                            />
                        </View>
                    </View>
                    <View style={[styles.mt4]}>
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COPY_SETTINGS_CONFIRM_SETTINGS}
                            name={translate('common.settings')}
                            value={translatedParts}
                            numberOfLinesValue={0}
                            onPress={navigateToSelectFeatures}
                        />
                        <MenuItemField
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COPY_SETTINGS_CONFIRM_WORKSPACES}
                            name={translate('common.workspaces')}
                            value={targetPolicies.map((policy) => policy?.name).join(', ')}
                            numberOfLinesValue={0}
                            onPress={navigateToSelectWorkspaces}
                        />
                    </View>
                </ScrollView>
                <FixedFooter
                    style={[styles.mtAuto]}
                    addBottomSafeAreaPadding
                >
                    {requiresTravelTermsConsent && (
                        <PolicyCopyTravelTerms
                            isChecked={hasAcceptedTravelTerms}
                            onToggle={() => setHasAcceptedTravelTerms((prev) => !prev)}
                        />
                    )}
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COPY_SETTINGS_CONFIRM_SUBMIT}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={confirmCopy}
                        isDisabled={parts.length === 0 || targetPolicyIDs.length === 0 || (requiresTravelTermsConsent && !hasAcceptedTravelTerms)}
                    >
                        <Button.Text>{translate('workspace.copyPolicySettings.title')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

CopyPolicySettingsConfirmPage.displayName = 'CopyPolicySettingsConfirmPage';

export default CopyPolicySettingsConfirmPage;
