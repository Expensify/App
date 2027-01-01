import ApprovalWorkflowSection from '@components/ApprovalWorkflowSection';
import Button from '@components/Button';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import RenderHTML from '@components/RenderHTML';
import FilterSearchInput from '@components/SearchBar/FilterSearchInput';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useChatWithAgent from '@hooks/useChatWithAgent';
import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDebouncedAccessibilityAnnouncement from '@hooks/useDebouncedAccessibilityAnnouncement';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSearchResults from '@hooks/useSearchResults';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearPolicyErrorField, setWorkspaceApprovalMode} from '@libs/actions/Policy/Policy';
import {clearApprovalWorkflow, clearApprovalWorkflowRulesErrors, initializeApprovalCreationDraft, selectApprovalWorkflowForEdit} from '@libs/actions/Workflow';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {getHRFinalApprover, isHRAdvancedMode} from '@libs/merge/HRUtils';
import {isRecruitingAdvancedMode} from '@libs/merge/RecruitingUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {getAllPersonalDetails} from '@libs/PersonalDetailsStore';
import {getApprovalWorkflow, hasDynamicExternalWorkflow, isControlPolicy, isGroupPolicy, isSubmitPolicy, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import tokenizedSearch from '@libs/tokenizedSearch';
import {getApprovalsUpgradeRoute, getApprovalWorkflowSource, hasApprovalWorkflowForks, isApprovalWorkflowLockedByIntegration, sortApprovalWorkflowsByErrors} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';

import {Str} from 'expensify-common';
import React, {useDeferredValue, useEffect, useState} from 'react';
import {View} from 'react-native';

import WorkflowsSectionCard from './WorkflowsSectionCard';

type WorkflowsApprovalsTabProps = {
    policyID: string;
};

function WorkflowNoResultsView({message, shouldShow, searchValue}: {message: string; shouldShow: boolean; searchValue: string}) {
    const styles = useThemeStyles();

    useDebouncedAccessibilityAnnouncement(message, shouldShow, searchValue);

    if (!shouldShow) {
        return null;
    }

    return (
        <View style={[styles.pt6, styles.pb5]}>
            <Text
                style={[styles.textNormal, styles.colorMuted]}
                aria-hidden
            >
                {message}
            </Text>
        </View>
    );
}

// Bordered "Load more" card matching the workflow rows: the whole card is the tap target and gets the row-hover state.
function WorkflowsLoadMoreCard({count, onPress}: {count: number; onPress: () => void}) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['CircularArrowBackwards']);
    const label = translate('workflowsPage.loadMoreWorkflows', {count});

    return (
        <PressableWithFeedback
            accessibilityLabel={label}
            role={CONST.ROLE.BUTTON}
            onPress={onPress}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.LOAD_MORE_APPROVALS}
            hoverStyle={styles.hoveredComponentBG}
            style={[styles.border, shouldUseNarrowLayout ? styles.ph3 : styles.ph4, styles.pv3, styles.mt6, styles.mbn3, styles.alignItemsCenter, styles.justifyContentCenter]}
        >
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentCenter, styles.minHeightComponentSizeSmall]}>
                <Icon
                    src={expensifyIcons.CircularArrowBackwards}
                    fill={theme.textSupporting}
                    size={CONST.ICON_SIZE.EXTRA_SMALL}
                    additionalStyles={styles.mr1}
                />
                <Text style={[styles.buttonSmallText, styles.textSupporting]}>{label}</Text>
            </View>
        </PressableWithFeedback>
    );
}

// The first approver isn't unique once rule-based chains diverge, so anchor the key/edit route
// on a member too (each member belongs to exactly one workflow).
function getWorkflowAnchor(workflow: ApprovalWorkflow) {
    return {approverEmail: workflow.approvers.at(0)?.email ?? '', memberEmail: workflow.members.at(0)?.email ?? ''};
}

type WorkflowRowProps = {
    workflow: ApprovalWorkflow;
    onEdit?: (workflow: ApprovalWorkflow) => void;

    /** Opens the panel explaining the workflow's forks, from the warning on an approver they leave from */
    onViewForks: (workflow: ApprovalWorkflow) => void;

    onShowAllMembers?: (workflow: ApprovalWorkflow) => void;

    /** Dismisses the error of a failed save of the workflow's rules */
    onDismissErrors: (workflow: ApprovalWorkflow) => void;

    currency?: string;
    isDisabled: boolean;
    providerName?: string;
    isHRAdvancedModeEnabled: boolean;
    isRecruitingAdvancedModeEnabled: boolean;
    hrFinalApproverEmail?: string;
};

