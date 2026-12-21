/**
 * The names part of the report attributes. A name is computed the first time someone reads it and kept until a change
 * touches it, so the LHN names only the reports it shows and a header names one report.
 */
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import {hasKeyTriggeredCompute} from '@libs/actions/OnyxDerived/utils';
import computeReportName from '@libs/computeReportName';
import {convertToDisplayStringForLocale, convertToDisplayStringWithoutCurrencyForLocale} from '@libs/CurrencyUtils';
import {formatPhoneNumberWithCountryCode} from '@libs/LocalePhoneNumber';
import {translate as translateForLocale} from '@libs/Localize';
import Log from '@libs/Log';
import {getPendingDeleteMemberAccountIDs, isChatRoom, isValidReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportName, ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';

import type {OnyxStateView} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';

import type {DependencyValues} from './createReportPartCache';

import createLazyReportMap from './createLazyReportMap';
import createReportChangeTracker from './createReportChangeTracker';
import createReportPartCache from './createReportPartCache';
import getReportIDFromKey from './getReportIDFromKey';
import getTransactionsByReportID from './getTransactionsByReportID';

const REPORT_NAMES_DEPENDENCIES = [
    ONYXKEYS.COLLECTION.REPORT,
    ONYXKEYS.NVP_PREFERRED_LOCALE,
    ONYXKEYS.COUNTRY_CODE,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
    ONYXKEYS.COLLECTION.TRANSACTION,
    // eslint-disable-next-line rulesdir/no-direct-personal-details-list -- a part's dependency list must name the key its useOnyxState readers subscribe to
    ONYXKEYS.PERSONAL_DETAILS_LIST,
    ONYXKEYS.SESSION,
    ONYXKEYS.COLLECTION.POLICY,
    ONYXKEYS.COLLECTION.POLICY_TAGS,
    ONYXKEYS.CONCIERGE_REPORT_ID,
    ONYXKEYS.NVP_INTRO_SELECTED,
    ONYXKEYS.COLLECTION.REPORT_METADATA,
    ONYXKEYS.CURRENCY_LIST,
    ONYXKEYS.COLLECTION.RULE,
] as const;

type ReportNamesInputs = DependencyValues<typeof REPORT_NAMES_DEPENDENCIES>;

const EMPTY_REPORT_NAMES: ReportNamesDerivedValue = {};

const changeTracker = createReportChangeTracker();

// The names computed so far, keyed by reportID. `null` marks a report that has no name because it isn't valid.
let names = new Map<string, ReportName | null>();
let latestInputs: ReportNamesInputs | undefined;
let computedLocale: ReportNamesInputs[1] | undefined;
// A name can embed another report's name, so this guards against two reports naming each other.
const reportIDsBeingNamed = new Set<string>();
// While the compute renames the names it already gave out, a throw must reach the cache so the whole write is retried.
let isRenaming = false;

type NameContext = Omit<Parameters<typeof computeReportName>[0], 'report' | 'reportNames' | 'pendingDeleteMemberAccountIDs'>;

// Everything a name is computed from except the report itself, built once per set of inputs instead of once per name.
let nameContextInputs: ReportNamesInputs | undefined;
let nameContext: NameContext | undefined;

function getNameContext(inputs: ReportNamesInputs): NameContext {
    if (nameContext && nameContextInputs === inputs) {
        return nameContext;
    }
    const [
        reports,
        preferredLocale,
        countryCodeByIP,
        reportActions,
        reportNameValuePairs,
        transactions,
        personalDetails,
        session,
        policies,
        policyTags,
        conciergeReportID,
        introSelected,
        ,
        currencyList,
        rules,
    ] = inputs;
    const getCurrencyDecimals = (currencyCode: string | undefined) => currencyList?.[currencyCode ?? '']?.decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;
    const translate: LocalizedTranslate = (path, ...parameters) => translateForLocale(preferredLocale, path, ...parameters);
    const formatPhoneNumber: LocaleContextProps['formatPhoneNumber'] = (phoneNumber) => formatPhoneNumberWithCountryCode(phoneNumber, countryCodeByIP ?? CONST.DEFAULT_COUNTRY_CODE);
    nameContextInputs = inputs;
    nameContext = {
        reports,
        policies,
        transactions,
        allReportNameValuePairs: reportNameValuePairs,
        personalDetailsList: personalDetails,
        reportActions,
        currentUserAccountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
        currentUserLogin: session?.email ?? '',
        translate,
        dateFnsLocale: IntlStore.getDateFnsLocale(preferredLocale),
        allPolicyTags: policyTags,
        conciergeReportID: conciergeReportID ?? undefined,
        reportTransactions: getTransactionsByReportID(transactions),
        isTrackIntentUser: isTrackIntentUserSelector(introSelected),
        convertToDisplayString: (amountInCents, currencyCode) => convertToDisplayStringForLocale(preferredLocale, amountInCents, currencyCode, getCurrencyDecimals),
        convertToDisplayStringWithoutCurrency: (amountInCents, currencyCode = CONST.CURRENCY.USD) =>
            convertToDisplayStringWithoutCurrencyForLocale(preferredLocale, amountInCents, currencyCode, getCurrencyDecimals),
        getCurrencySymbol: (currencyCode) => currencyList?.[currencyCode]?.symbol,
        formatPhoneNumber,
        rules,
    };
    return nameContext;
}

function computeName(reportID: string, inputs: ReportNamesInputs, reportNames: ReportNamesDerivedValue): ReportName | null {
    const [reports, , , , , , , , , , , , reportMetadata] = inputs;
    const report = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!report || !isValidReport(report)) {
        return null;
    }
    const reportReportMetadata = reportMetadata?.[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${report.reportID}`];
    return {
        reportName: computeReportName({
            ...getNameContext(inputs),
            report,
            reportNames,
            pendingDeleteMemberAccountIDs: getPendingDeleteMemberAccountIDs(reportReportMetadata?.pendingChatMembers),
        }),
        rawReportName: isChatRoom(report) ? report.reportName : undefined,
    };
}

function readName(reportID: string, reportNames: ReportNamesDerivedValue): ReportName | undefined {
    const cachedName = names.get(reportID);
    if (cachedName !== undefined) {
        return cachedName ?? undefined;
    }
    const inputs = latestInputs;
    const report = inputs?.[0]?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!inputs || !report) {
        return undefined;
    }
    if (reportIDsBeingNamed.has(reportID)) {
        return {reportName: report.reportName ?? ''};
    }
    reportIDsBeingNamed.add(reportID);
    try {
        const name = computeName(reportID, inputs, reportNames);
        names.set(reportID, name);
        return name ?? undefined;
    } catch (error) {
        if (isRenaming) {
            throw error;
        }
        // A name is read during render, so a throw falls back to the stored name until a change to this report recomputes it
        Log.alert('[ReportAttributes] names compute threw for a report, using its stored name', {error, reportID});
        const fallbackName = {reportName: report.reportName ?? ''};
        names.set(reportID, fallbackName);
        return fallbackName;
    } finally {
        reportIDsBeingNamed.delete(reportID);
    }
}

function createReportNamesView(): ReportNamesDerivedValue {
    const reportNames: ReportNamesDerivedValue = createLazyReportMap(
        (reportID) => readName(reportID, reportNames),
        (reportID) => names.has(reportID),
    );
    return reportNames;
}

const reportNamesCache = createReportPartCache({
    name: 'names',
    dependencies: REPORT_NAMES_DEPENDENCIES,
    emptyValue: EMPTY_REPORT_NAMES,
    compute: (inputs, {sourceValues, triggeredKeys, isFullCompute}, previousView) => {
        latestInputs = inputs;
        const [reports, preferredLocale, , reportActions, , transactions, personalDetails, , policies] = inputs;
        const shouldRecomputeAll =
            isFullCompute ||
            !previousView ||
            preferredLocale !== computedLocale ||
            hasKeyTriggeredCompute(ONYXKEYS.CONCIERGE_REPORT_ID, triggeredKeys) ||
            hasKeyTriggeredCompute(ONYXKEYS.NVP_INTRO_SELECTED, triggeredKeys) ||
            // Amount-bearing report names format with the currency list's decimals/symbols, so names computed before
            // the list arrived (or with a stale list) must all be redone. This loads roughly once per session.
            hasKeyTriggeredCompute(ONYXKEYS.CURRENCY_LIST, triggeredKeys);
        if (shouldRecomputeAll) {
            changeTracker.seedBaselines({personalDetails, policies});
            computedLocale = preferredLocale;
            names = new Map();
            return createReportNamesView();
        }

        const changes = changeTracker.getChanges({triggeredKeys, sourceValues, reports, reportActions, transactions, policies, personalDetails});
        if (changes.shouldRecomputeAll) {
            names = new Map();
            return createReportNamesView();
        }
        let hasChangedName = false;
        isRenaming = true;
        try {
            for (const [reportKey, isNameAffected] of changes.reportKeys) {
                const reportID = getReportIDFromKey(reportKey);
                if (!isNameAffected || !names.has(reportID)) {
                    continue;
                }
                const previousName = names.get(reportID);
                names.delete(reportID);
                const nextName = readName(reportID, previousView);
                if (nextName?.reportName !== previousName?.reportName || nextName?.rawReportName !== previousName?.rawReportName) {
                    hasChangedName = true;
                } else if (previousName) {
                    // The same name keeps its object, so a reader that compares names by reference doesn't re-render
                    names.set(reportID, previousName);
                }
            }
        } finally {
            isRenaming = false;
        }
        // A view keeps its reference while no name it already gave out changed, so whole-map readers don't re-render
        return hasChangedName ? createReportNamesView() : previousView;
    },
    saveComputeState: () => changeTracker.saveBaselines(),
    resetComputeState: () => {
        changeTracker.reset();
        names = new Map();
        latestInputs = undefined;
        computedLocale = undefined;
    },
});

/** Returns every report's name, computing each the first time it is read. Keeps its reference until a name changes. */
function getReportNames(state: OnyxStateView): ReportNamesDerivedValue {
    return reportNamesCache.get(state);
}

/** Returns the names last computed, for an event handler that reads them once. */
function getLastComputedReportNames(): ReportNamesDerivedValue {
    return reportNamesCache.getLastComputed();
}

const resetReportNamesCache = reportNamesCache.reset;

export {getLastComputedReportNames, getReportNames, resetReportNamesCache};
