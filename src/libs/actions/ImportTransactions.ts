import * as API from '@libs/API';
import type {ImportCSVTransactionsParams, UploadOFXParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {generateCardID} from '@libs/CardUtils';
import parseCSVDate from '@libs/CSVDateUtils';
import DateUtils from '@libs/DateUtils';
import Log from '@libs/Log';
import {rand64} from '@libs/NumberUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, CardList} from '@src/types/onyx';
import type ImportedSpreadsheet from '@src/types/onyx/ImportedSpreadsheet';
import type {ImportFinalModal, ImportTransactionSettings} from '@src/types/onyx/ImportedSpreadsheet';
import type {SavedCSVColumnLayoutData} from '@src/types/onyx/SavedCSVColumnLayout';
import type Transaction from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {getImportFailedFinalModal, getImportFinalModalID, getImportFinalModalOnyxData, waitForImportFinalModal} from './ImportSpreadsheet';

type TransactionFromCSV = {
    transactionID: string;
    created: string;
    merchant: string;
    amount: number;
    category?: string;
    tag?: string;
};

type ColumnIndexes = {
    date: number;
    merchant: number;
    amount: number;
    category: number;
    tag: number;
};

type TransactionField = 'date' | 'merchant' | 'amount' | 'category' | 'tag';

/**
 * Type guard to check if a string is a valid transaction field
 */
function isTransactionField(value: string): value is TransactionField {
    return CONST.CSV_IMPORT_COLUMNS.TRANSACTION_FIELDS.some((field) => field === value);
}

/**
 * Extracts the column indexes for each transaction attribute from the spreadsheet column mapping
 */
function getColumnIndexes(columns: Record<number, string> | undefined): ColumnIndexes {
    const indexes: ColumnIndexes = {
        date: -1,
        merchant: -1,
        amount: -1,
        category: -1,
        tag: -1,
    };

    if (columns) {
        for (const [indexStr, role] of Object.entries(columns)) {
            const index = Number(indexStr);
            if (isTransactionField(role)) {
                indexes[role] = index;
            }
        }
    }

    return indexes;
}

/**
 * Builds the full column layout structure for oldDot compatibility
 */
function buildColumnLayout(spreadsheet: ImportedSpreadsheet, cardName: string, currency: string, isReimbursable: boolean, flipAmountSign: boolean): SavedCSVColumnLayoutData {
    const {data, columns, containsHeader = true} = spreadsheet;

    const indexes: SavedCSVColumnLayoutData['columnMapping']['indexes'] = {
        date: false,
        amount: false,
        merchant: false,
        category: false,
        tag: false,
        type: false,
    };
    const names: SavedCSVColumnLayoutData['columnMapping']['names'] = {
        date: false,
        amount: false,
        merchant: false,
        category: false,
        tag: false,
        type: false,
    };

    if (columns) {
        for (const [indexStr, role] of Object.entries(columns)) {
            if (isTransactionField(role)) {
                const colIndex = Number(indexStr);
                indexes[role] = colIndex;

                if (containsHeader && data && colIndex >= 0 && colIndex < data.length) {
                    const headerName = data.at(colIndex)?.at(0);
                    if (headerName) {
                        names[role] = headerName;
                    }
                }
            }
        }
    }

    return {
        name: cardName,
        useTypeColumn: false,
        flipAmountSign,
        reimbursable: isReimbursable,
        offset: 0,
        dateFormat: null,
        accountDetails: {
            bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV,
            currency,
            accountID: cardName,
        },
        columnMapping: {
            names,
            indexes,
        },
    };
}

/** Keep row eligibility consistent between tag validation and the actual import. */
function getImportableDate(date: string | undefined, amount: string | undefined): string | null {
    return date && amount ? parseCSVDate(date) : null;
}

/**
 * Converts spreadsheet data to transaction objects based on column mapping
 */
function buildTransactionListFromSpreadsheet(spreadsheet: ImportedSpreadsheet, settings: ImportTransactionSettings): TransactionFromCSV[] {
    const {data, columns, containsHeader = true} = spreadsheet;
    const {flipAmountSign = false} = settings;

    // Find the column indexes for each field
    const {date: dateColumnIndex, merchant: merchantColumnIndex, amount: amountColumnIndex, category: categoryColumnIndex, tag: tagColumnIndex} = getColumnIndexes(columns);

    const transactions: TransactionFromCSV[] = [];
    const startIndex = containsHeader ? 1 : 0;

    // Data is in column-major format, so we need to iterate through columns
    if (!data || data.length === 0) {
        return transactions;
    }

    // Get the number of rows (length of first column)
    const numRows = data.at(0)?.length ?? 0;

    for (let rowIndex = startIndex; rowIndex < numRows; rowIndex++) {
        const dateValue = dateColumnIndex >= 0 ? data.at(dateColumnIndex)?.at(rowIndex) : undefined;
        const merchantValue = merchantColumnIndex >= 0 ? data.at(merchantColumnIndex)?.at(rowIndex) : undefined;
        const amountValue = amountColumnIndex >= 0 ? data.at(amountColumnIndex)?.at(rowIndex) : undefined;
        const categoryValue = categoryColumnIndex >= 0 ? data.at(categoryColumnIndex)?.at(rowIndex) : undefined;
        const tagValue = tagColumnIndex >= 0 ? data.at(tagColumnIndex)?.at(rowIndex) : undefined;

        const parsedDate = getImportableDate(dateValue, amountValue);
        if (!parsedDate) {
            continue;
        }

        // Parse amount - remove non-numeric characters except decimal and minus
        let parsedAmount = Math.round(Number(String(amountValue).replaceAll(/[^\d.-]/g, '')) * 100);

        // Flip sign if needed
        if (flipAmountSign) {
            parsedAmount *= -1;
        }

        const transaction: TransactionFromCSV = {
            transactionID: rand64(),
            created: parsedDate,
            merchant: merchantValue ?? '',
            amount: parsedAmount,
        };

        if (categoryValue) {
            transaction.category = categoryValue;
        }

        if (tagValue) {
            transaction.tag = tagValue;
        }

        transactions.push(transaction);
    }

    return transactions;
}

/**
 * Checks whether any row that will be imported has a tag longer than the API accepts, so it can be flagged before import instead of failing on the server.
 * Rows that buildTransactionListFromSpreadsheet skips (for example a footer or a row with an invalid date) are never sent, so their tags are not checked.
 */
function hasTagExceedingMaxLength(spreadsheet: ImportedSpreadsheet | undefined): boolean {
    if (!spreadsheet?.data?.length) {
        return false;
    }

    const {data, columns, containsHeader = true} = spreadsheet;
    const {tag, date, amount} = getColumnIndexes(columns);
    if (tag < 0 || date < 0 || amount < 0) {
        return false;
    }

    const tags = data.at(tag);
    const dates = data.at(date);
    const amounts = data.at(amount);
    const numRows = data.at(0)?.length ?? 0;
    const limit = CONST.API_TRANSACTION_TAG_MAX_LENGTH;
    for (let row = containsHeader ? 1 : 0; row < numRows; row++) {
        const value = tags?.at(row) ?? '';
        // UTF-16 length is an upper bound. Count code points only when the tag might be too long.
        if (value.length <= limit || [...value].length <= limit) {
            continue;
        }
        if (getImportableDate(dates?.at(row), amounts?.at(row))) {
            return true;
        }
    }
    return false;
}

/**
 * Creates an optimistic card object for the imported transactions
 */
function buildOptimisticCard(cardDisplayName: string, accountID: number, isReimbursable: boolean): {card: Card; cardID: number} {
    const cardID = generateCardID();
    return {
        cardID,
        card: {
            cardID,
            // A personal card always belongs to the current (importing) user, so set the accountID optimistically
            // to keep the cardholder lookup (personalDetails[accountID]) working on the card details page.
            accountID,
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            // Use the CSV bank name constant so the card shows up in the Assigned Cards section
            bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV,
            domainName: '',
            lastFourPAN: '',
            availableSpend: 0,
            scrapeMinDate: '',
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
            lastUpdated: DateUtils.getDBTime(),
            // Persist the user's reimbursable selection so the card details toggle matches it immediately,
            // instead of falling back to the enabled default until the card is re-fetched from the server.
            reimbursable: isReimbursable,
            nameValuePairs: {
                cardTitle: cardDisplayName,
            },
        },
    };
}

/**
 * Creates optimistic transaction objects from the CSV data
 */
function buildOptimisticTransactions(transactionList: TransactionFromCSV[], cardID: number, currency: string, isReimbursable: boolean): Transaction[] {
    return transactionList.map((csvTransaction): Transaction => ({
        transactionID: csvTransaction.transactionID,
        cardID,
        created: csvTransaction.created,
        merchant: csvTransaction.merchant,
        amount: csvTransaction.amount,
        currency,
        category: csvTransaction.category ?? '',
        tag: csvTransaction.tag ?? '',
        reimbursable: isReimbursable,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        comment: {
            comment: '',
        },
        reportID: '0',
    }));
}

/**
 * Builds the import settings to use when adding transactions to a card that was already created by a CSV import.
 * Re-uploading a file skips the settings step, so the card's current configuration is reused instead of the
 * defaults that apply to a brand new card.
 *
 * @param card - The existing CSV imported card the transactions are added to
 * @param savedLayout - The saved column layout for that card, which holds the currency and amount sign settings picked on the first import
 * @param customCardName - The name of the card in the custom card names NVP, if the card was renamed
 */
function getExistingCardImportSettings(card: Card | undefined, savedLayout: SavedCSVColumnLayoutData | undefined, customCardName: string | undefined): ImportTransactionSettings {
    const settings: ImportTransactionSettings = {};

    const cardDisplayName = customCardName ?? card?.nameValuePairs?.cardTitle ?? card?.cardName ?? savedLayout?.name;
    if (cardDisplayName) {
        settings.cardDisplayName = cardDisplayName;
    }

    const currency = savedLayout?.accountDetails?.currency;
    if (currency) {
        settings.currency = currency;
    }

    const isReimbursable = card?.reimbursable ?? savedLayout?.reimbursable;
    if (isReimbursable !== undefined) {
        settings.isReimbursable = isReimbursable;
    }

    if (savedLayout?.flipAmountSign !== undefined) {
        settings.flipAmountSign = savedLayout.flipAmountSign;
    }

    return settings;
}

/**
 * Import transactions from a CSV spreadsheet
 * @param spreadsheet - The imported spreadsheet data
 * @param accountID - The current (importing) user's accountID, used as the cardholder for a new optimistic card
 * @param existingCardID - Optional cardID to add transactions to an existing card instead of creating a new one
 * @param previouslySavedLayout - Optional previous saved layout to restore on failure
 * @param existingCardSettings - Optional settings of the existing card, which take precedence over the settings collected during the import flow
 */
async function importTransactionsFromCSV(
    spreadsheet: ImportedSpreadsheet,
    accountID: number,
    existingCardID?: number,
    previouslySavedLayout?: SavedCSVColumnLayoutData,
    existingCardSettings?: ImportTransactionSettings,
): Promise<ImportFinalModal> {
    const settings = {...spreadsheet.importTransactionSettings, ...existingCardSettings};
    const {cardDisplayName = CONST.DEFAULT_IMPORTED_CARD_NAME, currency = CONST.CURRENCY.USD, isReimbursable = true, flipAmountSign = false} = settings;

    // Build transaction list from spreadsheet
    const transactionList = buildTransactionListFromSpreadsheet(spreadsheet, settings);

    if (transactionList.length === 0) {
        return {
            titleKey: 'spreadsheet.importFailedTitle',
            promptKey: 'spreadsheet.invalidFileMessage',
        };
    }

    // Use existing cardID if provided, otherwise create a new optimistic card
    const isAddingToExistingCard = !!existingCardID;
    let cardID: number;
    let optimisticCard: Card | undefined;

    if (isAddingToExistingCard) {
        cardID = existingCardID;
    } else {
        const optimisticCardData = buildOptimisticCard(cardDisplayName, accountID, isReimbursable);
        cardID = optimisticCardData.cardID;
        optimisticCard = optimisticCardData.card;
    }

    // Create optimistic transactions
    const optimisticTransactions = buildOptimisticTransactions(transactionList, cardID, currency, isReimbursable);

    // Build full column layout for oldDot compatibility
    const columnLayout = buildColumnLayout(spreadsheet, cardDisplayName, currency, isReimbursable, flipAmountSign);

    const params: ImportCSVTransactionsParams = {
        transactionList: JSON.stringify(transactionList),
        cardID,
        cardName: cardDisplayName,
        currency,
        reimbursable: isReimbursable,
        columnMappings: JSON.stringify(columnLayout),
    };

    const importFinalModal: ImportFinalModal = {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importTransactionsSuccessfulDescription',
        promptKeyParams: {count: transactionList.length},
    };
    const importFinalModalID = getImportFinalModalID();
    const importFinalModalResult = waitForImportFinalModal(importFinalModalID);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IMPORTED_SPREADSHEET>> = [getImportFinalModalOnyxData(importFinalModalID, importFinalModal)];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST | typeof ONYXKEYS.IMPORTED_SPREADSHEET>
    > = [getImportFinalModalOnyxData(importFinalModalID, getImportFailedFinalModal())];

    // Only add card to optimistic data if we're creating a new card
    if (!isAddingToExistingCard && optimisticCard) {
        const optimisticCardList: CardList = {
            [cardID]: optimisticCard,
        };
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: optimisticCardList,
        });
    }

    for (const transaction of optimisticTransactions) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: transaction,
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: null,
        });
    }

    // Optimistically save the column layout for this card (replaces entire entry)
    // First clear any existing entry, then set the new one to match backend behavior
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
        value: {[cardID]: null},
    });
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
        value: {[cardID]: columnLayout},
    });

    // Only add card cleanup to failure data if we created a new card
    if (!isAddingToExistingCard) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {
                [cardID]: null,
            },
        });
    }

    // Restore the previous saved layout on failure, or null if none existed
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
        value: {
            [cardID]: previouslySavedLayout ?? null,
        },
    });

    try {
        await API.write(WRITE_COMMANDS.IMPORT_CSV_TRANSACTIONS, params, {
            optimisticData,
            successData,
            failureData,
        });
        return await importFinalModalResult.promise;
    } catch {
        importFinalModalResult.cancel();
        return getImportFailedFinalModal();
    }
}

