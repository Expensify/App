import {PressableWithoutFeedback} from '@components/Pressable';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useOnboardingIntent from '@hooks/useOnboardingIntent';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToConciergeChat} from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {isSubmitPolicy} from '@libs/PolicyUtils';
import {getRoom} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {accountGuideDetailsSelector} from '@selectors/Account';
import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import React from 'react';
import {View} from 'react-native';

import GettingStartedRow from './GettingStartedRow';
import useGettingStartedItems from './hooks/useGettingStartedItems';

/** The Getting started list picked by the onboarding intent, with a footer for guided setup help. */
function DefaultGettingStartedSection() {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {cardPaddingHorizontal, cardPaddingBottom} = useLayoutSpacing();
    const styles = useThemeStyles();
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const activePolicy = usePolicy(activePolicyID);
    const [guideDetails] = useOnyx(ONYXKEYS.ACCOUNT, {selector: accountGuideDetailsSelector});
    const onboardingIntent = useOnboardingIntent();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [conciergePersonalDetails] = usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE]);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const hasAccountExecutive = !!guideDetails?.email && guideDetails.email.toLowerCase() !== CONST.EMAIL.CONCIERGE;
    const {shouldShowSection, items} = useGettingStartedItems();

    const openHelpChat = () => {
        // Track users and Submit workspace owners have #admins hidden from the Inbox, so they would never find a reply there.
        const shouldOpenConcierge = (isTrackOnboardingChoice(onboardingIntent) || isSubmitPolicy(activePolicy)) && !hasAccountExecutive;
        if (shouldOpenConcierge) {
            navigateToConciergeChat({
                conciergeReportID,
                introSelected,
                currentUserAccountID,
                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                conciergePersonalDetails,
                delegateAccountID,
            });
            return;
        }

        const policyAdminsReportID = activePolicy?.chatReportIDAdmins?.toString();
        const adminsRoomReportIDFromPolicy = policyAdminsReportID && policyAdminsReportID !== CONST.DEFAULT_NUMBER_ID.toString() ? policyAdminsReportID : undefined;
        const adminsRoomReportID = (activePolicyID ? getRoom(CONST.REPORT.CHAT_TYPE.POLICY_ADMINS, activePolicyID)?.reportID : undefined) ?? adminsRoomReportIDFromPolicy;
        if (!adminsRoomReportID) {
            return;
        }

        if (shouldUseNarrowLayout) {
            Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(adminsRoomReportID, undefined, undefined, ROUTES.HOME));
            return;
        }

        Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: adminsRoomReportID, backTo: ROUTES.HOME}));
    };

    const helpLinkText = translate(hasAccountExecutive ? 'homePage.gettingStartedSection.talkToAccountExecutive' : 'homePage.gettingStartedSection.talkToConcierge');
    const footerHelpText = `${translate('homePage.gettingStartedSection.needHelp')} ${helpLinkText} ${translate('homePage.gettingStartedSection.forGuidedSetup')}`;

    if (!shouldShowSection) {
        return null;
    }

    return (
        <WidgetContainer title={translate('homePage.gettingStartedSection.title')}>
            <View style={[styles.getWidgetRowGroupStyle(shouldUseNarrowLayout), styles.mb2]}>
                {items.map((item) => (
                    <GettingStartedRow
                        key={item.key}
                        item={item}
                    />
                ))}
            </View>
            <View style={[cardPaddingHorizontal, cardPaddingBottom]}>
                <PressableWithoutFeedback
                    onPress={openHelpChat}
                    accessibilityLabel={footerHelpText}
                    role={CONST.ROLE.LINK}
                    sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.GETTING_STARTED_FOOTER_HELP}
                >
                    <Text style={[styles.textLabelSupporting, styles.gettingStartedFooterLink]}>
                        {`${translate('homePage.gettingStartedSection.needHelp')} `}
                        <Text style={[styles.textLabelSupporting, styles.link]}>{helpLinkText}</Text>
                        {` ${translate('homePage.gettingStartedSection.forGuidedSetup')}`}
                    </Text>
                </PressableWithoutFeedback>
            </View>
        </WidgetContainer>
    );
}

export default DefaultGettingStartedSection;
