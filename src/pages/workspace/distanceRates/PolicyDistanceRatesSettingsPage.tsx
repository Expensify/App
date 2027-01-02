import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import CustomUnitDefaultCategorySelector from '@components/CustomUnitDefaultCategorySelector';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Switch from '@components/Switch';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {hasEnabledOptions} from '@libs/OptionsListUtils';
import {
    getAutoUpdateGovernmentRateCountry,
    getGovernmentRateCountryPhraseTranslationKey,
    isCommuterExclusionEnabled,
    isCurrencySupportedForAutoUpdate,
    isMapOrGPSRequired,
    isSharedGovernmentRateCurrency,
} from '@libs/PolicyDistanceRatesUtils';
import {getDistanceRateCustomUnit, getUKFuelRateTaxErrors, isControlPolicy} from '@libs/PolicyUtils';
import {getUnitTranslationKey} from '@libs/WorkspaceDisplayUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {
    clearPolicyCommuterExclusionsErrors,
    clearPolicyDistanceRatesErrorFields,
    clearPolicyRequireMapOrGPSErrors,
    clearWorkspaceDistanceAutoUpdateErrors,
    openPolicyDistanceRatesPage,
    setPolicyCommuterExclusionsWeekdaysOnly,
    setPolicyRequireMapOrGPS,
    setWorkspaceDistanceAutoUpdate,
} from '@userActions/Policy/DistanceRate';
import {dismissUKFuelRateTaxError, enableDistanceRequestTax} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {CommuterExclusions, CustomUnit} from '@src/types/onyx/Policy';

import {Str} from 'expensify-common';
import React, {useEffect} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

type PolicyDistanceRatesSettingsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DISTANCE_RATES_SETTINGS>;

type ContentWrapperProps = {
    /** Children to render inside the wrapper */
    children: React.ReactNode;
    /** Whether the page should be blocked while offline, because the custom unit hasn't been loaded yet */
    shouldBlockWhenOffline: boolean;
};

function ContentWrapper({shouldBlockWhenOffline, children}: ContentWrapperProps) {
    const styles = useThemeStyles();

    const content = (
        <ScrollView
            contentContainerStyle={[styles.flexGrow1]}
            keyboardShouldPersistTaps="always"
            addBottomSafeAreaPadding
        >
            {children}
        </ScrollView>
    );

    if (shouldBlockWhenOffline) {
        return <FullPageOfflineBlockingView>{content}</FullPageOfflineBlockingView>;
    }

    return content;
}

type SectionHeaderProps = {
    title: string;
};

function SectionHeader({title}: SectionHeaderProps) {
    const styles = useThemeStyles();

    return (
        <Text
            style={[styles.textLabel, styles.textStrong, styles.mh5, styles.mt3, styles.mb2]}
            role={CONST.ROLE.HEADING}
        >
            {title}
        </Text>
    );
}

function getCommuterExclusionsSummary(commuterExclusions: CommuterExclusions | undefined, defaultUnit: string | undefined, translate: ReturnType<typeof useLocalize>['translate']): string {
    if (commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE) {
        return translate('workspace.distanceRates.commuterExclusions.summaryHomeAndOffice');
    }
    if (commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE && commuterExclusions?.fixedDistance != null) {
        return translate('workspace.distanceRates.commuterExclusions.summaryFixedDistance', {
            distance: commuterExclusions.fixedDistance,
            unit: commuterExclusions.fixedDistanceUnit ?? defaultUnit ?? CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
        });
    }
    return translate('workspace.distanceRates.commuterExclusions.summaryDisabled');
}

