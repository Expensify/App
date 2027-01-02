/**
 * Sets the condition of one step in the approval workflow builder: every report, or only reports over an amount.
 */
import AmountFormInline from '@components/AmountFormAdapters/AmountFormInline';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';
import Text from '@components/Text';
import isTextInputRef from '@components/TextInput/BaseTextInput/isTextInputRef';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useHasApprovalWorkflowRules from '@hooks/useHasApprovalWorkflowRules';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {convertToBackendAmount, convertToFrontendAmountAsString} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {canMemberWrite, goBackFromInvalidPolicy, isPendingDeletePolicy, shouldHideDynamicExternalWorkflowPeople} from '@libs/PolicyUtils';
import {
    canApprovalStepHaveCondition,
    isApprovalWorkflowLockedByIntegration,
    isEmptyApprovalStep,
    isOptionalOverLimitApprover,
    isOverLimitAmountBelowPreviousApprover,
} from '@libs/WorkflowUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyAndFullscreenLoadingProps} from '@pages/workspace/withPolicyAndFullscreenLoading';
import withPolicyAndFullscreenLoading from '@pages/workspace/withPolicyAndFullscreenLoading';

import {setApprovalWorkflowStepCondition} from '@userActions/ApprovalWorkflowBuilder';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';
import React, {useState} from 'react';
import {View} from 'react-native';

type ApproverCondition = ValueOf<typeof CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION>;

type ApprovalWorkflowBuilderLimitPageProps = WithPolicyAndFullscreenLoadingProps &
    PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVAL_LIMIT>;

