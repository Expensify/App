/** Lets an admin pick which Sage Accounting business the workspace syncs with. Only businesses Sage lets sync are listed. */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import type {SelectorType} from '@components/SelectionScreen';
import Text from '@components/Text';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearSageAccountingErrorField, updateSageAccountingBusiness} from '@libs/actions/connections/SageAccounting';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {SageAccountingBusiness} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

import getEligibleSageAccountingBusinesses from './getEligibleSageAccountingBusinesses';

type BusinessListItem = ListItem & {
    value: SageAccountingBusiness['id'];
};

function SageAccountingBusinessSelector({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const businesses = getEligibleSageAccountingBusinesses(policy);
    const sageAccountingConfig = policy?.connections?.sageAccounting?.config;
    const currentBusinessID = sageAccountingConfig?.businessID ?? CONST.DEFAULT_NUMBER_ID.toString();
    const policyID = policy?.id ?? CONST.DEFAULT_NUMBER_ID.toString();

    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const data: BusinessListItem[] = businesses.map((business) => ({
        text: business.name,
        keyForList: business.id,
        isSelected: business.id === currentBusinessID,
        value: business.id,
    }));
    const {filteredData, textInputOptions} = useSelectionListSearch(data);

    const updateBusiness = ({keyForList, value}: SelectorType) => {
        if (!keyForList || keyForList === currentBusinessID) {
            return;
        }

        updateSageAccountingBusiness(policyID, value, sageAccountingConfig?.businessID);
        Navigation.goBack();
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.sageAccounting.noBusinessesFound')}
            subtitle={translate('workspace.sageAccounting.noBusinessesFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const listHeaderComponent = (
        <View style={[styles.pb2, styles.ph5]}>
            <Text style={[styles.pb2, styles.textNormal]}>{translate('workspace.sageAccounting.businessSelectDescription')}</Text>
        </View>
    );

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="SageAccountingBusinessSelector"
            data={filteredData}
            textInputOptions={textInputOptions}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING}
            onSelectRow={updateBusiness}
            initiallyFocusedOptionKey={sageAccountingConfig?.businessID}
            headerContent={listHeaderComponent}
            onBackButtonPress={() => Navigation.goBack()}
            title="workspace.sageAccounting.business"
            listEmptyContent={listEmptyContent}
            pendingAction={settingsPendingAction([CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID], sageAccountingConfig?.pendingFields)}
            errors={getLatestErrorField(sageAccountingConfig ?? {}, CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearSageAccountingErrorField(policyID, CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID)}
        />
    );
}

export default withPolicyConnections(SageAccountingBusinessSelector);