function PolicyDistanceRatesSettingsPage({route}: PolicyDistanceRatesSettingsPageProps) {
    const policyID = route.params.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {showConfirmModal} = useConfirmModal();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const isCommuterExclusionsEnabled = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS);
    const isWeekdaysOnly = !!policy?.commuterExclusions?.isWeekdaysOnly;
    const customUnit = getDistanceRateCustomUnit(policy);
    const {canWrite: canWriteDistanceRates, withReadOnlyFallback} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.DISTANCE_RATES);
    const isDistanceTrackTaxEnabled = !!customUnit?.attributes?.taxEnabled;
    const isPolicyTrackTaxEnabled = !!policy?.tax?.trackingEnabled;
    const fuelRateTaxErrors = getUKFuelRateTaxErrors(policy, translate);

    const defaultCategory = customUnit?.defaultCategory;
    const defaultUnit = customUnit?.attributes?.unit;
    const errorFields = customUnit?.errorFields;

    const clearErrorFields = (fieldName: keyof CustomUnit) => {
        if (!customUnit?.customUnitID) {
            return;
        }

        clearPolicyDistanceRatesErrorFields(policyID, customUnit.customUnitID, {...errorFields, [fieldName]: null});
    };

    const isSharedCurrency = isSharedGovernmentRateCurrency(policy?.outputCurrency);
    const autoUpdateCountry = getAutoUpdateGovernmentRateCountry(policy);
    const countryPhraseTranslationKey = getGovernmentRateCountryPhraseTranslationKey(autoUpdateCountry);
    const isAutoUpdateSupported = isCurrencySupportedForAutoUpdate(policy?.outputCurrency) && !!customUnit;
    const shouldShowCountryRow = isAutoUpdateSupported && isSharedCurrency && !!policy?.shouldAutoUpdateGovernmentDistanceRates;

    const navigateToUpgrade = () => {
        Navigation.navigate(
            ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.governmentDistanceRates.alias, ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(policyID)),
        );
    };

    // Loads the government reference rates the toggle copies optimistically, since this page can be opened without the list page
    const fetchDistanceRates = () => {
        openPolicyDistanceRatesPage(policyID);
    };

    useNetwork({onReconnect: fetchDistanceRates});

    useEffect(() => {
        fetchDistanceRates();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const toggleAutoUpdateGovernmentRate = async (isOn: boolean) => {
        if (!policy || !customUnit) {
            return;
        }

        // Only Control can auto-update government rates, so turning it on anywhere else goes to the upgrade flow instead of erroring on the server
        if (isOn && !isControlPolicy(policy)) {
            navigateToUpgrade();
            return;
        }

        // EUR is shared by several supported countries, so the workspace picks its country before anything is written
        if (isOn && isSharedCurrency && !autoUpdateCountry) {
            Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATES_GOVERNMENT_RATE_COUNTRY.getRoute(policyID));
            return;
        }

        const governmentMileageRates = await Onyx.get(ONYXKEYS.GOVERNMENT_MILEAGE_RATES);

        // The stored country tells the optimistic copy which rates to use, since the mileage rate key is shared by every policy.
        // The server ignores the country on disable, so it is only sent when turning on.
        setWorkspaceDistanceAutoUpdate(policy, isOn, governmentMileageRates ?? [], isOn && isSharedCurrency ? autoUpdateCountry : undefined);
    };

    // Commuter exclusions are computed from the mapped route, so they enforce the requirement on their own. The
    // toggle is shown on and locked in that case, and the stored setting is left untouched so the admin's own
    // choice comes back if they stop excluding commutes.
    const isRequirementLockedByCommuterExclusions = isCommuterExclusionEnabled(policy);
    const isRequired = isMapOrGPSRequired(policy);

    const showRequirementLockedModal = () => {
        showConfirmModal({
            title: translate('distance.error.mapOrGpsDistanceRequired.title'),
            prompt: translate('workspace.distanceRates.requireMapOrGPSLockedByCommuterExclusions'),
            confirmText: translate('common.buttonConfirm'),
            shouldShowCancelButton: false,
        });
    };

    const toggleTrackTax = async (isOn: boolean) => {
        if (!policy || !customUnit?.attributes) {
            return;
        }
        const governmentMileageRates = await Onyx.get(ONYXKEYS.GOVERNMENT_MILEAGE_RATES);
        const attributes = {...customUnit?.attributes, taxEnabled: isOn};
        enableDistanceRequestTax(policy, customUnit.name, customUnit.customUnitID, attributes, customUnit.attributes, governmentMileageRates, getReviewWorkspaceSettingsTaskCompletion());
    };

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_DISTANCE_RATES_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.DISTANCE_RATES}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="PolicyDistanceRatesSettingsPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.common.settings')} />
                <ContentWrapper shouldBlockWhenOffline={!customUnit}>
                    <SectionHeader title={translate('common.general')} />
                    {!!defaultUnit && (
                        <OfflineWithFeedback
                            errors={getLatestErrorField(customUnit ?? {}, 'attributes')}
                            pendingAction={customUnit?.pendingFields?.attributes}
                            errorRowStyles={styles.mh5}
                            onClose={() => clearErrorFields('attributes')}
                        >
                            <View style={styles.mt3}>
                                <MenuItemField
                                    name={translate('workspace.distanceRates.unit')}
                                    value={defaultUnit ? Str.recapitalize(translate(getUnitTranslationKey(defaultUnit))) : ''}
                                    onPress={canWriteDistanceRates ? () => Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATES_UNIT.getRoute(policyID)) : undefined}
                                    linkRoute={ROUTES.WORKSPACE_DISTANCE_RATES_UNIT.getRoute(policyID)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.UNIT_SELECTOR}
                                />
                            </View>
                        </OfflineWithFeedback>
                    )}
                    {!!policy?.areCategoriesEnabled && hasEnabledOptions(policyCategories ?? {}) && !!customUnit?.customUnitID && (
                        <OfflineWithFeedback
                            errors={getLatestErrorField(customUnit ?? {}, 'defaultCategory')}
                            pendingAction={customUnit?.pendingFields?.defaultCategory}
                            errorRowStyles={styles.mh5}
                            onClose={() => clearErrorFields('defaultCategory')}
                        >
                            <CustomUnitDefaultCategorySelector
                                label={translate('workspace.common.defaultCategory')}
                                defaultValue={defaultCategory}
                                wrapperStyle={[styles.ph5, styles.mt3]}
                                customUnitID={customUnit.customUnitID}
                                interactive={canWriteDistanceRates}
                            />
                        </OfflineWithFeedback>
                    )}
                    {isAutoUpdateSupported && (
                        <OfflineWithFeedback
                            errors={getLatestErrorField(policy ?? {}, 'shouldAutoUpdateGovernmentDistanceRates')}
                            errorRowStyles={[styles.mh5, styles.gap3]}
                            pendingAction={policy?.pendingFields?.shouldAutoUpdateGovernmentDistanceRates}
                            onClose={() => clearWorkspaceDistanceAutoUpdateErrors(policyID)}
                        >
                            <View style={[styles.mt2, styles.mh5, shouldShowCountryRow ? styles.mb2 : styles.mb5]}>
                                <View style={[styles.flexRow, styles.mb2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                    <Text
                                        style={[styles.textNormal, styles.flexShrink1, styles.mr2]}
                                        accessible={false}
                                        aria-hidden
                                    >
                                        {translate('workspace.distanceRates.autoUpdateGovernmentRate')}
                                    </Text>
                                    <Switch
                                        isOn={!!policy?.shouldAutoUpdateGovernmentDistanceRates}
                                        accessibilityLabel={translate('workspace.distanceRates.autoUpdateGovernmentRate')}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.AUTO_UPDATE_GOVERNMENT_RATE_SWITCH}
                                        onToggle={toggleAutoUpdateGovernmentRate}
                                        disabled={!canWriteDistanceRates}
                                        disabledAction={withReadOnlyFallback()}
                                        showLockIcon={!canWriteDistanceRates}
                                    />
                                </View>
                                <Text style={[styles.textLabel, styles.colorMuted]}>
                                    {translate(
                                        'workspace.distanceRates.autoUpdateGovernmentRateDescription',
                                        translate(countryPhraseTranslationKey ?? 'workspace.distanceRates.governmentRateCountryGeneric'),
                                    )}
                                </Text>
                            </View>
                        </OfflineWithFeedback>
                    )}
                    {shouldShowCountryRow && (
                        <OfflineWithFeedback
                            pendingAction={policy?.pendingFields?.autoUpdateGovernmentRateCountry}
                            errorRowStyles={[styles.mh5, styles.gap3]}
                            onClose={() => clearWorkspaceDistanceAutoUpdateErrors(policyID)}
                        >
                            <MenuItemField
                                name={translate('common.country')}
                                value={autoUpdateCountry ? translate(`allCountries.${autoUpdateCountry}`) : ''}
                                onPress={canWriteDistanceRates ? () => Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATES_GOVERNMENT_RATE_COUNTRY.getRoute(policyID)) : undefined}
                                linkRoute={ROUTES.WORKSPACE_DISTANCE_RATES_GOVERNMENT_RATE_COUNTRY.getRoute(policyID)}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.COUNTRY_SELECTOR}
                            />
                        </OfflineWithFeedback>
                    )}
                    <ToggleSettingOptionRow
                        title={translate('distance.error.mapOrGpsDistanceRequired.title')}
                        subtitle={translate('workspace.distanceRates.requireMapOrGPSDescription')}
                        switchAccessibilityLabel={translate('distance.error.mapOrGpsDistanceRequired.title')}
                        switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.REQUIRE_MAP_OR_GPS_SWITCH}
                        shouldPlaceSubtitleBelowSwitch
                        shouldUseCompactSubtitleSpacing
                        wrapperStyle={[styles.mt2, styles.mh5]}
                        isActive={isRequired}
                        onToggle={(isOn) => setPolicyRequireMapOrGPS(policyID, isOn, policy?.requireMapOrGPS)}
                        disabled={!canWriteDistanceRates || isRequirementLockedByCommuterExclusions}
                        disabledAction={withReadOnlyFallback(isRequirementLockedByCommuterExclusions ? showRequirementLockedModal : undefined)}
                        showLockIcon={!canWriteDistanceRates || isRequirementLockedByCommuterExclusions}
                        pendingAction={policy?.pendingFields?.requireMapOrGPS}
                        errors={getLatestErrorField(policy ?? {}, 'requireMapOrGPS')}
                        onCloseError={() => clearPolicyRequireMapOrGPSErrors(policyID)}
                    />
                    {isCommuterExclusionsEnabled && <View style={[styles.sectionDividerLine, styles.mh5, styles.mv3]} />}
                    {isCommuterExclusionsEnabled && <SectionHeader title={translate('workspace.distanceRates.commuterExclusionSection')} />}
                    {isCommuterExclusionsEnabled && (
                        <OfflineWithFeedback
                            errors={getLatestErrorField(policy ?? {}, 'commuterExclusions')}
                            pendingAction={policy?.pendingFields?.commuterExclusions}
                            errorRowStyles={styles.mh5}
                            onClose={() => clearPolicyCommuterExclusionsErrors(policyID)}
                        >
                            <View style={styles.mt3}>
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.SETTINGS_COMMUTER_EXCLUSIONS}
                                    name={translate('workspace.distanceRates.commuterExclusions.title')}
                                    value={getCommuterExclusionsSummary(policy?.commuterExclusions, defaultUnit, translate)}
                                    onPress={() => Navigation.navigate(ROUTES.WORKSPACE_DISTANCE_RATES_COMMUTER_EXCLUSIONS.getRoute(policyID))}
                                    linkRoute={ROUTES.WORKSPACE_DISTANCE_RATES_COMMUTER_EXCLUSIONS.getRoute(policyID)}
                                />
                            </View>
                            {policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE && (
                                <ToggleSettingOptionRow
                                    title={translate('workspace.distanceRates.commuterExclusions.weekdaysOnly.title')}
                                    subtitle={translate('workspace.distanceRates.commuterExclusions.weekdaysOnly.subtitle')}
                                    switchAccessibilityLabel={translate('workspace.distanceRates.commuterExclusions.weekdaysOnly.title')}
                                    switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.COMMUTER_EXCLUSIONS_WEEKDAYS_ONLY_SWITCH}
                                    shouldPlaceSubtitleBelowSwitch
                                    shouldUseCompactSubtitleSpacing
                                    wrapperStyle={[styles.mt2, styles.mh5]}
                                    isActive={isWeekdaysOnly}
                                    onToggle={(isOn) => setPolicyCommuterExclusionsWeekdaysOnly(policyID, isOn, policy?.commuterExclusions?.isWeekdaysOnly)}
                                    disabled={!canWriteDistanceRates}
                                    disabledAction={withReadOnlyFallback()}
                                    showLockIcon={!canWriteDistanceRates}
                                />
                            )}
                        </OfflineWithFeedback>
                    )}
                    <View style={[styles.sectionDividerLine, styles.mh5, styles.mv3]} />
                    <SectionHeader title={translate('workspace.distanceRates.taxReclamationSection')} />
                    <OfflineWithFeedback
                        errors={getLatestErrorField(customUnit ?? {}, 'taxEnabled')}
                        errorRowStyles={styles.mh5}
                        pendingAction={customUnit?.pendingFields?.taxEnabled}
                    >
                        <View style={[styles.mt2, styles.mh5]}>
                            <View style={[styles.flexRow, styles.mb2, styles.alignItemsCenter, styles.justifyContentBetween]}>
                                <Text
                                    style={[styles.textNormal, styles.colorMuted]}
                                    accessible={false}
                                    aria-hidden
                                >
                                    {translate('workspace.distanceRates.trackTax')}
                                </Text>
                                <Switch
                                    isOn={isDistanceTrackTaxEnabled && isPolicyTrackTaxEnabled}
                                    accessibilityLabel={translate('workspace.distanceRates.trackTax')}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DISTANCE_RATES.TRACK_TAX_SWITCH}
                                    onToggle={toggleTrackTax}
                                    disabled={!canWriteDistanceRates || !isPolicyTrackTaxEnabled}
                                    disabledAction={withReadOnlyFallback()}
                                    showLockIcon={!canWriteDistanceRates}
                                />
                            </View>
                        </View>
                        {!isPolicyTrackTaxEnabled && (
                            <View style={[styles.mh5]}>
                                <RenderHTML
                                    html={translate('workspace.distanceRates.taxFeatureNotEnabledMessage')}
                                    onLinkPress={() => {
                                        Navigation.dismissModal();
                                        Navigation.isNavigationReady().then(() => {
                                            Navigation.goBack(ROUTES.WORKSPACE_MORE_FEATURES.getRoute(policyID));
                                        });
                                    }}
                                />
                            </View>
                        )}
                    </OfflineWithFeedback>
                    <OfflineWithFeedback
                        errors={fuelRateTaxErrors}
                        errorRowStyles={styles.mh5}
                        pendingAction={customUnit?.pendingFields?.isUKFuelRateTaxErrorDismissed}
                        onClose={canWriteDistanceRates && customUnit ? () => dismissUKFuelRateTaxError(policyID, customUnit) : undefined}
                    />
                </ContentWrapper>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default PolicyDistanceRatesSettingsPage;
