import ActivityIndicator from '@components/ActivityIndicator';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import ImportOnyxState from '@components/ImportOnyxState';
import LottieAnimations from '@components/LottieAnimations';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import {useSearchQueryActions} from '@components/Search/SearchContext';
import Section from '@components/Section';
import SectionSubtitleHTML from '@components/SectionSubtitleHTML';
import SentryDebugToolMenu from '@components/SentryDebugToolMenu';
import Switch from '@components/Switch';
import TestToolMenu from '@components/TestToolMenu';
import TestToolRow from '@components/TestToolRow';

import useConfirmModal from '@hooks/useConfirmModal';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useEnvironment from '@hooks/useEnvironment';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSectionIllustrationWithMotion from '@hooks/useSectionIllustrationWithMotion';
import useSingleExecution from '@hooks/useSingleExecution';
import useSwitchToClassic from '@hooks/useSwitchToClassic';
import useThemeStyles from '@hooks/useThemeStyles';

import {resetExitSurveyForm} from '@libs/actions/ExitSurvey';
import {closeReactNativeApp} from '@libs/actions/HybridApp';
import {setShouldMaskOnyxState} from '@libs/actions/MaskOnyx';
import {openTroubleshootSettingsPage} from '@libs/actions/User';
import {getErrorMessage} from '@libs/ErrorUtils';
import {maskOnyxState, readOnyxState, saveOnyxStateFile} from '@libs/ExportOnyxState';
import Log from '@libs/Log';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isTryNewDotLoading, shouldHideOldAppRedirect} from '@libs/TryNewDotUtils';

import colors from '@styles/theme/colors';

import {clearOnyxAndResetApp} from '@userActions/App';
import {callIfAuthenticated} from '@userActions/Session';
import {resetAllChecks} from '@userActions/Welcome';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import {isTrackingSelector} from '@src/selectors/GPSDraftDetails';

import {authTokenTypeSelector} from '@selectors/Session';
import {differenceInDays} from 'date-fns';
import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';

