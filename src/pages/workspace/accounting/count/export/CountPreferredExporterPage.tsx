/**
 * Lets workspace admins choose who exports reports to COUNT.
 */
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearCountErrorField, updateCountExporter} from '@libs/actions/connections/Count';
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

function CountPreferredExporterPage({policy}: WithPolicyConnectionsProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const policyID = policy?.id;
    const policyOwner = policy?.owner;
    const countConfig = policy?.connections?.count?.config;
    const exporter = countConfig?.export?.exporter ?? policyOwner;
    // COUNT rejects Editors as preferred exporters even when they can edit accounting settings.
    const exporters = getAccountingWriterEmployees(policy).filter(({role}) => role === CONST.POLICY.ROLE.ADMIN || role === CONST.POLICY.ROLE.INTEGRATION_ADMIN);
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(policyID) : undefined;
    // Guides are only listed for a guide owner, a guide or an Expensify employee
    const canSeeExpensifyTeam = isExpensifyTeam(policyOwner) || isExpensifyTeam(currentUserLogin);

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

                  if (isExpensifyTeam(exporterItem.email) && !canSeeExpensifyTeam) {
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
            // Roll back to the saved value, not the owner shown by default, so a failed first change doesn't keep a value the server never saved
            updateCountExporter(policyID, item.value, countConfig?.export?.exporter);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(data, selectExporter);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="CountPreferredExporterPage"
            title="workspace.accounting.preferredExporter"
            data={draft.data}
            headerContent={headerContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={exporter}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.EXPORTER], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig, CONST.COUNT_CONFIG.EXPORTER)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.EXPORTER)}
        />
    );
}

export default withPolicyConnections(CountPreferredExporterPage);
