import FormHelpMessage from '@components/FormHelpMessage';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import OnboardingHeader from '@components/OnboardingHeader';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useAutoCreateSubmitWorkspace from '@hooks/useAutoCreateSubmitWorkspace';
import useAutoCreateTrackWorkspace from '@hooks/useAutoCreateTrackWorkspace';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnboardingMessages from '@hooks/useOnboardingMessages';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExecution from '@hooks/useSingleExecution';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';
import Navigation from '@libs/Navigation/Navigation';
import OnboardingRefManager from '@libs/OnboardingRefManager';
import type {TOnboardingRef} from '@libs/OnboardingRefManager';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {expensifyLoginsSelector, isCurrentUserValidated} from '@libs/UserUtils';

import variables from '@styles/variables';

import {completeOnboarding} from '@userActions/Report';
import {callIfAuthenticated} from '@userActions/Session';
import {clearOnboardingMergeAccountBlocked, setOnboardingErrorMessage, setOnboardingPurposeSelected} from '@userActions/Welcome';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {OnboardingWorkEmailForm} from '@src/types/form';
import INPUT_IDS from '@src/types/form/OnboardingWorkEmailForm';
import type {OnboardingPurpose} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {hasSeenTourSelector} from '@selectors/Onboarding';
import {accountIDSelector} from '@selectors/Session';
import {PUBLIC_DOMAINS_SET} from 'expensify-common';
import React, {useEffect, useImperativeHandle, useRef} from 'react';
import {View} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';
import Onyx from 'react-native-onyx';

import type {BaseOnboardingPurposeProps} from './types';

const selectableOnboardingChoices = Object.values(CONST.SELECTABLE_ONBOARDING_CHOICES);

function getOnboardingChoices(customChoices: OnboardingPurpose[]) {
    if (customChoices.length === 0) {
        return selectableOnboardingChoices;
    }

    return selectableOnboardingChoices.filter((choice) => customChoices.includes(choice));
}

function getOnboardingWorkEmail(form: OnyxEntry<OnboardingWorkEmailForm>) {
    return form?.[INPUT_IDS.ONBOARDING_WORK_EMAIL];
}

