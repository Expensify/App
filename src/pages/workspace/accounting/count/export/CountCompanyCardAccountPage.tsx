/**
 * Lets an admin choose the COUNT bank or credit card account that company card expenses export to.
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

import {clearCountErrorField, updateCountCreditCardAccount} from '@libs/actions/connections/Count';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CountAccount} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type AccountListItem = ListItem & {
    value: CountAccount['id'];
};

function CountCompanyCardAccountPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const creditCardAccountID = countConfig?.export?.creditCardAccountID;
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(policyID) : undefined;

    // Card expenses land in an active bank or credit card account, so ledger-only accounts like Accounts Payable aren't offered
    const data: AccountListItem[] =
        policy?.connections?.count?.data?.accounts
            ?.filter((accountItem) => accountItem.isActive && accountItem.isPhysicalAccount)
            .map((accountItem) => ({
                value: accountItem.id,
                text: accountItem.name,
                keyForList: accountItem.id,
                isSelected: creditCardAccountID === accountItem.id,
            })) ?? [];
    const {filteredData, textInputOptions} = useSelectionListSearch(data, translate('common.noResultsFound'));

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.companyCardAccount.description')}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.count.noAccountsFound')}
            subtitle={translate('workspace.count.noAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectCreditCardAccount = (item: AccountListItem) => {
        if (item.value !== creditCardAccountID && policyID) {
            updateCountCreditCardAccount(policyID, item.value, creditCardAccountID);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, selectCreditCardAccount, data);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="CountCompanyCardAccountPage"
            title="workspace.count.companyCardAccount.label"
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={creditCardAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig, CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID)}
        />
    );
}

export default withPolicyConnections(CountCompanyCardAccountPage);
