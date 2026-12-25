import BlockingView from '@components/BlockingViews/BlockingView';
import type {SelectorType} from '@components/SelectionScreen';
import SelectionScreen from '@components/SelectionScreen';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateNetSuiteInvoiceItem} from '@libs/actions/connections/NetSuiteCommands';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getNetSuiteInvoiceItemOptions} from '@libs/NetSuiteUtils';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import {clearNetSuiteErrorField} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

function DynamicNetSuiteInvoiceItemSelectPage({policy}: WithPolicyConnectionsProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const policyID = policy?.id;
    const config = policy?.connections?.netsuite?.options.config;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.POLICY_ACCOUNTING_NETSUITE_INVOICE_ITEM_SELECT.path);
    const netsuiteInvoiceItemOptions: SelectorType[] = getNetSuiteInvoiceItemOptions(policy ?? undefined, config?.invoiceItem);

    const initiallyFocusedOptionKey = netsuiteInvoiceItemOptions?.find((mode) => mode.isSelected)?.keyForList;
    const {filteredData, textInputOptions} = useSelectionListSearch(netsuiteInvoiceItemOptions, translate('common.noResultsFound'), false, true);

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const updateInvoiceItem = ({value}: SelectorType) => {
        if (config?.invoiceItem !== value && policyID) {
            updateNetSuiteInvoiceItem(policyID, value, config?.invoiceItem);
        }
        goBack();
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.netsuite.noItemsFound')}
            subtitle={translate('workspace.netsuite.noItemsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const draft = useAccountingSelectionDraft(filteredData, updateInvoiceItem, netsuiteInvoiceItemOptions);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="DynamicNetSuiteInvoiceItemSelectPage"
            data={draft.data}
            textInputOptions={textInputOptions}
            shouldShowListEmptyContent={!textInputOptions.value}
            shouldSingleExecuteRowSelect
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={initiallyFocusedOptionKey}
            onBackButtonPress={goBack}
            title="workspace.netsuite.invoiceItem.label"
            listEmptyContent={listEmptyContent}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.NETSUITE}
            shouldBeBlocked={config?.invoiceItemPreference !== CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT}
            pendingAction={settingsPendingAction([CONST.NETSUITE_CONFIG.INVOICE_ITEM], config?.pendingFields)}
            errors={getLatestErrorField(config, CONST.NETSUITE_CONFIG.INVOICE_ITEM)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearNetSuiteErrorField(policyID, CONST.NETSUITE_CONFIG.INVOICE_ITEM)}
        />
    );
}

export default withPolicyConnections(DynamicNetSuiteInvoiceItemSelectPage);
