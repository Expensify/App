/**
 * Picker for the Odoo bank journal that a payment or settlement setting on the Advanced page records into.
 * Bill payments and settlements both post to a bank journal's outstanding payments account, so only bank journals are listed.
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

import {clearOdooErrorField} from '@libs/actions/connections/Odoo';
import {getLatestErrorField} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import {settingsPendingAction} from '@libs/PolicyUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {OdooJournal} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';

type OdooJournalSettingName =
    | typeof CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID
    | typeof CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID
    | typeof CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID;

type JournalListItem = ListItem & {
    value: OdooJournal['id'];
};

type OdooBankJournalSelectorProps = {
    policy: OnyxEntry<Policy>;

    /** The config.sync setting that stores the journal, which is also its pending and error field key */
    settingName: OdooJournalSettingName;

    displayName: string;

    title: TranslationPaths;

    description: TranslationPaths;

    /** Whether the setting this journal belongs to is off or unavailable, in which case the page can't be opened */
    shouldBeBlocked: boolean;

    /** When set, only journals in this currency are listed. Settlements pass USD because they are paid in USD. */
    currency?: string;

    /** Saves the picked journal, given the previously selected one so a failed update can restore it */
    onSelectJournal: (policyID: string, journalID: OdooJournal['id'], oldJournalID?: OdooJournal['id']) => void;
};

function OdooBankJournalSelector({policy, settingName, displayName, title, description, shouldBeBlocked, currency, onSelectJournal}: OdooBankJournalSelectorProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const policyID = policy?.id;
    const odooConfig = policy?.connections?.odoo?.config;
    const selectedJournalID = odooConfig?.sync?.[settingName];
    const backPath = policyID ? ROUTES.POLICY_ACCOUNTING_ODOO_ADVANCED.getRoute(policyID) : undefined;

    const odooData = policy?.connections?.odoo?.data;
    const companyCurrency = odooData?.subsidiaries?.find((subsidiary) => subsidiary.id === odooConfig?.subsidiaryID)?.currency;

    const data: JournalListItem[] = (odooData?.journals ?? [])
        .filter((journal) => journal.type === CONST.ODOO_JOURNAL_TYPE.BANK && (!currency || (journal.currency ?? companyCurrency) === currency))
        .map((journal) => ({
            value: journal.id,
            text: journal.name,
            keyForList: journal.id,
            isSelected: selectedJournalID === journal.id,
        }));
    const {filteredData, textInputOptions} = useSelectionListSearch(data);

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
            title={translate('workspace.odoo.noJournalsFound')}
            subtitle={translate('workspace.odoo.noJournalsFoundDescription')}
            containerStyle={styles.pb10}
        />
    );

    const selectJournal = (item: JournalListItem) => {
        if (item.value !== selectedJournalID && policyID) {
            onSelectJournal(policyID, item.value, selectedJournalID);
        }
        Navigation.goBack(backPath);
    };

    const draft = useAccountingSelectionDraft(filteredData, selectJournal, data);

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
            initiallyFocusedOptionKey={selectedJournalID}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            pendingAction={settingsPendingAction([settingName], odooConfig?.pendingFields)}
            errors={getLatestErrorField(odooConfig, settingName)}
            errorRowStyles={[styles.ph5, styles.pv3]}
            onClose={() => policyID && clearOdooErrorField(policyID, settingName)}
        />
    );
}

export default OdooBankJournalSelector;
