import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {ColumnRole} from '@components/ImportColumn';
import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import ScreenWrapper from '@components/ScreenWrapper';

import useCloseImportPage from '@hooks/useCloseImportPage';
import useImportSpreadsheetConfirmModal from '@hooks/useImportSpreadsheetConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';

import {applyCompanyCardColumnMappings} from '@libs/actions/ImportSpreadsheet';
import {getCSVFeedType} from '@libs/CardUtils';
import {createInvalidCSVCalendarDateChecker} from '@libs/CSVDateUtils';
import {findDuplicateColumnLabel, generateColumnNames, isEmptySpreadsheetColumn} from '@libs/importSpreadsheetUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {goBackFromInvalidPolicy} from '@libs/PolicyUtils';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {importCSVCompanyCards} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type CompanyCardsImportedPageProps = PlatformStackScreenProps<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.COMPANY_CARDS_IMPORTED>;

/**
 * All company card CSV mapping fields are always available (the previous "advanced fields" toggle was removed),
 * so every role below is offered in the column-mapping dropdown for every import.
 */
function getCompanyCardImportColumnRoles(translate: LocaleContextProps['translate']): ColumnRole[] {
    return [
        {text: translate('workspace.companyCards.addNewCard.csvColumns.ignore'), value: CONST.CSV_IMPORT_COLUMNS.IGNORE},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.cardNumber'), value: CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.cardName'), value: CONST.CSV_IMPORT_COLUMNS.CARD_NAME},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.postedDate'), value: CONST.CSV_IMPORT_COLUMNS.POSTED_DATE, isRequired: true},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.merchant'), value: CONST.CSV_IMPORT_COLUMNS.MERCHANT, isRequired: true},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.amount'), value: CONST.CSV_IMPORT_COLUMNS.AMOUNT, isRequired: true},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.currency'), value: CONST.CSV_IMPORT_COLUMNS.CURRENCY, isRequired: true},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.originalTransactionDate'), value: CONST.CSV_IMPORT_COLUMNS.ORIGINAL_TRANSACTION_DATE},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.originalAmount'), value: CONST.CSV_IMPORT_COLUMNS.ORIGINAL_AMOUNT},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.originalCurrency'), value: CONST.CSV_IMPORT_COLUMNS.ORIGINAL_CURRENCY},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.comment'), value: CONST.CSV_IMPORT_COLUMNS.COMMENT},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.category'), value: CONST.CSV_IMPORT_COLUMNS.CATEGORY},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.tag'), value: CONST.CSV_IMPORT_COLUMNS.TAG},
        {text: translate('workspace.companyCards.addNewCard.csvColumns.uniqueID'), value: CONST.CSV_IMPORT_COLUMNS.EXTERNAL_ID},
    ];
}

