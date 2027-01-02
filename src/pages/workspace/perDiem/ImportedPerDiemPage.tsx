import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {ColumnRole} from '@components/ImportColumn';
import ImportSpreadsheetColumns from '@components/ImportSpreadsheetColumns';
import ScreenWrapper from '@components/ScreenWrapper';

import useCloseImportPage from '@hooks/useCloseImportPage';
import {useCurrencyListState} from '@hooks/useCurrencyList';
import useImportSpreadsheetConfirmModal from '@hooks/useImportSpreadsheetConfirmModal';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';

import {generateCustomUnitID, importPerDiemRates} from '@libs/actions/Policy/PerDiem';
import {findDuplicateColumnLabel, generateColumnNames} from '@libs/importSpreadsheetUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getPerDiemCustomUnit} from '@libs/PolicyUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {Rate} from '@src/types/onyx/Policy';

import React, {useState} from 'react';

function generatePerDiemUnits(perDiemDestination: string[], perDiemSubRate: string[], perDiemCurrency: string[], perDiemAmount: string[]) {
    const perDiemUnits: Record<string, Rate> = {};
    for (let i = 0; i < perDiemDestination.length; i++) {
        const destination = (perDiemDestination.at(i) ?? '').trim();
        const subRateName = (perDiemSubRate.at(i) ?? '').trim();
        const parsedAmount = Number(perDiemAmount.at(i)?.toString().trim());
        const safeAmount = Number.isFinite(parsedAmount) ? parsedAmount : 0;

        perDiemUnits[destination] = perDiemUnits[destination] ?? {
            customUnitRateID: destination,
            name: destination,
            rate: 0,
            currency: perDiemCurrency.at(i),
            enabled: true,
            attributes: [],
            subRates: [],
        };
        perDiemUnits[destination].subRates?.push({
            id: generateCustomUnitID(),
            name: subRateName,
            // Use Math.round to avoid floating point errors when converting decimal amounts to cents (e.g., 16.4 * 100 = 1639.9999...)
            rate: Math.round(safeAmount * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET),
        });
    }
    return Object.values(perDiemUnits);
}

type ImportedPerDiemPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.PER_DIEM_IMPORTED>;
function ImportedPerDiemPage({route}: ImportedPerDiemPageProps) {
    const {translate} = useLocalize();
    const {currencyList} = useCurrencyListState();
    const [spreadsheet] = useOnyx(ONYXKEYS.IMPORTED_SPREADSHEET);
    const [isImportingPerDiemRates, setIsImportingPerDiemRates] = useState(false);
    const {containsHeader = true} = spreadsheet ?? {};
    const [isValidationEnabled, setIsValidationEnabled] = useState(false);
    const policyID = route.params.policyID;
    const policy = usePolicy(policyID);
    const perDiemCustomUnit = getPerDiemCustomUnit(policy);
    const columnNames = generateColumnNames(spreadsheet?.data?.length ?? 0);
    const {setIsClosing} = useCloseImportPage();
    const showImportSpreadsheetConfirmModal = useImportSpreadsheetConfirmModal();

    const getColumnRoles = (): ColumnRole[] => {
        const roles = [];
        roles.push(
            {text: translate('common.ignore'), value: CONST.CSV_IMPORT_COLUMNS.IGNORE},
            {text: translate('common.destination'), value: CONST.CSV_IMPORT_COLUMNS.DESTINATION, isRequired: true},
            {text: translate('common.subrate'), value: CONST.CSV_IMPORT_COLUMNS.SUBRATE, isRequired: true},
            {text: translate('common.currency'), value: CONST.CSV_IMPORT_COLUMNS.CURRENCY, isRequired: true},
            {text: translate('workspace.perDiem.amount'), value: CONST.CSV_IMPORT_COLUMNS.AMOUNT, isRequired: true},
        );

        return roles;
    };

    const columnRoles = getColumnRoles();

    const requiredColumns = columnRoles.filter((role) => role.isRequired).map((role) => role);

    const sanitizeCurrencyCode = (currencyCode: string) => {
        const normalizedCurrencyCode = currencyCode?.toString().trim().toUpperCase();
        if (normalizedCurrencyCode && currencyList[normalizedCurrencyCode]) {
            return normalizedCurrencyCode;
        }
        // If the currency code is not found in the currency list, default to USD
        return CONST.CURRENCY.USD;
    };

    const validate = () => {
        const columns = Object.values(spreadsheet?.columns ?? {});
        let errors: Errors = {};

        const missingRequiredColumns = requiredColumns.find((requiredColumn) => !columns.includes(requiredColumn.value));
        if (missingRequiredColumns) {
            errors.required = translate('spreadsheet.fieldNotMapped', missingRequiredColumns.text);
        } else {
            const duplicate = findDuplicateColumnLabel(columns, columnRoles);
            const columnWithEmptyValues = requiredColumns.find((requiredColumn) => {
                const columnIndex = columns.findIndex((column) => column === requiredColumn.value);
                if (columnIndex === -1) {
                    return false;
                }
                const columnData = spreadsheet?.data?.at(columnIndex) ?? [];
                return columnData.some((value, index) => (!containsHeader || index > 0) && !value?.toString().trim());
            });
            const amountColumnIndex = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.AMOUNT);
            const amountValues = amountColumnIndex !== -1 ? (spreadsheet?.data?.at(amountColumnIndex) ?? []) : [];
            const hasInvalidAmount = amountValues.some((value, index) => {
                if (containsHeader && index === 0) {
                    return false;
                }
                const trimmedValue = value?.toString().trim() ?? '';
                return !trimmedValue || !Number.isFinite(Number(trimmedValue));
            });

            if (duplicate) {
                errors.duplicates = translate('spreadsheet.singleFieldMultipleColumns', duplicate);
            } else if (columnWithEmptyValues) {
                errors.emptyValues = translate('spreadsheet.emptyMappedField', columnWithEmptyValues.text);
            } else if (hasInvalidAmount) {
                errors.invalidAmount = translate('common.error.invalidAmount');
            } else {
                errors = {};
            }
        }
        if (!perDiemCustomUnit?.customUnitID) {
            errors.missingPerDiemUnit = translate('workspace.perDiem.missingPerDiemUnit');
        }
        return errors;
    };

    const closeImportPageAndModal = () => {
        setIsClosing(true);
        setIsImportingPerDiemRates(false);
        Navigation.goBack(ROUTES.WORKSPACE_PER_DIEM.getRoute(policyID));
    };

    const importRates = async () => {
        setIsValidationEnabled(true);
        const errors = validate();
        if (Object.keys(errors).length > 0 || !perDiemCustomUnit?.customUnitID) {
            return;
        }

        const columns = Object.values(spreadsheet?.columns ?? {});
        const perDiemDestinationColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.DESTINATION);
        const perDiemSubRateColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.SUBRATE);
        const perDiemCurrencyColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.CURRENCY);
        const perDiemAmountColumn = columns.findIndex((column) => column === CONST.CSV_IMPORT_COLUMNS.AMOUNT);
        const perDiemDestination = spreadsheet?.data[perDiemDestinationColumn].map((destination) => destination) ?? [];
        const perDiemSubRate = spreadsheet?.data[perDiemSubRateColumn].map((subRate) => subRate) ?? [];
        const perDiemCurrency = spreadsheet?.data[perDiemCurrencyColumn].map((currency) => sanitizeCurrencyCode(currency)) ?? [];
        const perDiemAmount = spreadsheet?.data[perDiemAmountColumn].map((amount) => amount) ?? [];
        const perDiemUnits = generatePerDiemUnits(
            perDiemDestination?.slice(containsHeader ? 1 : 0),
            perDiemSubRate?.slice(containsHeader ? 1 : 0),
            perDiemCurrency?.slice(containsHeader ? 1 : 0),
            perDiemAmount?.slice(containsHeader ? 1 : 0),
        );

        const rowsLength = perDiemDestination.length - (containsHeader ? 1 : 0);

        if (perDiemUnits) {
            setIsImportingPerDiemRates(true);
            const importFinalModal = await importPerDiemRates(policyID, perDiemCustomUnit.customUnitID, perDiemUnits, rowsLength);
            const didShowImportFinalModal = await showImportSpreadsheetConfirmModal(importFinalModal);
            if (!didShowImportFinalModal) {
                setIsImportingPerDiemRates(false);
                return;
            }
            closeImportPageAndModal();
        }
    };

    const spreadsheetColumns = spreadsheet?.data;
    if (!spreadsheetColumns) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            testID="ImportedPerDiemPage"
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldShowOfflineIndicatorInWideScreen
        >
            <HeaderWithBackButtonAndTitle
                title={translate('workspace.perDiem.importPerDiemRates')}
                onBackButtonPress={() => Navigation.goBack(ROUTES.WORKSPACE_PER_DIEM_IMPORT.getRoute(policyID))}
            />
            <ImportSpreadsheetColumns
                spreadsheetColumns={spreadsheetColumns}
                columnNames={columnNames}
                importFunction={importRates}
                errors={isValidationEnabled ? validate() : undefined}
                columnRoles={columnRoles}
                isButtonLoading={isImportingPerDiemRates}
                learnMoreLink={CONST.IMPORT_SPREADSHEET.CATEGORIES_ARTICLE_LINK}
            />
        </ScreenWrapper>
    );
}

export default ImportedPerDiemPage;
