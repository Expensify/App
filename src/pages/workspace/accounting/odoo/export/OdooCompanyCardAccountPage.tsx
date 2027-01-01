/**
 * Lets an admin pick the Odoo account that company card journal entries credit.
 * It lists the credit card and bank and cash accounts, plus the current liabilities Odoo can reconcile, which work as clearing accounts.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearOdooErrorField, updateOdooCreditCardAccount} from '@libs/actions/connections/Odoo';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {OdooAccount} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

function isOdooCompanyCardAccount(account: OdooAccount) {
    if (account.type === CONST.ODOO_ACCOUNT_TYPE.CREDIT_CARD || account.type === CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH) {
        return true;
    }
    return account.type === CONST.ODOO_ACCOUNT_TYPE.CURRENT_LIABILITIES && account.isReconcilable;
}

type AccountListItem = ListItem & {
    value: OdooAccount['id'];
};

function OdooCompanyCardAccountPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const odooConfig = policy?.connections?.odoo?.config;
    const odooData = policy?.connections?.odoo?.data;
    const creditCardAccountID = odooConfig?.export?.creditCardAccountID;
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_ODOO_EXPORT.getRoute(policyID) : undefined;

    const data: AccountListItem[] = (odooData?.accounts ?? []).filter(isOdooCompanyCardAccount).map((accountItem) => ({
        value: accountItem.id,
        text: accountItem.displayName,
        keyForList: accountItem.id,
        isSelected: creditCardAccountID === accountItem.id,
    }));
    const {filteredData, textInputOptions} = useSelectionListSearch(data);

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.odoo.companyCardAccount.description')}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.odoo.noAccountsFound')}
            subtitle={translate('workspace.odoo.noAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectCreditCardAccount = (item: AccountListItem) => {
        if (item.value !== creditCardAccountID && policyID) {
            updateOdooCreditCardAccount(policyID, item.value, creditCardAccountID);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, selectCreditCardAccount, data);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="OdooCompanyCardAccountPage"
            title="workspace.odoo.companyCardAccount.label"
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={creditCardAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig, CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID)}
        />
    );
}

export default withPolicyConnections(OdooCompanyCardAccountPage);
