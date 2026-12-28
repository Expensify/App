import UserAvatar from '@components/Avatar/UserAvatar';
import BookCallButton from '@components/BookCallButton';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsPaidPolicyAdmin from '@hooks/useIsPaidPolicyAdmin';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOpenConciergeAnywhere from '@hooks/useOpenConciergeAnywhere';
import useOpenSupportTicket from '@hooks/useOpenSupportTicket';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExecution from '@hooks/useSingleExecution';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {openHelpPage} from '@libs/actions/Help';
import {openExternalLink} from '@libs/actions/Link';
import {navigateToAndOpenReportWithAccountIDs} from '@libs/actions/Report';

import colors from '@styles/theme/colors';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {guidedSetupAndTourStatusSelector} from '@src/selectors/Onboarding';
import type {PersonalDetails} from '@src/types/onyx';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useEffect} from 'react';
import {View} from 'react-native';

/**
 * Whether the given personal details resolve to Concierge. Concierge is already rendered as its own dedicated
 * button on the Help page, so any guide / account manager / partner manager slot that resolves to Concierge
 * should be hidden to avoid showing Concierge twice.
 */
function isConciergePersonalDetail(details: PersonalDetails | null | undefined): boolean {
    return details?.accountID === CONST.ACCOUNT_ID.CONCIERGE || details?.login?.toLowerCase() === CONST.EMAIL.CONCIERGE;
}

type HelpContactRowProps = WithRequiredSentryLabel & {
    /** The person the row opens a chat with */
    details: PersonalDetails;

    /** Lines under the person's name, such as what they do for the user */
    children?: ReactNode;

    /** Link for booking a call with this person, shown as a button in place of the chevron */
    calendarLink?: string;

    /** Opens a chat with this person */
    onPress: () => void;
};

/** A row for a person who helps the user, such as their guide or account manager */
function HelpContactRow({details, calendarLink, onPress, sentryLabel, children}: HelpContactRowProps) {
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);

    return (
        <MenuItemSectionRoot
            sentryLabel={sentryLabel}
            onPress={onPress}
            // Remove the row's accessibility grouping so native (iOS/Android) screen readers can announce the nested
            // Book a call button as its own element; on web this prop is a no-op and the button is reached via keyboard Tab instead
            shouldBeAccessible={!calendarLink}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <UserAvatar
                        source={details.avatar}
                        accountID={details.accountID}
                        fallbackIcon={icons.FallbackAvatar}
                    />
                </MenuItem.Leading>
                <MenuItem.Content>
                    {!!details.displayName && <MenuItem.Title>{details.displayName}</MenuItem.Title>}
                    {children}
                </MenuItem.Content>
                <MenuItem.Trailing>
                    {calendarLink ? (
                        <BookCallButton
                            calendarLink={calendarLink}
                            isNested
                        />
                    ) : (
                        <MenuItem.Chevron />
                    )}
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItemSectionRoot>
    );
}