// Its own component so each workflow keeps the same press handlers while the admin types in Find workflow.
function WorkflowRow({
    workflow,
    onEdit,
    onViewForks,
    onShowAllMembers,
    onDismissErrors,
    currency,
    isDisabled,
    providerName,
    isHRAdvancedModeEnabled,
    isRecruitingAdvancedModeEnabled,
    hrFinalApproverEmail,
}: WorkflowRowProps) {
    return (
        <OfflineWithFeedback
            pendingAction={workflow.pendingAction}
            errors={workflow.errors}
            onClose={() => onDismissErrors(workflow)}
        >
            <ApprovalWorkflowSection
                approvalWorkflow={workflow}
                onPress={onEdit ? () => onEdit(workflow) : undefined}
                onForkPress={() => onViewForks(workflow)}
                onShowAllMembersPress={onShowAllMembers ? () => onShowAllMembers(workflow) : undefined}
                currency={currency}
                isDisabled={isDisabled}
                providerName={providerName}
                isHRAdvancedMode={isHRAdvancedModeEnabled}
                isRecruitingAdvancedMode={isRecruitingAdvancedModeEnabled}
                hrFinalApproverEmail={hrFinalApproverEmail}
            />
        </OfflineWithFeedback>
    );
}

function WorkflowsApprovalsTab({policyID}: WorkflowsApprovalsTabProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Info', 'Plus', 'Play']);
    const policy = usePolicy(policyID);
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(policyID);
    const {showConfirmModal} = useConfirmModal();
    const {isBetaEnabledOrUnknown} = usePermissions();

    const isSmartLimitEnabled = policy?.areApprovalsLockedByExpensifyCard ?? false;
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const accountManagerAccountID = policy?.accountManagerAccountID;
    const chatWithAccountManager = useChatWithAgent();
    const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);
    const {accountID: currentUserAccountID, email: currentUserEmail = ''} = useCurrentUserPersonalDetails();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();

    const {
        canWrite: canWriteApprovals,
        showReadOnlyModal,
        withReadOnlyFallback: withApprovalsReadOnlyFallback,
    } = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS);

    const isSubmitPolicyWorkspace = isSubmitPolicy(policy);

    const {approvalWorkflows, filteredApprovalWorkflows, availableMembers, usedApproverEmails, isAdvanceApproval, rulesCollection} = useApprovalWorkflows(policy);

    const updateApprovalMode = isAdvanceApproval ? CONST.POLICY.APPROVAL_MODE.ADVANCED : CONST.POLICY.APPROVAL_MODE.BASIC;

    const confirmDisableApprovals = () => {
        setWorkspaceApprovalMode(policy, policy?.owner ?? '', CONST.POLICY.APPROVAL_MODE.OPTIONAL, currentUserAccountID, currentUserEmail, isTrackIntentUser, rulesCollection, {
            transactionViolations,
            isASAPSubmitBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.ASAP_SUBMIT),
            personalDetailsList: getAllPersonalDetails(),
            // Optional approval mode has no approvers, so personalDetailsByLogins isn't needed.
            personalDetailsByLogins: undefined,
        });
    };

    const approvalWorkflowSource = getApprovalWorkflowSource(policy, policyID, hasApprovalWorkflowRules);
    const isWorkflowFromIntegration = !!approvalWorkflowSource;
    const workflowSourceName = approvalWorkflowSource?.providerName ?? '';
    const workflowSourceSettingsRoute = approvalWorkflowSource?.settingsRoute;

    const navigateToWorkflowSourceSettings = () => {
        if (!workflowSourceSettingsRoute) {
            return;
        }
        Navigation.navigate(workflowSourceSettingsRoute);
    };

    const promptConfigureApprovalsInIntegration = async () => {
        const {action} = await showConfirmModal({
            title: translate('workspace.moreFeatures.connectionsWarningModal.featureEnabledTitle'),
            prompt: translate('workflowsPage.integrationApprovalWorkflowLockedPrompt', {
                provider: workflowSourceName,
            }),
            confirmText: translate('workflowsPage.goToProviderSettings', {
                provider: workflowSourceName,
            }),
            cancelText: translate('common.cancel'),
        });
        if (action !== ModalActions.CONFIRM) {
            return;
        }
        navigateToWorkflowSourceSettings();
    };

    const navigateToSubmitWorkspaceApprovalsUpgrade = () => {
        Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policyID, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmit.alias, ROUTES.WORKSPACE_WORKFLOWS.getRoute(policyID)));
    };

    // User should be allowed to add new Approval Workflow only if he's upgraded to Control Plan, otherwise redirected to the Upgrade Page
    const addApprovalAction = () => {
        initializeApprovalCreationDraft({availableMembers, usedApproverEmails});

        const expensesFromRoute = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EXPENSES_FROM.path);
        if (!isControlPolicy(policy)) {
            Navigation.navigate(getApprovalsUpgradeRoute(policy, expensesFromRoute));
            return;
        }

        Navigation.navigate(expensesFromRoute);
    };

    const isHRAdvancedModeEnabled = isHRAdvancedMode(policy);
    const isRecruitingAdvancedModeEnabled = isRecruitingAdvancedMode(policy);
    const hrFinalApproverEmail = getHRFinalApprover(policy);

    const everyoneText = translate('workspace.common.everyone');

    const filterWorkflow = (workflow: ApprovalWorkflow, searchInput: string) => {
        const searchableTexts: string[] = [];

        const pushSearchableName = (value: string) => {
            searchableTexts.push(value);
            if (Str.isSMSLogin(value)) {
                searchableTexts.push(Str.removeSMSDomain(value));
                searchableTexts.push(formatPhoneNumber(value));
            }
        };

        if (workflow.isDefault) {
            searchableTexts.push(everyoneText);
        } else {
            for (const member of workflow.members) {
                pushSearchableName(member.displayName);
                pushSearchableName(member.email);
            }
        }

        for (const approver of workflow.approvers) {
            pushSearchableName(approver.displayName);
            pushSearchableName(approver.email);
        }

        return tokenizedSearch([workflow], searchInput, () => searchableTexts).length > 0;
    };

    const shouldBlockApprovalWorkflowEditing = isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules);
    const sortedApprovalWorkflows = canWriteApprovals && !shouldBlockApprovalWorkflowEditing ? sortApprovalWorkflowsByErrors(filteredApprovalWorkflows) : filteredApprovalWorkflows;

    const dismissWorkflowErrors = (workflow: ApprovalWorkflow) => {
        clearApprovalWorkflowRulesErrors({members: workflow.members, rules: rulesCollection});
    };

    const viewWorkflowForks = (workflow: ApprovalWorkflow) => {
        Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_FORK.getRoute(policyID, getWorkflowAnchor(workflow).approverEmail));
    };

    const editWorkflow = (workflow: ApprovalWorkflow) => {
        // A workflow with forks keeps routing by employee settings, and saving it any other way than by removing its forks
        // would drop them unseen, so it opens its forks instead of the editor
        if (hasApprovalWorkflowForks(workflow)) {
            viewWorkflowForks(workflow);
            return;
        }

        // Discard stale onyx edits or the Edit page's resume check would surface a prior abandoned session.
        clearApprovalWorkflow();
        const {approverEmail, memberEmail} = getWorkflowAnchor(workflow);
        Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policyID, approverEmail, memberEmail));
    };

    const showAllWorkflowMembers = (workflow: ApprovalWorkflow) => {
        selectApprovalWorkflowForEdit({
            workflow,
            defaultWorkflowMembers: availableMembers,
            usedApproverEmails,
            defaultApprovalWorkflow: approvalWorkflows.find((approvalWorkflow) => approvalWorkflow.isDefault),
            isFastEdit: true,
        });
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EXPENSES_FROM.path));
    };

    const [workflowSearchInput, setWorkflowSearchInput, searchFilteredWorkflows, workflowSearchQuery] = useSearchResults(sortedApprovalWorkflows, filterWorkflow);
    const [isWorkflowListExpanded, setIsWorkflowListExpanded] = useState(false);

    useEffect(() => {
        if (filteredApprovalWorkflows.length > CONST.SEARCH_BAR_THRESHOLD) {
            return;
        }
        setWorkflowSearchInput('');
    }, [filteredApprovalWorkflows.length, setWorkflowSearchInput]);

    // Collapse back to the paginated view once the list shrinks to a single batch, so a later regrowth above the batch shows "Load more" again.
    // Adjusting during render (vs. an effect) is React's recommended pattern for resetting state when data changes and avoids a cascading re-render.
    if (isWorkflowListExpanded && searchFilteredWorkflows.length <= CONST.WORKFLOW_APPROVALS_INITIAL_BATCH) {
        setIsWorkflowListExpanded(false);
    }

    // Searching reveals every match, so pagination is bypassed while a query is active. Pressing "Load more" reveals all remaining workflows at once.
    // Trim before deciding so a whitespace-only input doesn't drop pagination while searchFilteredWorkflows is still unfiltered.
    const isSearchingWorkflows = workflowSearchQuery.trim().length > 0;
    // Memoize so a stable reference reaches the render below; otherwise the slice() allocates a new array each render.
    const displayedWorkflows = isWorkflowListExpanded || isSearchingWorkflows ? searchFilteredWorkflows : searchFilteredWorkflows.slice(0, CONST.WORKFLOW_APPROVALS_INITIAL_BATCH);
    const hiddenWorkflowsCount = searchFilteredWorkflows.length - displayedWorkflows.length;
    // Defer these together so each key updates the input first, and the list, Load more and no results always agree.
    const deferredWorkflowList = useDeferredValue({
        workflows: displayedWorkflows,
        hiddenCount: hiddenWorkflowsCount,
        hasNoMatches: searchFilteredWorkflows.length === 0,
    });

    const isDEWEnabled = hasDynamicExternalWorkflow(policy);
    // A loaded non-Submit group workspace with no stored mode uses the app's ADVANCED default. Keep this separate from
    // isActive because legacy modes can be configured even though this toggle intentionally displays them as off.
    const hasConfiguredApprovalWorkflow = isGroupPolicy(policy) && !isSubmitPolicyWorkspace && getApprovalWorkflow(policy) !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    const isApprovalsLockedBySmartLimit = isSmartLimitEnabled && (hasConfiguredApprovalWorkflow || isDEWEnabled || isWorkflowFromIntegration);
    // A Dynamic External Workflow can be configured to keep the approval workflow out of the customer's hands entirely.
    // The info banner below still explains why the section is empty, but nothing else about the workflows is rendered.
    const shouldHideApprovalWorkflows = shouldHideDynamicExternalWorkflowPeople(policy);
    const isWorkflowEditingDisabled = shouldBlockApprovalWorkflowEditing || !canWriteApprovals;
    const shouldShowWorkflowSearch = filteredApprovalWorkflows.length > CONST.SEARCH_BAR_THRESHOLD;
    // On Collect every report follows the single default workflow, and with DEW an external system routes reports, so there's nothing to test
    const shouldShowTestWorkflow = canWriteApprovals && isControlPolicy(policy) && !isDEWEnabled;
    const approvalSubtitle = !isWorkflowFromIntegration ? (
        translate('workflowsPage.addApprovalsDescription')
    ) : (
        <Text style={[styles.textLabelSupportingEmptyValue, styles.lh20, styles.mt1, styles.mr5]}>
            {translate('workflowsPage.addApprovalsDescription')}{' '}
            <TextLink
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVALS_CONFIGURE_VIA_PROVIDER_LINK}
                onPress={navigateToWorkflowSourceSettings}
            >
                {translate('workflowsPage.configureViaProvider', {
                    provider: workflowSourceName,
                })}
            </TextLink>
        </Text>
    );

    const approvalOptionSubtitle = isWorkflowFromIntegration || !isApprovalsLockedBySmartLimit ? approvalSubtitle : translate('workspace.moreFeatures.workflows.disableApprovalPrompt');
    const hasApprovalError = !!policy?.errorFields?.approvalMode;

    const getAddApprovalsToggleDisabledAction = () => {
        if (isWorkflowFromIntegration) {
            return promptConfigureApprovalsInIntegration;
        }
        return undefined;
    };

    return (
        <WorkflowsSectionCard
            title={translate('workflowsPage.addApprovalsTitle')}
            subtitle={approvalOptionSubtitle}
            switchAccessibilityLabel={
                isApprovalsLockedBySmartLimit ? translate('workspace.moreFeatures.workflows.disableApprovalPrompt') : translate('workflowsPage.addApprovalsDescription')
            }
            switchSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.ADD_APPROVALS_SWITCH}
            onToggle={(isEnabled: boolean) => {
                if (!canWriteApprovals) {
                    showReadOnlyModal();
                    return;
                }
                if (isEnabled && isSubmitPolicyWorkspace) {
                    navigateToSubmitWorkspaceApprovalsUpgrade();
                    return;
                }
                if (isWorkflowFromIntegration) {
                    return;
                }
                if (!isEnabled) {
                    showConfirmModal({
                        title: translate('workspace.bankAccount.areYouSure'),
                        prompt: translate('workflowsPage.disableApprovalPromptDescription'),
                        confirmText: translate('common.disable'),
                        cancelText: translate('common.cancel'),
                        buttonVariant: CONST.BUTTON_VARIANT.DANGER,
                    }).then((result) => {
                        if (result.action !== ModalActions.CONFIRM) {
                            return;
                        }
                        confirmDisableApprovals();
                    });
                    return;
                }
                setWorkspaceApprovalMode(
                    policy,
                    policy?.owner ?? '',
                    isEnabled ? updateApprovalMode : CONST.POLICY.APPROVAL_MODE.OPTIONAL,
                    currentUserAccountID,
                    currentUserEmail,
                    isTrackIntentUser,
                    rulesCollection,
                    {
                        transactionViolations,
                        isASAPSubmitBetaEnabled: isBetaEnabledOrUnknown(CONST.BETAS.ASAP_SUBMIT),
                        personalDetailsList: getAllPersonalDetails(),
                        personalDetailsByLogins: getPersonalDetailsByLogin(),
                    },
                );
            }}
            subMenuItems={
                <>
                    {isDEWEnabled && (
                        <View style={[styles.border, shouldUseNarrowLayout ? styles.p3 : styles.p4, styles.mt6, styles.mbn3, styles.flexRow, styles.alignItemsCenter]}>
                            <Icon
                                src={expensifyIcons.Info}
                                fill={theme.icon}
                                additionalStyles={styles.popoverMenuIcon}
                            />
                            <View style={[styles.flex1, styles.ml3]}>
                                <RenderHTML
                                    html={
                                        accountManagerAccountID
                                            ? translate('workflowsPage.customApprovalWorkflowEnabled')
                                            : translate('workflowsPage.customApprovalWorkflowEnabledConciergeOnly')
                                    }
                                    onAccountManagerLinkPress={() => {
                                        if (!accountManagerAccountID) {
                                            return;
                                        }
                                        chatWithAccountManager(accountManagerAccountID);
                                    }}
                                />
                            </View>
                        </View>
                    )}
                    {!shouldHideApprovalWorkflows && (
                        <>
                            {(shouldShowWorkflowSearch || shouldShowTestWorkflow) && (
                                // The custom workflow notice has a negative bottom margin, so the search input needs a larger top margin to keep the same gap above it.
                                <View
                                    style={[
                                        shouldUseNarrowLayout ? [styles.flexColumn, styles.alignItemsStart] : [styles.flexRow, styles.alignItemsCenter, styles.justifyContentEnd],
                                        styles.gap3,
                                        isDEWEnabled ? styles.mt9 : styles.mt6,
                                        styles.mbn3,
                                    ]}
                                >
                                    {shouldShowWorkflowSearch && (
                                        <View style={[styles.flexRow, shouldUseNarrowLayout ? styles.alignSelfStretch : styles.flex1]}>
                                            <FilterSearchInput
                                                label={translate('workflowsPage.findWorkflow')}
                                                value={workflowSearchInput}
                                                onChangeText={setWorkflowSearchInput}
                                                shouldUseNarrowSize={shouldUseNarrowLayout}
                                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.SEARCH_INPUT}
                                            />
                                        </View>
                                    )}
                                    {shouldShowTestWorkflow && (
                                        <Button
                                            onPress={() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_TEST.getRoute(policyID))}
                                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.TEST_WORKFLOW}
                                        >
                                            <Button.Icon src={expensifyIcons.Play} />
                                            <Button.Text>{translate('workflowsPage.testWorkflow.title')}</Button.Text>
                                        </Button>
                                    )}
                                </View>
                            )}
                            <WorkflowNoResultsView
                                message={translate('common.noResultsFoundMatching', workflowSearchInput)}
                                shouldShow={deferredWorkflowList.hasNoMatches && workflowSearchInput.length > 0}
                                searchValue={workflowSearchInput}
                            />
                            {deferredWorkflowList.workflows.map((workflow) => {
                                const {approverEmail, memberEmail} = getWorkflowAnchor(workflow);

                                // Fast edit saves the workflow, which would drop its forks unseen, so a workflow with forks only opens them
                                const canShowAllMembers = !shouldBlockApprovalWorkflowEditing && !hasApprovalWorkflowForks(workflow);

                                return (
                                    <WorkflowRow
                                        key={`${approverEmail}-${memberEmail}`}
                                        workflow={workflow}
                                        onEdit={isWorkflowEditingDisabled ? undefined : editWorkflow}
                                        onViewForks={viewWorkflowForks}
                                        onShowAllMembers={canShowAllMembers ? showAllWorkflowMembers : undefined}
                                        onDismissErrors={dismissWorkflowErrors}
                                        currency={policy?.outputCurrency}
                                        isDisabled={isWorkflowEditingDisabled}
                                        providerName={approvalWorkflowSource?.providerName}
                                        isHRAdvancedModeEnabled={isHRAdvancedModeEnabled}
                                        isRecruitingAdvancedModeEnabled={isRecruitingAdvancedModeEnabled}
                                        hrFinalApproverEmail={isHRAdvancedModeEnabled ? hrFinalApproverEmail : undefined}
                                    />
                                );
                            })}
                            {deferredWorkflowList.hiddenCount > 0 && (
                                <WorkflowsLoadMoreCard
                                    count={deferredWorkflowList.hiddenCount}
                                    onPress={() => setIsWorkflowListExpanded(true)}
                                />
                            )}
                            {!shouldBlockApprovalWorkflowEditing && canWriteApprovals && (
                                <View style={[styles.mt6, styles.mbn3]}>
                                    <MenuItemSectionRoot
                                        onPress={addApprovalAction}
                                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.ADD_APPROVAL}
                                    >
                                        <MenuItem.Row>
                                            <MenuItem.Leading>
                                                <MenuItem.Icon src={expensifyIcons.Plus} />
                                            </MenuItem.Leading>
                                            <MenuItem.Content>
                                                <MenuItem.Title>{translate('workflowsPage.addApprovalButton')}</MenuItem.Title>
                                            </MenuItem.Content>
                                        </MenuItem.Row>
                                    </MenuItemSectionRoot>
                                </View>
                            )}
                        </>
                    )}
                </>
            }
            disabled={!canWriteApprovals || isApprovalsLockedBySmartLimit || isDEWEnabled || isWorkflowFromIntegration}
            disabledAction={withApprovalsReadOnlyFallback(getAddApprovalsToggleDisabledAction())}
            showLockIcon={!canWriteApprovals}
            // Submit2026 workspaces have approval mode set to Advanced, but we want to show it here as off because configuring the advanced approvals is a paid feature.
            isActive={
                !isSubmitPolicyWorkspace &&
                (isWorkflowFromIntegration ||
                    isDEWEnabled ||
                    (([CONST.POLICY.APPROVAL_MODE.BASIC, CONST.POLICY.APPROVAL_MODE.ADVANCED].some((approvalMode) => approvalMode === policy?.approvalMode) && !hasApprovalError) ?? false))
            }
            pendingAction={policy?.pendingFields?.approvalMode}
            errors={getLatestErrorField(policy ?? {}, CONST.POLICY.COLLECTION_KEYS.APPROVAL_MODE)}
            onCloseError={() => clearPolicyErrorField(policyID, CONST.POLICY.COLLECTION_KEYS.APPROVAL_MODE)}
        />
    );
}

export default WorkflowsApprovalsTab;
