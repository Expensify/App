import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import Table from '@components/Table';
import type {TableEmptyStateProps} from '@components/Table/TableEmptyStates/TableEmptyState';
import WorkspaceRequireFieldsTable from '@components/Tables/WorkspaceRequireFieldsTable';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import usePolicyData from '@hooks/usePolicyData';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {getRequireFieldsTableData} from '@libs/RequireFieldsRulesUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import React from 'react';

type RulesRequireFieldsTabProps = {
    policyID: string;
    canWriteRules: boolean;
    selectedKeys: string[];
    onSelectionChange: (selectedRowKeys: string[]) => void;
    showReadOnlyModal: () => void;
    headerComponent?: React.ReactElement;

    /** The actions the selected rules support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>>;
};

function RulesRequireFieldsTab({policyID, canWriteRules, selectedKeys, onSelectionChange, showReadOnlyModal, headerComponent, bulkActionOptions}: RulesRequireFieldsTabProps) {
    const {translate, localeCompare} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['SortingMachine']);
    const policy = usePolicy(policyID);
    const StyleUtils = useStyleUtils();
    const policyData = usePolicyData(policyID);
    const {convertToDisplayString} = useCurrencyListActions();
    const [policyCategoriesOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const arePolicyCategoriesLoading = !!policy?.areCategoriesEnabled && policyCategoriesOnyx === undefined;
    // The rows are built from the rules, so the empty state before the first fetch lands would tell the admin the
    // workspace requires nothing when it may require plenty.
    const {areRulesLoading} = useRulesPrefetch(policyID);

    const requireFieldsTableData = getRequireFieldsTableData({
        policy,
        policyCategories: arePolicyCategoriesLoading ? undefined : policyData.categories,
        rules,
        translate,
        convertToDisplayString,
        localeCompare,
        isOffline,
        onNavigate: Navigation.navigate,
    });

    const handleNewRequireFieldsRule = () => {
        if (!canWriteRules) {
            showReadOnlyModal();
            return;
        }
        Navigation.navigate(ROUTES.RULES_REQUIRE_FIELDS_RULE_NEW.getRoute(policyID));
    };

    const requireFieldsEmptyState: TableEmptyStateProps = {
        minModalHeight: 0,
        cardContentStyles: styles.ph0,
        headerMedia: illustrations.SortingMachine,
        headerContentStyles: styles.sortingMachineRulesEmptyStateIllustration,
        title: translate('workspace.rules.requireFieldsEmptyState.title'),
        subtitle: translate('workspace.rules.requireFieldsEmptyState.subtitle'),
        subtitleStyles: [styles.textSupporting],

        containerStyles: [styles.alignItemsCenter, styles.w100, styles.alignSelfCenter, StyleUtils.getMaximumWidth(variables.cardRulesEmptyStateMaxWidth)],
        buttons: [
            {
                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                isDisabled: !canWriteRules,
                buttonText: translate('workspace.rules.requireFieldsEmptyState.cta'),
                buttonAction: handleNewRequireFieldsRule,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.REQUIRE_FIELDS_EMPTY_STATE_ADD_RULE,
            },
        ],
    };

    if (arePolicyCategoriesLoading || areRulesLoading) {
        return <Table.LoadingState />;
    }

    return (
        <WorkspaceRequireFieldsTable
            rulesData={requireFieldsTableData}
            selectionEnabled={canWriteRules}
            selectedKeys={selectedKeys}
            onRowSelectionChange={onSelectionChange}
            headerComponent={headerComponent}
            bulkActionOptions={bulkActionOptions}
            emptyState={requireFieldsEmptyState}
        />
    );
}

export default RulesRequireFieldsTab;
