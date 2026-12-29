import UserAvatar from '@components/Avatar/UserAvatar';
import Badge from '@components/Badge';
import ButtonWithDropdownMenu from '@components/ButtonWithDropdownMenu';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import DropdownFieldRow from '@components/DropdownFieldRow';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import Icon from '@components/Icon';
import getBankIcon from '@components/Icon/BankIcons';
import {useLockedAccountActions, useLockedAccountState} from '@components/LockedAccountModalProvider';
import MenuItem from '@components/MenuItem';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSession} from '@components/OnyxListItemProvider';
import PlaidCardFeedIcon from '@components/PlaidCardFeedIcon';
import {PromotedActions} from '@components/PromotedActionsBar';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import LeaveWorkspaceFlow from '@components/Tables/WorkspaceListTable/LeaveWorkspaceFlow';
import Text from '@components/Text';
import UserPill from '@components/UserPill';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useCardFeeds from '@hooks/useCardFeeds';
import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useExpensifyCardFeeds from '@hooks/useExpensifyCardFeeds';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import useIsAnonymousUser from '@hooks/useIsAnonymousUser';
import useIsSupportalSession from '@hooks/useIsSupportalSession';
import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOutstandingReportsForPolicy from '@hooks/useOutstandingReportsForPolicy';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin, {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import usePrevious from '@hooks/usePrevious';
import usePrivateIsArchivedMap from '@hooks/usePrivateIsArchivedMap';
import useRuleBotGuardModal from '@hooks/useRuleBotGuardModal';
import useScreenBoundDynamicRoute from '@hooks/useScreenBoundDynamicRoute';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {setPolicyPreventSelfApproval} from '@libs/actions/Policy/Policy';
import {clearApprovalWorkflow, clearMemberApproverError, saveApprovalWorkflowsOnApproversRemoval, setApprovalWorkflow} from '@libs/actions/Workflow';
import {isRuleBotEnforcingRules} from '@libs/AgentRulesUtils';
import {getAllCardsForWorkspace, getCardFeedIcon, getCardFeedWithDomainID, getPlaidInstitutionIconUrl, lastFourNumbersFromCardName, maskCardNumber} from '@libs/CardUtils';
import {getEnabledCategoriesCount, getMemberVisibleCategoryNames} from '@libs/CategoryUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {hasOfficeLocations} from '@libs/OfficeLocationUtils';
import {getPhoneNumber, temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {isPolicyReimburser} from '@libs/PolicyMemberRoleUtils';
import {
    areApprovalsEnabled,
    arePaymentsEnabled,
    canMemberManageMemberWithRole,
    canChangeMemberTravelAccess,
    canMemberWrite,
    canLeaveWorkspace,
    goBackFromInvalidPolicy,
    hasActiveExpensifyCard,
    isControlPolicy,
    isPolicyAdmin,
    isPolicyApprover,
    isPolicyOwner,
    isWorkspaceProvisionedForTravel,
    shouldHideDynamicExternalWorkflowPeople,
} from '@libs/PolicyUtils';
import {getChatHistoryTranslationKey, navigateToChatHistory, shouldShowLocalTime as shouldShowLocalTimeUtil} from '@libs/ProfileUtils';
import {getChatByParticipants, isApproverOfOutstandingPolicyReports} from '@libs/ReportUtils';
import shouldRenderTransferOwnerButton from '@libs/shouldRenderTransferOwnerButton';
import {startSpan} from '@libs/telemetry/activeSpans';
import {getDefaultAvatarURL} from '@libs/UserAvatarUtils';
import {getMemberLoginByAccountID, isAccountIDGeneratedFromLogin} from '@libs/WorkArrangementUtils';
import {getFirstApproverLabel, hasApprovalWorkflowForks, INITIAL_APPROVAL_WORKFLOW, isApprovalWorkflowLockedByIntegration} from '@libs/WorkflowUtils';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import variables from '@styles/variables';

import {openPublicProfilePage} from '@userActions/PersonalDetails';
import {clearPolicyMemberCategoryVisibilityError} from '@userActions/Policy/Category';
import {clearMemberFieldError, clearWorkspaceOwnerChangeFlow, openPolicyMemberProfilePage, removeMembers} from '@userActions/Policy/Member';
import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {CompanyCardFeedWithDomainID, Card as MemberCard, PersonalDetails, Report} from '@src/types/onyx';
import KeyboardUtils from '@src/utils/keyboard';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import policyCategoriesVisibilitySelector from '@selectors/PolicyCategories';
import {Str} from 'expensify-common';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import {useAnimatedRef} from 'react-native-reanimated';

import MemberCustomField from './memberDetails/MemberCustomField';
import MemberDetailsFieldList from './memberDetails/MemberDetailsFieldList';
import MemberDetailsSection from './memberDetails/MemberDetailsSection';
import MemberDetailsSections from './memberDetails/MemberDetailsSections';
import MemberLocalTimePill from './memberDetails/MemberLocalTimePill';
import MemberOfficeLocationField from './memberDetails/MemberOfficeLocationField';
import MemberRoleField from './memberDetails/MemberRoleField';
import MemberTagVisibilityFields from './memberDetails/MemberTagVisibilityFields';
import MemberTravelAccessField from './memberDetails/MemberTravelAccessField';
import MemberWorkArrangementField from './memberDetails/MemberWorkArrangementField';

type WorkspaceMemberDetailsPageProps = Omit<WithPolicyAndFullscreenLoadingProps, 'route'> & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.MEMBER_DETAILS>;

function isNameValuePairsObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const MORE_MENU_ACTION = {
    MESSAGE: 'message',
    CHAT_HISTORY: 'chatHistory',
    TRANSFER_OWNER: 'transferOwner',
    LEAVE: 'leave',
    REMOVE: 'remove',
} as const;

function getCardDetailsDynamicRoute(card: MemberCard) {
    if (card.bank === CONST.EXPENSIFY_CARD.BANK) {
        return DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DETAILS.getRoute(card.cardID.toString());
    }
    if (!card.fundID) {
        return undefined;
    }
    return DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARD_DETAILS.getRoute(getCardFeedWithDomainID(card.bank, card.fundID) as CompanyCardFeedWithDomainID, card.cardID.toString());
}

type AssignedCardRowProps = {
    card: MemberCard;
    onSelect: (cardDetailsRoute: Route) => void;
};

function AssignedCardRow({card, onSelect}: AssignedCardRowProps) {
    const styles = useThemeStyles();
    const buildDynamicRoute = useScreenBoundDynamicRoute();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const {convertToDisplayString} = useCurrencyListActions();
    const session = useSession();
    const [customName] = useOnyx(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES, {selector: (names) => names?.[card.cardID]});
    const isCardDeleted = card.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const cardDetailsDynamicRoute = getCardDetailsDynamicRoute(card);
    const cardDetailsRoute = cardDetailsDynamicRoute ? buildDynamicRoute(cardDetailsDynamicRoute) : undefined;

    const navigateToCardDetails = () => {
        if (!cardDetailsRoute) {
            return;
        }
        onSelect(cardDetailsRoute);
    };
    const plaidUrl = getPlaidInstitutionIconUrl(card.bank);
    const nameValuePairs = isNameValuePairsObject(card.nameValuePairs) ? card.nameValuePairs : null;
    const unapprovedExpenseLimit = nameValuePairs?.unapprovedExpenseLimit;
    const title = nameValuePairs?.cardTitle ?? customName ?? maskCardNumber(card.cardName ?? '', card.bank);
    const description = card.lastFourPAN ?? lastFourNumbersFromCardName(card.cardName);

    return (
        <MenuItem.Root
            sentryLabel={
                card.bank === CONST.EXPENSIFY_CARD.BANK
                    ? CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CARD_ROW.EXPENSIFY_CARD
                    : CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CARD_ROW.COMPANY_CARD
            }
            testID={`card-${card.cardID}`}
            onPress={isCardDeleted ? undefined : callIfAuthenticated(navigateToCardDetails, session)}
            linkRoute={cardDetailsRoute ? getLinkRouteIfAuthenticated(cardDetailsRoute, session) : undefined}
            isDisabled={isCardDeleted}
            style={isCardDeleted ? styles.offlineFeedbackDeleted : undefined}
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    {plaidUrl ? (
                        <PlaidCardFeedIcon
                            plaidUrl={plaidUrl}
                            style={styles.cardIcon}
                        />
                    ) : (
                        <Icon
                            src={getCardFeedIcon(card.bank, illustrations, companyCardFeedIcons)}
                            width={variables.cardIconWidth}
                            height={variables.cardIconHeight}
                            additionalStyles={styles.cardIcon}
                        />
                    )}
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.Title forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{title}</MenuItem.Title>
                    {!!description && <MenuItem.Description forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{description}</MenuItem.Description>}
                </MenuItem.Content>
                <MenuItem.Trailing>
                    {card.bank === CONST.EXPENSIFY_CARD.BANK && unapprovedExpenseLimit !== undefined && <Badge text={convertToDisplayString(unapprovedExpenseLimit, CONST.CURRENCY.USD)} />}
                    {!isCardDeleted && <MenuItem.Chevron />}
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

const createMemberChatReportIDSelector = (memberAccountID: number, currentUserAccountID: number) => (reports: OnyxCollection<Report>) =>
    getChatByParticipants([memberAccountID, currentUserAccountID], reports)?.reportID;

function WorkspaceMemberDetailsPage({policy, route}: WorkspaceMemberDetailsPageProps) {
    const [personalDetails] = useAllPersonalDetails();
    const policyID = route.params.policyID;
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(policyID);
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const icons = useMemoizedLazyExpensifyIcons(['CommentBubbles', 'Exit', 'History', 'Pencil', 'RemoveMembers', 'Transfer']);
    const styles = useThemeStyles();
    const scrollViewRef = useAnimatedRef<KeyboardScrollable>();
    const {isBetaEnabled} = usePermissions();
    const isWorkArrangementBetaEnabled = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS);
    const {formatPhoneNumber, translate, toLocaleOrdinalWithWords} = useLocalize();
    const {isOffline} = useNetwork();
    const {accountID: currentUserAccountID, login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const [cardFeeds] = useCardFeeds(policyID);
    const [cardList] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}`);
    const [memberBankAccounts] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS}${policyID}`);
    const [fundList] = useOnyx(ONYXKEYS.FUND_LIST);
    const outstandingReportsForPolicy = useOutstandingReportsForPolicy(policyID);
    const privateIsArchivedMap = usePrivateIsArchivedMap();
    const expensifyCardSettings = useExpensifyCardFeeds(policyID);
    const {showConfirmModal} = useConfirmModal();
    const showRuleBotGuardModal = useRuleBotGuardModal();
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusSelector});
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const isSupportalSession = useIsSupportalSession();
    const preferredPolicy = usePreferredPolicy();
    const [isLeaveFlowActive, setIsLeaveFlowActive] = useState(false);
    const isAnonymousUser = useIsAnonymousUser();

    const routeAccountID = Number(route.params.accountID);
    const memberLogin = personalDetails?.[routeAccountID]?.login ?? getMemberLoginByAccountID(policy, routeAccountID);
    const memberPersonalDetails = usePersonalDetailByLogin(memberLogin);
    const memberPersonalDetailsByLogin = usePersonalDetailsByLogins([memberLogin]);
    const accountID = memberPersonalDetails?.accountID ?? routeAccountID;
    const [memberChatReportID] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: createMemberChatReportIDSelector(accountID, currentUserAccountID)});
    const [hasMemberChatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${memberChatReportID}`, {selector: Boolean});
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [hasSelfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`, {selector: Boolean});
    const member = policy?.employeeList?.[memberLogin];
    const prevMember = usePrevious(member);
    const details: Partial<PersonalDetails> = memberPersonalDetails ?? {};
    const fallbackIcon = details.fallbackIcon ?? '';
    const memberAvatarSource = details.avatar ?? (memberLogin ? getDefaultAvatarURL({accountID, accountEmail: addSMSDomainIfPhoneNumber(memberLogin)}) : undefined);
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, translate, formatPhoneNumber});
    const isSelectedMemberOwner = policy?.owner === details.login;
    const isSelectedMemberCurrentUser = accountID === currentUserAccountID;
    const isCurrentUserAdmin = policy?.employeeList?.[currentUserLogin]?.role === CONST.POLICY.ROLE.ADMIN;
    const isCurrentUserOwner = policy?.owner === currentUserLogin;
    const shouldShowOfficeLocation = isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS) && hasOfficeLocations(policy);
    const canWriteMembers = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.MEMBERS);
    const {canWrite: canWriteCategories} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.CATEGORIES);
    const {canWrite: canWriteTags} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.TAGS);
    const canChangeOfficeLocation = shouldShowOfficeLocation && canWriteMembers;
    const shouldShowTravelSettings = isWorkspaceProvisionedForTravel(policy?.travelSettings) && isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS);

    // The server doesn't know an accountID the app generated from the member's login, so travel access can't be changed
    // under it and both profile requests below wait until the real accountID arrives, which runs them again. That ID is in use while an invite is in flight,
    // while the cached personal details are a placeholder under it (not every flow flags those as optimistic), or when
    // the route holds it and no personal details are cached, which also covers one generated from a secondary login.
    // A route accountID that matches no member's email may be a real one whose personal details aren't cached yet, so
    // it's still requested, and the public profile loads them.
    const isGeneratedAccountID =
        member?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD ||
        (!!memberLogin && isAccountIDGeneratedFromLogin(accountID, memberLogin)) ||
        (!memberPersonalDetails && !!memberLogin);
    const canChangeTravelSettings = canChangeMemberTravelAccess(policy, member, isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS)) && !isGeneratedAccountID;
    const canRemoveSelectedMember = canWriteMembers && !isSelectedMemberOwner && !isSelectedMemberCurrentUser && canMemberManageMemberWithRole(policy, currentUserLogin, member?.role);
    const shouldShowLeave = isSelectedMemberCurrentUser && !isPolicyOwner(policy, currentUserAccountID);
    const canLeave = canLeaveWorkspace(policy, currentUserAccountID, preferredPolicy);
    const ownerDetails = personalDetails?.[policy?.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID];
    const policyOwnerDisplayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: ownerDetails, translate, formatPhoneNumber}) ?? policy?.owner ?? '';
    const {cardList: assignableCards, ...workspaceCards} = getAllCardsForWorkspace(workspaceAccountID, cardList, cardFeeds, expensifyCardSettings);
    const isSMSLogin = Str.isSMSLogin(memberLogin);
    const memberLoginToCopy = isSMSLogin ? formatPhoneNumber(getPhoneNumber(memberPersonalDetails) || memberLogin) : memberLogin;
    const isReimburser = isPolicyReimburser(policy, memberLogin);
    const isExpensifyCardholder = hasActiveExpensifyCard(policy, memberLogin);
    const shouldShowCategoryVisibility = isControlPolicy(policy) && !!policy?.areCategoriesEnabled;
    const [policyCategoriesVisibility] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {selector: policyCategoriesVisibilitySelector});

    const {isLoadingCompletePolicyCategories} = useLoadPolicyCategories(shouldShowCategoryVisibility ? policyID : undefined);
    let categoryVisibilityTitle = '';
    const enabledCategoriesCount = getEnabledCategoriesCount(policyCategoriesVisibility);
    if (!isLoadingCompletePolicyCategories && policyCategoriesVisibility && enabledCategoriesCount) {
        const visibleCategoriesCount = getMemberVisibleCategoryNames(policyCategoriesVisibility, accountID).length;
        categoryVisibilityTitle =
            visibleCategoriesCount === enabledCategoriesCount ? translate('workspace.people.allCategories') : translate('workspace.people.categoriesCount', {count: visibleCategoriesCount});
    }
    const canEditCategoryVisibility = canWriteMembers && canWriteCategories && !!memberPersonalDetails?.accountID;
    const shouldShowTagVisibility = isBetaEnabled(CONST.BETAS.TAG_VISIBILITY) && isControlPolicy(policy) && !!policy?.areTagsEnabled;
    const canEditTagVisibility = canWriteMembers && canWriteTags && !!memberPersonalDetails?.accountID;
    const {isAccountLocked} = useLockedAccountState();
    const {showLockedAccountModal} = useLockedAccountActions();
    const isCustomAgent = !!details.isCustomAgent;
    // Agents only have a display name, while a member without a name gets their login as one
    const hasDisplayNameSet = !!details.firstName || !!details.lastName || (isCustomAgent && !!details.displayName);
    const canSetDisplayName = !hasDisplayNameSet && isPolicyAdmin(policy, currentUserLogin);
    const shouldShowLocalTime = shouldShowLocalTimeUtil({accountID, timezone: details.timezone, isCustomAgent, isValidated: !!details.validated});

    // Like ProfilePage, your own row only offers Message when your self DM already exists, so we never optimistically create one
    const shouldShowMessageButton = (!isSelectedMemberCurrentUser || !!hasSelfDMReport) && !isAnonymousUser;
    const messageAction = PromotedActions.message({
        reportID: isSelectedMemberCurrentUser ? selfDMReportID : memberChatReportID,
        accountID,
        login: memberLogin,
        personalDetailsByLogin: memberPersonalDetailsByLogin,
        personalDetails,
        currentUserAccountID,
        introSelected,
        isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
        hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
        hasReportActions: hasMemberChatReportActions,
        conciergeChat,
        isSupportalSession,
    });

    const {approvalWorkflows, enforcedApprovalWorkflows, availableMembers, usedApproverEmails, approverPendingActionByMemberEmail, shouldUseApprovalWorkflowRules, rulesCollection} =
        useApprovalWorkflows(policy);

    // The label follows this member's own workflow depth, not the workspace's.
    const memberApprovalWorkflow = enforcedApprovalWorkflows.find((workflow) => workflow.members.some((workflowMember) => workflowMember.email === memberLogin));
    const memberFirstApprover = memberApprovalWorkflow?.approvers.at(0);
    const isApprovalsEnabled = areApprovalsEnabled(policy);
    // An HR or recruiting integration in a read-only approval mode owns the workflows, so the editor rejects manual
    // edits. Keep the row visible for reference but inert, the same way the Workflows tab disables its own actions.
    const shouldAllowApproverEdit = canWriteMembers && !isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules);

    // A Dynamic External Workflow set to hide people takes the whole approval configuration off screen rather than
    // disabling it, so the row follows the Workflows tab and disappears instead of pointing at a Not Found editor.
    const shouldHideApprovalWorkflows = shouldHideDynamicExternalWorkflowPeople(policy);
    const approverLabel = getFirstApproverLabel((memberApprovalWorkflow?.approvers.length ?? 0) > 1, translate, toLocaleOrdinalWithWords);

    const openMemberApprovalWorkflow = () => {
        if (memberFirstApprover?.email && hasApprovalWorkflowForks(memberApprovalWorkflow)) {
            clearApprovalWorkflow();
            Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_FORK.getRoute(policyID, memberFirstApprover.email));
            return;
        }

        const workflowMember = {email: memberLogin, displayName, avatar: details?.avatar};
        // The opening screen previews the enforced chain, without editing the shared source workflow.
        setApprovalWorkflow({
            ...INITIAL_APPROVAL_WORKFLOW,
            action: CONST.APPROVAL_WORKFLOW.ACTION.EDIT,
            approvers: memberApprovalWorkflow?.approvers ?? [],
            originalApprovers: memberApprovalWorkflow?.approvers ?? [],
            isInitialFlow: false,
            members: [workflowMember],
            availableMembers,
            usedApproverEmails,
            memberWorkflow: {policyID, member: workflowMember, isConfirmed: false},
        });

        const backTo = ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policyID, memberFirstApprover?.email ?? memberLogin, undefined, memberLogin);
        if (!memberFirstApprover?.email && !isControlPolicy(policy)) {
            Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias, backTo));
            return;
        }

        Navigation.navigate(backTo);
    };

    useEffect(() => {
        if (isGeneratedAccountID) {
            return;
        }
        openPolicyMemberProfilePage(policyID, accountID);
    }, [policyID, accountID, isGeneratedAccountID]);

    // OpenPolicyMemberProfilePage doesn't return the member's timezone or validated status, which Local time needs
    useEffect(() => {
        if (isGeneratedAccountID) {
            return;
        }
        openPublicProfilePage(accountID);
    }, [accountID, isGeneratedAccountID]);

    // Filter out travel cards — they should not appear on the member profile page
    // as they expose card-level controls and data not intended for workspace admin view.
    const memberCards = workspaceCards
        ? Object.values(workspaceCards).filter((card) => card.accountID === accountID && card.nameValuePairs?.feedCountry !== CONST.TRAVEL.PROGRAM_TRAVEL_US)
        : [];

    const memberBankAccount = isPolicyAdmin(policy) && arePaymentsEnabled(policy) ? memberBankAccounts?.[accountID] : undefined;
    const memberBankIcon = getBankIcon({bankName: memberBankAccount?.bankName, styles});
    const memberBankNameKey = Object.values(CONST.BANK_NAMES).find((bankName) => bankName === memberBankAccount?.bankName?.toLowerCase());
    // the bank name can be an empty string
    const memberBankName = memberBankNameKey ? CONST.BANK_NAMES_USER_FRIENDLY[memberBankNameKey] : memberBankAccount?.bankName || translate('common.bankAccount');

    const isApprover = isPolicyApprover(policy, memberLogin) || isApproverOfOutstandingPolicyReports(accountID, outstandingReportsForPolicy, privateIsArchivedMap);
    const isTechnicalContact = policy?.technicalContact === details?.login;
    const exporters = [
        policy?.connections?.intacct?.config?.export?.exporter,
        policy?.connections?.quickbooksDesktop?.config?.export?.exporter,
        policy?.connections?.quickbooksOnline?.config?.export?.exporter,
        policy?.connections?.xero?.config?.export?.exporter,
        policy?.connections?.netsuite?.options?.config?.exporter,
    ];
    const isUserExporter = exporters.includes(details.login);

    let confirmModalPrompt = translate('workspace.people.removeMembersWarningPrompt', displayName, policyOwnerDisplayName);

    if (isExpensifyCardholder) {
        confirmModalPrompt = translate('workspace.people.removeMemberPromptExpensifyCard', {
            memberName: displayName,
        });
    } else if (isReimburser) {
        confirmModalPrompt = translate('workspace.people.removeMemberPromptReimburser', {
            memberName: displayName,
        });
    } else if (isTechnicalContact) {
        confirmModalPrompt = translate('workspace.people.removeMemberPromptTechContact', {
            memberName: displayName,
            workspaceOwner: policyOwnerDisplayName,
        });
    } else if (isUserExporter) {
        confirmModalPrompt = translate('workspace.people.removeMemberPromptExporter', {
            memberName: displayName,
            workspaceOwner: policyOwnerDisplayName,
        });
    } else if (!isApprover) {
        confirmModalPrompt = translate('workspace.people.removeMemberPrompt', displayName);
    } else if (isApprover) {
        confirmModalPrompt = translate('workspace.people.removeMemberPromptApprover', displayName, policyOwnerDisplayName);
    }

    useEffect(() => {
        if (!prevMember || prevMember?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || member?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            return;
        }
        Navigation.goBack();
    }, [member?.pendingAction, prevMember]);

    // Function to remove a member and close the modal
    const removeMemberAndCloseModal = () => {
        removeMembers(policy, [memberLogin], {[memberLogin]: accountID});
        const previousEmployeesCount = Object.keys(policy?.employeeList ?? {}).length;
        const remainingEmployeeCount = previousEmployeesCount - 1;
        if (remainingEmployeeCount === 1 && policy?.preventSelfApproval) {
            // We can't let the "Prevent Self Approvals" enabled if there's only one workspace user
            setPolicyPreventSelfApproval(policyID, false, policy.preventSelfApproval);
        }
    };

    const removeUser = () => {
        // Fall back to the policy owner, so submitters are still reassigned when personal details aren't loaded.
        const ownerEmail = ownerDetails?.login ?? policy?.owner;

        if (memberLogin && ownerEmail) {
            saveApprovalWorkflowsOnApproversRemoval({
                policy,
                approvalWorkflows,
                removedMemberEmails: [memberLogin],
                ownerEmail,
                ownerDetails,
                rules: rulesCollection,
                shouldUseApprovalWorkflowRules,
                currentUserLogin,
            });
        }

        removeMemberAndCloseModal();
    };

    const showRemoveMemberModal = async () => {
        const result = await showConfirmModal({
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
            title: translate('workspace.people.removeMemberTitle'),
            prompt: confirmModalPrompt,
            confirmText: translate('common.remove'),
            cancelText: translate('common.cancel'),
        });

        if (result.action !== ModalActions.CONFIRM) {
            return;
        }
        removeUser();
    };

    const askForConfirmationToRemove = () => {
        if (isRuleBotEnforcingRules(accountID, policy)) {
            showRuleBotGuardModal('remove', policyID);
            return;
        }
        if (isExpensifyCardholder || isReimburser) {
            showConfirmModal({
                shouldShowCancelButton: false,
                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                title: translate('workspace.people.removeMemberTitle'),
                prompt: confirmModalPrompt,
                confirmText: translate('common.buttonConfirm'),
                cancelText: translate('common.cancel'),
            });
            return;
        }
        showRemoveMemberModal();
    };

    const leaveOrRemoveMember = () => {
        if (isAccountLocked) {
            showLockedAccountModal();
            return;
        }
        if (shouldShowLeave) {
            setIsLeaveFlowActive(true);
            return;
        }
        askForConfirmationToRemove();
    };

    // A custom field keeps its keyboard up when a row is tapped, so it closes first. That also blurs the field, which saves it.
    const navigateAfterKeyboardCloses = (navigate: () => void) => {
        KeyboardUtils.dismiss({afterTransition: navigate});
    };

    const navigateToCategoryVisibility = () => {
        startSpan(CONST.TELEMETRY.SPAN_OPEN_MEMBER_CATEGORY_VISIBILITY, {
            name: CONST.TELEMETRY.SPAN_OPEN_MEMBER_CATEGORY_VISIBILITY,
            op: CONST.TELEMETRY.SPAN_OPEN_MEMBER_CATEGORY_VISIBILITY,
        });
        Navigation.navigate(ROUTES.WORKSPACE_MEMBER_DETAILS_CATEGORY_VISIBILITY.getRoute(policyID, accountID));
    };

    const startChangeOwnershipFlow = () => {
        clearWorkspaceOwnerChangeFlow(policyID);
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_OWNER_CHANGE_CHECK.getRoute(policyID, accountID, 'amountOwed' as ValueOf<typeof CONST.POLICY.OWNERSHIP_ERRORS>)));
    };

    const shouldShowNotFoundPage =
        !member || (member.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && prevMember?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    if (shouldShowNotFoundPage) {
        return <NotFoundPage />;
    }

    const moreMenuOptions: Array<DropdownOption<ValueOf<typeof MORE_MENU_ACTION>>> = [];
    if (shouldShowMessageButton) {
        moreMenuOptions.push({
            value: MORE_MENU_ACTION.MESSAGE,
            text: translate('common.message'),
            icon: icons.CommentBubbles,
            onSelected: messageAction.onSelected,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_MESSAGE,
        });
    }
    if (!isAnonymousUser) {
        moreMenuOptions.push({
            value: MORE_MENU_ACTION.CHAT_HISTORY,
            text: translate(getChatHistoryTranslationKey(isCustomAgent, memberLogin)),
            icon: icons.History,
            onSelected: () => navigateToChatHistory(accountID),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_CHAT_HISTORY,
        });
    }
    if (isSelectedMemberOwner && isCurrentUserAdmin && !isCurrentUserOwner) {
        if (shouldRenderTransferOwnerButton(fundList)) {
            moreMenuOptions.push({
                value: MORE_MENU_ACTION.TRANSFER_OWNER,
                text: translate('workspace.people.transferOwner'),
                icon: icons.Transfer,
                onSelected: startChangeOwnershipFlow,
                disabled: isOffline,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_TRANSFER_OWNER,
            });
        }
    } else if (shouldShowLeave) {
        moreMenuOptions.push({
            value: MORE_MENU_ACTION.LEAVE,
            text: translate('common.leaveWorkspace'),
            icon: icons.Exit,
            onSelected: leaveOrRemoveMember,
            disabled: !canLeave,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_LEAVE_WORKSPACE,
        });
    } else if (canRemoveSelectedMember) {
        moreMenuOptions.push({
            value: MORE_MENU_ACTION.REMOVE,
            text: translate('workspace.people.removeWorkspaceMemberButtonTitle'),
            icon: icons.RemoveMembers,
            onSelected: leaveOrRemoveMember,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_REMOVE,
        });
    }

    const shouldShowWorkArrangement = policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE && isWorkArrangementBetaEnabled;
    const shouldShowApprover = isApprovalsEnabled && !shouldHideApprovalWorkflows;
    const shouldShowExpenseDetails = shouldShowCategoryVisibility || isControlPolicy(policy);
    const memberLoginTextStyle = hasDisplayNameSet ? [styles.textLabelSupporting, styles.lh16] : styles.textHeadline;

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={shouldShowLeave ? CONST.POLICY.POLICY_FEATURE_ACCESS.READ : CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceMemberDetailsPage"
            >
                {isLeaveFlowActive && (
                    <LeaveWorkspaceFlow
                        policyID={policyID}
                        onDismiss={() => setIsLeaveFlowActive(false)}
                        onLeave={goBackFromInvalidPolicy}
                    />
                )}
                <HeaderWithBackButtonAndTitle
                    title={translate('common.member')}
                    subtitle={policy?.name}
                >
                    {moreMenuOptions.length > 0 && (
                        <ButtonWithDropdownMenu
                            onPress={() => {}}
                            shouldAlwaysShowDropdownMenu
                            customText={translate('common.more')}
                            options={moreMenuOptions}
                            isSplitButton={false}
                            wrapperStyle={styles.flexGrow0}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_MORE_DROPDOWN}
                        />
                    )}
                </HeaderWithBackButtonAndTitle>
                <ScrollView
                    ref={scrollViewRef}
                    addBottomSafeAreaPadding
                    // The custom fields scroll themselves above the keyboard. If Android also scrolled to them, the page would move two times.
                    scrollsChildToFocus={false}
                    // Otherwise, while a keyboard is up, the first tap only closes it. That includes taps in a picker's search, as its pop-over renders inside this page.
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={[styles.avatarSectionWrapper, styles.pt1, styles.pb0]}>
                        <OfflineWithFeedback pendingAction={details.pendingFields?.avatar}>
                            <UserAvatar
                                containerStyles={[styles.mb4, styles.noOutline]}
                                source={memberAvatarSource}
                                accountID={accountID}
                                size={CONST.AVATAR_SIZE.XXXX_LARGE}
                                fallbackIcon={fallbackIcon}
                            />
                        </OfflineWithFeedback>
                        <OfflineWithFeedback
                            pendingAction={details.pendingFields?.displayName}
                            style={styles.w100}
                        >
                            {hasDisplayNameSet && (
                                <Text
                                    style={[styles.textHeadline, styles.pre, styles.w100, styles.textAlignCenter, styles.mb2]}
                                    numberOfLines={1}
                                    testID="member-display-name"
                                >
                                    {displayName}
                                </Text>
                            )}
                            <MenuItem.Root
                                shouldAllowTextSelection
                                style={[styles.alignSelfCenter, styles.wAuto, styles.mw100, styles.ph2, styles.pt0, styles.pb1]}
                            >
                                <MenuItem.Row>
                                    <View style={[styles.flex1, styles.ph9]}>
                                        <Text
                                            style={[memberLoginTextStyle, styles.textAlignCenter]}
                                            numberOfLines={1}
                                        >
                                            {memberLoginToCopy}
                                        </Text>
                                    </View>
                                </MenuItem.Row>
                                {/* The copy button sits in the row's padding so showing it on hover doesn't move the centered login */}
                                <View style={[styles.pAbsolute, styles.r0, styles.t0, styles.b0, styles.justifyContentCenter]}>
                                    <MenuItem.Copy value={memberLoginToCopy} />
                                </View>
                            </MenuItem.Root>
                        </OfflineWithFeedback>
                        {(canSetDisplayName || (shouldShowLocalTime && !!details.timezone)) && (
                            <View style={[styles.flexRow, styles.flexWrap, styles.justifyContentCenter, styles.gap2, styles.mt2]}>
                                {canSetDisplayName && (
                                    <Badge
                                        pressable
                                        text={translate('workspace.people.memberDetailsPage.addAName')}
                                        icon={icons.Pencil}
                                        badgeStyles={styles.ml0}
                                        onPress={() => navigateAfterKeyboardCloses(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_MEMBER_DISPLAY_NAME.path)))}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_DISPLAY_NAME}
                                    />
                                )}
                                {shouldShowLocalTime && !!details.timezone && <MemberLocalTimePill timezone={details.timezone} />}
                            </View>
                        )}
                    </View>
                    <MemberDetailsSections>
                        <MemberDetailsSection title={translate('workspace.people.memberDetailsPage.memberDetails')}>
                            <MemberDetailsFieldList>
                                <OfflineWithFeedback
                                    pendingAction={member?.pendingFields?.role}
                                    errors={member?.errorFields?.role}
                                    onClose={() => clearMemberFieldError(policyID, memberLogin, member, 'role')}
                                >
                                    <MemberRoleField
                                        policy={policy}
                                        memberLogin={memberLogin}
                                        accountID={accountID}
                                    />
                                </OfflineWithFeedback>
                                {shouldShowWorkArrangement && (
                                    <OfflineWithFeedback
                                        pendingAction={member?.pendingFields?.hasOfficeWorkArrangement}
                                        errors={member?.errorFields?.hasOfficeWorkArrangement}
                                        onClose={() => clearMemberFieldError(policyID, memberLogin, member, 'hasOfficeWorkArrangement')}
                                    >
                                        <MemberWorkArrangementField
                                            policy={policy}
                                            memberLogin={memberLogin}
                                            accountID={accountID}
                                            canEdit={canWriteMembers}
                                        />
                                    </OfflineWithFeedback>
                                )}
                                {shouldShowOfficeLocation && (
                                    <OfflineWithFeedback
                                        pendingAction={member?.pendingFields?.officeID}
                                        errors={member?.errorFields?.officeID}
                                        onClose={() => clearMemberFieldError(policyID, memberLogin, member, 'officeID')}
                                    >
                                        <MemberOfficeLocationField
                                            policy={policy}
                                            memberLogin={memberLogin}
                                            accountID={accountID}
                                            canEdit={canChangeOfficeLocation}
                                        />
                                    </OfflineWithFeedback>
                                )}
                                {shouldShowTravelSettings && (
                                    <OfflineWithFeedback pendingAction={member?.pendingFields?.canUseTravel}>
                                        <MemberTravelAccessField
                                            policy={policy}
                                            memberLogin={memberLogin}
                                            accountID={accountID}
                                            canEdit={canChangeTravelSettings}
                                        />
                                    </OfflineWithFeedback>
                                )}
                            </MemberDetailsFieldList>
                        </MemberDetailsSection>
                        {shouldShowApprover && (
                            <MemberDetailsSection title={translate('workspace.people.memberDetailsPage.workflow')}>
                                <MemberDetailsFieldList>
                                    <OfflineWithFeedback
                                        pendingAction={approverPendingActionByMemberEmail[memberLogin]}
                                        errors={member?.errorFields?.submitsTo}
                                        onClose={() => clearMemberApproverError(policyID, memberLogin, shouldUseApprovalWorkflowRules ? rulesCollection : undefined)}
                                    >
                                        <DropdownFieldRow
                                            name={approverLabel}
                                            valueComponent={
                                                !!memberFirstApprover && (
                                                    <UserPill
                                                        avatar={memberFirstApprover.avatar}
                                                        displayName={memberFirstApprover.displayName}
                                                        email={memberFirstApprover.email}
                                                        style={styles.userPillStandalone}
                                                    />
                                                )
                                            }
                                            hasValueComponent={!!memberFirstApprover}
                                            accessibilityLabel={memberFirstApprover ? `${approverLabel}, ${memberFirstApprover.displayName}` : approverLabel}
                                            onPress={() => navigateAfterKeyboardCloses(openMemberApprovalWorkflow)}
                                            isInteractive={shouldAllowApproverEdit}
                                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.DETAILS_APPROVER}
                                            testID="member-approver-menu-item"
                                        />
                                    </OfflineWithFeedback>
                                </MemberDetailsFieldList>
                            </MemberDetailsSection>
                        )}
                        {shouldShowExpenseDetails && (
                            <MemberDetailsSection title={translate('workspace.people.memberDetailsPage.expenseDetails')}>
                                <MemberDetailsFieldList>
                                    {shouldShowCategoryVisibility && (
                                        <OfflineWithFeedback
                                            pendingAction={member?.pendingFields?.categoryVisibility}
                                            errors={member?.errorFields?.categoryVisibility}
                                            onClose={() => clearPolicyMemberCategoryVisibilityError(policyID, memberLogin)}
                                        >
                                            <DropdownFieldRow
                                                name={translate('workspace.people.categoryVisibility')}
                                                value={categoryVisibilityTitle}
                                                onPress={() => navigateAfterKeyboardCloses(navigateToCategoryVisibility)}
                                                linkRoute={ROUTES.WORKSPACE_MEMBER_DETAILS_CATEGORY_VISIBILITY.getRoute(policyID, accountID)}
                                                isInteractive={canEditCategoryVisibility}
                                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.CATEGORY_VISIBILITY}
                                                testID="member-category-visibility-menu-item"
                                            />
                                        </OfflineWithFeedback>
                                    )}
                                    {shouldShowTagVisibility && (
                                        <MemberTagVisibilityFields
                                            policyID={policyID}
                                            policy={policy}
                                            memberLogin={memberLogin}
                                            accountID={accountID}
                                            member={member}
                                            canEdit={canEditTagVisibility}
                                        />
                                    )}
                                    {isControlPolicy(policy) && (
                                        <>
                                            <MemberCustomField
                                                policyID={policyID}
                                                memberLogin={memberLogin}
                                                member={member}
                                                customFieldType="customField1"
                                                canEdit={canWriteMembers}
                                                parentScrollViewRef={scrollViewRef}
                                            />
                                            <MemberCustomField
                                                policyID={policyID}
                                                memberLogin={memberLogin}
                                                member={member}
                                                customFieldType="customField2"
                                                canEdit={canWriteMembers}
                                                parentScrollViewRef={scrollViewRef}
                                            />
                                        </>
                                    )}
                                </MemberDetailsFieldList>
                            </MemberDetailsSection>
                        )}
                        {memberCards.length > 0 && (
                            <MemberDetailsSection title={translate('walletPage.assignedCards')}>
                                {memberCards.map((memberCard) => (
                                    <OfflineWithFeedback
                                        key={memberCard.cardID}
                                        errorRowStyles={styles.ph5}
                                        errors={memberCard.errors}
                                        pendingAction={memberCard.pendingAction}
                                    >
                                        <AssignedCardRow
                                            card={memberCard}
                                            onSelect={(cardDetailsRoute) => navigateAfterKeyboardCloses(() => Navigation.navigate(cardDetailsRoute))}
                                        />
                                    </OfflineWithFeedback>
                                ))}
                            </MemberDetailsSection>
                        )}
                        {!!memberBankAccount && (
                            <MemberDetailsSection title={translate('common.bankAccount')}>
                                <MenuItem.Root>
                                    <MenuItem.Row>
                                        <MenuItem.Leading>
                                            <Icon
                                                src={memberBankIcon.icon}
                                                width={memberBankIcon.iconSize}
                                                height={memberBankIcon.iconSize}
                                                additionalStyles={memberBankIcon.iconStyles}
                                            />
                                        </MenuItem.Leading>
                                        <MenuItem.Content>
                                            <MenuItem.Title forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>{memberBankName}</MenuItem.Title>
                                            {!!memberBankAccount.bankAccountLastFour && (
                                                <MenuItem.Description forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}>
                                                    {translate('workspace.people.memberDetailsPage.bankAccountEndingIn', {lastFour: memberBankAccount.bankAccountLastFour})}
                                                </MenuItem.Description>
                                            )}
                                        </MenuItem.Content>
                                    </MenuItem.Row>
                                </MenuItem.Root>
                            </MemberDetailsSection>
                        )}
                    </MemberDetailsSections>
                </ScrollView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyAndFullscreenLoading(WorkspaceMemberDetailsPage);
