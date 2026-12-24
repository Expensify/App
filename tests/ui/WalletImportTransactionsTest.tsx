import {act, render} from '@testing-library/react-native';

import ImportSpreadsheet from '@components/ImportSpreadsheet';
import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';

import importTransactionsFromCSV, {uploadOFXStatement} from '@libs/actions/ImportTransactions';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import ImportTransactionsSpreadsheetPage from '@pages/settings/Wallet/ImportTransactionsSpreadsheetPage';
import TransactionsImportedPage from '@pages/settings/Wallet/TransactionsImportedPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Card} from '@src/types/onyx';
import type ImportedSpreadsheet from '@src/types/onyx/ImportedSpreadsheet';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';
import type {FileObject} from '@src/types/utils/Attachment';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/ImportTransactions', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/ImportTransactions'),
    __esModule: true,
    default: jest.fn(),
    uploadOFXStatement: jest.fn(),
}));
jest.mock('@components/ImportSpreadsheet', () => jest.fn(() => null));
jest.mock('@components/ImportSpreadsheetColumns', () => jest.fn(() => null));
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@hooks/useCloseImportPage', () => ({
    __esModule: true,
    default: () => ({setIsClosing: jest.fn()}),
}));
jest.mock('@hooks/useImportSpreadsheetConfirmModal', () => ({
    __esModule: true,
    default: () => jest.fn(),
}));

const ACCOUNT_ID = 42;
const CARD_ID = 7;
const CUSTOM_CARD_NAME = 'Team travel card';

const SAVED_LAYOUT = createMock<SavedCSVColumnLayoutData>({
    name: 'Original upload',
    flipAmountSign: true,
    reimbursable: true,
    accountDetails: {bank: CONST.COMPANY_CARD.FEED_BANK_NAME.UPLOAD, currency: 'EUR', accountID: 'Original upload'},
});

const SPREADSHEET: ImportedSpreadsheet = {
    data: [
        ['Date', '2024-01-15'],
        ['Merchant', 'Coffee Shop'],
        ['Amount', '4.50'],
    ],
    columns: [CONST.CSV_IMPORT_COLUMNS.DATE, CONST.CSV_IMPORT_COLUMNS.MERCHANT, CONST.CSV_IMPORT_COLUMNS.AMOUNT],
    containsHeader: true,
    isImportingMultiLevelTags: false,
    isImportingIndependentMultiLevelTags: false,
    isGLAdjacent: false,
    importTransactionSettings: {cardDisplayName: 'Typed on the settings step', currency: 'USD'},
};

// The card's own reimbursable flag wins over the saved layout, and the custom name wins over every other name
const EXISTING_CARD_SETTINGS = {
    cardDisplayName: CUSTOM_CARD_NAME,
    currency: 'EUR',
    isReimbursable: false,
    flipAmountSign: true,
};

type TransactionsImportedPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED>;
type ImportTransactionsSpreadsheetPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS_SPREADSHEET>;

async function seedExistingCard(savedColumnLayouts: Record<string, SavedCSVColumnLayoutData>) {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID},
        [ONYXKEYS.CARD_LIST]: {[CARD_ID]: createMock<Card>({cardID: CARD_ID, cardName: 'Bank name', reimbursable: false})},
        [ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES]: {[CARD_ID]: CUSTOM_CARD_NAME},
        [ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST]: savedColumnLayouts,
        [ONYXKEYS.IMPORTED_SPREADSHEET]: SPREADSHEET,
    });
    await waitForBatchedUpdatesWithAct();
}

describe('Wallet import transactions to an existing card', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('imports the CSV with the stored account, card and custom card name', async () => {
        // Given a CSV re-upload for a card that was imported from a spreadsheet before and later renamed
        await seedExistingCard({[CARD_ID]: SAVED_LAYOUT});
        render(
            <TransactionsImportedPage
                route={createMock<TransactionsImportedPageProps['route']>({name: SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED, params: {cardID: String(CARD_ID)}})}
                navigation={createMock<TransactionsImportedPageProps['navigation']>({})}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses Import
        const importFunction = jest.mocked(ImportSpreadsheetColumns).mock.lastCall?.[0].importFunction;
        await act(async () => {
            await importFunction?.();
        });

        // Then the transactions go to the signed-in account and the card.
        // The custom name and reimbursable flag come from the card, and the currency and amount sign come from its saved layout
        expect(importTransactionsFromCSV).toHaveBeenCalledWith(SPREADSHEET, ACCOUNT_ID, CARD_ID, SAVED_LAYOUT, EXISTING_CARD_SETTINGS);
    });

    it('blocks the import and shows the tag error for an oversized tag on a valid row', async () => {
        // Given an existing card and a CSV with a mapped Tag column
        await seedExistingCard({});
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, {
            ...SPREADSHEET,
            data: [...SPREADSHEET.data, ['Tag', 'a'.repeat(CONST.API_TRANSACTION_TAG_MAX_LENGTH + 1)]],
            columns: [...Object.values(SPREADSHEET.columns), CONST.CSV_IMPORT_COLUMNS.TAG],
        });
        render(
            <TransactionsImportedPage
                route={createMock<TransactionsImportedPageProps['route']>({name: SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED, params: {cardID: String(CARD_ID)}})}
                navigation={createMock<TransactionsImportedPageProps['navigation']>({})}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user tries to import the file
        await act(async () => {
            await jest.mocked(ImportSpreadsheetColumns).mock.lastCall?.[0].importFunction();
        });

        // Then validation stops the upload and tells the user which field needs fixing
        expect(importTransactionsFromCSV).not.toHaveBeenCalled();
        expect(jest.mocked(ImportSpreadsheetColumns).mock.lastCall?.[0].errors).toHaveProperty('tagTooLong', expect.any(String));
    });

    it('uploads the bank statement with the stored account, card and custom card name', async () => {
        // Given a bank statement upload for a renamed card with no saved spreadsheet layout, since only those cards accept statements
        await seedExistingCard({});
        render(
            <ImportTransactionsSpreadsheetPage
                route={createMock<ImportTransactionsSpreadsheetPageProps['route']>({name: SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS_SPREADSHEET, params: {cardID: String(CARD_ID)}})}
                navigation={createMock<ImportTransactionsSpreadsheetPageProps['navigation']>({})}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user picks a statement file
        const file = createMock<FileObject>({name: 'statement.ofx'});
        const pickStatement = jest.mocked(ImportSpreadsheet).mock.lastCall?.[0].onStatementPicked;
        await act(async () => {
            await pickStatement?.(file);
        });

        // Then the statement goes to the signed-in account and the card.
        // It keeps the currency from the imported spreadsheet settings and takes the custom name and reimbursable flag from the card
        expect(uploadOFXStatement).toHaveBeenCalledWith(file, {cardDisplayName: CUSTOM_CARD_NAME, currency: 'USD', isReimbursable: false}, ACCOUNT_ID, CARD_ID);
    });
});