/**
 * Uploads an OFX/QFX statement for the backend to parse, optimistically creating the card it imports into.
 */
async function uploadOFXStatement(file: FileObject, settings: ImportTransactionSettings, accountID: number, existingCardID?: number): Promise<ImportFinalModal> {
    const {cardDisplayName = CONST.DEFAULT_IMPORTED_CARD_NAME, isReimbursable = true} = settings;
    const optimisticCardData = existingCardID ? undefined : buildOptimisticCard(cardDisplayName, accountID, isReimbursable);
    const cardID = existingCardID ?? optimisticCardData?.cardID ?? CONST.DEFAULT_NUMBER_ID;

    const params: UploadOFXParams = {
        file,
        cardID,
        cardName: cardDisplayName,
        reimbursable: isReimbursable,
    };

    const importFinalModal: ImportFinalModal = {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importStatementSuccessfulDescription',
        // The statement is imported by a queued job, so the transactions land after this responds.
        pendingMessageKey: 'spreadsheet.importCompanyCardTransactionsPendingMessage',
    };
    const importFinalModalID = getImportFinalModalID();
    const importFinalModalResult = waitForImportFinalModal(importFinalModalID);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.IMPORTED_SPREADSHEET>> = [getImportFinalModalOnyxData(importFinalModalID, importFinalModal)];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.CARD_LIST | typeof ONYXKEYS.IMPORTED_SPREADSHEET>> = [getImportFinalModalOnyxData(importFinalModalID, getImportFailedFinalModal())];

    if (optimisticCardData) {
        const optimisticCardList: CardList = {[cardID]: optimisticCardData.card};
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: optimisticCardList,
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {[cardID]: null},
        });
    }

    try {
        await API.write(WRITE_COMMANDS.UPLOAD_OFX, params, {
            optimisticData,
            successData,
            failureData,
        });
        return await importFinalModalResult.promise;
    } catch (error) {
        Log.warn('[ImportTransactions] UploadOFX failed', {message: String(error)});
        importFinalModalResult.cancel();
        return getImportFailedFinalModal();
    }
}

export {getColumnIndexes, hasTagExceedingMaxLength, buildColumnLayout, buildTransactionListFromSpreadsheet, getExistingCardImportSettings, uploadOFXStatement};
export default importTransactionsFromCSV;