function HelpPage() {
    const icons = useMemoizedLazyExpensifyIcons(['ChatBubbles', 'ConciergeAvatar', 'FallbackAvatar']);
    const illustrations = useMemoizedLazyIllustrations(['Chalkboard', 'TopiaryDollarSign']);
    const themeIllustrations = useThemeIllustrations();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const styles = useThemeStyles();
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [personalDetails] = useAllPersonalDetails();
    const isPaidPolicyAdmin = useIsPaidPolicyAdmin();
    const isApprovedAccountant = !!account?.isApprovedAccountant;
    const accountManagerDetails = account?.accountManagerAccountID ? personalDetails?.[account.accountManagerAccountID] : null;
    const partnerManagerDetails = account?.partnerManagerAccountID ? personalDetails?.[account.partnerManagerAccountID] : null;
    const guideDetails = usePersonalDetailByLogin(account?.guideDetails?.email);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {openConciergeAnywhere} = useOpenConciergeAnywhere();
    const {openSupportTicketOrConcierge} = useOpenSupportTicket();
    const {isOffline} = useNetwork();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {singleExecution} = useSingleExecution();

    const openChatWith = (accountID: number) =>
        navigateToAndOpenReportWithAccountIDs(
            [accountID],
            currentUserAccountID,
            introSelected,
            guidedSetupAndTourStatus?.isSelfTourViewed,
            guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
            personalDetails,
            conciergeChat,
        );

    const partnerManagerRow =
        partnerManagerDetails && !isConciergePersonalDetail(partnerManagerDetails) ? (
            <HelpContactRow
                details={partnerManagerDetails}
                calendarLink={account?.partnerManagerCalendarLink}
                onPress={callIfAuthenticated(
                    singleExecution(() => openChatWith(partnerManagerDetails.accountID)),
                    session,
                )}
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_HELP.PARTNER_MANAGER}
            >
                {isApprovedAccountant && <MenuItem.Description>{translate('initialSettingsPage.helpPage.partnerManagerDescription')}</MenuItem.Description>}
            </HelpContactRow>
        ) : null;

    const guideRow =
        guideDetails && !isConciergePersonalDetail(guideDetails) ? (
            <HelpContactRow
                details={guideDetails}
                calendarLink={account?.guideDetails?.calendarLink}
                onPress={callIfAuthenticated(
                    singleExecution(() => openChatWith(guideDetails.accountID)),
                    session,
                )}
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_HELP.GUIDE}
            >
                {isApprovedAccountant && <MenuItem.Description>{translate('initialSettingsPage.helpPage.accountExecutiveDescription')}</MenuItem.Description>}
            </HelpContactRow>
        ) : null;

    const accountManagerRow =
        accountManagerDetails && !isConciergePersonalDetail(accountManagerDetails) ? (
            <HelpContactRow
                details={accountManagerDetails}
                calendarLink={account?.accountManagerCalendarLink}
                onPress={callIfAuthenticated(
                    singleExecution(() => openChatWith(accountManagerDetails.accountID)),
                    session,
                )}
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_HELP.ACCOUNT_MANAGER}
            >
                {isApprovedAccountant && <MenuItem.Description>{translate('initialSettingsPage.helpPage.accountManagerDescription')}</MenuItem.Description>}
            </HelpContactRow>
        ) : null;

    const hasActiveItem = !!partnerManagerRow || !!guideRow || !!accountManagerRow;

    const conciergeRow = (
        <MenuItemSectionRoot
            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_HELP.CONCIERGE_CHAT}
            onPress={callIfAuthenticated(
                singleExecution(() => openConciergeAnywhere()),
                session,
            )}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <UserAvatar
                        source={icons.ConciergeAvatar}
                        accountID={CONST.ACCOUNT_ID.CONCIERGE}
                        fallbackIcon={icons.FallbackAvatar}
                    />
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title>{translate('initialSettingsPage.helpPage.conciergeChat')}</MenuItem.Title>
                    {!hasActiveItem && <MenuItem.Description>{translate('initialSettingsPage.helpPage.conciergeChatDescription')}</MenuItem.Description>}
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItemSectionRoot>
    );

    const moreResourcesRows = (
        <>
            {!hasActiveItem && conciergeRow}
            <MenuItemSectionRoot
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_HELP.SUPPORT_TICKET}
                onPress={callIfAuthenticated(singleExecution(openSupportTicketOrConcierge), session)}
                isDisabled={isOffline}
            >
                <MenuItem.Row>
                    <MenuItem.Icon src={icons.ChatBubbles} />
                    <MenuItem.Content>
                        <MenuItem.Title>{translate('initialSettingsPage.talkToAHuman')}</MenuItem.Title>
                        <MenuItem.Description>{translate('initialSettingsPage.helpPage.talkToAHumanDescription')}</MenuItem.Description>
                    </MenuItem.Content>
                    <MenuItem.Trailing>
                        <MenuItem.Chevron />
                    </MenuItem.Trailing>
                </MenuItem.Row>
            </MenuItemSectionRoot>
            <MenuItemSectionRoot
                sentryLabel={CONST.SENTRY_LABEL.SETTINGS_HELP.HELP_DOCS}
                onPress={callIfAuthenticated(
                    singleExecution(() => openExternalLink(CONST.NEWHELP_URL)),
                    session,
                )}
            >
                <MenuItem.Row>
                    <MenuItem.Leading>
                        {/* Drawn as an avatar so the illustration gets the same round frame and size as the people rows above it */}
                        <UserAvatar
                            source={illustrations.Chalkboard}
                            accountID={CONST.DEFAULT_NUMBER_ID}
                            fallbackIcon={icons.FallbackAvatar}
                        />
                    </MenuItem.Leading>
                    <MenuItem.Content>
                        <MenuItem.Title>{translate('initialSettingsPage.helpPage.helpSite')}</MenuItem.Title>
                        <MenuItem.Description>{translate('initialSettingsPage.helpPage.helpSiteDescription')}</MenuItem.Description>
                    </MenuItem.Content>
                    <MenuItem.Trailing>
                        <MenuItem.ExternalLink link={CONST.NEWHELP_URL} />
                    </MenuItem.Trailing>
                </MenuItem.Row>
            </MenuItemSectionRoot>
        </>
    );

    useEffect(() => {
        openHelpPage();
    }, []);

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldShowOfflineIndicatorInWideScreen
            testID="HelpPage"
        >
            <HeaderCentralPane
                title={translate('common.help')}
                shouldDisplaySearchRouter
            />
            <ScrollView contentContainerStyle={styles.pt3}>
                <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                    <Section
                        title={translate(isApprovedAccountant ? 'initialSettingsPage.helpPage.approvedPartnerTeamTitle' : 'initialSettingsPage.helpPage.title')}
                        subtitle={translate(isApprovedAccountant ? 'initialSettingsPage.helpPage.approvedPartnerTeamDescription' : 'initialSettingsPage.helpPage.description')}
                        titleStyles={styles.accountSettingsSectionTitle}
                        subtitleMuted
                        isCentralPane
                        illustrationContainerStyle={styles.cardSectionIllustrationContainer}
                        illustrationBackgroundColor={colors.ice800}
                        illustration={isApprovedAccountant ? themeIllustrations.ExpensifyApprovedBadge : illustrations.TopiaryDollarSign}
                        illustrationStyle={styles.helpStaticIllustration}
                    >
                        {isApprovedAccountant ? (
                            <>
                                <View style={[styles.flex1, styles.mt8, styles.gap5]}>
                                    {hasActiveItem && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal]}>{translate('initialSettingsPage.helpPage.conciergeChatDescription')}</Text>
                                            {conciergeRow}
                                        </View>
                                    )}
                                    {!!partnerManagerRow && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal, styles.mb2]}>{translate('initialSettingsPage.helpPage.partnerManager')}</Text>
                                            {partnerManagerRow}
                                        </View>
                                    )}
                                    {!!guideRow && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal, styles.mb2]}>{translate('initialSettingsPage.helpPage.accountExecutive')}</Text>
                                            {guideRow}
                                        </View>
                                    )}
                                    {!!accountManagerRow && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal, styles.mb2]}>{translate('initialSettingsPage.helpPage.accountManager')}</Text>
                                            {accountManagerRow}
                                        </View>
                                    )}
                                </View>
                                {hasActiveItem && <Text style={[styles.textLabelSupportingNormal, styles.mt5, styles.mb2]}>{translate('initialSettingsPage.helpPage.moreResources')}</Text>}
                                {moreResourcesRows}
                            </>
                        ) : (
                            <>
                                <View style={[styles.flex1, styles.mt8, styles.gap5]}>
                                    {hasActiveItem && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal]}>{translate('initialSettingsPage.helpPage.conciergeChatDescription')}</Text>
                                            {conciergeRow}
                                        </View>
                                    )}
                                    {!!partnerManagerRow && isPaidPolicyAdmin && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal]}>{translate('initialSettingsPage.helpPage.yourPartnerManager')}</Text>
                                            {partnerManagerRow}
                                        </View>
                                    )}
                                    {!!guideRow && isPaidPolicyAdmin && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal]}>{translate('initialSettingsPage.helpPage.guideDescription')}</Text>
                                            {guideRow}
                                        </View>
                                    )}
                                    {!!accountManagerRow && isPaidPolicyAdmin && (
                                        <View>
                                            <Text style={[styles.textLabelSupportingNormal]}>{translate('initialSettingsPage.helpPage.yourAccountManager')}</Text>
                                            {accountManagerRow}
                                        </View>
                                    )}
                                </View>
                                {hasActiveItem && <Text style={[styles.textLabelSupportingNormal, styles.mt5, styles.mb2]}>{translate('initialSettingsPage.helpPage.moreResources')}</Text>}
                                {moreResourcesRows}
                            </>
                        )}
                    </Section>
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default HelpPage;
