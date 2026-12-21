import type {LocaleContextProps} from '@components/LocaleContextProvider';
import {usePersonalDetails} from '@components/OnyxListItemProvider';

import memoize, {equivalentArgsComparator} from '@libs/memoize';
import {createOptionList, filterAgentsPersonalDetailsByAccountIDs, filterPersonalDetailsByLogins} from '@libs/PersonalDetailOptionsListUtils';
import type {OptionData, PrivateIsArchivedMap} from '@libs/PersonalDetailOptionsListUtils/types';
import {isOneOnOneChat, isSelfDM} from '@libs/ReportUtils';
import {registerSessionCleanupCallback} from '@libs/SessionCleanup';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Report, ReportAttentionDerivedValue, ReportNameValuePairs, ReportStatusDerivedValue} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';
import useOnyx from './useOnyx';
import useReportAttention from './useReportAttention';
import {useReportStatuses} from './useReportStatus';

type UseFilteredOptionsConfig = {
    /** Whether the hook should be enabled (default: true) */
    enabled?: boolean;
    /** When set, only the personal details whose login is in this set are turned into options */
    includeLoginsOnly?: Set<string>;
    /**
     * When set, only the agents in this set are turned into options.
     */
    agentsWhitelist?: Set<number>;
    /* Whether to include report errors in the option data (default: false) */
    shouldStoreReportErrors?: boolean;
    /* Whether to include brick road indicator status in the option data (default: false) */
    shouldShowBrickRoadIndicator?: boolean;
};

type UseFilteredOptionsResult = {
    /** The computed options list (personal details) */
    options: OptionData[] | undefined;
    /** The current user option (personal detail) */
    currentOption: OptionData | undefined;
    /** Whether the options are currently being loaded (initial load) */
    isLoading: boolean;
};

const generateAccountIDToReportIDMap = (reports: OnyxCollection<Report>, currentUserAccountID: number) => {
    if (!reports) {
        return {};
    }

    const accountIDToReportIDMap: Record<number, string> = {};
    for (const report of Object.values(reports)) {
        if (!report?.participants) {
            continue;
        }
        // This means it's a self-DM
        if (Object.keys(report.participants).length === 1) {
            accountIDToReportIDMap[currentUserAccountID] = report.reportID;
            continue;
        }
        for (const accountID of Object.keys(report.participants)) {
            if (Number(accountID) === currentUserAccountID) {
                continue;
            }
            accountIDToReportIDMap[Number(accountID)] = report.reportID;
        }
    }
    return accountIDToReportIDMap;
};

const reportsSelector = (reports: OnyxCollection<Report>) => {
    const result: OnyxCollection<Report> = {};
    if (reports) {
        for (const [key, report] of Object.entries(reports)) {
            if (!report || (!isOneOnOneChat(report) && !isSelfDM(report))) {
                continue;
            }
            result[key] = {
                reportID: report.reportID,
                participants: report.participants,
                lastVisibleActionCreated: report.lastVisibleActionCreated,
            };
        }
    }
    return result;
};

const privateIsArchivedSelector = (rNVPCollection: OnyxCollection<ReportNameValuePairs>): PrivateIsArchivedMap => {
    const map: PrivateIsArchivedMap = {};
    if (rNVPCollection) {
        for (const [key, value] of Object.entries(rNVPCollection)) {
            map[key.replace(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, '')] = !!value?.private_isArchived;
        }
    }
    return map;
};

const REPORT_ATTENTION_ARG_INDEX = 4;
const REPORT_STATUSES_ARG_INDEX = 5;
const omitReportMapArgs = (args: Parameters<typeof createOptionList>) => args.filter((_, index) => index !== REPORT_ATTENTION_ARG_INDEX && index !== REPORT_STATUSES_ARG_INDEX);

/**
 * Building an option per personal details entry is the expensive step of this hook and depends only on Onyx values.
 * Arguments are compared one level deep because the maps are rebuilt each render from those same unchanged values.
 * A single entry is held, so a consumer narrowing the list with `includeLoginsOnly` or `agentsWhitelist` evicts the whole-list one.
 */
const memoizedCreateOptionList = memoize(createOptionList, {
    maxSize: 1,
    // The statuses map computes every report's status when its keys are listed, so both report maps are compared by
    // reference. They keep their reference until an entry changes.
    equality: (previousArgs, nextArgs) =>
        previousArgs[REPORT_ATTENTION_ARG_INDEX] === nextArgs[REPORT_ATTENTION_ARG_INDEX] &&
        previousArgs[REPORT_STATUSES_ARG_INDEX] === nextArgs[REPORT_STATUSES_ARG_INDEX] &&
        equivalentArgsComparator(omitReportMapArgs(previousArgs), omitReportMapArgs(nextArgs)),
    monitoringName: 'usePersonalDetailOptions.createOptionList',
});

