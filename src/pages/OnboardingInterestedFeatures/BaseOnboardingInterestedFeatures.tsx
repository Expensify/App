import Button from '@components/Button';
import Checkbox from '@components/Checkbox';
import FixedFooter from '@components/FixedFooter';
import Icon from '@components/Icon';
import OnboardingHeader from '@components/OnboardingHeader';
import {PressableWithoutFeedback} from '@components/Pressable';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useCompleteOnboarding from '@hooks/useCompleteOnboarding';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    setOnboardingAccountingDraft,
    setOnboardingAccountingEnabled,
    setOnboardingAdminsChatReportID,
    setOnboardingInterestedFeaturesMap,
    setOnboardingPolicyID,
    setOnboardingUserReportedIntegration,
} from '@libs/actions/Welcome';
import {ONBOARDING_FEATURES} from '@libs/actions/Welcome/OnboardingFeatures';
import type {OnboardingFeatureID, OnboardingFeatureMapItem} from '@libs/actions/Welcome/OnboardingFeatures';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy, isPolicyAdmin} from '@libs/PolicyUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {BaseOnboardingInterestedFeaturesProps, Feature, FeatureDetails, SectionObject} from './types';

function BaseOnboardingInterestedFeatures({shouldUseNativeStyles}: BaseOnboardingInterestedFeaturesProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['FolderOpen', 'Accounting', 'CompanyCard', 'Workflows', 'Rules', 'Car', 'Tag', 'PerDiem', 'HandCard', 'Luggage', 'Clock', 'Members']);

    // We need to use isSmallScreenWidth, see navigateAfterOnboarding function comment
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {onboardingIsMediumOrLargerScreenWidth, isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const [onboardingPolicyID] = useOnyx(ONYXKEYS.ONBOARDING_POLICY_ID);
    const [onboardingInterestedFeaturesMap] = useOnyx(ONYXKEYS.ONBOARDING_INTERESTED_FEATURES_MAP);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [session] = useOnyx(ONYXKEYS.SESSION);

    const groupPolicy = Object.values(allPolicies ?? {}).find((policy) => isGroupPolicy(policy) && isPolicyAdmin(policy, session?.email));
    const {isOffline} = useNetwork();
    const {completeOnboardingFlow, isLoading} = useCompleteOnboarding();

    const featureDetails: Record<OnboardingFeatureID, FeatureDetails> = {
        [CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED]: {
            title: translate('workspace.moreFeatures.categories.title'),
            subtitle: translate('workspace.moreFeatures.categories.subtitle'),
            icon: illustrations.FolderOpen,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.CATEGORIES,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.CATEGORIES,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED]: {
            title: translate('workspace.moreFeatures.connections.title'),
            subtitle: translate('workspace.moreFeatures.connections.subtitle'),
            icon: illustrations.Accounting,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.CONNECTIONS,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.CONNECTIONS,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED]: {
            title: translate('workspace.moreFeatures.companyCards.title'),
            subtitle: translate('workspace.moreFeatures.companyCards.subtitle'),
            icon: illustrations.CompanyCard,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.COMPANY_CARDS,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.COMPANY_CARDS,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED]: {
            title: translate('workspace.moreFeatures.workflows.title'),
            subtitle: translate('workspace.moreFeatures.workflows.subtitle'),
            icon: illustrations.Workflows,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.WORKFLOWS,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.WORKFLOWS,
        },
        [CONST.POLICY.MORE_FEATURES.IS_TRAVEL_ENABLED]: {
            title: translate('workspace.moreFeatures.travel.title'),
            subtitle: translate('workspace.moreFeatures.travel.subtitle'),
            icon: illustrations.Luggage,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.TRAVEL,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.TRAVEL,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED]: {
            title: translate('workspace.moreFeatures.rules.title'),
            subtitle: translate('workspace.moreFeatures.rules.subtitle'),
            icon: illustrations.Rules,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.RULES,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.RULES,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED]: {
            title: translate('workspace.moreFeatures.distanceRates.title'),
            subtitle: translate('workspace.moreFeatures.distanceRates.subtitle'),
            icon: illustrations.Car,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.DISTANCE_RATES,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.DISTANCE_RATES,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_EXPENSIFY_CARDS_ENABLED]: {
            title: translate('workspace.moreFeatures.expensifyCard.title'),
            subtitle: translate('workspace.moreFeatures.expensifyCard.subtitle'),
            icon: illustrations.HandCard,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.EXPENSIFY_CARDS,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.EXPENSIFY_CARDS,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_TAGS_ENABLED]: {
            title: translate('workspace.moreFeatures.tags.title'),
            subtitle: translate('workspace.moreFeatures.tags.subtitle'),
            icon: illustrations.Tag,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.TAGS,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.TAGS,
        },
        [CONST.POLICY.MORE_FEATURES.ARE_PER_DIEM_RATES_ENABLED]: {
            title: translate('workspace.moreFeatures.perDiem.title'),
            subtitle: translate('workspace.moreFeatures.perDiem.subtitle'),
            icon: illustrations.PerDiem,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.PER_DIEM_RATES,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.PER_DIEM_RATES,
        },
        [CONST.POLICY.MORE_FEATURES.IS_TIME_TRACKING_ENABLED]: {
            title: translate('workspace.moreFeatures.timeTracking.title'),
            subtitle: translate('workspace.moreFeatures.timeTracking.subtitle'),
            icon: illustrations.Clock,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.TIME_TRACKING,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.TIME_TRACKING,
        },
        [CONST.POLICY.MORE_FEATURES.IS_HR_ENABLED]: {
            title: translate('workspace.common.hr'),
            subtitle: translate('workspace.moreFeatures.hr.subtitle'),
            icon: illustrations.Members,
            sentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_ITEM.HR,
            checkboxSentryLabel: CONST.SENTRY_LABEL.ONBOARDING.INTERESTED_FEATURES_CHECKBOX.HR,
        },
    };

    const features: Feature[] = ONBOARDING_FEATURES.map((feature) => ({...feature, ...featureDetails[feature.id]}));

    const defaultSelectedFeatures = features.filter((feature) => !!feature.enabledByDefault).map((feature) => feature.id);
    const persistedSelectedFeatures = onboardingInterestedFeaturesMap?.filter((feature) => feature.enabled).map((feature) => feature.id);
    const [selectedFeatureIDs, setSelectedFeatureIDs] = useState<Set<string>>();

    const selectedFeatures = selectedFeatureIDs ?? new Set(persistedSelectedFeatures ?? defaultSelectedFeatures);
    const isAccountingEnabled = selectedFeatures.has(CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED);

    // Set onboardingPolicyID and onboardingAdminsChatReportID if a workspace is created by the backend for OD signup
    useEffect(() => {
        if (!groupPolicy || onboardingPolicyID) {
            return;
        }
        setOnboardingAdminsChatReportID(groupPolicy.chatReportIDAdmins?.toString());
        setOnboardingPolicyID(groupPolicy.id);
    }, [groupPolicy, onboardingPolicyID]);

    const submitInterestedFeatures = async (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        const featuresMap: OnboardingFeatureMapItem[] = features.map((feature) => ({
            id: feature.id,
            enabled: selectedFeatures.has(feature.id),
            enabledByDefault: feature.enabledByDefault,
            requiresUpdate: feature.requiresUpdate,
        }));

        setOnboardingAccountingEnabled(isAccountingEnabled);
        setOnboardingInterestedFeaturesMap(featuresMap);

        if (isAccountingEnabled) {
            Navigation.navigate(ROUTES.ONBOARDING_ACCOUNTING.getRoute());
            return;
        }

        const finishOnboarding = async () => {
            setOnboardingUserReportedIntegration(null);
            setOnboardingAccountingDraft(null);
            await completeOnboardingFlow({featuresMap});
        };
        await (startWithLoading ? startWithLoading(finishOnboarding) : finishOnboarding());
    };

    // Create items for enabled features, title-only per the mocks
    const enabledFeatures: Feature[] = features
        .filter((feature) => !!feature.enabledByDefault || feature.id === CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED)
        .map((feature) => ({
            ...feature,
            subtitle: undefined,
        }));

    // Create items for features they may be interested in
    const mayBeInterestedFeatures: Feature[] = features
        .filter((feature) => !feature.enabledByDefault && feature.id !== CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED)
        .map((feature) => ({
            ...feature,
        }));

    // Define sections
    const sections: SectionObject[] = [
        {
            titleTranslationKey: 'onboarding.interestedFeatures.featuresAlreadyEnabled',
            items: enabledFeatures,
        },
        {
            titleTranslationKey: 'onboarding.interestedFeatures.featureYouMayBeInterestedIn',
            items: mayBeInterestedFeatures,
        },
    ];

    const handleFeatureSelect = (featureId: string) => {
        setSelectedFeatureIDs((prev) => {
            const newSet = new Set(prev ?? persistedSelectedFeatures ?? defaultSelectedFeatures);
            if (newSet.has(featureId)) {
                newSet.delete(featureId);
            } else {
                newSet.add(featureId);
            }
            return newSet;
        });
    };

    const renderItem = (item: Feature) => {
        const isSelected = selectedFeatures.has(item.id);
        return (
            <PressableWithoutFeedback
                key={item.id}
                onPress={() => {
                    handleFeatureSelect(item.id);
                }}
                accessibilityLabel={item.title}
                accessible={false}
                // Keep the selected fill on hover.
                hoverStyle={isSelected ? undefined : styles.hoveredComponentBG}
                style={[
                    styles.onboardingTile,
                    isSmallScreenWidth && !isInLandscapeMode ? styles.onboardingTileNarrow : styles.onboardingInterestedFeaturesItemWide,
                    isSelected && styles.onboardingTileSelected,
                ]}
                sentryLabel={item.sentryLabel}
            >
                <Checkbox
                    sentryLabel={item.checkboxSentryLabel}
                    accessibilityLabel={item.title}
                    isChecked={isSelected}
                    onPress={() => {
                        handleFeatureSelect(item.id);
                    }}
                    wrapperStyle={styles.onboardingTileSelectionButton}
                />
                <Icon
                    src={item.icon}
                    width={variables.iconSizeExtraLarge}
                    height={variables.iconSizeExtraLarge}
                />
                <Text style={[styles.textStrong, styles.textAlignCenter, styles.mt2]}>{item.title}</Text>
                {!!item.subtitle && <Text style={[styles.textLabelSupporting, styles.textAlignCenter, styles.mt1]}>{item.subtitle}</Text>}
            </PressableWithoutFeedback>
        );
    };

    const renderSection = (section: SectionObject) => (
        <Section
            key={section.titleTranslationKey}
            containerStyles={[styles.p0, styles.mh0, styles.bgTransparent, styles.noBorderRadius]}
            childrenStyles={[styles.flexRow, styles.flexWrap, styles.gap3]}
            renderTitle={() => <Text style={[styles.mutedNormalTextLabel, styles.mb3]}>{translate(section.titleTranslationKey)}</Text>}
            subtitleMuted
        >
            {section.items.map(renderItem)}
        </Section>
    );

    return (
        <ScreenWrapper
            testID="BaseOnboardingInterestedFeatures"
            style={[styles.defaultModalContainer, shouldUseNativeStyles && styles.pt8]}
            shouldEnableMaxHeight
        >
            <OnboardingHeader onBackButtonPress={() => Navigation.goBack(ROUTES.ONBOARDING_EMPLOYEES.getRoute())} />
            <View style={[onboardingIsMediumOrLargerScreenWidth && styles.mt5, onboardingIsMediumOrLargerScreenWidth ? styles.mh8 : styles.mh5]}>
                <Text
                    style={[styles.textHeadlineH1, styles.mb5]}
                    accessibilityRole={CONST.ROLE.HEADER}
                >
                    {translate('onboarding.interestedFeatures.title')}
                </Text>
            </View>

            {/* Padding rather than margin, so the scroll view reaches the screen edge and keeps its indicator there, clear of the back button in a foldable iPhone's vertical bar */}
            <ScrollView style={[onboardingIsMediumOrLargerScreenWidth ? styles.ph8 : styles.ph5]}>{sections.map(renderSection)}</ScrollView>

            <FixedFooter style={[styles.pt3, styles.ph5]}>
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={submitInterestedFeatures}
                    isDisabled={isOffline && !isAccountingEnabled}
                    isLoading={isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.ONBOARDING.CONTINUE}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{translate('common.continue')}</Button.Text>
                </Button>
            </FixedFooter>
        </ScreenWrapper>
    );
}

export default BaseOnboardingInterestedFeatures;
