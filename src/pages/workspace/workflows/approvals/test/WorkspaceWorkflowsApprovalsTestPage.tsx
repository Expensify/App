/**
 * Lets an admin enter a sample report (submitter, amount, category and tags) to see who would approve it.
 * The inputs live in a form draft so the picker pages can fill them, and they're cleared once this page closes.
 */
import Button from '@components/Button';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLoadPolicyTags from '@hooks/useLoadPolicyTags';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues} from '@libs/actions/FormActions';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {WorkspaceSplitNavigatorParamList} from '@libs/Navigation/types';
import {getApprovalWorkflow, getTagLists, hasDynamicExternalWorkflow} from '@libs/PolicyUtils';
import {getTagVisibility} from '@libs/TagsOptionsListUtils';
import {getTagForDisplay} from '@libs/TransactionUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/WorkspaceTestWorkflowForm';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React, {useEffect} from 'react';

type WorkspaceWorkflowsApprovalsTestPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_TEST>;

type TestWorkflowFieldProps = WithRequiredSentryLabel & {
    icon: IconAsset;
    name: string;

    /** The field's value. Leave it empty to show the name alone, as a field not filled in yet */
    value?: string;
    onPress: () => void;
};

function TestWorkflowField({icon, name, value, onPress, sentryLabel}: TestWorkflowFieldProps) {
    return (
        <MenuItem.Root
            onPress={onPress}
            sentryLabel={sentryLabel}
            accessibilityLabel={[name, value].filter(Boolean).join(', ')}
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <MenuItem.Icon src={icon} />
                </MenuItem.Leading>
                <MenuItemField.Content name={name}>{!!value && <MenuItem.FieldValue>{value}</MenuItem.FieldValue>}</MenuItemField.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

function WorkspaceWorkflowsApprovalsTestPage({route}: WorkspaceWorkflowsApprovalsTestPageProps) {
    const {policyID} = route.params;
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['User', 'Coins', 'Folder', 'Tag']);
    const policy = usePolicy(policyID);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [testWorkflowDraft] = useOnyx(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM_DRAFT);
    useLoadPolicyTags(policyID);

    useEffect(() => () => clearDraftValues(ONYXKEYS.FORMS.WORKSPACE_TEST_WORKFLOW_FORM), []);

    const submitterEmail = testWorkflowDraft?.[INPUT_IDS.SUBMITTER] ?? '';
    const submitterDisplayName = usePersonalDetailByLogin(submitterEmail || undefined, (personalDetails) => personalDetails?.displayName);
    const amount = testWorkflowDraft?.[INPUT_IDS.AMOUNT] ?? '';
    const category = testWorkflowDraft?.[INPUT_IDS.CATEGORY] ?? '';
    const tag = testWorkflowDraft?.[INPUT_IDS.TAG] ?? '';
    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;

    const tagLists = getTagLists(policyTags);
    const tagVisibility = getTagVisibility({shouldShowTags: !!policy?.areTagsEnabled, policy, policyTags, transaction: {tag}});

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_WORKFLOWS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            shouldBeBlocked={hasDynamicExternalWorkflow(policy) || getApprovalWorkflow(policy) === CONST.POLICY.APPROVAL_MODE.OPTIONAL}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldShowOfflineIndicatorInWideScreen
                testID="WorkspaceWorkflowsApprovalsTestPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workflowsPage.testWorkflow.title')}
                    onBackButtonPress={Navigation.goBack}
                />
                <ScrollView contentContainerStyle={styles.flexGrow1}>
                    <Text style={[styles.ph5, styles.pb5, styles.textSupporting]}>{translate('workflowsPage.testWorkflow.description')}</Text>
                    <TestWorkflowField
                        icon={expensifyIcons.User}
                        name={translate('common.submitter')}
                        value={submitterEmail ? (submitterDisplayName ?? submitterEmail) : translate('workflowsPage.testWorkflow.anyone')}
                        onPress={() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_TEST_SUBMITTER.getRoute(policyID))}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.TEST_WORKFLOW_SUBMITTER}
                    />
                    <TestWorkflowField
                        icon={expensifyIcons.Coins}
                        name={translate('workflowsPage.testWorkflow.reportAmount')}
                        value={amount ? convertToDisplayString(convertToBackendAmount(Number.parseFloat(amount)), currency) : undefined}
                        onPress={() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_TEST_AMOUNT.getRoute(policyID))}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.TEST_WORKFLOW_AMOUNT}
                    />
                    {!!policy?.areCategoriesEnabled && (
                        <TestWorkflowField
                            icon={expensifyIcons.Folder}
                            name={translate('common.category')}
                            value={category}
                            onPress={() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_TEST_CATEGORY.getRoute(policyID))}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.TEST_WORKFLOW_CATEGORY}
                        />
                    )}
                    {tagLists.map((tagList, index) => {
                        if (!tagVisibility.at(index)?.shouldShow) {
                            return null;
                        }
                        return (
                            <TestWorkflowField
                                key={tagList.name}
                                icon={expensifyIcons.Tag}
                                name={tagList.name}
                                value={getTagForDisplay({tag}, index)}
                                onPress={() => Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS_APPROVALS_TEST_TAG.getRoute(policyID, index))}
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.TEST_WORKFLOW_TAG}
                            />
                        );
                    })}
                </ScrollView>
                <FixedFooter
                    style={styles.mtAuto}
                    addBottomSafeAreaPadding
                >
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.WORKFLOWS.TEST_WORKFLOW_NEXT}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        // Opening the results waits on the backend command that runs the test
                        onPress={() => {}}
                        isDisabled={isOffline}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('common.next')}</Button.Text>
                    </Button>
                </FixedFooter>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default WorkspaceWorkflowsApprovalsTestPage;