/** Releases the cached options. */
function clearPersonalDetailOptionsCache() {
    memoizedCreateOptionList.cache.clear();
}

// The cached options describe the signed-in account's contacts.
registerSessionCleanupCallback(clearPersonalDetailOptionsCache);

type BuildOptionsDataParams = {
    accountID: number;
    allPersonalDetails: OnyxEntry<PersonalDetailsList>;
    includeLoginsOnly: Set<string> | undefined;
    agentsWhitelist: Set<number> | undefined;
    reports: OnyxCollection<Report>;
    reportAttention: ReportAttentionDerivedValue | undefined;
    reportStatuses: ReportStatusDerivedValue | undefined;
    reportNameValuePairs: PrivateIsArchivedMap | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    translate: LocaleContextProps['translate'];
    shouldStoreReportErrors: boolean;
    shouldShowBrickRoadIndicator: boolean;
};

/** Turns the Onyx values into the options list. */
function buildOptionsData({
    accountID,
    allPersonalDetails,
    includeLoginsOnly,
    agentsWhitelist,
    reports,
    reportAttention,
    reportStatuses,
    reportNameValuePairs,
    formatPhoneNumber,
    translate,
    shouldStoreReportErrors,
    shouldShowBrickRoadIndicator,
}: BuildOptionsDataParams) {
    let personalDetails = allPersonalDetails;
    if (includeLoginsOnly) {
        personalDetails = filterPersonalDetailsByLogins(personalDetails, includeLoginsOnly);
    }
    if (agentsWhitelist) {
        personalDetails = filterAgentsPersonalDetailsByAccountIDs(personalDetails, agentsWhitelist);
    }
    const accountIDToReportIDMap = generateAccountIDToReportIDMap(reports, accountID);
    return memoizedCreateOptionList(accountID, personalDetails, accountIDToReportIDMap, reports, reportAttention, reportStatuses, reportNameValuePairs ?? {}, formatPhoneNumber, translate, {
        shouldStoreReportErrors,
        shouldShowBrickRoadIndicator,
    });
}

/**
 * Hook that provides options list for personal details.
 *
 * Benefits over OptionListContextProvider:
 * - Only computes when screen is mounted and enabled
 * - No background recalculations when screen is not visible
 * - Smart reduced data computation for performance (only necessary data for personal details)
 * - Recalculates only when dependencies change
 *
 * Usage:
 * const {options, isLoading} = usePersonalDetailOptions({
 *   enabled: didScreenTransitionEnd,
 * });
 *
 * <SelectionList
 *   sections={isLoading ? [] : sections}
 *   shouldShowLoadingPlaceholder={isLoading}
 * />
 */
function usePersonalDetailOptions(config: UseFilteredOptionsConfig = {}): UseFilteredOptionsResult {
    const {enabled = true, includeLoginsOnly, agentsWhitelist, shouldStoreReportErrors = false, shouldShowBrickRoadIndicator = false} = config;

    const {accountID} = useCurrentUserPersonalDetails();
    const {formatPhoneNumber, translate} = useLocalize();
    const [reports] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: reportsSelector});
    const reportAttention = useReportAttention(shouldStoreReportErrors);
    const reportStatuses = useReportStatuses(shouldShowBrickRoadIndicator);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS, {selector: privateIsArchivedSelector});
    const allPersonalDetails = usePersonalDetails();

    // The whole derivation chain is skipped while disabled, so a consumer that only holds the Onyx
    // subscriptions doesn't rebuild these maps on every collection update.
    const optionsData = enabled
        ? buildOptionsData({
              accountID,
              allPersonalDetails,
              includeLoginsOnly,
              agentsWhitelist,
              reports,
              reportAttention,
              reportStatuses,
              reportNameValuePairs,
              formatPhoneNumber,
              translate,
              shouldStoreReportErrors,
              shouldShowBrickRoadIndicator,
          })
        : undefined;

    return {
        options: optionsData?.options,
        currentOption: optionsData?.currentUserOption,
        isLoading: !optionsData,
    };
}

export default usePersonalDetailOptions;
export {clearPersonalDetailOptionsCache};
