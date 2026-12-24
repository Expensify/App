/**
 * The picker an accounting integration uses to save one of its accounts (or journals) to a config setting. It lists the
 * accounts the integration offers, marks the selected one, saves a new pick and goes back to the page it came from.
 * Integrations filter and label their accounts, and own the copy and the update action.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import type {ListItem} from '@components/SelectionList/types';
import SelectionScreen from '@components/SelectionScreen';
import Text from '@components/Text';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useSelectionListSearch from '@hooks/useSelectionListSearch';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import type {AccessVariant} from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Route} from '@src/ROUTES';
import type {ErrorFields, PendingFields} from '@src/types/onyx/OnyxCommon';
import type {ConnectionName} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type AccountSelectionScreenAccount = {
    id: string;

    /** The row label, which some integrations prefix with the account code */
    name: string;
};

type AccountSelectionScreenConfig = {
    pendingFields?: PendingFields<string>;
    errorFields?: ErrorFields;
};

type AccountSelectionScreenProps = {
    policyID: string | undefined;
    connectionName: ConnectionName;

    /** The connection config that holds the setting, read for the setting's pending state and errors */
    config: OnyxEntry<AccountSelectionScreenConfig>;

    /** The config setting the page saves, which also keys its pending state and errors */
    settingName: string;

    /** The accounts the page offers, already filtered to the ones the setting allows */
    accounts: AccountSelectionScreenAccount[];

    /** The account saved in the setting. A pick is only saved when it differs from this one. */
    selectedAccountID: string | undefined;

    /** The account to mark instead of the saved one, like the default an integration's sync falls back to while none is saved */
    displayedAccountID?: string;

    /** Defaults to admins of a paid workspace */
    accessVariants?: AccessVariant[];

    displayName: string;
    title: TranslationPaths;
    description: TranslationPaths;
    listEmptyTitle: TranslationPaths;
    listEmptySubtitle: TranslationPaths;

    /** Whether the page is unavailable, because the sync it belongs to is off or the workspace doesn't have its feature */
    shouldBeBlocked: boolean;

    /** The page the picker returns to, usually the integration's Advanced, Export or Import page */
    backPath: Route | undefined;

    /** Saves the picked account, given the saved one so a failed update can restore it */
    onSelectAccount: (policyID: string, accountID: string, savedAccountID: string | undefined) => void;

    onClearError: (policyID: string, settingName: string) => void;
};

type AccountListItem = ListItem & {
    value: string;
};

function AccountSelectionScreen({
    policyID,
    connectionName,
    config,
    settingName,
    accounts,
    selectedAccountID,
    displayedAccountID = selectedAccountID,
    accessVariants = [CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID],
    displayName,
    title,
    description,
    listEmptyTitle,
    listEmptySubtitle,
    shouldBeBlocked,
    backPath,
    onSelectAccount,
    onClearError,
}: AccountSelectionScreenProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const data: AccountListItem[] = accounts.map((account) => ({
        value: account.id,
        text: account.name,
        keyForList: account.id,
        isSelected: displayedAccountID === account.id,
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
            title={translate(listEmptyTitle)}
            subtitle={translate(listEmptySubtitle)}
            containerStyle={styles.pb10}
        />
    );

    const selectAccount = (item: AccountListItem) => {
        // Compare with the saved account, not the displayed one, so picking a default that isn't saved yet still saves it
        if (item.value !== selectedAccountID && policyID) {
            onSelectAccount(policyID, item.value, selectedAccountID);
        }
        Navigation.goBack(backPath);
    };

    return (
        <SelectionScreen
            policyID={policyID}
            accessVariants={accessVariants}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            shouldBeBlocked={shouldBeBlocked}
            displayName={displayName}
            title={title}
            data={filteredData}
            textInputOptions={textInputOptions}
            headerContent={headerContent}
            listEmptyContent={listEmptyContent}
            shouldShowListEmptyContent={!textInputOptions.value}
            onSelectRow={selectAccount}
            shouldSingleExecuteRowSelect
            initiallyFocusedOptionKey={displayedAccountID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={connectionName}
            pendingAction={settingsPendingAction([settingName], config?.pendingFields)}
            errors={getLatestErrorField(config, settingName)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && onClearError(policyID, settingName)}
        />
    );
}

export default AccountSelectionScreen;
export type {AccountSelectionScreenProps, AccountSelectionScreenAccount};
