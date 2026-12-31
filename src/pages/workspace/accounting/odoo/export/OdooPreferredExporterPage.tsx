/**
 * Lets an admin pick which workspace admin is the preferred exporter for Odoo.
 * Expensify guides are only listed when the owner or the current user is part of the Expensify team.
 */
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearOdooErrorField, updateOdooExporter} from '@libs/actions/connections/Odoo';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getAccountingWriterEmployees, isExpensifyTeam, settingsPendingAction} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import isEmpty from 'lodash/isEmpty';
import React from 'react';
import {View} from 'react-native';

type ExporterListItem = ListItem & {
    value: string;
};

function OdooPreferredExporterPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const policyOwner = policy?.owner;
    const odooConfig = policy?.connections?.odoo?.config;
    const exporter = odooConfig?.export?.exporter || policyOwner;
    const exporters = getAccountingWriterEmployees(policy);
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_ODOO_EXPORT.getRoute(policyID) : undefined;

    const canShowExpensifyTeamExporters = isExpensifyTeam(policyOwner) || isExpensifyTeam(currentUserLogin);

    const data: ExporterListItem[] =
        policyOwner && isEmpty(exporters)
            ? [
                  {
                      value: policyOwner,
                      text: policyOwner,
                      keyForList: policyOwner,
                      isSelected: exporter === policyOwner,
                  },
              ]
            : (exporters?.reduce<ExporterListItem[]>((options, exporterItem) => {
                  if (!exporterItem.email) {
                      return options;
                  }

                  // Don't show guides if the current user is not a guide themselves or an Expensify employee
                  if (isExpensifyTeam(exporterItem.email) && !canShowExpensifyTeamExporters) {
                      return options;
                  }

                  options.push({
                      value: exporterItem.email,
                      text: exporterItem.email,
                      keyForList: exporterItem.email,
                      isSelected: exporter === exporterItem.email,
                  });
                  return options;
              }, []) ?? []);

    const headerContent = (
        <View style={[styles.pb2, styles.ph5]}>
            <Text style={[styles.pb2, styles.textNormal]}>{translate('workspace.accounting.exportPreferredExporterNote')}</Text>
            <Text style={[styles.pb5, styles.textNormal]}>{translate('workspace.accounting.exportPreferredExporterSubNote')}</Text>
        </View>
    );

    const selectExporter = (item: ExporterListItem) => {
        if (item.value !== exporter && policyID) {
            updateOdooExporter(policyID, item.value, exporter);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(data, selectExporter);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="OdooPreferredExporterPage"
            title="workspace.accounting.preferredExporter"
            data={draft.data}
            headerContent={headerContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={exporter}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.EXPORTER], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig, CONST.ODOO_CONFIG.EXPORTER)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.EXPORTER)}
        />
    );
}

export default withPolicyConnections(OdooPreferredExporterPage);
