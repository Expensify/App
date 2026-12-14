import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

// eslint-disable-next-line no-restricted-imports -- this hook derives the report's name from Onyx state
import computeReportName from '@libs/computeReportName';
import {convertToDisplayStringForLocale, convertToDisplayStringWithoutCurrencyForLocale} from '@libs/CurrencyUtils';
import {formatPhoneNumberWithCountryCode} from '@libs/LocalePhoneNumber';
import {translate as translateForLocale} from '@libs/Localize';
import {selectPersonalDetails} from '@libs/PersonalDetailsStore';
import {getLastComputedReportAttributes, selectReportAttributesLocale} from '@libs/ReportAttributesCache';
import type {GetTransactionIndex} from '@libs/ReportRelationshipIndexes';
import {getTransactionBuckets} from '@libs/ReportRelationshipIndexes';
import {getPendingDeleteMemberAccountIDs, isChatRoom, isValidReport} from '@libs/ReportUtils';
import selectOnyxCollection from '@libs/selectOnyxCollection';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportName, ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';

import type {OnyxStateView} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {selectReportByID} from '@selectors/Report';

import {useReportTransactionsIndex} from './useReportRelationshipIndexes';

function selectReportName(state: OnyxStateView, reportID: string | undefined, getTransactionIndex: GetTransactionIndex, visited = new Set<string>()): ReportName | undefined {
    const report = selectReportByID(state, reportID);
    if (!report || !isValidReport(report)) {
        return undefined;
    }
    const rawReportName = isChatRoom(report) ? report.reportName : undefined;
    if (visited.has(report.reportID)) {
        return {reportName: report.reportName ?? '', rawReportName};
    }
    if (state[ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]) {
        const cached = getLastComputedReportAttributes().reports[report.reportID];
        return cached && {reportName: cached.reportName, rawReportName: cached.rawReportName};
    }
    const locale = selectReportAttributesLocale(state);
    if (!locale) {
        return undefined;
    }

    const session = state[ONYXKEYS.SESSION];
    const translate: LocalizedTranslate = (path, ...parameters) => translateForLocale(locale, path, ...parameters);
    const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) =>
        formatPhoneNumberWithCountryCode(phoneNumber, state[ONYXKEYS.COUNTRY_CODE] ?? CONST.DEFAULT_COUNTRY_CODE);
    const getCurrencyDecimals = (currencyCode: string | undefined) => state[ONYXKEYS.CURRENCY_LIST]?.[currencyCode ?? '']?.decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;

    visited.add(report.reportID);
    try {
        return {
            rawReportName,
            reportName: computeReportName({
                report,
                reports: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT),
                policies: selectOnyxCollection(state, ONYXKEYS.COLLECTION.POLICY),
                transactions: selectOnyxCollection(state, ONYXKEYS.COLLECTION.TRANSACTION),
                allReportNameValuePairs: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS),
                personalDetailsList: selectPersonalDetails(state) ?? {},
                reportActions: selectOnyxCollection(state, ONYXKEYS.COLLECTION.REPORT_ACTIONS),
                currentUserAccountID: session?.accountID,
                currentUserLogin: session?.email ?? '',
                translate,
                dateFnsLocale: IntlStore.getDateFnsLocale(locale),
                allPolicyTags: selectOnyxCollection(state, ONYXKEYS.COLLECTION.POLICY_TAGS),
                conciergeReportID: state[ONYXKEYS.CONCIERGE_REPORT_ID] ?? undefined,
                getRelatedReportName: (relatedReportID) => selectReportName(state, relatedReportID, getTransactionIndex, visited)?.reportName,
                reportTransactions: getTransactionBuckets(getTransactionIndex),
                isTrackIntentUser: isTrackIntentUserSelector(state[ONYXKEYS.NVP_INTRO_SELECTED]),
                convertToDisplayString: (amount, currency) => convertToDisplayStringForLocale(locale, amount, currency, getCurrencyDecimals),
                convertToDisplayStringWithoutCurrency: (amount, currency = CONST.CURRENCY.USD) =>
                    convertToDisplayStringWithoutCurrencyForLocale(locale, amount, currency, getCurrencyDecimals),
                getCurrencySymbol: (currencyCode) => state[ONYXKEYS.CURRENCY_LIST]?.[currencyCode]?.symbol,
                pendingDeleteMemberAccountIDs: getPendingDeleteMemberAccountIDs(state[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`]?.pendingChatMembers),
                formatPhoneNumber,
                rules: selectOnyxCollection(state, ONYXKEYS.COLLECTION.RULE),
            }),
        };
    } finally {
        visited.delete(report.reportID);
    }
}

/** Returns one report's name. The component re-renders only when that name changes. */
function useReportName(reportID: string | undefined) {
    return useReportTransactionsIndex((getIndex, state) => selectReportName(state, reportID, getIndex)?.reportName);
}

/** Returns a `{reportID: reportName}` map for the given reportIDs, re-rendering only when one of those names changes. */
function useDerivedReportNamesByReportIDs(reportIDs: Array<string | undefined>) {
    return useReportTransactionsIndex((getIndex, state) => {
        const reportNames: Record<string, string | undefined> = {};
        for (const reportID of reportIDs) {
            if (reportID) {
                reportNames[reportID] = selectReportName(state, reportID, getIndex)?.reportName;
            }
        }
        return reportNames;
    });
}

/** Returns the display and raw names that the LHN option builders need. */
function useReportNameEntries(reportIDs: Array<string | undefined>) {
    return useReportTransactionsIndex((getIndex, state) => {
        const entries: ReportNamesDerivedValue = {};
        for (const reportID of reportIDs) {
            if (!reportID) {
                continue;
            }
            const name = selectReportName(state, reportID, getIndex);
            if (name) {
                entries[reportID] = name;
            }
        }
        return entries;
    });
}

export default useReportName;
export {useDerivedReportNamesByReportIDs, useReportNameEntries};
