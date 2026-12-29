/**
 * Lets an admin choose whether auto-sync exports COUNT reports when they're final approved (Accrual) or when they're
 * paid (Cash). It's only reachable while auto-sync is on.
 */
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearCountErrorField, updateCountAccountingMethod} from '@libs/actions/connections/Count';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CountExport} from '@src/types/onyx/Policy';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

type AccountingMethodListItem = ListItem & {
    value: CountExport['accountingMethod'];
};

function CountExportMethodPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const accountingMethod = countConfig?.export?.accountingMethod ?? COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL;
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policyID) : undefined;
    const autoSync = countConfig?.autoSync?.enabled ?? false;

    const data: AccountingMethodListItem[] = Object.values(COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD).map((accountingMethodItem) => ({
        value: accountingMethodItem,
        text: translate(`workspace.count.accountingMethods.values.${accountingMethodItem}`),
        alternateText: translate(`workspace.count.accountingMethods.alternateText.${accountingMethodItem}`),
        keyForList: accountingMethodItem,
        isSelected: accountingMethod === accountingMethodItem,
    }));

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.accountingMethods.description')}</Text>
        </View>
    );

    const selectAccountingMethod = (item: AccountingMethodListItem) => {
        if (item.value !== accountingMethod && policyID) {
            updateCountAccountingMethod(policyID, item.value, accountingMethod);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(data, selectAccountingMethod);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={!autoSync}
            displayName="CountExportMethodPage"
            title="workspace.count.accountingMethods.label"
            data={draft.data}
            headerContent={headerContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={accountingMethod}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.ACCOUNTING_METHOD], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig, CONST.COUNT_CONFIG.ACCOUNTING_METHOD)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.ACCOUNTING_METHOD)}
        />
    );
}

export default withPolicyConnections(CountExportMethodPage);
