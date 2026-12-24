import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import LottieAnimations from '@components/LottieAnimations';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSectionIllustrationWithMotion from '@hooks/useSectionIllustrationWithMotion';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeStyles from '@hooks/useThemeStyles';
import useWaitForNavigation from '@hooks/useWaitForNavigation';

import {isInternalTestBuild} from '@libs/Environment/Environment';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import colors from '@styles/theme/colors';

import {openExternalLink} from '@userActions/Link';
import {navigateToConciergeChat} from '@userActions/Report';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useCallback} from 'react';
import {View} from 'react-native';
import DeviceInfo from 'react-native-device-info';

import pkg from '../../../../package.json';

function getFlavor(): string {
    const bundleId = DeviceInfo.getBundleId();
    if (bundleId.includes('dev')) {
        return ' Develop';
    }
    if (bundleId.includes('adhoc')) {
        return ' Ad-Hoc';
    }
    return '';
}

// Comment for a CI measurement, not meant to be merged.
function AboutPage() {
    const icons = useMemoizedLazyExpensifyIcons(['Link', 'Keyboard', 'Eye', 'MoneyBag', 'Bug']);
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const aboutIllustration = useSectionIllustrationWithMotion(LottieAnimations.Coin, 'TiltedCoinExpensify', styles.aboutStaticIllustration);
    const waitForNavigate = useWaitForNavigation();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    useDocumentTitle(translate('initialSettingsPage.about'));
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {singleExecution} = useSingleExecution();

    const reportABug = () => {
        navigateToConciergeChat({
            conciergeReportID,
            introSelected,
            currentUserAccountID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            conciergePersonalDetails,
            shouldDismissModal: false,
            delegateAccountID,
        });
    };

    const overlayContent = useCallback(
        () => (
            <View style={[styles.pAbsolute, styles.w100, styles.h100, styles.justifyContentEnd, styles.pb3]}>
                <Text
                    selectable
                    style={[styles.textLabel, styles.textVersion, styles.alignSelfCenter]}
                >
                    v{isInternalTestBuild() ? `${pkg.version} PR:${CONST.PULL_REQUEST_NUMBER}${getFlavor()}` : `${pkg.version}${getFlavor()}`}
                </Text>
            </View>
        ),
        // disabling this rule, as we want this to run only on the first render
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [],
    );

    return (
        <ScreenWrapper
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID="AboutPage"
        >
            <HeaderCentralPane
                title={translate('initialSettingsPage.about')}
                shouldDisplaySearchRouter
            />
            <ScrollView contentContainerStyle={styles.pt3}>
                <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                    <Section
                        title={translate('footer.aboutExpensify')}
                        subtitle={translate('initialSettingsPage.aboutPage.description')}
                        isCentralPane
                        subtitleMuted
                        illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                        illustrationBackgroundColor={colors.yellow600}
                        titleStyles={styles.accountSettingsSectionTitle}
                        overlayContent={overlayContent}
                        {...aboutIllustration}
                    >
                        <View style={[styles.flex1, styles.mt5]}>
                            <MenuItemSectionRoot
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_ABOUT.APP_DOWNLOAD_LINKS}
                                onPress={callIfAuthenticated(
                                    singleExecution(waitForNavigate(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.APP_DOWNLOAD_LINKS.path)))),
                                    session,
                                )}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Icon src={icons.Link} />
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('initialSettingsPage.aboutPage.appDownloadLinks')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                            <MenuItemSectionRoot
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_ABOUT.VIEW_KEYBOARD_SHORTCUTS}
                                onPress={callIfAuthenticated(
                                    singleExecution(waitForNavigate(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.KEYBOARD_SHORTCUTS.path)))),
                                    session,
                                )}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Icon src={icons.Keyboard} />
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('initialSettingsPage.aboutPage.viewKeyboardShortcuts')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                            <MenuItemSectionRoot
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_ABOUT.VIEW_THE_CODE}
                                onPress={callIfAuthenticated(
                                    singleExecution(() => openExternalLink(CONST.GITHUB_URL)),
                                    session,
                                )}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Icon src={icons.Eye} />
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('initialSettingsPage.aboutPage.viewTheCode')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.ExternalLink link={CONST.GITHUB_URL} />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                            <MenuItemSectionRoot
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_ABOUT.VIEW_OPEN_JOBS}
                                onPress={callIfAuthenticated(
                                    singleExecution(() => openExternalLink(CONST.UPWORK_URL)),
                                    session,
                                )}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Icon src={icons.MoneyBag} />
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('initialSettingsPage.aboutPage.viewOpenJobs')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.ExternalLink link={CONST.UPWORK_URL} />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                            <MenuItemSectionRoot
                                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_ABOUT.REPORT_A_BUG}
                                onPress={callIfAuthenticated(singleExecution(waitForNavigate(reportABug)), session)}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Icon src={icons.Bug} />
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('initialSettingsPage.aboutPage.reportABug')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                        </View>
                    </Section>
                </View>
                <View style={[styles.renderHTML, styles.ph5, styles.mb5]}>
                    <RenderHTML html={`<muted-text-micro>${translate('initialSettingsPage.readTheTermsAndPrivacy')} ${translate('termsOfUse.license')}</muted-text-micro>`} />
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default AboutPage;
