/**
 * Lets an admin choose the COUNT vendor that company card expenses fall back to when vendor matching finds none.
 * It's blank by default.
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

import {clearCountErrorField, updateCountDefaultVendor} from '@libs/actions/connections/Count';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {withClearRow} from '@libs/ListUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getCountVendors, settingsPendingAction, sortVendors} from '@libs/PolicyUtils';

import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CountVendor} from '@src/types/onyx/Policy';

import React from 'react';
import {View} from 'react-native';

type VendorListItem = ListItem & {
    value: CountVendor['id'];
};

function CountDefaultCompanyCardVendorPage({policy}: WithPolicyConnectionsProps) {
    const {translate, localeCompare} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const defaultCompanyCardVendorID = countConfig?.export?.defaultVendorID;
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_COUNT_EXPORT.getRoute(policyID) : undefined;

    const sortedVendors = sortVendors(getCountVendors(policy), localeCompare);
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
    // Match on the vendor name only, because admins only see names and COUNT vendor IDs are opaque UUIDs
    const {filteredData: filteredVendorOptions, textInputOptions, pinnedValues} = useSelectionListSearch(vendorOptions, translate('common.noResultsFound'), true);
    // Place the clear row below the top vendor only when that vendor is the one the hook actually pinned.
    const firstVendorValue = filteredVendorOptions.at(0)?.value;
    const isSelectionPinnedToTop = firstVendorValue !== undefined && pinnedValues.includes(firstVendorValue);
    const data: VendorListItem[] = shouldShowClearOption ? withClearRow(filteredVendorOptions, clearOption, isSelectionPinnedToTop) : filteredVendorOptions;

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate('workspace.count.defaultCompanyCardVendor.description')}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.count.noVendorsFound')}
            subtitle={translate('workspace.count.noVendorsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectDefaultVendor = (item: VendorListItem) => {
        if (item.value !== defaultCompanyCardVendorID && policyID) {
            updateCountDefaultVendor(policyID, item.value, defaultCompanyCardVendorID);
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
            displayName="CountDefaultCompanyCardVendorPage"
            title="workspace.count.defaultCompanyCardVendor.label"
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={defaultCompanyCardVendorID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            pendingAction={settingsPendingAction([CONST.COUNT_CONFIG.DEFAULT_VENDORID], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig, CONST.COUNT_CONFIG.DEFAULT_VENDORID)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearCountErrorField(policyID, CONST.COUNT_CONFIG.DEFAULT_VENDORID)}
        />
    );
}

export default withPolicyConnections(CountDefaultCompanyCardVendorPage);
