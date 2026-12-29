import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {TableEmptyStateProps} from '@components/Table/TableEmptyStates/TableEmptyState';
import type {SpendRuleTableItem} from '@components/Tables/WorkspaceSpendRulesTable';
import WorkspaceSpendRulesTable from '@components/Tables/WorkspaceSpendRulesTable';

import useConfirmModal from '@hooks/useConfirmModal';
import useExpensifyCardRules from '@hooks/useExpensifyCardRulesList';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';
import useWideConfirmModalStyle from '@hooks/useWideConfirmModalStyle';

import {enableExpensifyCard} from '@libs/actions/Policy/Policy';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import React from 'react';

const DEFAULT_SPEND_RULE_ID = 'default-rule';

type RulesCardRestrictionsTabProps = {
    policyID: string;
    canWriteRules: boolean;
    selectedKeys: ReadonlySet<string>;
    onSelectionChange: (selectedRowKeys: ReadonlySet<string>) => void;
    headerComponent?: React.ReactElement;

    /** The actions the selected rules support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>>;
};

function RulesCardRestrictionsTab({policyID, canWriteRules, selectedKeys, onSelectionChange, headerComponent, bulkActionOptions}: RulesCardRestrictionsTabProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const wideConfirmModalStyle = useWideConfirmModalStyle();
    const illustrations = useMemoizedLazyIllustrations(['ExpensifyCardCoins', 'ExpensifyCardProtectionIllustration']);
    const {showConfirmModal} = useConfirmModal();
    const policy = usePolicy(policyID);
    const {canWrite: canWriteMoreFeatures, showReadOnlyModal: showMoreFeaturesReadOnlyModal} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.MORE_FEATURES);
    const {cardRules} = useExpensifyCardRules(policyID);
    const areCardsEnabled = !!policy?.areExpensifyCardsEnabled;

    const showBuiltInProtectionModal = () => {
        showConfirmModal({
            image: illustrations.ExpensifyCardProtectionIllustration,
            imageStyles: [styles.w100],
            shouldFitImageToContainer: true,
            title: translate('workspace.rules.spendRules.builtInProtectionModal.title'),
            titleStyles: [styles.textHeadlineH1],
            titleContainerStyles: [styles.mb3],
            prompt: translate('workspace.rules.spendRules.builtInProtectionModal.description'),
            promptStyles: [styles.mb1],
            shouldShowCancelButton: false,
            confirmText: translate('common.buttonConfirm'),
            innerContainerStyle: wideConfirmModalStyle,
        });
    };

    const blockLabel = translate('workspace.rules.spendRules.block');
    const defaultSpendRule: SpendRuleTableItem = {
        keyForList: DEFAULT_SPEND_RULE_ID,
        ruleID: DEFAULT_SPEND_RULE_ID,
        isDefault: true,
        isBlock: true,
        disabled: true,
        actionLabel: blockLabel,
        cardSummary: translate('workspace.rules.spendRules.defaultRuleDescription'),
        ruleSummary: translate('workspace.rules.spendRules.defaultRuleSummary'),
        searchTokens: [],
        action: showBuiltInProtectionModal,
    };

    const customSpendRules: SpendRuleTableItem[] = cardRules.map((rule) => {
        const ruleSummary = rule.summaryParts.map((part) => part.text).join(', ');
        return {
            keyForList: rule.ruleID,
            ruleID: rule.ruleID,
            isDefault: false,
            isBlock: rule.isBlock,
            actionLabel: rule.isBlock ? blockLabel : translate('workspace.rules.spendRules.allow'),
            cardSummary: rule.cardSummary,
            ruleSummary,
            searchTokens: rule.searchTokens,
            pendingAction: rule.pendingAction,
            disabled: rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            action: () => Navigation.navigate(ROUTES.RULES_SPEND_EDIT.getRoute(policyID, rule.ruleID)),
        };
    });

    const spendRulesTableData: SpendRuleTableItem[] = [defaultSpendRule, ...customSpendRules];

    const handleGetExpensifyCardPress = () => {
        if (!canWriteMoreFeatures) {
            showMoreFeaturesReadOnlyModal();
            return;
        }

        enableExpensifyCard(policyID, true, true);
    };

    const cardRulesEmptyState: TableEmptyStateProps = {
        minModalHeight: 0,
        cardContentStyles: styles.ph0,
        headerMedia: illustrations.ExpensifyCardCoins,
        headerContentStyles: shouldUseNarrowLayout ? styles.expensifyCardEmptyIllustration : styles.cardRulesEmptyStateIllustration,
        title: translate('workspace.rules.spendRules.cardRulesUpsell.title'),
        subtitle: translate('workspace.rules.spendRules.cardRulesUpsell.subtitle'),
        subtitleStyles: [styles.textSupporting],
        containerStyles: [styles.alignItemsCenter, styles.w100, styles.alignSelfCenter, StyleUtils.getMaximumWidth(variables.cardRulesEmptyStateMaxWidth)],
        buttons: [
            {
                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                isDisabled: !canWriteMoreFeatures,
                buttonText: translate('workspace.rules.spendRules.cardRulesUpsell.cta'),
                buttonAction: handleGetExpensifyCardPress,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.CARD_RESTRICTIONS_EMPTY_STATE_GET_EXPENSIFY_CARD,
            },
        ],
    };

    return (
        <WorkspaceSpendRulesTable
            rulesData={areCardsEnabled ? spendRulesTableData : []}
            selectionEnabled={canWriteRules}
            selectedKeys={selectedKeys}
            onRowSelectionChange={onSelectionChange}
            headerComponent={headerComponent}
            bulkActionOptions={bulkActionOptions}
            emptyState={cardRulesEmptyState}
        />
    );
}

export default RulesCardRestrictionsTab;
