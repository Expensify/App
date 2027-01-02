/**
 * The COUNT bank account picker that the bill payment and settlement account pages share. It lists the COUNT bank
 * accounts its page allows and marks the saved one.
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

import {clearCountErrorField} from '@libs/actions/connections/Count';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {CountAccount, CountSync} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type CountBankAccountSettingName = keyof Pick<CountSync, 'billPaymentAccountID' | 'settlementsBankAccountID' | 'travelInvoicingSettlementsBankAccountID'>;

type CountBankAccountSelectPageProps = {
    policy: OnyxEntry<Policy>;

    /** The sync setting the page saves, which also scopes its pending state and errors */
    settingName: CountBankAccountSettingName;

    /** The bank accounts the page offers */
    accounts: CountAccount[];

    title: TranslationPaths;
    description: TranslationPaths;
    displayName: string;

    /** Whether the page is unavailable, because the sync it belongs to is off or the workspace doesn't have its feature */
    shouldBeBlocked: boolean;

    /** Saves the picked account, given the saved one so the update can roll back */
    onSelectAccount: (policyID: string, accountID: string, savedAccountID: string | undefined) => void;
};

type AccountListItem = ListItem & {
    value: CountAccount['id'];
};

function CountBankAccountSelectPage({policy, settingName, accounts, title, description, displayName, shouldBeBlocked, onSelectAccount}: CountBankAccountSelectPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const countConfig = policy?.connections?.count?.config;
    const savedAccountID = countConfig?.sync?.[settingName];
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_COUNT_ADVANCED.getRoute(policyID) : undefined;

    const data: AccountListItem[] = accounts.map((accountItem) => ({
        value: accountItem.id,
        text: accountItem.name,
        keyForList: accountItem.id,
        isSelected: savedAccountID === accountItem.id,
    }));
    const {filteredData, textInputOptions} = useSelectionListSearch(data, translate('common.noResultsFound'));

    const headerContent = (
        <View>
            <Text style={[styles.ph5, styles.pb5]}>{translate(description)}</Text>
        </View>
    );

    const listEmptyContent = (
        <BlockingView
            icon={illustrations.Telescope}
            iconWidth={variables.emptyListIconWidth}
            iconHeight={variables.emptyListIconHeight}
            title={translate('workspace.count.noAccountsFound')}
            subtitle={translate('workspace.count.noBankAccountsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectAccount = (item: AccountListItem) => {
        if (item.value !== savedAccountID && policyID) {
            onSelectAccount(policyID, item.value, savedAccountID);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, selectAccount, data);

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={shouldBeBlocked}
            displayName={displayName}
            title={title}
            data={draft.data}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            onSelectRow={draft.selectRow}
            confirmButtonOptions={draft.confirmButtonOptions}
            initiallyFocusedOptionKey={savedAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            pendingAction={settingsPendingAction([settingName], countConfig?.pendingFields)}
            errors={getLatestErrorField(countConfig, settingName)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearCountErrorField(policyID, settingName)}
        />
    );
}

export default CountBankAccountSelectPage;