const purposeItemSentryLabels = {
    [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM.JOIN_WORKSPACE,
    [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM.MANAGE_TEAM,
    [CONST.ONBOARDING_CHOICES.EMPLOYER]: CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM.EMPLOYER,
    [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM.TRACK_BUSINESS,
    [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM.TRACK_PERSONAL,
    [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: CONST.SENTRY_LABEL.ONBOARDING.PURPOSE_ITEM.LOOKING_AROUND,
};

function BaseOnboardingPurpose({shouldUseNativeStyles, shouldEnableMaxHeight, route}: BaseOnboardingPurposeProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {singleExecution} = useSingleExecution();
    const illustrations = useMemoizedLazyIllustrations(['Abacus', 'Binoculars', 'BriefcaseHandshake', 'CalculatorMoney', 'ReceiptUpload', 'PiggyBank']);

    const menuIcons = {
        [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: illustrations.BriefcaseHandshake,
        [CONST.ONBOARDING_CHOICES.EMPLOYER]: illustrations.ReceiptUpload,
        [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: illustrations.Abacus,
        [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: illustrations.CalculatorMoney,
        [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: illustrations.PiggyBank,
        [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: illustrations.Binoculars,
    };
    const {onboardingIsMediumOrLargerScreenWidth, shouldUseNarrowLayout} = useResponsiveLayout();
    const delegateAccountID = useDelegateAccountID();
    const [conciergeReportID = ''] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const {onboardingMessages} = useOnboardingMessages();
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const isAnonymousUser = useIsAnonymousUser();

    const [onboardingErrorMessage] = useOnyx(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY);
    const [onboardingAdminsChatReportID] = useOnyx(ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID);
    const [adminsChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${onboardingAdminsChatReportID}`);
    const [workEmail] = useOnyx(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM, {selector: getOnboardingWorkEmail});
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const {isBetaEnabled} = usePermissions();
    const autoCreateSubmitWorkspace = useAutoCreateSubmitWorkspace();
    const autoCreateTrackWorkspace = useAutoCreateTrackWorkspace();
    const isJoinWorkspaceNavigationPending = useRef(false);
    const paddingHorizontal = onboardingIsMediumOrLargerScreenWidth ? styles.ph8 : styles.ph5;
    const illustrationWidthStyle = StyleUtils.getAvatarWidthStyle(CONST.AVATAR_SIZE.DEFAULT);

    const [customChoices = getEmptyArray<OnboardingPurpose>()] = useOnyx(ONYXKEYS.ONBOARDING_CUSTOM_CHOICES);

    const onboardingChoices = getOnboardingChoices(customChoices);

    const selectPurpose = async (choice: OnboardingPurpose) => {
        if (choice === CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE && isJoinWorkspaceNavigationPending.current) {
            return;
        }
        if (choice === CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE) {
            isJoinWorkspaceNavigationPending.current = true;
        }

        setOnboardingPurposeSelected(choice);
        setOnboardingErrorMessage(null);

        // A validated private-domain account already has the work email needed to look up joinable workspaces,
        // so it skips straight to the list. A public-domain account has no work email on file regardless of
        // validation, so it still needs to add one; an unvalidated private-domain one already has one and
        // only needs to validate it.
        if (choice === CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE) {
            // A merge blocked earlier in onboarding leaves isMergingAccountBlocked set, which would make the work
            // email step reopen in its blocked state instead of showing the form.
            clearOnboardingMergeAccountBlocked();
            const loginList = await Onyx.get(ONYXKEYS.LOGINS);
            const isValidated = isCurrentUserValidated(expensifyLoginsSelector(loginList), session?.email);
            const isCurrentPrimaryPublicDomain = PUBLIC_DOMAINS_SET.has(session?.email?.split('@').at(1)?.toLowerCase() ?? '');
            if (isValidated && !isCurrentPrimaryPublicDomain) {
                Navigation.navigate(ROUTES.ONBOARDING_WORKSPACES.getRoute(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute()));
                return;
            }
            Navigation.navigate(isCurrentPrimaryPublicDomain ? ROUTES.ONBOARDING_WORK_EMAIL.getRoute() : ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(ROUTES.ONBOARDING_PURPOSE.getRoute()));
            return;
        }

        if (choice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM) {
            Navigation.navigate(ROUTES.ONBOARDING_EMPLOYEES.getRoute(route.params?.backTo));
            return;
        }

        if (choice === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL) {
            Navigation.navigate(ROUTES.ONBOARDING_PERSONAL_TRACK_GOAL.getRoute(route.params?.backTo));
            return;
        }

        const [account, personalDetailsForm, onboardingPolicyID, onboardingCompanySize, introSelected, onboarding, conciergeChat] = await Onyx.multiGet([
            ONYXKEYS.ACCOUNT,
            ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM,
            ONYXKEYS.ONBOARDING_POLICY_ID,
            ONYXKEYS.ONBOARDING_COMPANY_SIZE,
            ONYXKEYS.NVP_INTRO_SELECTED,
            ONYXKEYS.NVP_ONBOARDING,
            `${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`,
        ]);
        const isPrivateDomainAndHasAccessiblePolicies = !account?.isFromPublicDomain && !!account?.hasAccessibleDomainPolicies;
        const isSelfTourViewed = hasSeenTourSelector(onboarding);
        const currentUserAccountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;

        if (choice === CONST.ONBOARDING_CHOICES.EMPLOYER) {
            if (personalDetailsForm?.firstName) {
                autoCreateSubmitWorkspace(personalDetailsForm.firstName, personalDetailsForm.lastName ?? '');
                return;
            }

            Navigation.navigate(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(route.params?.backTo));
            return;
        }

        if (isPrivateDomainAndHasAccessiblePolicies && personalDetailsForm?.firstName) {
            if (isTrackOnboardingChoice(choice)) {
                autoCreateTrackWorkspace(personalDetailsForm.firstName, personalDetailsForm.lastName ?? '', choice);
                return;
            }
            completeOnboarding({
                engagementChoice: choice,
                onboardingMessage: onboardingMessages[choice],
                firstName: personalDetailsForm.firstName,
                lastName: personalDetailsForm.lastName,
                adminsChatReportID: onboardingAdminsChatReportID ?? undefined,
                onboardingPolicyID,
                companySize: onboardingCompanySize,
                introSelected,
                isSelfTourViewed,
                conciergeChat,
                adminsChatReport,
                currentUserAccountID,
                delegateAccountID,
            }).then(() => {
                navigateAfterOnboardingWithMicrotaskQueue(
                    shouldUseNarrowLayout,
                    isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS),
                    conciergeReportID,
                    reportNameValuePairs,
                    isAnonymousUser,
                    onboardingPolicyID,
                    onboardingAdminsChatReportID,
                    false,
                );
            });

            return;
        }

        Navigation.navigate(ROUTES.ONBOARDING_PERSONAL_DETAILS.getRoute(route.params?.backTo));
    };

    // Checked on press instead of during render, since selectPurpose reads a ref
    const selectPurposeIfAuthenticated = (choice: OnboardingPurpose) =>
        callIfAuthenticated(
            singleExecution(() => selectPurpose(choice)),
            session,
        )();
    const isFocused = useIsFocused();

    useEffect(() => {
        if (!isFocused) {
            return;
        }
        isJoinWorkspaceNavigationPending.current = false;
    }, [isFocused]);

    const handleOuterClick = () => {
        setOnboardingErrorMessage('onboarding.errorSelection');
    };

    const onboardingLocalRef = useRef<TOnboardingRef>(null);
    useImperativeHandle(isFocused ? OnboardingRefManager.ref : onboardingLocalRef, () => ({handleOuterClick}), [handleOuterClick]);

    const getErrorMessage = () => {
        if (!onboardingErrorMessage) {
            return undefined;
        }
        // These merge-block messages interpolate the work email, so translate them with the email explicitly.
        if (onboardingErrorMessage === 'onboarding.mergeBlockScreen.domainControlledSubtitle' || onboardingErrorMessage === 'onboarding.mergeBlockScreen.validatedPublicDomainSubtitle') {
            return translate(onboardingErrorMessage, workEmail);
        }
        return translate(onboardingErrorMessage);
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            testID="BaseOnboardingPurpose"
            style={[styles.defaultModalContainer, shouldUseNativeStyles && styles.pt8]}
            shouldEnableMaxHeight={shouldEnableMaxHeight}
        >
            <View style={onboardingIsMediumOrLargerScreenWidth && styles.mh3}>
                <OnboardingHeader shouldShowBackButton={false} />
            </View>
            <ScrollView style={[styles.flex1, styles.flexGrow1, onboardingIsMediumOrLargerScreenWidth && styles.mt5, paddingHorizontal]}>
                <View style={styles.flex1}>
                    <View style={[onboardingIsMediumOrLargerScreenWidth ? styles.flexRow : styles.flexColumn, styles.mb5]}>
                        <Text
                            style={styles.textHeadlineH1}
                            accessibilityRole={CONST.ROLE.HEADER}
                        >
                            {translate('onboarding.purpose.title')}
                        </Text>
                    </View>
                    {onboardingChoices.map((choice) => (
                        <MenuItem.Root
                            key={choice}
                            sentryLabel={purposeItemSentryLabels[choice]}
                            onPress={() => selectPurposeIfAuthenticated(choice)}
                            style={styles.purposeMenuItem}
                        >
                            <MenuItem.Row>
                                <MenuItem.Leading>
                                    <View style={[styles.popoverMenuIcon, styles.mh3, illustrationWidthStyle]}>
                                        <Icon
                                            src={menuIcons[choice]}
                                            width={variables.menuIconSize}
                                            height={variables.menuIconSize}
                                        />
                                    </View>
                                </MenuItem.Leading>
                                <MenuItem.Content>
                                    <MenuItem.Title numberOfLines={0}>{translate(`onboarding.purpose.${choice}`)}</MenuItem.Title>
                                </MenuItem.Content>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    ))}
                </View>
            </ScrollView>
            <View style={[styles.w100, styles.mb5, styles.mh0, paddingHorizontal]}>
                <FormHelpMessage message={getErrorMessage()} />
            </View>
        </ScreenWrapper>
    );
}

export default BaseOnboardingPurpose;
