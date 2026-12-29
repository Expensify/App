import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import LottieAnimations from '@components/LottieAnimations';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import PaymentCardDetails from '@components/PaymentCardDetails';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import SectionSubtitleHTML from '@components/SectionSubtitleHTML';

import useConfirmModal from '@hooks/useConfirmModal';
import useDocumentTitle from '@hooks/useDocumentTitle';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSectionIllustrationWithMotion from '@hooks/useSectionIllustrationWithMotion';
import useSingleExecution from '@hooks/useSingleExecution';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWaitForNavigation from '@hooks/useWaitForNavigation';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getCardForSubscriptionBilling} from '@libs/SubscriptionUtils';

import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';
import {openSaveTheWorldPage, updatePersonalKarma} from '@userActions/Subscription';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {useIsFocused} from '@react-navigation/native';
import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import shouldDisablePersonalKarmaToggle from './shouldDisablePersonalKarmaToggle';

function SaveTheWorldPage() {
    const styles = useThemeStyles();
    const saveTheWorldIllustration = useSectionIllustrationWithMotion(LottieAnimations.SaveTheWorld, 'SaveTheWorldScale', styles.saveTheWorldStaticIllustration);
    const {translate} = useLocalize();
    const waitForNavigate = useWaitForNavigation();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    useDocumentTitle(translate('sidebarScreen.saveTheWorld'));
    const theme = useTheme();
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const [personalOffsetsEnabled = false] = useOnyx(ONYXKEYS.NVP_PERSONAL_OFFSETS);
    const [userBillingFundID] = useOnyx(ONYXKEYS.NVP_BILLING_FUND_ID);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const [isPendingUpdatePersonalKarma = false] = useOnyx(ONYXKEYS.IS_PENDING_UPDATE_PERSONAL_KARMA);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {singleExecution} = useSingleExecution();
    const {showConfirmModal} = useConfirmModal();
    const pendingPersonalKarmaEnableRef = useRef(false);
    const personalKarmaTitle = translate('teachersUnitePage.personalKarma.title');
    const personalKarmaDescription = translate('teachersUnitePage.personalKarma.description');
    const personalKarmaStopDonationsPrompt = translate('teachersUnitePage.personalKarma.stopDonationsPrompt');
    let billingCard;
    const userBillingCard = userBillingFundID ? fundList?.[`${userBillingFundID}`] : undefined;
    if (userBillingCard?.accountData) {
        billingCard = userBillingCard;
    } else {
        billingCard = getCardForSubscriptionBilling(fundList);
    }
    useEffect(() => {
        openSaveTheWorldPage();
    }, []);

    const isFocused = useIsFocused();

    useEffect(() => {
        if (!isFocused || !pendingPersonalKarmaEnableRef.current) {
            return;
        }

        pendingPersonalKarmaEnableRef.current = false;

        if (billingCard) {
            updatePersonalKarma(true);
        }
    }, [isFocused, billingCard]);

    const handlePersonalKarmaToggle = () => {
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        if (personalOffsetsEnabled) {
            showConfirmModal({
                title: personalKarmaTitle,
                prompt: personalKarmaStopDonationsPrompt,
                confirmText: translate('common.disable'),
                cancelText: translate('common.cancel'),
                buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            }).then(({action}) => {
                if (action !== ModalActions.CONFIRM) {
                    return;
                }
                updatePersonalKarma(false);
            });
            return;
        }

        if (!billingCard) {
            pendingPersonalKarmaEnableRef.current = true;
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.ADD_PAYMENT_CARD.path));
            return;
        }
        updatePersonalKarma(true);
    };

    return (
        <ScreenWrapper
            testID="SaveTheWorldPage"
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderCentralPane
                title={translate('sidebarScreen.saveTheWorld')}
                shouldDisplaySearchRouter
            />
            <ScrollView contentContainerStyle={styles.pt3}>
                <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                    <Section
                        title={translate('teachersUnitePage.teachersUnite')}
                        subtitle={translate('teachersUnitePage.joinExpensifyOrg')}
                        isCentralPane
                        subtitleMuted
                        illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                        illustrationBackgroundColor={theme.PAGE_THEMES[SCREENS.SAVE_THE_WORLD.ROOT].backgroundColor}
                        titleStyles={styles.accountSettingsSectionTitle}
                        childrenStyles={styles.pt5}
                        {...saveTheWorldIllustration}
                    >
                        <MenuItemSectionRoot
                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_TEACHERS_UNITE.I_KNOW_A_TEACHER}
                            onPress={callIfAuthenticated(singleExecution(waitForNavigate(() => Navigation.navigate(ROUTES.I_KNOW_A_TEACHER))), session)}
                            linkRoute={getLinkRouteIfAuthenticated(ROUTES.I_KNOW_A_TEACHER, session)}
                        >
                            <MenuItem.Row>
                                <MenuItem.Content>
                                    <MenuItem.Title>{translate('teachersUnitePage.iKnowATeacher')}</MenuItem.Title>
                                </MenuItem.Content>
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            </MenuItem.Row>
                        </MenuItemSectionRoot>
                        <MenuItemSectionRoot
                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_TEACHERS_UNITE.I_AM_A_TEACHER}
                            onPress={callIfAuthenticated(singleExecution(waitForNavigate(() => Navigation.navigate(ROUTES.I_AM_A_TEACHER))), session)}
                            linkRoute={getLinkRouteIfAuthenticated(ROUTES.I_AM_A_TEACHER, session)}
                        >
                            <MenuItem.Row>
                                <MenuItem.Content>
                                    <MenuItem.Title>{translate('teachersUnitePage.iAmATeacher')}</MenuItem.Title>
                                </MenuItem.Content>
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            </MenuItem.Row>
                        </MenuItemSectionRoot>
                    </Section>
                    <Section
                        title={personalKarmaTitle}
                        subtitleMuted
                        renderSubtitle={() => (
                            <SectionSubtitleHTML
                                html={`${personalKarmaDescription} <a href="${CONST.PERSONAL_AND_CORPORATE_KARMA_HELP_URL}">${translate('common.learnMore')}</a>.`}
                                subtitleMuted
                            />
                        )}
                        isCentralPane
                        titleStyles={styles.accountSettingsSectionTitle}
                    >
                        <ToggleSettingOptionRow
                            title={personalKarmaTitle}
                            switchAccessibilityLabel={personalKarmaTitle}
                            switchSentryLabel={CONST.SENTRY_LABEL.SETTINGS_TEACHERS_UNITE.PERSONAL_KARMA_SWITCH}
                            onToggle={handlePersonalKarmaToggle}
                            isActive={personalOffsetsEnabled}
                            pendingAction={isPendingUpdatePersonalKarma ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : undefined}
                            disabled={isPendingUpdatePersonalKarma || shouldDisablePersonalKarmaToggle()}
                            subtitle={shouldDisablePersonalKarmaToggle() ? translate('teachersUnitePage.personalKarma.managePreferencesFromWeb') : undefined}
                            wrapperStyle={styles.mt8}
                        />
                        {personalOffsetsEnabled && (
                            <PaymentCardDetails
                                card={billingCard}
                                wrapperStyle={styles.mt8}
                            />
                        )}
                    </Section>
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default SaveTheWorldPage;
