import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import type {SelectorType} from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearBusinessCentralErrorField, updateBusinessCentralCompany} from '@libs/actions/connections/BusinessCentral';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {BusinessCentralCompany} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type CompanyListItem = ListItem & {
    value: BusinessCentralCompany['id'];
};

function BusinessCentralCompanySelector({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const companies = policy?.connections?.businessCentral?.data?.companies;
    const businessCentralConfig = policy?.connections?.businessCentral?.config;
    const currentCompanyID = businessCentralConfig?.companyID;
    const policyID = policy?.id ?? CONST.DEFAULT_NUMBER_ID.toString();

    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const data: CompanyListItem[] = companies
        ? companies.map((company) => ({
              text: company.displayName,
              keyForList: company.id,
              isSelected: company.id === currentCompanyID,
              value: company.id,
          }))
        : [];
    const {filteredData, textInputOptions} = useSelectionListSearch(data);

    const updateCompany = ({keyForList, value}: SelectorType) => {
        if (!keyForList) {
            // Returning false tells useAccountingSelectionDraft nothing was saved, so it keeps the staged choice
            return false;
        }

        updateBusinessCentralCompany(policyID, value, currentCompanyID);
        Navigation.goBack();
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.businessCentral.noCompaniesFound')}
            subtitle={translate('workspace.businessCentral.noCompaniesFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const listHeaderComponent = (
        <View style={[styles.pb2, styles.ph5]}>
            <Text style={[styles.pb2, styles.textNormal]}>{translate('workspace.businessCentral.subsidiarySelectDescription')}</Text>
        </View>
    );

    const draft = useAccountingSelectionDraft(filteredData, updateCompany, data);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="BusinessCentralCompanySelector"
            data={draft.data}
            textInputOptions={textInputOptions}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={businessCentralConfig?.companyID}
            headerContent={listHeaderComponent}
            onBackButtonPress={() => Navigation.goBack()}
            title="workspace.businessCentral.subsidiary"
            listEmptyContent={listEmptyContent}
            pendingAction={settingsPendingAction([CONST.BUSINESS_CENTRAL_CONFIG.COMPANY_ID], businessCentralConfig?.pendingFields)}
            errors={getLatestErrorField(businessCentralConfig ?? {}, CONST.BUSINESS_CENTRAL_CONFIG.COMPANY_ID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearBusinessCentralErrorField(policyID, CONST.BUSINESS_CENTRAL_CONFIG.COMPANY_ID)}
        />
    );
}

export default withPolicyConnections(BusinessCentralCompanySelector);
