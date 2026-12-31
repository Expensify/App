import ImportSpreadsheet from '@components/ImportSpreadsheet';

import useCloseImportPage from '@hooks/useCloseImportPage';
import useImportSpreadsheetConfirmModal from '@hooks/useImportSpreadsheetConfirmModal';
import useOnyx from '@hooks/useOnyx';

import {uploadOFXStatement, getExistingCardImportSettings} from '@libs/actions/ImportTransactions';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {FileObject} from '@src/types/utils/Attachment';

import {cardByIdSelector} from '@selectors/Card';
import {accountIDSelector} from '@selectors/Session';
import React from 'react';
import Onyx from 'react-native-onyx';

type ImportTransactionsSpreadsheetPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS_SPREADSHEET>;

function ImportTransactionsSpreadsheetPage({route}: ImportTransactionsSpreadsheetPageProps) {
    const {cardID} = route.params ?? {};
    const existingCardID = cardID ? Number(cardID) : undefined;
    const backTo = cardID ? undefined : ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS;
    const [savedColumnLayouts] = useOnyx(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST);
    const {setIsClosing} = useCloseImportPage();
    const showImportSpreadsheetConfirmModal = useImportSpreadsheetConfirmModal();

    const previouslySavedLayout = existingCardID ? savedColumnLayouts?.[String(existingCardID)] : undefined;

    // Importing a spreadsheet stores the name the person gave the card where its account number goes,
    // and UploadOFX rejects a statement for a card holding a name.
    const hasImportedSpreadsheet = !!previouslySavedLayout;

    const uploadStatement = async (file: FileObject) => {
        const [importedSpreadsheet, session, cardList, customCardNames] = await Onyx.multiGet([
            ONYXKEYS.IMPORTED_SPREADSHEET,
            ONYXKEYS.SESSION,
            ONYXKEYS.CARD_LIST,
            ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES,
        ]);
        const accountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
        // Re-uploading to an existing card skips the settings step, so keep the configuration the card was imported with.
        // Merge the user-defined custom name from the import NVP onto the card as cardTitle so getExistingCardImportSettings
        // reads a single authoritative field.
        const existingCardSettings = (() => {
            if (!existingCardID) {
                return undefined;
            }
            const card = cardByIdSelector(String(existingCardID))(cardList);
            const customName = customCardNames?.[String(existingCardID)];
            const cardTitle = customName ?? card?.nameValuePairs?.cardTitle;
            const cardWithTitle = cardTitle ? {...card, nameValuePairs: {...card?.nameValuePairs, cardTitle}} : card;
            return getExistingCardImportSettings(cardWithTitle, previouslySavedLayout);
        })();
        const settings = {...importedSpreadsheet?.importTransactionSettings, ...existingCardSettings};
        const importFinalModal = await uploadOFXStatement(file, settings, accountID, existingCardID);
        const didShowImportFinalModal = await showImportSpreadsheetConfirmModal(importFinalModal, {shouldHandleNavigationBack: false});
        if (!didShowImportFinalModal) {
            return;
        }
        setIsClosing(true);
        Navigation.dismissModal();
    };

    return (
        <ImportSpreadsheet
            shouldExpandToFitData
            shouldAllowBankStatements={!hasImportedSpreadsheet}
            onStatementPicked={uploadStatement}
            backTo={backTo}
            goTo={ROUTES.SETTINGS_WALLET_TRANSACTIONS_IMPORTED.getRoute(existingCardID)}
        />
    );
}

export default ImportTransactionsSpreadsheetPage;
