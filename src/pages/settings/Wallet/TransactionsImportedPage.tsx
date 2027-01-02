import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {ColumnRole} from '@components/ImportColumn';
import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';
import ScreenWrapper from '@components/ScreenWrapper';

import useCloseImportPage from '@hooks/useCloseImportPage';
import useImportSpreadsheetConfirmModal from '@hooks/useImportSpreadsheetConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import type {StartWithLoading} from '@hooks/usePressLoading';

import {applySavedColumnMappings} from '@libs/actions/ImportSpreadsheet';
import importTransactionsFromCSV, {getExistingCardImportSettings, hasTagExceedingMaxLength} from '@libs/actions/ImportTransactions';
import {findDuplicateColumnLabel, generateColumnNames, isEmptySpreadsheetColumn} from '@libs/importSpreadsheetUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import {cardByIdSelector} from '@selectors/Card';
import {accountIDSelector} from '@selectors/Session';
import React, {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type TransactionsImportedPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED>;

function TransactionsImportedPage({route}: TransactionsImportedPageProps) {
    const {cardID: existingCardID} = route.params ?? {};
    const {translate} = useLocalize();
    const [spreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const [savedColumnLayouts] = useOnyx(ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST);
    const [isImporting, setIsImporting] = useState(false);
    const [isValidationEnabled, setIsValidationEnabled] = useState(false);
    const hasAppliedSavedMappings = useRef(false);
    const lastProcessedDataRef = useRef(spreadsheet?.data);

    const {setIsClosing} = useCloseImportPage();
    const showImportSpreadsheetConfirmModal = useImportSpreadsheetConfirmModal();

    const columnNames = generateColumnNames(spreadsheet?.data?.length ?? 0);

    useEffect(() => {
        // Reset the flag when new spreadsheet data is loaded
        if (spreadsheet?.data !== lastProcessedDataRef.current) {
            hasAppliedSavedMappings.current = false;
            lastProcessedDataRef.current = spreadsheet?.data;
        }

        if (hasAppliedSavedMappings.current) {
            return;
        }

        if (!existingCardID || !spreadsheet?.data || !savedColumnLayouts) {
            return;
        }

        const savedLayout = savedColumnLayouts[String(existingCardID)];
        if (!savedLayout) {
            return;
        }

        hasAppliedSavedMappings.current = true;
        applySavedColumnMappings(spreadsheet.data, savedLayout);
    }, [existingCardID, spreadsheet?.data, savedColumnLayouts]);

    const columnRoles: ColumnRole[] = [
        {text: translate('common.ignore'), value: CONST.CSV_IMPORT_COLUMNS.IGNORE},
        {text: translate('common.date'), value: CONST.CSV_IMPORT_COLUMNS.DATE, isRequired: true},
        {text: translate('common.merchant'), value: CONST.CSV_IMPORT_COLUMNS.MERCHANT, isRequired: true},
        {text: translate('common.category'), value: CONST.CSV_IMPORT_COLUMNS.CATEGORY},
        {text: translate('common.tag'), value: CONST.CSV_IMPORT_COLUMNS.TAG},
        {text: translate('iou.amount'), value: CONST.CSV_IMPORT_COLUMNS.AMOUNT, isRequired: true},
    ];

    const requiredColumns = columnRoles.filter((role) => role.isRequired);

    const validate = () => {
        const columns = Object.values(spreadsheet?.columns ?? {});
        let errors: Errors = {};

        const missingRequiredColumns = requiredColumns.find((requiredColumn) => !columns.includes(requiredColumn.value));
        if (missingRequiredColumns) {
            errors.required = translate('spreadsheet.fieldNotMapped', missingRequiredColumns.text);
        } else {
            const duplicate = findDuplicateColumnLabel(columns, columnRoles);

            if (duplicate) {
                errors.duplicates = translate('spreadsheet.singleFieldMultipleColumns', duplicate);
            } else if (hasTagExceedingMaxLength(spreadsheet)) {
                errors.tagTooLong = translate('spreadsheet.fieldValueTooLong', translate('common.tag'), CONST.API_TRANSACTION_TAG_MAX_LENGTH);
            } else {
                errors = {};
            }
        }
        return errors;
    };

    const closeImportPageAndModal = () => {
        setIsClosing(true);
        setIsImporting(false);
        Navigation.dismissModal();
    };

    const importTransactions = async (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        setIsValidationEnabled(true);
        const errors = validate();
        if (Object.keys(errors).length > 0) {
            return;
        }

        if (!spreadsheet) {
            return;
        }

        // Read at the press and not when the import runs, so the file goes to the account that was signed in at the press
        const storedValues = Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.CARD_LIST, ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES]);
        const importAndShowResult = async () => {
            setIsImporting(true);
            const [session, cardList, customCardNames] = await storedValues;
            const accountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
            // If existingCardID is provided, add transactions to that card instead of creating a new one
            const cardIDNumber = existingCardID ? Number(existingCardID) : undefined;
            const previouslySavedLayout = cardIDNumber && savedColumnLayouts ? savedColumnLayouts[String(cardIDNumber)] : undefined;
            // Re-uploading a file to an existing card skips the settings step, so keep the configuration the card was imported with
            const existingCardSettings = cardIDNumber
                ? getExistingCardImportSettings(cardByIdSelector(String(cardIDNumber))(cardList), previouslySavedLayout, customCardNames?.[String(cardIDNumber)])
                : undefined;
            const importFinalModal = await importTransactionsFromCSV(spreadsheet, accountID, cardIDNumber, previouslySavedLayout, existingCardSettings);
            const didShowImportFinalModal = await showImportSpreadsheetConfirmModal(importFinalModal, {shouldHandleNavigationBack: false});
            if (!didShowImportFinalModal) {
                setIsImporting(false);
                return;
            }
            closeImportPageAndModal();
        };
        await (startWithLoading ? startWithLoading(importAndShowResult) : importAndShowResult());
    };

    const spreadsheetColumns = spreadsheet?.data;

    if (!spreadsheetColumns) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            testID="TransactionsImportedPage"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderWithBackButtonAndTitle
                title={translate('workspace.companyCards.importTransactions.title')}
                onBackButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_WALLET_IMPORT_TRANSACTIONS_SPREADSHEET.getRoute(existingCardID ? Number(existingCardID) : undefined))}
            />
            <ImportSpreadsheetColumns
                spreadsheetColumns={spreadsheetColumns}
                shouldSkipColumn={isEmptySpreadsheetColumn}
                columnNames={columnNames}
                importFunction={importTransactions}
                errors={isValidationEnabled ? validate() : undefined}
                columnRoles={columnRoles}
                isButtonLoading={isImporting}
                learnMoreLink={CONST.IMPORT_SPREADSHEET.IMPORT_TRANSACTIONS_ARTICLE_LINK}
            />
        </ScreenWrapper>
    );
}

export default TransactionsImportedPage;
