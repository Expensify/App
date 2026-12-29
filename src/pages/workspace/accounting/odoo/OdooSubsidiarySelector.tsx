/** Lets an admin pick which company in the connected Odoo database the workspace syncs with. */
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

import {clearOdooErrorField, updateOdooSubsidiary} from '@libs/actions/connections/Odoo';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import withPolicyConnections from '@pages/workspace/withPolicyConnections';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {OdooSubsidiary} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type SubsidiaryListItem = ListItem & {
    value: OdooSubsidiary['id'];
};

function OdooSubsidiarySelector({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const subsidiaries = policy?.connections?.odoo?.data?.subsidiaries;
    const odooConfig = policy?.connections?.odoo?.config;
    const currentSubsidiaryID = odooConfig?.subsidiaryID;
    const policyID = policy?.id ?? CONST.DEFAULT_NUMBER_ID.toString();

    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const data: SubsidiaryListItem[] = (subsidiaries ?? []).map((subsidiary) => ({
        text: subsidiary.name,
        keyForList: subsidiary.id,
        isSelected: subsidiary.id === currentSubsidiaryID,
        value: subsidiary.id,
    }));
    const {filteredData, textInputOptions} = useSelectionListSearch(data, translate('common.noResultsFound'));

    const updateSubsidiary = ({keyForList, value}: SelectorType) => {
        if (!keyForList || keyForList === currentSubsidiaryID) {
            return;
        }

        updateOdooSubsidiary(policyID, value, currentSubsidiaryID);
        Navigation.goBack();
    };

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.odoo.noCompaniesFound')}
            subtitle={translate('workspace.odoo.noCompaniesFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const listHeaderComponent = (
        <View style={[styles.pb2, styles.ph5]}>
            <Text style={[styles.pb2, styles.textNormal]}>{translate('workspace.odoo.companySelectDescription')}</Text>
        </View>
    );

    const draft = useAccountingSelectionDraft(filteredData, updateSubsidiary, data);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="OdooSubsidiarySelector"
            data={draft.data}
            textInputOptions={textInputOptions}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={currentSubsidiaryID}
            headerContent={listHeaderComponent}
            onBackButtonPress={() => Navigation.goBack()}
            title="workspace.odoo.company"
            listEmptyContent={listEmptyContent}
            // A search that matches nothing shows the no-results message instead of asking the admin to add a company in Odoo
            shouldShowListEmptyContent={!textInputOptions.value}
            pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.SUBSIDIARY_ID], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig ?? {}, CONST.ODOO_CONFIG.SUBSIDIARY_ID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => clearOdooErrorField(policyID, CONST.ODOO_CONFIG.SUBSIDIARY_ID)}
        />
    );
}

export default withPolicyConnections(OdooSubsidiarySelector);
