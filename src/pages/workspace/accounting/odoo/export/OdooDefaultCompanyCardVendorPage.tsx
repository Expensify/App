/**
 * Lets an admin pick the default Odoo vendor for company card expenses that don't match a vendor automatically.
 * Clearing it with None lets the backend fall back to the Credit Card Misc vendor it creates.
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

import {clearOdooErrorField, updateOdooDefaultVendor} from '@libs/actions/connections/Odoo';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {withClearRow} from '@libs/ListUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction, sortVendors} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {OdooVendor} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type VendorListItem = ListItem & {
    value: OdooVendor['id'];
};

function OdooDefaultCompanyCardVendorPage({policy}: WithPolicyConnectionsProps) {
    const {translate, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const odooConfig = policy?.connections?.odoo?.config;
    const defaultCompanyCardVendorID = odooConfig?.export?.defaultVendorID;
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_ODOO_EXPORT.getRoute(policyID) : undefined;

    const vendors = (policy?.connections?.odoo?.data?.vendors ?? []).map((vendor) => ({id: vendor.id, name: vendor.displayName}));
    const sortedVendors = sortVendors(vendors, localeCompare);
    const vendorOptions: VendorListItem[] = sortedVendors.map((vendorItem) => ({
        value: vendorItem.id,
        text: vendorItem.name,
        keyForList: vendorItem.id,
        isSelected: defaultCompanyCardVendorID === vendorItem.id,
    }));
    const clearOption: VendorListItem = {
        value: '',
        text: translate('common.none'),
        keyForList: '',
        isSelected: !defaultCompanyCardVendorID,
    };
    const shouldShowClearOption = !!defaultCompanyCardVendorID || vendorOptions.length > 0;
    const {filteredData: filteredVendorOptions, textInputOptions, pinnedValues} = useSelectionListSearch(vendorOptions);
    // Place the clear row below the top vendor only when that vendor is the one the hook actually pinned.
    const firstVendorValue = filteredVendorOptions.at(0)?.value;
    const isSelectionPinnedToTop = firstVendorValue !== undefined && pinnedValues.includes(firstVendorValue);
    const data: VendorListItem[] = shouldShowClearOption ? withClearRow(filteredVendorOptions, clearOption, isSelectionPinnedToTop) : filteredVendorOptions;

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>
                {translate('workspace.accounting.defaultVendorHelperText', !!defaultCompanyCardVendorID, CONST.NON_REIMBURSABLE_FALLBACK_VENDOR_NAME.CREDIT_CARD)}
            </Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.common.noVendorsFound')}
            subtitle={translate('workspace.odoo.noVendorsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectDefaultVendor = (item: VendorListItem) => {
        if (item.value !== defaultCompanyCardVendorID && policyID) {
            updateOdooDefaultVendor(policyID, item.value, defaultCompanyCardVendorID);
        }
        Navigation.goBack(backPath);
    };

    const allOptions = shouldShowClearOption ? [clearOption, ...vendorOptions] : vendorOptions;
    const draft = useAccountingSelectionDraft(data, selectDefaultVendor, allOptions);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            displayName="OdooDefaultCompanyCardVendorPage"
            title="workspace.odoo.defaultCompanyCardVendor.label"
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={defaultCompanyCardVendorID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            pendingAction={settingsPendingAction([CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig, CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearOdooErrorField(policyID, CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID)}
        />
    );
}

export default withPolicyConnections(OdooDefaultCompanyCardVendorPage);
