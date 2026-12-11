import ActivityIndicator from '@components/ActivityIndicator';
import UserAvatar from '@components/Avatar/UserAvatar';
import AvatarButtonWithIcon from '@components/AvatarButtonWithIcon';
import AvatarSkeleton from '@components/AvatarSkeleton';
import Button from '@components/Button';
import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import HeaderCentralPane from '@components/Header/composed/HeaderCentralPane';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Section from '@components/Section';
import Text from '@components/Text';
import VacationDelegateMenuItem from '@components/VacationDelegateMenuItem';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDocumentTitle from '@hooks/useDocumentTitle';
import {useIsAppLoadPending} from '@hooks/useInFlightRequests';
import useIsAgentAccount from '@hooks/useIsAgentAccount';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSafeAreaPaddings from '@hooks/useSafeAreaPaddings';
import useScrollEnabled from '@hooks/useScrollEnabled';
import useSingleExecution from '@hooks/useSingleExecution';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useVacationDelegatePersonalDetails from '@hooks/useVacationDelegatePersonalDetails';
import useWaitForNavigation from '@hooks/useWaitForNavigation';

import {clearDraftValues} from '@libs/actions/FormActions';
import getVacationDelegateDisplayName from '@libs/getVacationDelegateDisplayName';
import getVacationDelegateErrors from '@libs/getVacationDelegateErrors';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsSplitNavigatorParamList} from '@libs/Navigation/types';
import {getFormattedAddress, temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import translatePronounsKey from '@libs/translatePronounsKey';
import {expensifyLoginsSelector, getContactMethodsOptions, getLoginListBrickRoadIndicator, hasIntegrationServerLoginError, hasMissingDisplayName} from '@libs/UserUtils';
import {formatVacationDelegateClearDateTime, getActiveVacationDelegate, getVacationDelegateClearDateTime} from '@libs/VacationDelegateUtils';

import useTimeSensitiveHomeAddress from '@pages/home/TimeSensitiveSection/hooks/useTimeSensitiveHomeAddress';

import {clearAgentAvatarUpdateError} from '@userActions/Agent';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/PersonalDetailsForm';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ReactNode} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView as RNScrollView} from 'react-native';
import type {ValueOf} from 'type-fest';

import {useRoute} from '@react-navigation/native';
import {homeAndOfficeCommuterExclusionPolicyNameSelector} from '@selectors/Policy';
import React from 'react';
import {View} from 'react-native';
import {useAnimatedRef} from 'react-native-reanimated';

import AgentAIPromptSection from './AgentAIPromptSection';

function ProfilePage() {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {safeAreaPaddingBottomStyle} = useSafeAreaPaddings();
    const scrollEnabled = useScrollEnabled();
    const scrollViewRef = useAnimatedRef<ComponentRef<typeof RNScrollView>>();
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [hasIntegrationServerError] = useOnyx(ONYXKEYS.LOGINS, {selector: hasIntegrationServerLoginError});
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const route = useRoute<PlatformStackRouteProp<SettingsSplitNavigatorParamList, typeof SCREENS.SETTINGS.PROFILE.ROOT>>();
    useDocumentTitle(translate('common.profile'));
    const isAppLoadPending = useIsAppLoadPending();
    const getPronouns = (): string => {
        const pronounsKey = currentUserPersonalDetails?.pronouns?.replace(CONST.PRONOUNS.PREFIX, '') ?? '';
        return pronounsKey ? translatePronounsKey(translate, pronounsKey) : translate('profilePage.selectYourPronouns');
    };
    const logins = getContactMethodsOptions(translate, formatPhoneNumber, loginList, session?.email);

    const avatarURL = currentUserPersonalDetails?.avatar ?? '';
    const accountID = currentUserPersonalDetails?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const isAgentAccount = useIsAgentAccount();
    const [agentPrompt] = useOnyx(`${ONYXKEYS.COLLECTION.AGENT}${accountID}`);
    const icons = useMemoizedLazyExpensifyIcons(['QrCode']);

    const contactMethodBrickRoadIndicator = hasIntegrationServerError
        ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR
        : getLoginListBrickRoadIndicator(loginList, currentUserPersonalDetails?.email);
    const emojiCode = currentUserPersonalDetails?.status?.emojiCode ?? '';
    const privateDetails = privatePersonalDetails ?? {};
    const legalName = `${privateDetails.legalFirstName ?? ''} ${privateDetails.legalLastName ?? ''}`.trim();
    const {shouldShowAddHomeAddress: shouldShowAddHomeAddressGBR} = useTimeSensitiveHomeAddress();
    const [commuterExclusionsWorkspaceName] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: homeAndOfficeCommuterExclusionPolicyNameSelector});

    const [vacationDelegate] = useOnyx(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
    const activeVacationDelegate = getActiveVacationDelegate(vacationDelegate);
    const hasVacationDelegate = !!activeVacationDelegate;
    const vacationDelegatePersonalDetails = useVacationDelegatePersonalDetails(activeVacationDelegate);
    const vacationDelegateName = hasVacationDelegate
        ? getVacationDelegateDisplayName(vacationDelegatePersonalDetails?.login ?? activeVacationDelegate, vacationDelegatePersonalDetails?.displayName, formatPhoneNumber)
        : '';
    const vacationDelegateClearDate = hasVacationDelegate
        ? formatVacationDelegateClearDateTime(getVacationDelegateClearDateTime(vacationDelegate?.clearAfter, currentUserPersonalDetails?.timezone?.selected), dateFnsLocale)
        : '';
    const vacationDelegateUntilText = vacationDelegateClearDate ? translate('statusPage.vacationDelegate.until', vacationDelegateClearDate) : '';
    const vacationDelegateBrickRoadIndicator = isEmptyObject(getVacationDelegateErrors(vacationDelegate)) ? undefined : CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
    const {isActingAsDelegate} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const {singleExecution} = useSingleExecution();
    const waitForNavigate = useWaitForNavigation();
    const publicOptions: Array<{
        description: string;
        title: string;
        pageRoute?: Route;
        onPress?: () => void;
        brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
        testID?: string;
        sentryLabel: SentryLabel;

        /** Replaces the default name and value line, for a value that is not plain text */
        content?: ReactNode;

        /** Accessibility label for a row whose `content` is not plain text */
        accessibilityLabel?: string;

        /** Greys the row out while a change to its value is waiting for the network */
        pendingAction?: PendingAction;
    }> = [
        {
            description: translate('displayNamePage.headerTitle'),
            title: temporaryGetDisplayNameOrDefault({passedPersonalDetails: currentUserPersonalDetails, translate, formatPhoneNumber}),
            pageRoute: ROUTES.SETTINGS_DISPLAY_NAME,
            testID: 'display-name-menu-item',
            brickRoadIndicator: hasMissingDisplayName(currentUserPersonalDetails) ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : undefined,
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.DISPLAY_NAME,
        },
        {
            description: translate('contacts.contactMethods'),
            title: logins
                .map((login) => login?.menuItemTitle)
                .filter(Boolean)
                .join(', '),
            pageRoute: createDynamicRoute(DYNAMIC_ROUTES.CONTACT_METHODS.path, ROUTES.SETTINGS_PROFILE.route),
            brickRoadIndicator: contactMethodBrickRoadIndicator,
            testID: 'contact-method-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.CONTACT_METHODS,
        },
        {
            description: translate('statusPage.status'),
            title: emojiCode ? `${emojiCode} ${currentUserPersonalDetails?.status?.text ?? ''}` : '',
            pageRoute: ROUTES.SETTINGS_STATUS,
            testID: 'status-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.STATUS,
        },
        {
            description: translate('common.vacationDelegate'),
            title: vacationDelegateName,
            content: hasVacationDelegate ? (
                <VacationDelegateMenuItem.Row
                    label={translate('common.vacationDelegate')}
                    displayName={vacationDelegateName}
                    avatar={vacationDelegatePersonalDetails?.avatar}
                    accountID={vacationDelegatePersonalDetails?.accountID}
                    login={vacationDelegatePersonalDetails?.login ?? activeVacationDelegate}
                    untilText={vacationDelegateUntilText}
                    brickRoadIndicator={vacationDelegateBrickRoadIndicator}
                />
            ) : undefined,
            accessibilityLabel: hasVacationDelegate ? [translate('common.vacationDelegate'), vacationDelegateName, vacationDelegateUntilText].filter(Boolean).join(', ') : undefined,
            pageRoute: ROUTES.SETTINGS_VACATION_DELEGATE,
            onPress: () => {
                clearDraftValues(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM);
                Navigation.navigate(ROUTES.SETTINGS_VACATION_DELEGATE);
            },
            brickRoadIndicator: vacationDelegateBrickRoadIndicator,
            pendingAction: vacationDelegate?.pendingAction ?? undefined,
            testID: 'vacation-delegate-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.VACATION_DELEGATE,
        },
        ...(isAgentAccount === false
            ? [
                  {
                      description: translate('pronounsPage.pronouns'),
                      title: getPronouns(),
                      pageRoute: ROUTES.SETTINGS_PRONOUNS as Route,
                      testID: 'pronouns-menu-item',
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.PRONOUNS,
                  },
                  {
                      description: translate('timezonePage.timezone'),
                      title: currentUserPersonalDetails?.timezone?.selected ?? '',
                      pageRoute: ROUTES.SETTINGS_TIMEZONE as Route,
                      testID: 'timezone-menu-item',
                      sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.TIMEZONE,
                  },
              ]
            : []),
    ];

    const navigateToPrivateDetails = (fieldToFocus?: string) => {
        if (isActingAsDelegate) {
            showDelegateNoAccessModal();
            return;
        }
        singleExecution(waitForNavigate(() => Navigation.navigate(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(fieldToFocus))))();
    };

    const privateOptions: Array<{
        description: string;
        title: string;
        testID: string;
        sentryLabel: SentryLabel;
        action: () => void;
        linkRoute: Route | undefined;
        brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
        furtherDetails?: string;
    }> = [
        {
            description: translate('privatePersonalDetails.legalName'),
            title: legalName,
            testID: 'legal-name-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.LEGAL_NAME,
            action: () => navigateToPrivateDetails(INPUT_IDS.LEGAL_FIRST_NAME),
            linkRoute: getLinkRouteIfAuthenticated(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(INPUT_IDS.LEGAL_FIRST_NAME), session),
        },
        {
            description: translate('common.dob'),
            title: privateDetails.dob ?? '',
            testID: 'dob-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.DATE_OF_BIRTH,
            action: () => navigateToPrivateDetails(INPUT_IDS.DATE_OF_BIRTH),
            linkRoute: getLinkRouteIfAuthenticated(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(INPUT_IDS.DATE_OF_BIRTH), session),
        },
        {
            description: translate('common.phoneNumber'),
            title: privateDetails.phoneNumber ?? '',
            testID: 'phone-number-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.PHONE_NUMBER,
            action: () => navigateToPrivateDetails(INPUT_IDS.PHONE_NUMBER),
            linkRoute: getLinkRouteIfAuthenticated(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(INPUT_IDS.PHONE_NUMBER), session),
            brickRoadIndicator: privatePersonalDetails?.errorFields?.phoneNumber ? CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR : undefined,
        },
        {
            description: translate('privatePersonalDetails.address'),
            title: getFormattedAddress(privateDetails),
            testID: 'address-menu-item',
            sentryLabel: CONST.SENTRY_LABEL.SETTINGS_PROFILE.ADDRESS,
            action: () => navigateToPrivateDetails(INPUT_IDS.ADDRESS_LINE_1),
            linkRoute: getLinkRouteIfAuthenticated(ROUTES.SETTINGS_PRIVATE_PERSONAL_DETAILS.getRoute(INPUT_IDS.ADDRESS_LINE_1), session),
            brickRoadIndicator: shouldShowAddHomeAddressGBR ? CONST.BRICK_ROAD_INDICATOR_STATUS.INFO : undefined,
            furtherDetails: commuterExclusionsWorkspaceName ? translate('privatePersonalDetails.commuterExclusionsHint', {workspaceName: commuterExclusionsWorkspaceName}) : undefined,
        },
    ];

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            testID="ProfilePage"
            shouldShowOfflineIndicatorInWideScreen
        >
            <CollapsibleHeaderOnKeyboard alwaysCollapseHeaderOnKeyboard>
                <HeaderCentralPane
                    title={translate('common.profile')}
                    onBackButtonPress={() => {
                        if (route.params?.backTo) {
                            Navigation.goBack(route.params?.backTo);
                            return;
                        }
                        Navigation.goBack();
                    }}
                    shouldDisplaySearchRouter
                />
            </CollapsibleHeaderOnKeyboard>
            <ScrollView
                ref={scrollViewRef}
                style={styles.pt3}
                contentContainerStyle={safeAreaPaddingBottomStyle}
                scrollEnabled={scrollEnabled}
                keyboardShouldPersistTaps="handled"
                // The agent's AI prompt scrolls itself with the keyboard; Android's own scroll would move the page twice. Others keep it for Tab navigation.
                scrollsChildToFocus={!isAgentAccount}
            >
                <View style={[styles.flex1, shouldUseNarrowLayout ? styles.workspaceSectionMobile : styles.workspaceSection]}>
                    <Section
                        title={translate('profilePage.publicSection.title')}
                        subtitle={translate('profilePage.publicSection.subtitle')}
                        isCentralPane
                        subtitleMuted
                        childrenStyles={styles.pt5}
                        titleStyles={styles.accountSettingsSectionTitle}
                    >
                        <View style={[styles.pt3, styles.pb6, styles.alignSelfStart, styles.w100]}>
                            {isEmptyObject(currentUserPersonalDetails) || accountID === -1 || !avatarURL ? (
                                <AvatarSkeleton size={CONST.AVATAR_SIZE.XXXX_LARGE} />
                            ) : (
                                <OfflineWithFeedback
                                    errors={isAgentAccount ? agentPrompt?.avatarErrors : undefined}
                                    errorRowStyles={[styles.mh5, styles.mt5]}
                                    onClose={() => clearAgentAvatarUpdateError(accountID)}
                                >
                                    <AvatarButtonWithIcon
                                        text={translate('avatarWithImagePicker.editImage')}
                                        avatar={
                                            <UserAvatar
                                                source={avatarURL}
                                                size={CONST.AVATAR_SIZE.XXXX_LARGE}
                                                accountID={accountID}
                                                fallbackIcon={currentUserPersonalDetails?.fallbackIcon}
                                            />
                                        }
                                        onPress={() => Navigation.navigate(ROUTES.SETTINGS_AVATAR)}
                                        avatarStyle={styles.alignSelfStart}
                                        pendingAction={currentUserPersonalDetails?.pendingFields?.avatar ?? undefined}
                                        editIconStyle={styles.profilePageAvatar}
                                        sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.AVATAR}
                                    />
                                </OfflineWithFeedback>
                            )}
                        </View>
                        {publicOptions.map((detail) => {
                            const {pageRoute} = detail;
                            return (
                                <OfflineWithFeedback
                                    key={detail.testID}
                                    pendingAction={detail.pendingAction}
                                    shouldHideOnDelete={false}
                                >
                                    <MenuItemSectionRoot
                                        onPress={detail.onPress ?? (pageRoute ? () => Navigation.navigate(pageRoute) : undefined)}
                                        linkRoute={detail.onPress ? undefined : pageRoute}
                                        testID={detail?.testID}
                                        sentryLabel={detail.sentryLabel}
                                        accessibilityLabel={detail.accessibilityLabel}
                                    >
                                        {detail.content ?? (
                                            <MenuItemField.Row
                                                name={detail.description}
                                                value={detail.title}
                                            >
                                                {(!!detail.brickRoadIndicator || !!pageRoute) && (
                                                    <>
                                                        {!!detail.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={detail.brickRoadIndicator} />}
                                                        {!!pageRoute && <MenuItem.Chevron />}
                                                    </>
                                                )}
                                            </MenuItemField.Row>
                                        )}
                                    </MenuItemSectionRoot>
                                </OfflineWithFeedback>
                            );
                        })}
                        <Button
                            accessibilityLabel={translate('common.shareCode')}
                            onPress={() => Navigation.navigate(ROUTES.SETTINGS_SHARE_CODE)}
                            style={[styles.alignSelfStart, styles.mt6]}
                            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_PROFILE.SHARE_CODE}
                        >
                            <Button.Icon src={icons.QrCode} />
                            <Button.Text>{translate('common.share')}</Button.Text>
                        </Button>
                    </Section>
                    <Section
                        title={translate('profilePage.privateSection.title')}
                        subtitle={translate('profilePage.privateSection.subtitle')}
                        isCentralPane
                        subtitleMuted
                        childrenStyles={styles.pt3}
                        titleStyles={styles.accountSettingsSectionTitle}
                    >
                        {isAppLoadPending ? (
                            <View style={[styles.flex1, styles.pRelative, StyleUtils.getBackgroundColorStyle(theme.cardBG)]}>
                                <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                            </View>
                        ) : (
                            privateOptions.map((detail) => (
                                <MenuItemSectionRoot
                                    key={detail.testID}
                                    onPress={() => callIfAuthenticated(detail.action, session)()}
                                    linkRoute={isActingAsDelegate ? undefined : detail.linkRoute}
                                    testID={detail.testID}
                                    sentryLabel={detail.sentryLabel}
                                >
                                    <MenuItem.Row>
                                        <MenuItem.Content>
                                            {detail.title ? (
                                                <>
                                                    <MenuItem.FieldName>{detail.description}</MenuItem.FieldName>
                                                    <MenuItem.FieldValue forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{detail.title}</MenuItem.FieldValue>
                                                </>
                                            ) : (
                                                <MenuItem.FieldNamePlaceholder>{detail.description}</MenuItem.FieldNamePlaceholder>
                                            )}
                                            {!!detail.furtherDetails && (
                                                <Text
                                                    style={styles.textLabelSupporting}
                                                    numberOfLines={2}
                                                >
                                                    {detail.furtherDetails}
                                                </Text>
                                            )}
                                        </MenuItem.Content>
                                        <MenuItem.Trailing>
                                            {!!detail.brickRoadIndicator && <MenuItem.BrickRoadIndicator status={detail.brickRoadIndicator} />}
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    </MenuItem.Row>
                                </MenuItemSectionRoot>
                            ))
                        )}
                    </Section>
                    {isAgentAccount === true && (
                        <AgentAIPromptSection
                            accountID={accountID}
                            parentScrollViewRef={scrollViewRef}
                        />
                    )}
                </View>
            </ScrollView>
        </ScreenWrapper>
    );
}

export default ProfilePage;