function ApprovalWorkflowBuilderLimitPage({policy, isLoadingReportData = true, route}: ApprovalWorkflowBuilderLimitPageProps) {
    const hasApprovalWorkflowRules = useHasApprovalWorkflowRules(route.params.policyID);
    const styles = useThemeStyles();
    const theme = useTheme();
    const {inputCallbackRef} = useAutoFocusInput();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const {translate, formatPhoneNumber} = useLocalize();
    const [approvalWorkflow] = useOnyx(ONYXKEYS.APPROVAL_WORKFLOW);
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const {login: currentUserLogin = ''} = useCurrentUserPersonalDetails();
    const [editedCondition, setEditedCondition] = useState<ApproverCondition>();
    const [editedOverLimitAmount, setEditedOverLimitAmount] = useState<string>();
    const [hasSubmitted, setHasSubmitted] = useState(false);

    const policyID = route.params.policyID;
    const approverIndex = Number(route.params.approverIndex) || 0;
    const isAddingCondition = route.params.isAddingCondition === 'true';
    const step = approvalWorkflow?.approvers?.at(approverIndex);
    const approver = isEmptyApprovalStep(step) ? undefined : step;
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;

    // Adding a condition means the admin wants the step to only get some reports, so that's what the page starts with
    const condition =
        editedCondition ??
        (isAddingCondition || isOptionalOverLimitApprover(step) ? CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION.OVER_AMOUNT : CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION.ALWAYS);
    const isOverAmountCondition = condition === CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION.OVER_AMOUNT;

    const defaultOverLimitAmount = step?.overLimitAmount;
    const overLimitAmount = editedOverLimitAmount ?? (defaultOverLimitAmount === undefined ? '' : convertToFrontendAmountAsString(defaultOverLimitAmount, getCurrencyDecimals(currency)));
    const hasOverLimitAmount = overLimitAmount.length > 0 && Number(overLimitAmount) > 0;
    const backendOverLimitAmount = convertToBackendAmount(Number.parseFloat(overLimitAmount));

    // Optional over-limit approvers in a row stack up, so a report only reaches one over a lower amount than the one before
    // it after it's over the higher amount anyway
    const previousOverLimitAmount = approverIndex > 0 ? approvalWorkflow?.approvers?.at(approverIndex - 1)?.overLimitAmount : undefined;
    const nextOverLimitAmount = approvalWorkflow?.approvers?.at(approverIndex + 1)?.overLimitAmount;
    let amountErrorKey: TranslationPaths | undefined;
    if (!hasOverLimitAmount) {
        amountErrorKey = 'workflowsApprovalPanel.enterAmountError';
    } else if (isOverLimitAmountBelowPreviousApprover(backendOverLimitAmount, previousOverLimitAmount)) {
        amountErrorKey = 'workflowsPage.overLimitAmountBelowPreviousApprover';
    } else if (nextOverLimitAmount !== undefined && backendOverLimitAmount > nextOverLimitAmount) {
        amountErrorKey = 'workflowsPage.overLimitAmountAboveNextApprover';
    }
    const amountError = hasSubmitted && amountErrorKey ? translate(amountErrorKey) : undefined;
    const canWriteApprovals = canMemberWrite(policy, currentUserLogin, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS);

    const canStepHaveCondition = canApprovalStepHaveCondition(approverIndex);

    const shouldShowNotFoundView =
        (isEmptyObject(policy) && !isLoadingReportData) ||
        !canWriteApprovals ||
        isPendingDeletePolicy(policy) ||
        isApprovalWorkflowLockedByIntegration(policy, hasApprovalWorkflowRules) ||
        shouldHideDynamicExternalWorkflowPeople(policy) ||
        !canStepHaveCondition;

    const approverDisplayName = Str.isSMSLogin(approver?.displayName ?? '') ? formatPhoneNumber(approver?.displayName ?? '') : (approver?.displayName ?? '');
    const conditionOptions: Array<ListItem<ApproverCondition>> = [
        {
            text: translate('workflowsApprovalLimitPage.always'),
            keyForList: CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION.ALWAYS,
            isSelected: condition === CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION.ALWAYS,
        },
        {
            text: translate('workflowsApprovalLimitPage.overSetAmount'),
            keyForList: CONST.APPROVAL_WORKFLOW.APPROVER_CONDITION.OVER_AMOUNT,
            isSelected: isOverAmountCondition,
        },
    ];

    const goBackToWorkflow = () => {
        // Don't compare params: when the workflow was opened from "Add agent", the mounted edit screen carries extra seed
        // params, so a strict param match misses it and REPLACE mounts a fresh edit screen that wipes the unsaved draft.
        const workflowRoute =
            approvalWorkflow?.action === CONST.APPROVAL_WORKFLOW.ACTION.EDIT
                ? ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(
                      policyID,
                      approvalWorkflow?.originalApprovers?.at(0)?.email ?? '',
                      approvalWorkflow?.memberEmail,
                      approvalWorkflow?.memberWorkflow?.member.email,
                  )
                : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(policyID);
        Navigation.goBack(workflowRoute, {compareParams: false});
    };

    const saveCondition = () => {
        if (!approvalWorkflow) {
            return;
        }

        if (isOverAmountCondition && amountErrorKey) {
            setHasSubmitted(true);
            return;
        }

        setApprovalWorkflowStepCondition({approverIndex, overLimitAmount: isOverAmountCondition ? backendOverLimitAmount : undefined, currentApprovalWorkflow: approvalWorkflow});
        goBackToWorkflow();
    };

    const selectCondition = (selectedCondition: ApproverCondition) => {
        setEditedCondition(selectedCondition);
        setHasSubmitted(false);
    };

    const changeAmount = (value: string) => {
        setEditedOverLimitAmount(value);
        setHasSubmitted(false);
    };

    const saveFooter = (
        <FixedFooter
            style={shouldFooterBeInsideList && styles.pt5}
            addBottomSafeAreaPadding
        >
            <Button
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_LIMIT_SAVE}
                size={CONST.BUTTON_SIZE.LARGE}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                onPress={saveCondition}
            >
                <Button.Text>{translate('common.save')}</Button.Text>
            </Button>
        </FixedFooter>
    );

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                testID={ApprovalWorkflowBuilderLimitPage.displayName}
            >
                <FullPageNotFoundView
                    shouldShow={shouldShowNotFoundView}
                    subtitleKey={isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized'}
                    onBackButtonPress={goBackFromInvalidPolicy}
                    onLinkPress={goBackFromInvalidPolicy}
                    addBottomSafeAreaPadding
                >
                    <HeaderWithBackButtonAndTitle
                        title={isAddingCondition ? translate('workflowsApprovalLimitPage.addCondition') : translate('workflowsApprovalLimitPage.editCondition')}
                        onBackButtonPress={goBackToWorkflow}
                    />
                    <ScrollView
                        style={styles.flex1}
                        contentContainerStyle={styles.flexGrow1}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Text
                            variant="text"
                            color={theme.textSupporting}
                            style={[styles.mh5, styles.mv3]}
                        >
                            {approver
                                ? translate('workflowsApprovalLimitPage.whenShouldApprove', {approverName: approverDisplayName})
                                : translate('workflowsApprovalLimitPage.whenShouldStepApprove')}
                        </Text>
                        {conditionOptions.map((option) => (
                            <SingleSelectListItem
                                key={option.keyForList}
                                item={option}
                                showTooltip={false}
                                onSelectRow={() => selectCondition(option.keyForList)}
                            />
                        ))}
                        {isOverAmountCondition && (
                            <View style={[styles.mh5, styles.mt3]}>
                                <AmountFormInline
                                    label={translate('workflowsApprovalLimitPage.reportTotal')}
                                    currency={currency}
                                    value={overLimitAmount}
                                    onInputChange={changeAmount}
                                    errorText={amountError}
                                    onSubmitEditing={saveCondition}
                                    // The hook focuses an amount shown on open only after the page has slid in, since focusing while it moves
                                    // makes the slide jerky. `autoFocus` covers picking the amount condition once the page is open.
                                    autoFocus={!!editedCondition}
                                    ref={(ref) => inputCallbackRef(isTextInputRef(ref) ? ref : null)}
                                />
                                {!amountError && hasOverLimitAmount && (
                                    <FormHelpMessage
                                        isError={false}
                                        message={
                                            approver
                                                ? translate('workflowsApprovalLimitPage.approvesOverAmount', {
                                                      approverName: approverDisplayName,
                                                      amount: convertToDisplayString(backendOverLimitAmount, currency),
                                                  })
                                                : translate('workflowsApprovalLimitPage.stepApprovesOverAmount', {amount: convertToDisplayString(backendOverLimitAmount, currency)})
                                        }
                                    />
                                )}
                            </View>
                        )}
                        {shouldFooterBeInsideList && saveFooter}
                    </ScrollView>

                    {!shouldFooterBeInsideList && saveFooter}
                </FullPageNotFoundView>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

ApprovalWorkflowBuilderLimitPage.displayName = 'WorkspaceWorkflowsApprovalsApprovalLimitPage';

export default withPolicyAndFullscreenLoading(ApprovalWorkflowBuilderLimitPage);