function CompanyCardsImportedPage({route}: CompanyCardsImportedPageProps) {
    const {translate} = useLocalize();
    const [spreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const [addNewCard] = useOnyx(ONYXKEYS.ADD_NEW_COMPANY_CARD);
    const policyID = route.params.policyID;
    const policy = usePolicy(policyID);
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const feedDomainAccountID = addNewCard?.data?.domainAccountID ?? workspaceAccountID;
    const [workspaceCardFeeds] = useOnyx(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${feedDomainAccountID}`);
    const [isImportingTransactions, setIsImportingTransactions] = useState(false);
    const {setIsClosing} = useCloseImportPage();
    const showImportSpreadsheetConfirmModal = useImportSpreadsheetConfirmModal();
    const layoutName = addNewCard?.data?.companyCardLayoutName ?? '';
    const prefilledLayoutType = addNewCard?.data?.layoutType;
    const generatedLayoutType = prefilledLayoutType ?? getCSVFeedType(workspaceCardFeeds?.settings?.companyCards);
    const layoutType = prefilledLayoutType ?? generatedLayoutType;

    const columnNames = generateColumnNames(spreadsheet?.data?.length ?? 0);

    const columnRoles: ColumnRole[] = getCompanyCardImportColumnRoles(translate);

    const savedColumnMappings = Object.entries(workspaceCardFeeds?.settings?.companyCards ?? {}).find(([feedKey]) => feedKey === layoutType)?.[1]?.uploadLayoutSettings?.columnMappings;
    const hasAppliedColumnMappings = useRef(false);
    const lastProcessedDataRef = useRef(spreadsheet?.data);
    const lastAppliedMappingsRef = useRef(savedColumnMappings);

    useEffect(() => {
        if (spreadsheet?.data !== lastProcessedDataRef.current || savedColumnMappings !== lastAppliedMappingsRef.current) {
            hasAppliedColumnMappings.current = false;
            lastProcessedDataRef.current = spreadsheet?.data;
            lastAppliedMappingsRef.current = savedColumnMappings;
        }

        if (hasAppliedColumnMappings.current) {
            return;
        }

        if (!spreadsheet?.data) {
            return;
        }

        // Compute the whole mapping here (and disable each column's own header auto-detect) so a property is never
        // pre-selected on more than one column. This runs even without a saved layout so a brand-new feed still gets
        // header-based auto-detection.
        hasAppliedColumnMappings.current = true;
        applyCompanyCardColumnMappings(
            spreadsheet.data,
            savedColumnMappings,
            columnRoles.map((role) => role.value),
        );
    }, [spreadsheet?.data, savedColumnMappings, columnRoles]);

    const requiredColumns = columnRoles.filter((role) => role.isRequired);
    const {containsHeader = true} = spreadsheet ?? {};

    const validate = () => {
        const columns = Object.values(spreadsheet?.columns ?? {});
        const errors: Errors = {};

        const missingRequiredColumns = requiredColumns
            .filter((requiredColumn) => !columns.includes(requiredColumn.value))
            .map((requiredColumn) => requiredColumn.text)
            .join(', ');
        if (missingRequiredColumns) {
            errors.required = translate('workspace.companyCards.addNewCard.csvErrors.requiredColumns', missingRequiredColumns);
            return errors;
        }

        // A row needs a card-identity column to be routed to a card: require a card number or a card name.
        const cardIdentityColumns: string[] = [CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER, CONST.CSV_IMPORT_COLUMNS.CARD_NAME];
        if (!cardIdentityColumns.some((cardIdentityColumn) => columns.includes(cardIdentityColumn))) {
            errors.cardIdentity = translate('workspace.companyCards.addNewCard.csvErrors.cardIdentityColumn');
            return errors;
        }

        const duplicate = findDuplicateColumnLabel(columns, columnRoles);
        if (duplicate) {
            errors.duplicates = translate('workspace.companyCards.addNewCard.csvErrors.duplicateColumns', duplicate);
            return errors;
        }

        // Required columns plus whichever card-identity column is mapped must have a value in every row,
        // otherwise a row can't be matched to a card.
        const columnsThatMustHaveValues = columnRoles.filter((role) => {
            if (role.isRequired) {
                return true;
            }
            return cardIdentityColumns.includes(role.value) && columns.includes(role.value);
        });
        const columnWithEmptyValues = columnsThatMustHaveValues.find((roleColumn) => {
            const columnIndex = columns.findIndex((column) => column === roleColumn.value);
            if (columnIndex === -1) {
                return false;
            }
            const columnData = spreadsheet?.data?.at(columnIndex) ?? [];
            return columnData.some((value, index) => (!containsHeader || index > 0) && !value?.toString().trim());
        });
        if (columnWithEmptyValues) {
            errors.emptyValues = translate('spreadsheet.emptyMappedField', columnWithEmptyValues.text);
        }

        const dateColumns = new Set<string>([CONST.CSV_IMPORT_COLUMNS.POSTED_DATE, CONST.CSV_IMPORT_COLUMNS.ORIGINAL_TRANSACTION_DATE]);
        const columnWithInvalidDates = columnRoles.find((role) => {
            if (!dateColumns.has(role.value)) {
                return false;
            }
            const columnIndex = columns.indexOf(role.value);
            if (columnIndex < 0) {
                return false;
            }
            const columnData = spreadsheet?.data?.at(columnIndex) ?? [];
            const isInvalidDate = createInvalidCSVCalendarDateChecker(role.value === CONST.CSV_IMPORT_COLUMNS.ORIGINAL_TRANSACTION_DATE);
            return columnData.some((value, index) => (!containsHeader || index > 0) && isInvalidDate(value));
        });
        if (columnWithInvalidDates) {
            errors.invalidDate = translate('common.error.invalidField', columnWithInvalidDates.text);
        }

        return errors;
    };

    const validationErrors = validate();

    const closeImportPageAndModal = () => {
        setIsClosing(true);
        setIsImportingTransactions(false);
        Navigation.goBack(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));
    };

    const importTransactions = async () => {
        if (Object.keys(validationErrors).length > 0) {
            return;
        }

        if (!layoutName) {
            return;
        }

        const columnNamesByIndex = Object.values(spreadsheet?.columns ?? {});
        const allColumnMappings = columnNames.map((_, index) => columnNamesByIndex.at(index) ?? CONST.CSV_IMPORT_COLUMNS.IGNORE);
        // Sparse workbooks can have thousands of ignored trailing columns. Keep internal gaps so mapped indexes do not move.
        const columnMappings = allColumnMappings.slice(0, allColumnMappings.findLastIndex((column) => column !== CONST.CSV_IMPORT_COLUMNS.IGNORE) + 1);

        // Transform columns-based data to rows-based data.
        const columns = (spreadsheet?.data ?? []).slice(0, columnMappings.length);
        const rows: string[][] = [];
        if (columns.length > 0) {
            if (!spreadsheet?.containsHeader) {
                rows.push(columnMappings);
            }
            for (let rowIndex = 0; rowIndex < (columns.at(0)?.length ?? 0); rowIndex++) {
                const row: string[] = [];
                for (const column of columns) {
                    row.push(column.at(rowIndex) ?? '');
                }
                rows.push(row);
            }
        }
        setIsImportingTransactions(true);
        const lastSelectedFeed = await Onyx.get(`${ONYXKEYS.COLLECTION.LAST_SELECTED_FEED}${policyID}`);
        const importFinalModal = await importCSVCompanyCards({
            policyID,
            domainAccountID: feedDomainAccountID,
            layoutName,
            layoutType,
            columnMappings,
            csvData: rows,
            lastSelectedFeed: lastSelectedFeed ?? undefined,
            workspaceCardFeeds,
            existingInstanceID: addNewCard?.data?.existingInstanceID,
        });
        const didShowImportFinalModal = await showImportSpreadsheetConfirmModal(importFinalModal);
        if (!didShowImportFinalModal) {
            setIsImportingTransactions(false);
            return;
        }
        closeImportPageAndModal();
    };

    const spreadsheetColumns = spreadsheet?.data;
    if (!spreadsheetColumns) {
        return <NotFoundPage />;
    }

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
            fullPageNotFoundViewProps={{subtitleKey: isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized', onLinkPress: goBackFromInvalidPolicy}}
        >
            <ScreenWrapper
                testID="CompanyCardsImportedPage"
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldShowOfflineIndicatorInWideScreen
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('spreadsheet.importSpreadsheet')}
                    onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_COMPANY_CARDS_IMPORT_SPREADSHEET.getRoute(policyID))}
                />
                <ImportSpreadsheetColumns
                    spreadsheetColumns={spreadsheetColumns}
                    shouldSkipColumn={isEmptySpreadsheetColumn}
                    columnNames={columnNames}
                    importFunction={importTransactions}
                    errors={validationErrors}
                    columnRoles={columnRoles}
                    learnMoreLink={CONST.COMPANY_CARDS_CREATE_FILE_FEED_HELP_URL}
                    isButtonLoading={isImportingTransactions}
                    shouldAutoDetectColumns={false}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default CompanyCardsImportedPage;
export {getCompanyCardImportColumnRoles};
