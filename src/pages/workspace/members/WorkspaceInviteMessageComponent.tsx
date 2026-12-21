import MultiAccountAvatar from '@components/Avatar/connected/MultiAccountAvatar';
import {AvatarTooltipsProvider} from '@components/Avatar/tooltips/AvatarTooltipContext';
import CheckboxWithLabel from '@components/CheckboxWithLabel';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useBeforeRemove from '@hooks/useBeforeRemove';
import useConfirmModal from '@hooks/useConfirmModal';
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import usePersonalDetailByLogin, {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues} from '@libs/actions/FormActions';
import {openExternalLink} from '@libs/actions/Link';
import {
    addMembersToWorkspace,
    clearInviteDraft,
    clearWorkspaceInviteApproverDraft,
    clearWorkspaceInviteCategoryVisibilityDraft,
    clearWorkspaceInviteRoleDraft,
    clearWorkspaceInviteWorkArrangementDraft,
    setWorkspaceInviteMembersDraft,
} from '@libs/actions/Policy/Member';
import {setWorkspaceInviteMessageDraft} from '@libs/actions/Policy/Policy';
import {callIfAuthenticated} from '@libs/actions/Session';
import {clearApprovalWorkflow, saveFastEditApprovalWorkflow, setApprovalWorkflowMembers, setApprovalWorkflowPendingInviteMembers} from '@libs/actions/Workflow';
import {getEnabledCategoriesCount} from '@libs/CategoryUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getAssignableOfficeLocations, getMemberOfficeLocation} from '@libs/OfficeLocationUtils';
import {getNewAccountIDsAndLogins, getPersonalDetailsForAccountIDs, getPersonalDetailsOnyxDataForOptimisticUsers, temporaryGetDisplayNameOrDefault} from '@libs/PersonalDetailsUtils';
import {
    canMemberAssignElevatedRole,
    canMemberAssignRole,
    canRoleCreateExpenses,
    canSetInvitedMembersCategoryVisibility,
    getDefaultApprover,
    getMemberAccountIDsForWorkspace,
    goBackFromInvalidPolicy,
    hasDynamicExternalWorkflow,
    isControlPolicy,
    isPolicyAdmin,
    isSubmitPolicy,
    isWorkspaceProvisionedForTravel,
    shouldHideDynamicExternalWorkflowPeople,
    tryNavigateToSubmitWorkspaceUpgrade,
} from '@libs/PolicyUtils';
import {getAllPolicyExpenseChatReportActions} from '@libs/ReportUtils';
import {startSpan} from '@libs/telemetry/activeSpans';
import updateMultilineInputRange from '@libs/updateMultilineInputRange';
import {getSearchParamFromPath} from '@libs/Url';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import AccessOrNotFoundWrapper from '@src/pages/workspace/AccessOrNotFoundWrapper';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route as Routes} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/WorkspaceInviteMessageForm';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type Policy from '@src/types/onyx/Policy';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxEntry} from 'react-native-onyx';

import policyCategoriesVisibilitySelector from '@selectors/PolicyCategories';
import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {Keyboard, View} from 'react-native';
import Onyx from 'react-native-onyx';

type WorkspaceInviteMessageComponentProps = {
    policy: OnyxEntry<Policy>;
    policyID: string;
    backTo: Routes | undefined;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    shouldShowTooltip?: boolean;
    shouldShowBackButton?: boolean;
    shouldShowMemberNames?: boolean;
    isInviteNewMemberStep?: boolean;
    goToNextStep?: () => void;
};

