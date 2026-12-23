import FormHelpMessage from '@components/FormHelpMessage';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import MenuItemSectionRoot from '@components/MenuItem/presets/MenuItemSectionRoot';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import UserPill from '@components/UserPill';
import UserPills from '@components/UserPills';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldUseApprovalWorkflowRules from '@hooks/useShouldUseApprovalWorkflowRules';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMergeHRManagerMode} from '@libs/merge/HRUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {isControlPolicy} from '@libs/PolicyUtils';
import sortAlphabetically from '@libs/sortAlphabetically';
import {getDefaultAvatarURL} from '@libs/UserAvatarUtils';
import {getApproverTitles, getNonMemberApproverError} from '@libs/WorkflowUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {ApprovalWorkflowOnyx, Policy} from '@src/types/onyx';
import type {Approver} from '@src/types/onyx/ApprovalWorkflow';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import type {ComponentRef, ForwardedRef} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {ScrollView as ScrollViewRN} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {authTokenTypeSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

type ApprovalWorkflowEditorProps = {
    approvalWorkflow: ApprovalWorkflowOnyx;
    removeApprovalWorkflow?: () => void | Promise<void>;

    /** The policy for the current route */
    policy: OnyxEntry<Policy>;

    policyID: string;
    ref: ForwardedRef<ComponentRef<typeof ScrollViewRN>>;
};

function ApprovalWorkflowEditor({approvalWorkflow, removeApprovalWorkflow, policy, policyID, ref}: ApprovalWorkflowEditorProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Trashcan']);
    const styles = useThemeStyles();
    const {translate, toLocaleOrdinalWithWords, localeCompare, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const shouldUseApprovalWorkflowRules = useShouldUseApprovalWorkflowRules(policy);
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const approverCount = approvalWorkflow.approvers.length;

    // Merge HR in manager mode routes reports through one approver the admin picks and then its own final approver
    const isHRManagerMode = isMergeHRManagerMode(policy);
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    const isNewMemberWorkflow = !!approvalWorkflow.memberWorkflow?.isConfirmed && !approvalWorkflow.memberWorkflow.destination;
    let memberDescriptionKey: TranslationPaths = 'workflowsEditApprovalsPage.memberChangeDescription';
    if (isNewMemberWorkflow) {
        memberDescriptionKey = 'workflowsEditApprovalsPage.memberNewWorkflowDescription';
    } else if (approvalWorkflow.memberWorkflow?.isConfirmed) {
        memberDescriptionKey = 'workflowsEditApprovalsPage.memberJoinWorkflowDescription';
    }

    const approverDescriptions = getApproverTitles({
        approvers: approvalWorkflow.approvers,
        getTitle: (position, count, approver, isLast) => {
            if (approverCount <= 1 || (isHRManagerMode && position === 0)) {
                return translate('workflowsPage.approver');
            }
            return position > 0 && isLast ? translate('workflowsPage.finalApprover') : `${toLocaleOrdinalWithWords(position + 1)} ${translate('workflowsPage.approver').toLowerCase()}`;
        },
        currency,
        translate,
        convertToDisplayString,
    });

    const getApprovalPendingAction = (index: number) => {
        // The approver's own `pendingAction` takes precedence — it's set when an approver was
        // seeded from an optimistic agent creation (Workflows > Add agent) and the
        // CREATE_AGENT response hasn't arrived yet. Showing opacity here is exactly what
        // signals to the admin that the agent is still being confirmed by the server.
        const approverPendingAction = approvalWorkflow?.approvers.at(index)?.pendingAction;
        if (approverPendingAction) {
            return approverPendingAction;
        }
        let pendingAction: PendingAction | undefined;
        if (index === 0) {
            if (approvalWorkflow?.members) {
                for (const member of approvalWorkflow.members) {
                    pendingAction = pendingAction ?? member.pendingFields?.submitsTo;
                }
            }
            return pendingAction;
        }
        const previousApprover = approvalWorkflow?.approvers.at(index - 1);
        const previousMember = approvalWorkflow?.members?.find((member) => member?.email === previousApprover?.email);
        return previousMember?.pendingFields?.forwardsTo;
    };

    const shouldShowEveryone = approvalWorkflow.isDefault && (!approvalWorkflow.memberWorkflow || approvalWorkflow.memberWorkflow.isConfirmed);
    const sortedMembers = shouldShowEveryone ? [] : sortAlphabetically(approvalWorkflow.members, 'displayName', localeCompare);

    const members = shouldShowEveryone
        ? translate('workspace.common.everyone')
        : sortedMembers.map((m) => (Str.isSMSLogin(m.displayName) ? formatPhoneNumber(m.displayName) : m.displayName)).join(', ');

    const memberPills = sortedMembers.map((m) => ({
        // A just-invited member is stored without an avatar, so fall back to the email-based default
        // avatar instead of the generic fallback icon.
        avatar: m.avatar ?? getDefaultAvatarURL({accountEmail: m.email}),
        displayName: m.displayName,
        email: m.email,
    }));

    const approverErrorMessage = (approver: Approver | undefined, approverIndex: number) => {
        const previousApprover = approvalWorkflow.approvers.slice(0, approverIndex).findLast(Boolean);
        const error = approvalWorkflow?.errors?.[`approver-${approverIndex}`];

        // Flag a route to a non-member as soon as the editor opens, rather than only after a Save attempt
        const nonMemberApproverError = getNonMemberApproverError(approver, approvalWorkflow.isDefault);
        if (!error && nonMemberApproverError) {
            return translate(nonMemberApproverError);
        }

        if (!error) {
            return;
        }

        if (error === 'workflowsPage.approverCircularReference') {
            if (!previousApprover || !approver) {
                return;
            }
            return translate(
                'workflowsPage.approverCircularReference',
                Str.isSMSLogin(approver.displayName) ? formatPhoneNumber(approver.displayName) : approver.displayName,
                Str.isSMSLogin(previousApprover.displayName) ? formatPhoneNumber(previousApprover.displayName) : previousApprover.displayName,
            );
        }

        return translate(error);
    };

    const editApprover = (approverIndex: number) => {
        // Every report reaches the first approver, so there's nothing to set for them besides who they are
        if (approverIndex === 0) {
            Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, approverIndex));
        } else {
            Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVAL_LIMIT.getRoute(policyID, approverIndex));
        }
    };

    const handleExpensesFromPress = () => {
        // Key the EDIT backTo off the persisted first approver, not the mutated draft. The edit page
        // resolves its workflow from policy.employeeList by first-approver email, so an unsaved approver
        // change would point backTo at a non-existent workflow and render the not-found ("Not here") view.
        const firstApproverEmail = approvalWorkflow.originalApprovers?.at(0)?.email ?? '';
        // Always pass a backTo so that after editing expenses-from (including the invite-a-member detour),
        // we return to the page we came from. For EDIT that's the edit page; for CREATE we're on the
        // confirm (new) page, so return there instead of falling through to the Approver step.
        // Preserve memberEmail so a fresh edit mount (e.g. after refresh) re-resolves this exact workflow
        // instead of the first one sharing firstApproverEmail.
        const backTo =
            approvalWorkflow.action === CONST.APPROVAL_WORKFLOW.ACTION.EDIT
                ? ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EDIT.getRoute(policyID, firstApproverEmail, approvalWorkflow.memberEmail)
                : ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_NEW.getRoute(policyID);

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_EXPENSES_FROM.path, backTo));
    };

    // User should be allowed to add additional approver only if they upgraded to Control Plan, otherwise redirected to the Upgrade Page
    const addAdditionalApprover = () => {
        if (!isControlPolicy(policy) && approverCount > 0) {
            Navigation.navigate(
                ROUTES.WORKSPACE_UPGRADE.getRoute(
                    policyID,
                    CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias,
                    ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, approverCount),
                ),
            );
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_APPROVER.getRoute(policyID, approverCount));
    };

    return (
        <ScrollView
            style={[styles.flex1]}
            ref={ref}
            addBottomSafeAreaPadding
        >
            <View style={[styles.mh5]}>
                {(isNewMemberWorkflow || approvalWorkflow.action === CONST.APPROVAL_WORKFLOW.ACTION.CREATE) && (
                    <Text style={[styles.textHeadlineH1, styles.mv3]}>
                        {translate(isNewMemberWorkflow ? 'workflowsEditApprovalsPage.memberNewWorkflowHeader' : 'workflowsCreateApprovalsPage.header')}
                    </Text>
                )}

                <MenuItemSectionRoot
                    accessibilityLabel={[members || translate('workflowsExpensesFromPage.title'), approvalWorkflow?.errors?.members ? translate(approvalWorkflow.errors.members) : undefined]
                        .filter(Boolean)
                        .join('. ')}
                    onPress={!approvalWorkflow.isDefault && !approvalWorkflow.memberWorkflow ? callIfAuthenticated(handleExpensesFromPress, session) : undefined}
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_MEMBERS}
                >
                    <MenuItem.Row>
                        <MenuItemField.Content name={translate('workflowsExpensesFromPage.title')}>
                            {shouldShowEveryone ? <MenuItem.FieldValue numberOfLines={4}>{members}</MenuItem.FieldValue> : <UserPills users={memberPills} />}
                        </MenuItemField.Content>
                        {!approvalWorkflow.isDefault && !approvalWorkflow.memberWorkflow && (
                            <MenuItem.Trailing>
                                <MenuItem.Chevron />
                            </MenuItem.Trailing>
                        )}
                    </MenuItem.Row>
                    {!!approvalWorkflow?.errors?.members && (
                        <FormHelpMessage
                            isError
                            message={translate(approvalWorkflow.errors.members)}
                            shouldShowRedDotIndicator
                            style={[styles.alignItemsStart]}
                        />
                    )}
                </MenuItemSectionRoot>

                {!!approvalWorkflow.memberWorkflow && (
                    <Text style={[styles.textSupporting, styles.mb3]}>
                        {translate(memberDescriptionKey, {
                            member: Str.isSMSLogin(approvalWorkflow.memberWorkflow.member.displayName)
                                ? formatPhoneNumber(approvalWorkflow.memberWorkflow.member.displayName)
                                : approvalWorkflow.memberWorkflow.member.displayName,
                        })}
                    </Text>
                )}

                {approvalWorkflow.approvers.map((approver, approverIndex) => {
                    const errorText = approverErrorMessage(approver, approverIndex);
                    // Without rules an approver has one employeeList entry shared by every workflow they are in, so an edit here
                    // reaches all of them. With rules each workflow routes through its own rules and the edit stays in this one.
                    const isApproverInMultipleWorkflows =
                        !shouldUseApprovalWorkflowRules && !errorText && approvalWorkflow.usedApproverEmails.some((approverEmail) => approverEmail === approver?.email);
                    const hintText = isApproverInMultipleWorkflows ? translate('workflowsPage.approverInMultipleWorkflows') : undefined;

                    // The final approver comes from the HR connection's settings, so it is shown but can't be changed here
                    const isReadOnlyApprover = isHRManagerMode && approverIndex > 0;
                    const editThisApprover = isReadOnlyApprover ? undefined : callIfAuthenticated(() => editApprover(approverIndex), session);

                    return (
                        <OfflineWithFeedback
                            // eslint-disable-next-line react/no-array-index-key
                            key={`approver-${approver?.email}-${approverIndex}`}
                            pendingAction={getApprovalPendingAction(approverIndex)}
                        >
                            <MenuItemSectionRoot
                                accessibilityLabel={[
                                    formatPhoneNumber(approver?.displayName ?? '') || approverDescriptions.at(approverIndex),
                                    errorText ? Parser.htmlToText(errorText) : undefined,
                                ]
                                    .filter(Boolean)
                                    .join('. ')}
                                onPress={editThisApprover}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_APPROVER}
                                style={errorText || hintText ? styles.pb0 : undefined}
                            >
                                <MenuItem.Row>
                                    <MenuItemField.Content name={approverDescriptions.at(approverIndex) ?? ''}>
                                        {!!approver && (
                                            <View style={styles.pr3}>
                                                <UserPill
                                                    avatar={approver.avatar}
                                                    displayName={approver.displayName}
                                                    email={approver.email}
                                                    style={styles.userPillStandalone}
                                                />
                                            </View>
                                        )}
                                    </MenuItemField.Content>
                                    {!isReadOnlyApprover && (
                                        <MenuItem.Trailing>
                                            <MenuItem.Chevron />
                                        </MenuItem.Trailing>
                                    )}
                                </MenuItem.Row>
                            </MenuItemSectionRoot>
                            {(!!errorText || !!hintText) && (
                                <View style={styles.pb3}>
                                    {!!errorText && (
                                        <FormHelpMessage
                                            message={errorText}
                                            isError
                                            shouldShowRedDotIndicator
                                            shouldRenderMessageAsHTML
                                            style={[styles.alignItemsStart, styles.mt1, styles.mb0]}
                                        />
                                    )}
                                    {!!hintText && (
                                        <PressableWithoutFeedback
                                            onPress={editThisApprover}
                                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_APPROVER}
                                            accessible={false}
                                            tabIndex={-1}
                                        >
                                            <FormHelpMessage
                                                isError={false}
                                                shouldShowRedDotIndicator={false}
                                                message={hintText}
                                                style={styles.menuItemError}
                                            />
                                        </PressableWithoutFeedback>
                                    )}
                                </View>
                            )}
                        </OfflineWithFeedback>
                    );
                })}

                {(!isHRManagerMode || approverCount === 0) && (
                    <MenuItemSectionRoot
                        onPress={addAdditionalApprover}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_ADDITIONAL_APPROVER}
                    >
                        <MenuItemField.Row name={approverCount > 0 ? translate('workflowsCreateApprovalsPage.additionalApprover') : translate('workflowsPage.approver')}>
                            {!!approvalWorkflow?.errors?.additionalApprover && <MenuItem.BrickRoadIndicator status={CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR} />}
                            <MenuItem.Chevron />
                        </MenuItemField.Row>
                        {!!approvalWorkflow?.errors?.additionalApprover && (
                            <MenuItem.HelpText
                                isError
                                message={translate(approvalWorkflow.errors.additionalApprover)}
                            />
                        )}
                    </MenuItemSectionRoot>
                )}

                {!!removeApprovalWorkflow && !approvalWorkflow.isDefault && (
                    <View style={styles.mt6}>
                        <MenuItemSectionRoot
                            onPress={removeApprovalWorkflow}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.APPROVAL_EDITOR_DELETE}
                        >
                            <MenuItem.Row>
                                <MenuItem.Leading>
                                    <MenuItem.Icon src={icons.Trashcan} />
                                </MenuItem.Leading>
                                <MenuItem.Content>
                                    <MenuItem.Title>{translate('common.delete')}</MenuItem.Title>
                                </MenuItem.Content>
                            </MenuItem.Row>
                        </MenuItemSectionRoot>
                    </View>
                )}
            </View>
        </ScrollView>
    );
}

export default ApprovalWorkflowEditor;