function TroubleshootPage() {
    const icons = useMemoizedLazyExpensifyIcons(['Download', 'ExpensifyLogoNew', 'RotateLeft']);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const troubleshootIllustration = useSectionIllustrationWithMotion(LottieAnimations.Desk, 'WorkspaceScene', styles.troubleshootStaticIllustration);
    const {isDevelopment} = useEnvironment();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    useDocumentTitle(translate('initialSettingsPage.aboutPage.troubleshoot'));
    const [isLoading, setIsLoading] = useState(false);
    const [isTrackingGPS = false] = useOnyx(ONYXKEYS.GPS_DRAFT_DETAILS, {selector: isTrackingSelector});
    const [shouldMaskOnyxState = true] = useOnyx(ONYXKEYS.SHOULD_MASK_ONYX_STATE);
    const [tryNewDot] = useOnyx(ONYXKEYS.NVP_TRY_NEW_DOT);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {singleExecution} = useSingleExecution();
    const {showConfirmModal} = useConfirmModal();
    const isLoadingTryNewDot = isTryNewDotLoading(tryNewDot, false, isLoadingApp);
    const shouldOpenSurveyReasonPage = tryNewDot?.classicRedirect?.dismissed === false;
    const {setShouldResetSearchQuery} = useSearchQueryActions();
    const {isOffline} = useNetwork();
    const {switchToClassic, isSwitchingToClassic} = useSwitchToClassic();
    const showResetAndRefreshModal = async () => {
        const result = await showConfirmModal({
            title: translate('common.areYouSure'),
            prompt: translate('initialSettingsPage.troubleshoot.confirmResetDescription'),
            confirmText: translate('initialSettingsPage.troubleshoot.resetAndRefresh'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
        });
        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        setShouldResetSearchQuery(true);
        // The cleared state has no Concierge reportID, so opening Concierge must wait for OpenApp instead of creating a duplicate chat
        resetAllChecks(true);
        clearOnyxAndResetApp();
    };
    const exportOnyxState = async () => {
        try {
            const value = await readOnyxState();
            const dataToShare = maskOnyxState(value, shouldMaskOnyxState);
            await saveOnyxStateFile(JSON.stringify(dataToShare));
        } catch (error) {
            Log.warn('[Troubleshoot] Unable to export Onyx state', {error: getErrorMessage(error)});
            await showConfirmModal({
                title: translate('genericErrorPage.title'),
                prompt: translate('common.genericErrorMessage'),
                confirmText: translate('common.ok'),
                shouldShowCancelButton: false,
            });
        }
    };

    const getSurveyCompletedWithinLastMonth = () => {
        const surveyThresholdInDays = 30;
        const {dismissedReasons} = tryNewDot?.classicRedirect ?? {};
        if (dismissedReasons?.length === 0) {
            return false;
        }

        let timestampToCheck;
        if (dismissedReasons && dismissedReasons.length > 0) {
            const latestReason = dismissedReasons.reduce((latest, current) => {
                const currentDate = current.timestamp;
                const latestDate = latest.timestamp;
                return currentDate > latestDate ? current : latest;
            });
            timestampToCheck = latestReason.timestamp;
        }

        if (!timestampToCheck) {
            return false;
        }

        const daysSinceLastSurvey = differenceInDays(new Date(), timestampToCheck);
        return daysSinceLastSurvey < surveyThresholdInDays;
    };
    const surveyCompletedWithinLastMonth = getSurveyCompletedWithinLastMonth();

    const shouldShowClassicRedirect = !shouldHideOldAppRedirect(tryNewDot, isLoadingTryNewDot, CONFIG.IS_HYBRID_APP, isDevelopment);
    // The survey page is chosen from the NVP, which is missing after a cache reset until OpenApp returns it.
    // If the exit survey was completed recently, Classic opens only after the server saves the switch, which can't happen offline
    const isClassicRedirectDisabled = !CONFIG.IS_HYBRID_APP && (isSwitchingToClassic || isLoadingTryNewDot || (isOffline && surveyCompletedWithinLastMonth));

    const goToClassic = () => {
        if (CONFIG.IS_HYBRID_APP) {
            closeReactNativeApp({shouldSetNVP: true, isTrackingGPS});
            return;
        }

        if (surveyCompletedWithinLastMonth) {
            switchToClassic('');
            return;
        }

        resetExitSurveyForm(() => {
            if (shouldOpenSurveyReasonPage) {
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EXIT_SURVEY_REASON.path));
                return;
            }
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EXIT_SURVEY_CONFIRM.path));
        });
    };

    useEffect(() => {
        openTroubleshootSettingsPage();
    }, []);

    return (
        <ScreenWrapper
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID="TroubleshootPage"
        >
            <HeaderCentralPane
                title={translate('initialSettingsPage.aboutPage.troubleshoot')}
                shouldDisplaySearchRouter
            />
            <View style={styles.flex1}>
                <ScrollView contentContainerStyle={styles.pt3}>
                    <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                        <Section
                            title={translate('initialSettingsPage.aboutPage.troubleshoot')}
                            subtitle={translate('initialSettingsPage.troubleshoot.description')}
                            isCentralPane
                            subtitleMuted
                            illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                            illustrationBackgroundColor={colors.blue700}
                            titleStyles={styles.accountSettingsSectionTitle}
                            renderSubtitle={() => <SectionSubtitleHTML html={translate('initialSettingsPage.troubleshoot.description')} />}
                            {...troubleshootIllustration}
                        >
                            <View style={[styles.flex1, styles.mt5]}>
                                <View>
                                    <TestToolRow title={translate('initialSettingsPage.troubleshoot.maskExportOnyxStateData')}>
                                        <Switch
                                            accessibilityLabel={translate('initialSettingsPage.troubleshoot.maskExportOnyxStateData')}
                                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_TROUBLESHOOT.MASK_EXPORT_ONYX_DATA_SWITCH}
                                            isOn={shouldMaskOnyxState}
                                            onToggle={setShouldMaskOnyxState}
                                        />
                                    </TestToolRow>
                                </View>
                                <ImportOnyxState setIsLoading={setIsLoading} />
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_TROUBLESHOOT.EXPORT_ONYX}
                                    onPress={callIfAuthenticated(singleExecution(exportOnyxState), session)}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Icon src={icons.Download} />
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('initialSettingsPage.troubleshoot.exportOnyxState')}</MenuItem.Title>
                                        </MenuItem.Content>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                                <MenuItemSectionRoot
                                    sentryLabel={CONST.SENTRY_LABEL.SETTINGS_TROUBLESHOOT.CLEAR_CACHE}
                                    onPress={callIfAuthenticated(singleExecution(showResetAndRefreshModal), session)}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Icon src={icons.RotateLeft} />
                                        <MenuItem.Content>
                                            <MenuItem.Title>{translate('initialSettingsPage.troubleshoot.clearCacheAndRestart')}</MenuItem.Title>
                                        </MenuItem.Content>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                                {shouldShowClassicRedirect && (
                                    <MenuItemSectionRoot
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_TROUBLESHOOT.GO_TO_CLASSIC}
                                        onPress={callIfAuthenticated(singleExecution(goToClassic), session)}
                                        isDisabled={isClassicRedirectDisabled}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Icon src={icons.ExpensifyLogoNew} />
                                            <MenuItem.Content>
                                                <MenuItem.Title>{translate('exitSurvey.goToExpensifyClassic')}</MenuItem.Title>
                                            </MenuItem.Content>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                )}
                                <View style={[styles.mt6]}>
                                    <TestToolMenu serverPageRoute={ROUTES.SETTINGS_TROUBLESHOOT_SERVER} />
                                </View>
                                {isDevelopment && (
                                    <View style={[styles.mt6]}>
                                        <SentryDebugToolMenu />
                                    </View>
                                )}
                            </View>
                        </Section>
                    </View>
                </ScrollView>
                {isLoading && (
                    <View style={[StyleSheet.absoluteFill, styles.fullScreenLoading]}>
                        <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                    </View>
                )}
            </View>
        </ScreenWrapper>
    );
}

export default TroubleshootPage;