function WorkspaceInviteMessageComponent({
    policy,
    policyID,
    backTo,
    currentUserPersonalDetails,
    shouldShowTooltip = true,
    shouldShowBackButton = true,
    shouldShowMemberNames = true,
    isInviteNewMemberStep = false,
    goToNextStep,
}: WorkspaceInviteMessageComponentProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber, localeCompare} = useLocalize();
    const {showConfirmModal} = useConfirmModal();
    const {isBetaEnabled} = usePermissions();
    const policyName = policy?.name;

    const backToPath = typeof backTo === 'string' ? (backTo.split('?').at(0) ?? '') : '';
    const isWorkflowApprovalExpensesFromRoute = backToPath.endsWith('/expenses-from');
    const headerTitle = isWorkflowApprovalExpensesFromRoute ? translate('workflowsExpensesFromPage.title') : translate('workspace.inviteMessage.confirmDetails');
    const subtitle = isWorkflowApprovalExpensesFromRoute ? undefined : policyName;

    const [formData] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM_DRAFT);
    const [allPersonalDetails] = useAllPersonalDetails();
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const [allReportActions] = useOnyx(ONYXKEYS.COLLECTION.REPORT_ACTIONS);
    const [shouldClearWorkflowOnDismiss] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW, {selector: (workflow) => !!(workflow?.isInitialFlow || workflow?.isFastEdit)});

    const hasSubmittedWorkflowInvitationRef = useRef(false);

    useBeforeRemove((event) => {
        if (!isWorkflowApprovalExpensesFromRoute) {
            return;
        }
        setApprovalWorkflowPendingInviteMembers(null);
        setWorkspaceInviteMembersDraft(policyID, {});
        const actionType = event.data.action.type;
        // Back returns to the picker, which still owns the workflow draft and invitation settings.
        const isReturningToPicker = actionType === CONST.NAVIGATION.ACTION_TYPE.GO_BACK || actionType === CONST.NAVIGATION.ACTION_TYPE.POP;
        if (hasSubmittedWorkflowInvitationRef.current || isReturningToPicker) {
            return;
        }
        clearInviteDraft(policyID);
        if (shouldClearWorkflowOnDismiss) {
            clearApprovalWorkflow();
        }
    });

    const [welcomeNote, setWelcomeNote] = useState<string>();
    const {inputCallbackRef, inputRef} = useAutoFocusInput();

    const [invitedEmailsToAccountIDsDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT}${policyID}`);
    const [workspaceInviteMessageDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MESSAGE_DRAFT}${policyID}`);
    const [workspaceInviteWorkArrangementDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT}${policyID}`);
    const [workspaceInviteRoleDraftFromOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT}${policyID}`);
    const currentUserLogin = currentUserPersonalDetails.login ?? '';
    const canManageUserRole = canMemberAssignRole(policy, currentUserLogin, CONST.POLICY.ROLE.USER);
    const canChangeInviteRole = !isSubmitPolicy(policy) && canMemberAssignElevatedRole(policy, currentUserLogin);
    const fallbackInviteRole = canManageUserRole ? CONST.POLICY.ROLE.USER : CONST.POLICY.ROLE.AUDITOR;
    // Card assignment invite steps require cardholders to create expenses, so ignore draft roles without that permission.
    const isDraftRoleAllowed = !isInviteNewMemberStep || canRoleCreateExpenses(workspaceInviteRoleDraftFromOnyx);
    const draftInviteRole =
        workspaceInviteRoleDraftFromOnyx && isDraftRoleAllowed && canMemberAssignRole(policy, currentUserLogin, workspaceInviteRoleDraftFromOnyx)
            ? workspaceInviteRoleDraftFromOnyx
            : fallbackInviteRole;
    // Submit workspaces only allow inviting editors, so default the invite role accordingly when no draft is set.
    // The backend ignores any other role for Submit workspaces, but defaulting here keeps the UI honest before submit.
    const workspaceInviteRoleDraft = isSubmitPolicy(policy) ? CONST.POLICY.ROLE.EDITOR : draftInviteRole;
    const defaultApprover = getDefaultApprover(policy);
    const [approverDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT}${policyID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, {selector: policyCategoriesVisibilitySelector});
    const [categoryVisibilityDraft] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT}${policyID}`);
    const shouldShowCategoryVisibilityRow = canSetInvitedMembersCategoryVisibility(policy);
    // A lazy-loaded workspace may only have some of its categories, so the complete list is read here too.
    const {isLoadingCompletePolicyCategories} = useLoadPolicyCategories(shouldShowCategoryVisibilityRow ? policyID : undefined);
    // With no enabled category there's nothing to limit the new members to, so the row stays empty like on a member's
    // details page, and the invite ignores an earlier choice instead of waiting for a category the admin can't pick.
    // Until the complete list arrives, the workspace counts as having categories.
    const hasEnabledCategories = isLoadingCompletePolicyCategories || getEnabledCategoriesCount(policyCategories) > 0;
    // Another admin can disable, rename or delete a chosen category while this page is open, and the invite can only
    // limit the new members to enabled categories, so the row and the invite count only those.
    const categoryVisibilityDraftNames = hasEnabledCategories ? categoryVisibilityDraft?.filter((categoryName) => !!policyCategories?.[categoryName]?.enabled) : undefined;
    // A member needs at least one category, so once every chosen category is gone the row asks the admin to pick again
    const hasNoChosenCategoryLeft = categoryVisibilityDraftNames?.length === 0;
    let categoryVisibilityValue = '';
    if (categoryVisibilityDraftNames) {
        categoryVisibilityValue = translate('workspace.people.categoriesCount', {count: categoryVisibilityDraftNames.length});
    } else if (hasEnabledCategories) {
        categoryVisibilityValue = translate('workspace.people.allCategories');
    }
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const workspaceInviteApproverDraft = approverDraft ?? defaultApprover;
    const approverDetails = usePersonalDetailByLogin(workspaceInviteApproverDraft);
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(policy?.employeeList ?? {}));

    // `approvalMode` can drift from the actual workflow structure because it is updated optimistically.
    // Dynamic external workflows that hide people also have no selectable approver.
    const {isAdvanceApproval, rulesCollection, shouldUseApprovalWorkflowRules} = useApprovalWorkflows(policy);

    // Dynamic External Workflow also routes by each member's approver, even when the derived workflows look basic.
    const isDynamicExternalApproval = hasDynamicExternalWorkflow(policy) && isControlPolicy(policy);
    const shouldShowApproverRow = (isAdvanceApproval || isDynamicExternalApproval) && !!policy?.areWorkflowsEnabled && !shouldHideDynamicExternalWorkflowPeople(policy);
    const shouldShowWorkArrangement =
        isBetaEnabled(CONST.BETAS.COMMUTER_EXCLUSIONS_ARRANGEMENTS) && policy?.commuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE;
    const selectedHasOfficeWorkArrangement = workspaceInviteWorkArrangementDraft ?? policy?.commuterExclusions?.isOfficeWorkArrangement ?? true;
    const officeLocations = getAssignableOfficeLocations(policy, translate, localeCompare);
    const selectedWorkArrangementLabel = translate(selectedHasOfficeWorkArrangement ? 'workspace.people.officeBased' : 'workspace.people.noRegularWorkspace');
    // Invitees have no office of their own yet, so office-based ones commute to the primary office
    const defaultOfficeLabel = selectedHasOfficeWorkArrangement && officeLocations.length > 1 ? getMemberOfficeLocation(officeLocations, undefined)?.name : undefined;

    const shouldShowTravelCheckbox = isBetaEnabled(CONST.BETAS.TRAVEL_MEMBER_ACCESS) && isWorkspaceProvisionedForTravel(policy?.travelSettings) && isPolicyAdmin(policy, currentUserLogin);
    // Invitees follow the workspace's new member travel setting, which counts as on until an admin turns it off
    const shouldTurnOnTravelByDefault = policy?.travelSettings?.autoEnableNewMembers !== false;
    const [travelChoice, setTravelChoice] = useState<boolean>();
    const shouldTurnOnTravel = travelChoice ?? shouldTurnOnTravelByDefault;

    const isApproverValid = !!workspaceInviteApproverDraft && workspaceInviteApproverDraft in (policy?.employeeList ?? {});
    const validatedApprover = isApproverValid ? workspaceInviteApproverDraft : undefined;

    const navigateToApproverPage = () => {
        Navigation.navigate(ROUTES.WORKSPACE_INVITE_MESSAGE_APPROVER.getRoute(policyID, Navigation.getActiveRoute()));
    };

    const navigateToWorkArrangementPage = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE_WORK_ARRANGEMENT.path));
    };

    const navigateToCategoryVisibilityPage = () => {
        startSpan(CONST.TELEMETRY.SPAN_OPEN_INVITE_CATEGORY_VISIBILITY, {
            name: CONST.TELEMETRY.SPAN_OPEN_INVITE_CATEGORY_VISIBILITY,
            op: CONST.TELEMETRY.SPAN_OPEN_INVITE_CATEGORY_VISIBILITY,
        });
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE_MESSAGE_CATEGORY_VISIBILITY.path));
    };

    const personalDetailsOfInvitedEmails = getPersonalDetailsForAccountIDs(Object.values(invitedEmailsToAccountIDsDraft ?? {}), allPersonalDetails ?? {});
    // Many people can be invited at once, so the invited logins are indexed by accountID instead of being searched for each name
    const invitedLoginByAccountID = new Map<number, string>();
    for (const [login, accountID] of Object.entries(invitedEmailsToAccountIDsDraft ?? {})) {
        if (!invitedLoginByAccountID.has(accountID)) {
            invitedLoginByAccountID.set(accountID, login);
        }
    }
    const memberNames = Object.values(personalDetailsOfInvitedEmails)
        .map((personalDetail) => {
            const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: personalDetail, defaultValue: '', shouldFallbackToHidden: false, translate, formatPhoneNumber});
            if (displayName) {
                return displayName;
            }

            // We don't have login details for users who are not in the database yet
            // So we need to fallback to their login from the invitedEmailsToAccountIDsDraft
            return invitedLoginByAccountID.get(personalDetail.accountID);
        })
        .join(', ');

    const welcomeNoteSubject = `# ${currentUserPersonalDetails?.displayName ?? ''} invited you to ${policy?.name ?? 'a workspace'}`;

    const getDefaultWelcomeNote = () => {
        return formData?.[INPUT_IDS.WELCOME_MESSAGE] ?? workspaceInviteMessageDraft ?? translate('workspace.common.welcomeNote');
    };

    useEffect(() => {
        if (!isEmptyObject(invitedEmailsToAccountIDsDraft)) {
            setWelcomeNote(getDefaultWelcomeNote());
            return;
        }
        if (isEmptyObject(policy)) {
            return;
        }

        if (goToNextStep) {
            setWelcomeNote(getDefaultWelcomeNote());
            return;
        }

        Navigation.goBack(backTo);

        // Sending the invitation clears `invitedEmailsToAccountIDsDraft`, so opening this page with an empty draft means
        // the invitation was already sent and we navigate back to the members screen
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the drafts are only read once, when the page opens
    }, []);

    const sendInvitation = async () => {
        Keyboard.dismiss();
        const categoryNames = shouldShowCategoryVisibilityRow ? categoryVisibilityDraftNames : undefined;
        // A member needs at least one category, so an invite whose chosen categories are all gone waits for the admin to pick again
        if (categoryNames?.length === 0) {
            showConfirmModal({
                title: translate('workspace.people.categoryVisibilityRequiredModal.title'),
                prompt: translate('workspace.people.categoryVisibilityRequiredModal.description'),
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }

        const filteredReportActions = getAllPolicyExpenseChatReportActions(allReports, allReportActions);
        const policyMemberAccountIDs = Object.values(getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails, false, false));
        // Unlike the announce room, category visibility includes members with errors, so limiting the invitees doesn't take
        // a category away from them too.
        const categoryVisibilityMemberAccountIDs = categoryNames ? Object.values(getMemberAccountIDsForWorkspace(policy?.employeeList, employeePersonalDetails, true, false)) : undefined;
        const {newAccountIDs, newLogins} = getNewAccountIDsAndLogins(invitedEmailsToAccountIDsDraft, allPersonalDetails);
        // Please see https://github.com/Expensify/App/blob/main/README.md#Security for more details
        // See https://github.com/Expensify/App/blob/main/README.md#workspace, we set conditions about who can leave the workspace
        addMembersToWorkspace(
            invitedEmailsToAccountIDsDraft ?? {},
            getPersonalDetailsOnyxDataForOptimisticUsers(newLogins, newAccountIDs, formatPhoneNumber),
            `${welcomeNoteSubject}\n\n${welcomeNote}`,
            policy,
            policyMemberAccountIDs,
            workspaceInviteRoleDraft,
            {
                accountID: currentUserPersonalDetails?.accountID,
                displayName: currentUserPersonalDetails?.displayName,
                email: currentUserPersonalDetails.email,
                avatar: currentUserPersonalDetails?.avatar,
            },
            filteredReportActions,
            {
                approverEmail: shouldShowApproverRow ? validatedApprover : undefined,
                hasOfficeWorkArrangement: shouldShowWorkArrangement ? selectedHasOfficeWorkArrangement : undefined,
                policyCategories,
                categoryNames,
                categoryVisibilityMemberAccountIDs,
                canUseTravel: shouldShowTravelCheckbox && shouldTurnOnTravel !== shouldTurnOnTravelByDefault ? shouldTurnOnTravel : undefined,
            },
        );
        setWorkspaceInviteMessageDraft(policyID, welcomeNote ?? null);
        clearWorkspaceInviteWorkArrangementDraft(policyID);
        clearDraftValues(ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM);

        if (goToNextStep) {
            goToNextStep();
            return;
        }

        if (isWorkflowApprovalExpensesFromRoute) {
            hasSubmittedWorkflowInvitationRef.current = true;
            const approvalWorkflowDraft = await Onyx.get(ONYXKEYS.APPROVAL_WORKFLOW);
            const approvalWorkflow = approvalWorkflowDraft?.pendingInviteMembers ? {...approvalWorkflowDraft, members: approvalWorkflowDraft.pendingInviteMembers} : approvalWorkflowDraft;
            const nestedBackTo = getSearchParamFromPath(backTo?.toString() ?? '', 'backTo');
            if (nestedBackTo) {
                if (approvalWorkflowDraft?.pendingInviteMembers) {
                    setApprovalWorkflowMembers(approvalWorkflowDraft.pendingInviteMembers);
                }
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the nested backTo is a route string read from the backTo URL, and no check can prove it is a known route
                Navigation.goBack(nestedBackTo as Routes);
            } else if (approvalWorkflow?.isFastEdit) {
                const invitedEmails = new Set(Object.keys(invitedEmailsToAccountIDsDraft ?? {}));
                const shouldExcludeInvitedMembers = shouldShowApproverRow && !!approverDraft && !!validatedApprover && validatedApprover !== approvalWorkflow.approvers.at(0)?.email;
                // An explicit approver choice owns the invited members. Saving them with the edited workflow would overwrite that choice.
                const approvalWorkflowToSave = shouldExcludeInvitedMembers
                    ? {...approvalWorkflow, members: approvalWorkflow.members.filter((member) => !invitedEmails.has(member.email))}
                    : approvalWorkflow;
                Navigation.goBack(ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID), {
                    afterTransition: () =>
                        saveFastEditApprovalWorkflow({
                            approvalWorkflow: approvalWorkflowToSave,
                            policy,
                            rules: rulesCollection,
                            shouldUseApprovalWorkflowRules,
                            currentUserLogin,
                        }),
                });
            } else {
                if (approvalWorkflowDraft?.pendingInviteMembers) {
                    setApprovalWorkflowMembers(approvalWorkflowDraft.pendingInviteMembers);
                }
                // forceReplace so the invite page is removed from the stack. Otherwise it stays
                // underneath the Approver page and an iOS swipe-back reopens the invite confirm page.
                Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, 0), {forceReplace: true});
            }
            return;
        }

        if (backTo?.endsWith('members')) {
            Navigation.dismissModal();
            return;
        }

        Navigation.dismissModal({
            afterTransition: () => Navigation.navigate(ROUTES.WORKSPACE_MEMBERS.getRoute(policyID)),
        });
    };

    /** Opens privacy url as an external link */
    const openPrivacyURL = (event: PressEvent | undefined) => {
        event?.preventDefault();
        openExternalLink(CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL);
    };

    const validate = (): FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM> => {
        const errorFields: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM> = {};
        if (isEmptyObject(invitedEmailsToAccountIDsDraft)) {
            errorFields.welcomeMessage = translate('workspace.inviteMessage.inviteNoMembersError');
        }
        return errorFields;
    };

    const invitingMemberEmail = Object.keys(invitedEmailsToAccountIDsDraft ?? {}).at(0) ?? '';
    const invitingMemberDetails = usePersonalDetailByLogin(invitingMemberEmail);
    // formatPhoneNumber replaces spaces with a non-breaking space unconditionally, even for strings it otherwise
    // returns unchanged, so an ordinary multi-word display name would get its spaces silently swapped. Only format
    // when the display name is actually an SMS login.
    const invitingMemberName = Str.isSMSLogin(invitingMemberDetails?.displayName ?? '')
        ? formatPhoneNumber(invitingMemberDetails?.displayName ?? '')
        : (invitingMemberDetails?.displayName ?? '');
    const invitingMemberTitle = invitingMemberName && invitingMemberName !== invitingMemberEmail ? invitingMemberName : formatPhoneNumber(invitingMemberEmail);
    const approverName = temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: approverDetails,
        defaultValue: workspaceInviteApproverDraft,
        shouldFallbackToHidden: false,
        translate,
        formatPhoneNumber,
    });

    useEffect(() => {
        return () => {
            clearWorkspaceInviteRoleDraft(policyID);
            clearWorkspaceInviteApproverDraft(policyID);
            clearWorkspaceInviteCategoryVisibilityDraft(policyID);
            clearWorkspaceInviteWorkArrangementDraft(policyID);
        };
    }, [policyID]);

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.MEMBERS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            fullPageNotFoundViewProps={{subtitleKey: isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized', onLinkPress: goBackFromInvalidPolicy}}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceInviteMessageComponent"
                shouldEnableMaxHeight
            >
                {shouldShowBackButton && (
                    <HeaderWithBackButtonAndTitle
                        title={headerTitle}
                        subtitle={subtitle}
                        onBackButtonPress={() => Navigation.goBack(backTo)}
                    />
                )}
                <FormProvider
                    style={[styles.flexGrow1, styles.ph5]}
                    formID={ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM}
                    validate={validate}
                    onSubmit={sendInvitation}
                    submitButtonText={translate('common.invite')}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    {(isInviteNewMemberStep || isWorkflowApprovalExpensesFromRoute) && (
                        <Text style={[styles.textHeadlineLineHeightXXL, styles.mv3]}>{translate('workspace.card.issueNewCard.inviteNewMember')}</Text>
                    )}
                    <View style={[styles.mv4, styles.justifyContentCenter, styles.alignItemsCenter]}>
                        <AvatarTooltipsProvider isEnabled={shouldShowTooltip}>
                            <MultiAccountAvatar
                                size={CONST.AVATAR_SIZE.XXX_LARGE}
                                accountIDs={Object.values(invitedEmailsToAccountIDsDraft ?? {})}
                                horizontalOptions={{
                                    maxRows: 2,
                                }}
                                invitedEmailsToAccountIDs={invitedEmailsToAccountIDsDraft}
                            />
                        </AvatarTooltipsProvider>
                    </View>
                    <View style={styles.mb3}>
                        <View style={[styles.mhn5, styles.mb3]}>
                            {isInviteNewMemberStep && (
                                <MenuItemField
                                    name={translate('common.member')}
                                    value={invitingMemberTitle}
                                />
                            )}
                            {shouldShowMemberNames && !isInviteNewMemberStep && (
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.INVITE_MESSAGE_MEMBERS}
                                    name={translate('common.members')}
                                    value={memberNames}
                                    numberOfLinesValue={2}
                                    onPress={() => {
                                        Navigation.goBack(backTo);
                                    }}
                                />
                            )}
                            <MenuItemField
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.INVITE_MESSAGE_ROLE}
                                name={translate('common.role')}
                                onPress={
                                    canChangeInviteRole
                                        ? () => {
                                              if (tryNavigateToSubmitWorkspaceUpgrade(policy, true, CONST.UPGRADE_FEATURE_INTRO_MAPPING.roles.alias, Navigation.getActiveRoute())) {
                                                  return;
                                              }
                                              Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_INVITE_MESSAGE_ROLE.getRoute(isInviteNewMemberStep)));
                                          }
                                        : undefined
                                }
                                value={translate(`workspace.common.roleName`, workspaceInviteRoleDraft)}
                            />
                            {!!shouldShowApproverRow && (
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.INVITE_MESSAGE_APPROVER}
                                    name={translate('workflowsPage.approver')}
                                    onPress={navigateToApproverPage}
                                    value={approverName}
                                />
                            )}
                            {shouldShowCategoryVisibilityRow && (
                                <MenuItem.Root
                                    onPress={callIfAuthenticated(navigateToCategoryVisibilityPage, session)}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.INVITE_MESSAGE_CATEGORY_VISIBILITY}
                                >
                                    <MenuItemField.Row
                                        name={translate('workspace.people.categoryVisibility')}
                                        value={categoryVisibilityValue}
                                    >
                                        {hasNoChosenCategoryLeft && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                                        <MenuItem.Chevron />
                                    </MenuItemField.Row>
                                    {hasNoChosenCategoryLeft && (
                                        <MenuItem.HelpText
                                            isError
                                            message={translate('workspace.people.categoryVisibilityRequiredModal.title')}
                                        />
                                    )}
                                </MenuItem.Root>
                            )}
                            {shouldShowWorkArrangement && (
                                <MenuItemField
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.MEMBERS.INVITE_MESSAGE_WORK_ARRANGEMENT}
                                    name={translate('workspace.people.workArrangement')}
                                    onPress={navigateToWorkArrangementPage}
                                    value={defaultOfficeLabel ? `${selectedWorkArrangementLabel}, ${defaultOfficeLabel}` : selectedWorkArrangementLabel}
                                />
                            )}
                        </View>
                        {shouldShowTravelCheckbox && (
                            <CheckboxWithLabel
                                style={styles.mb5}
                                label={translate('workspace.inviteMessage.turnOnTravel')}
                                accessibilityLabel={translate('workspace.inviteMessage.turnOnTravel')}
                                value={shouldTurnOnTravel}
                                onInputChange={(isChecked) => setTravelChoice(!!isChecked)}
                            />
                        )}
                        <View style={[styles.mb3]}>
                            <Text style={[styles.textSupportingNormal]}>{translate('workspace.inviteMessage.inviteMessagePrompt')}</Text>
                        </View>
                        <InputWrapper
                            InputComponent={TextInput}
                            role={CONST.ROLE.PRESENTATION}
                            inputID={INPUT_IDS.WELCOME_MESSAGE}
                            label={translate('workspace.inviteMessage.personalMessagePrompt')}
                            accessibilityLabel={translate('workspace.inviteMessage.personalMessagePrompt')}
                            autoComplete="off"
                            type="markdown"
                            autoCorrect={false}
                            autoGrowHeight
                            maxAutoGrowHeight={variables.textInputAutoGrowMaxHeight}
                            value={welcomeNote}
                            onChangeText={(text: string) => {
                                setWelcomeNote(text);
                            }}
                            ref={(element: AnimatedTextInputRef | null) => {
                                if (!element) {
                                    return;
                                }
                                if (!inputRef.current) {
                                    updateMultilineInputRange(element);
                                }
                                inputCallbackRef(element);
                            }}
                            shouldSaveDraft
                        />
                        <PressableWithoutFeedback
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.INVITE_MESSAGE_PRIVACY_LINK}
                            onPress={openPrivacyURL}
                            role={CONST.ROLE.LINK}
                            accessibilityLabel={translate('common.privacy')}
                            href={CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}
                            style={[styles.mt6, styles.alignSelfStart]}
                        >
                            <View style={[styles.flexRow]}>
                                <Text style={[styles.mr1, styles.label, styles.link]}>{translate('common.privacy')}</Text>
                            </View>
                        </PressableWithoutFeedback>
                    </View>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceInviteMessageComponent;
