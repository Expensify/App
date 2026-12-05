import ActivityIndicator from '@components/ActivityIndicator';
import AutoUpdateTime from '@components/AutoUpdateTime';
import UserAvatar from '@components/Avatar/UserAvatar';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import MenuItem from '@components/MenuItem';
import MenuItemAction from '@components/MenuItem/presets/MenuItemAction';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemFieldHTML from '@components/MenuItem/presets/MenuItemFieldHTML';
import MenuItemNavigation from '@components/MenuItem/presets/MenuItemNavigation';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithoutFocus from '@components/Pressable/PressableWithoutFocus';
import type {PromotedAction} from '@components/PromotedActionsBar';
import PromotedActionsBar, {PromotedActions} from '@components/PromotedActionsBar';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useIsSupportalSession from '@hooks/useIsSupportalSession';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import useSelfDMReportID from '@hooks/useSelfDMReportID';
import useSwitchToDelegator from '@hooks/useSwitchToDelegator';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import Parser from '@libs/Parser';
import Permissions from '@libs/Permissions';
import {getPhoneNumber, temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {getChatHistoryTranslationKey, navigateToChatHistory, shouldShowLocalTime as shouldShowLocalTimeUtil} from '@libs/ProfileUtils';
import {
    getChatByParticipants,
    getReportNotificationPreference,
    isConciergeChatReport,
    isHiddenForCurrentUser as isReportHiddenForCurrentUser,
    navigateToPrivateNotes,
} from '@libs/ReportUtils';
import {generateAccountID} from '@libs/UserUtils';
import {isValidAccountRoute} from '@libs/ValidationUtils';

import type {ProfileNavigatorParamList} from '@navigation/types';

import {openAgentsPage} from '@userActions/Agent';
import {openExternalLink} from '@userActions/Link';
import {openPublicProfilePage} from '@userActions/PersonalDetails';
import {hasErrorInPrivateNotes} from '@userActions/Report';
import {callIfAuthenticated, isAnonymousUser as isAnonymousUserSession} from '@userActions/Session';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {PersonalDetails, Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import mapOnyxCollectionItems from '@src/utils/mapOnyxCollectionItems';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React, {useEffect} from 'react';
import {StyleSheet, View} from 'react-native';

type ProfilePageProps = PlatformStackScreenProps<ProfileNavigatorParamList, typeof SCREENS.DYNAMIC_PROFILE>;

/**
 * This function narrows down the data from Onyx to just the properties that we want to trigger a re-render of the component. This helps minimize re-rendering
 * and makes the entire component more performant because it's not re-rendering when a bunch of properties change which aren't ever used in the UI.
 */
const chatReportSelector = (report: OnyxEntry<Report>): OnyxEntry<Report> =>
    report && {
        reportID: report.reportID,
        participants: report.participants,
        parentReportID: report.parentReportID,
        parentReportActionID: report.parentReportActionID,
        type: report.type,
        chatType: report.chatType,
    };

const reportsSelector = (reports: OnyxCollection<Report>) => mapOnyxCollectionItems(reports, chatReportSelector);

function ProfilePage({route}: ProfilePageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: reportsSelector});
    const [personalDetails] = useAllPersonalDetails();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [isDebugModeEnabled = false] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const switchToDelegator = useSwitchToDelegator();
    const guideCalendarLink = account?.guideDetails?.calendarLink ?? '';
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Bug', 'History', 'Pencil', 'Phone', 'UserPlus']);
    const accountID = Number(route.params?.accountID ?? CONST.DEFAULT_NUMBER_ID);
    const [agentPrompt] = useOnyx(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`);
    const [personalDetailLoadingState] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_PERSONAL_DETAILS_LOADING_STATE}${accountID}`);
    const isCurrentUser = currentUserAccountID === accountID;
    const selfDMReportID = useSelfDMReportID();
    const reportID = isCurrentUser ? selfDMReportID : getChatByParticipants(currentUserAccountID ? [accountID, currentUserAccountID] : [], reports)?.reportID;
    const reportKey = isAnonymousUserSession(session) || !reportID ? (`${ONYXKEYS.COLLECTION.REPORT}0` as const) : (`${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const);

    const [report] = useOnyx(reportKey);
    const [hasReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: Boolean});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const isSupportalSession = useIsSupportalSession();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.PROFILE.path);

    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();

    const isValidAccountID = isValidAccountRoute(accountID);
    const loginParams = route.params?.login?.toLowerCase();
    const personalDetailsByLogin = usePersonalDetailsByLogins([loginParams]);

    let details: OnyxEntry<PersonalDetails>;
    // Check if we have the personal details already in Onyx
    if (personalDetails?.[accountID]) {
        details = personalDetails?.[accountID] ?? undefined;
    } else if (!loginParams) {
        // Check if we have the login param
        details = isValidAccountID ? undefined : {accountID: 0};
    } else {
        // Look up the personal details by login
        const foundDetails = Object.values(personalDetails ?? {}).find((personalDetail) => personalDetail?.login === loginParams?.toLowerCase());
        if (foundDetails) {
            details = foundDetails;
        } else {
            // If we don't have the personal details in Onyx, we can create an optimistic account
            const optimisticAccountID = generateAccountID(loginParams);
            details = {accountID: optimisticAccountID, login: loginParams, displayName: loginParams};
        }
    }

    const displayName = temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: details,
        shouldAddCurrentUserPostfix: isCurrentUser,
        youAfterTranslation: translate('common.you').toLowerCase(),
        translate,
        formatPhoneNumber,
    });

    const fallbackIcon = details?.fallbackIcon ?? '';
    const login = details?.login ?? '';
    const timezone = details?.timezone;
    const reportRecipient = personalDetails?.[accountID];
    const isParticipantValidated = reportRecipient?.validated ?? false;

    // If we have a reportID param this means that we
    // arrived here via the ParticipantsPage and should be allowed to navigate back to it
    const isCustomAgent = !!details?.isCustomAgent;
    const shouldShowLocalTime = shouldShowLocalTimeUtil({accountID, timezone, isCustomAgent, isValidated: isParticipantValidated});
    let pronouns = details?.pronouns ?? '';
    if (pronouns?.startsWith(CONST.PRONOUNS.PREFIX)) {
        const pronounsTranslationPath = `pronouns.${pronouns.replace(CONST.PRONOUNS.PREFIX, '')}`;
        // A saved key with no translation shows its path, like translate() does for a missing phrase in production
        pronouns = IntlStore.hasTranslation(pronounsTranslationPath) ? translate(pronounsTranslationPath) : pronounsTranslationPath;
    }

    const isSMSLogin = Str.isSMSLogin(login);
    const phoneNumber = getPhoneNumber(details);
    const formattedLogin = isSMSLogin ? formatPhoneNumber(phoneNumber ?? '') : login;

    const hasAvatar = !!details?.avatar;
    const isLoading = !!personalDetailLoadingState?.isLoading || isEmptyObject(details);
    const shouldShowBlockingView = (!isValidAccountID && !isLoading) || CONST.RESTRICTED_ACCOUNT_IDS.includes(accountID);

    const statusEmojiCode = details?.status?.emojiCode ?? '';
    const statusText = details?.status?.text ?? '';
    const hasStatus = !!statusEmojiCode;
    const statusContent = `${statusEmojiCode}  ${statusText}`;

    const isOwnedAgent = !isCurrentUser && isCustomAgent && !!agentPrompt;

    const notificationPreferenceValue = getReportNotificationPreference(report);

    const shouldShowNotificationPreference = !isEmptyObject(report) && !isCurrentUser && !isReportHiddenForCurrentUser(notificationPreferenceValue);
    const notificationPreference = shouldShowNotificationPreference
        ? translate(`notificationPreferencesPage.notificationPreferences.${notificationPreferenceValue}` as TranslationPaths)
        : '';
    const isConcierge = isConciergeChatReport(report, conciergeReportID);

    // eslint-disable-next-line rulesdir/prefer-early-return
    useEffect(() => {
        // Concierge's profile page information is already available in CONST.ts
        if (isValidAccountRoute(accountID) && !loginParams && !isConcierge) {
            openPublicProfilePage(accountID);
        }
    }, [accountID, loginParams, isConcierge]);

    useEffect(() => {
        if (isCurrentUser || !isCustomAgent) {
            return;
        }
        openAgentsPage();
    }, [isCurrentUser, isCustomAgent]);

    const promotedActions: PromotedAction[] = [];
    if (report) {
        promotedActions.push(PromotedActions.pin(report, session));
    }

    // If it's a self DM, we only want to show the Message button if the self DM report exists because we don't want to optimistically create a report for self DM
    if ((!isCurrentUser || report) && !isAnonymousUserSession(session)) {
        promotedActions.push(
            PromotedActions.message({
                reportID: report?.reportID,
                personalDetails,
                accountID,
                login: loginParams,
                personalDetailsByLogin,
                currentUserAccountID,
                introSelected,
                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                hasReportActions,
                conciergeChat,
                isSupportalSession,
            }),
        );
    }

    return (
        <ScreenWrapper testID="ProfilePage">
            <FullPageNotFoundView shouldShow={shouldShowBlockingView}>
                <HeaderWithBackButton
                    title={translate('common.profile')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <View style={[styles.containerWithSpaceBetween, styles.pointerEventsBoxNone]}>
                    <ScrollView>
                        <View style={styles.avatarSectionWrapper}>
                            <PressableWithoutFocus
                                style={[styles.noOutline, styles.mb4]}
                                onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE_AVATAR.getRoute(accountID)))}
                                accessibilityLabel={translate('common.profile')}
                                accessibilityRole={CONST.ROLE.BUTTON}
                                disabled={!hasAvatar}
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.AVATAR}
                            >
                                <OfflineWithFeedback pendingAction={details?.pendingFields?.avatar}>
                                    <UserAvatar
                                        source={details?.avatar}
                                        accountID={accountID}
                                        size={CONST.AVATAR_SIZE.XXXX_LARGE}
                                        fallbackIcon={fallbackIcon}
                                    />
                                </OfflineWithFeedback>
                            </PressableWithoutFocus>
                            {!!displayName && (
                                <Text
                                    style={[styles.textHeadline, styles.pre, styles.mb3, styles.w100, styles.textAlignCenter]}
                                    numberOfLines={1}
                                >
                                    {displayName}
                                </Text>
                            )}
                        </View>
                        <PromotedActionsBar
                            promotedActions={promotedActions}
                            containerStyle={styles.mb8}
                        />
                        {hasStatus && (
                            <MenuItemField
                                name={translate('statusPage.status')}
                                value={statusContent}
                            />
                        )}

                        {/* Don't display email if current user is anonymous */}
                        {!(isCurrentUser && isAnonymousUserSession(session)) && login ? (
                            <MenuItemField
                                name={translate(isSMSLogin ? 'common.phoneNumber' : 'common.email')}
                                value={formattedLogin}
                            >
                                {!!formattedLogin && <MenuItem.Copy value={formattedLogin} />}
                            </MenuItemField>
                        ) : null}
                        {pronouns ? (
                            <MenuItemField
                                name={translate('profilePage.preferredPronouns')}
                                value={pronouns}
                            />
                        ) : null}
                        {shouldShowLocalTime && !!timezone && <AutoUpdateTime timezone={timezone} />}
                        {isCurrentUser && (
                            <MenuItemNavigation
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.EDIT_PROFILE}
                                title={translate('common.editYourProfile')}
                                icon={expensifyIcons.Pencil}
                                onPress={() => Navigation.navigate(ROUTES.SETTINGS_PROFILE.getRoute(Navigation.getActiveRoute()))}
                            />
                        )}
                        {isOwnedAgent && (
                            <OfflineWithFeedback
                                errors={agentPrompt?.promptErrors}
                                errorRowStyles={[styles.mh5, styles.mb2]}
                            >
                                <MenuItemFieldHTML
                                    sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.CUSTOM_INSTRUCTIONS}
                                    name={translate('profilePage.customInstructions')}
                                    value={Parser.replace(Str.htmlDecode(agentPrompt?.prompt?.trim() ?? ''), {disabledRules: ['reportMentions']})}
                                    characterLimit={CONST.AGENT_PROMPT_LIMIT}
                                    onPress={() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.AGENT_EDIT_PROMPT.getRoute()))}
                                />
                            </OfflineWithFeedback>
                        )}
                        {isOwnedAgent && (
                            <MenuItemAction
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.COPILOT_INTO_ACCOUNT}
                                title={translate('profilePage.copilotIntoAccount')}
                                icon={expensifyIcons.UserPlus}
                                // Agents can't open their Agents pages, so land on Home instead of the default Settings tab
                                onPress={() => switchToDelegator(login, ROUTES.HOME)}
                            />
                        )}
                        {!!accountID && !isAnonymousUserSession(session) && (
                            <MenuItemNavigation
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.CHAT_HISTORY}
                                title={translate(getChatHistoryTranslationKey(isCustomAgent, login))}
                                icon={expensifyIcons.History}
                                onPress={() => navigateToChatHistory(accountID)}
                            />
                        )}
                        {shouldShowNotificationPreference && (
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.NOTIFICATION_PREFERENCES}
                                name={translate('notificationPreferencesPage.label')}
                                onPress={() => {
                                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.NOTIFICATION_PREFERENCES.getRoute(report.reportID)));
                                }}
                                value={notificationPreference}
                            />
                        )}
                        {Permissions.canUsePrivateNotes() && !isEmptyObject(report) && !!report.reportID && !isCurrentUser && (
                            <MenuItem.Root
                                onPress={callIfAuthenticated(() => navigateToPrivateNotes(report, currentUserAccountID, true), session)}
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.PRIVATE_NOTES}
                            >
                                <MenuItem.Row>
                                    <MenuItem.Leading>
                                        <MenuItem.Icon src={expensifyIcons.Pencil} />
                                    </MenuItem.Leading>
                                    <MenuItem.Content>
                                        <MenuItem.Title>{translate('privateNotes.title')}</MenuItem.Title>
                                    </MenuItem.Content>
                                    <MenuItem.Trailing>
                                        {hasErrorInPrivateNotes(report) && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                        <MenuItem.Chevron />
                                    </MenuItem.Trailing>
                                </MenuItem.Row>
                            </MenuItem.Root>
                        )}
                        {isConcierge && !!guideCalendarLink && (
                            <MenuItemAction
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.VIDEO_CHAT}
                                title={translate('videoChatButtonAndMenu.tooltip')}
                                icon={expensifyIcons.Phone}
                                onPress={() => {
                                    openExternalLink(guideCalendarLink);
                                }}
                            />
                        )}
                        {!!report?.reportID && !!isDebugModeEnabled && (
                            <MenuItemNavigation
                                sentryLabel={CONST.SENTRY_LABEL.PROFILE_PAGE.DEBUG}
                                title={translate('debug.debug')}
                                icon={expensifyIcons.Bug}
                                onPress={() => Navigation.navigate(ROUTES.DEBUG_REPORT.getRoute(report.reportID))}
                            />
                        )}
                    </ScrollView>
                    {!hasAvatar && isLoading && (
                        <View style={[StyleSheet.absoluteFill, styles.fullScreenLoading]}>
                            <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                        </View>
                    )}
                </View>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default ProfilePage;
