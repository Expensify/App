import type {SearchFilterKey, SearchQueryJSON} from '@components/Search/types';

import {getTransactionDisplayAmount, isExpenseReport, isOptimisticPersonalDetail} from '@libs/ReportUtils';
import {buildCannedSearchQuery, buildSearchQueryJSON, buildSearchQueryString, getCurrentSearchQueryJSON, getFilterFromQuery} from '@libs/SearchQueryUtils';
import {expenseStatusActionMapping, getSuggestedSearches, isEligibleForStatus} from '@libs/SearchSuggestionUtils';
import type {SearchGroupKey} from '@libs/SearchUIUtils';
import {getCurrency, getMerchant} from '@libs/TransactionUtils';
import {isInvalidMerchantValue} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {OnyxData} from '@src/types/onyx/Request';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {NullishDeep, OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {getAllSnapshots, getCurrentUserPersonalDetails} from './index';

// The Spend footer's selections restrict nothing — they pick which figures the footer prints — so the query is judged
// as if they were not there, and a new expense still lands on the list, which matters most offline.
const FOOTER_FILTER_KEYS = new Set<SearchFilterKey>([
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL,
    CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY,
]);
type GetSearchOnyxUpdateParams = {
    transaction: OnyxTypes.Transaction;
    participant?: Participant;
    currentUserPersonalDetails?: CurrentUserPersonalDetails;
    iouReport?: OnyxEntry<OnyxTypes.Report>;
    iouAction?: OnyxEntry<OnyxTypes.ReportAction>;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    isFromOneTransactionReport?: boolean;
    isInvoice?: boolean;
    transactionThreadReportID: string | undefined;
    previousMoneyRequestAction?: {
        reportID: string;
        reportActionID: string;
    };
    /** Shared across expenses in a single move so each snapshot receives each policy once. */
    writtenSnapshotPolicyKeys?: Set<string>;
};

/** Whether a report of the given workspace matches the query's workspace filter. A report without a workspace only matches a negated filter. */
function matchesPolicyFilter(queryJSON: Readonly<SearchQueryJSON>, policyID: string | undefined): boolean {
    const {value: policyIDs, isNegated} = getFilterFromQuery(queryJSON, CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
    if (!policyIDs?.length) {
        return true;
    }
    const isListed = !!policyID && policyIDs.includes(policyID);
    return isNegated ? !isListed : isListed;
}

/** Whether the query has no filters other than status and workspace, which are matched separately, and the footer selections, which restrict nothing. */
function hasOnlyStatusAndPolicyFilters(queryJSON: Readonly<SearchQueryJSON>): boolean {
    return queryJSON.flatFilters.every(({key}) => FOOTER_FILTER_KEYS.has(key) || key === CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS || key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
}

//  Determines whether the current search results should be optimistically updated
function shouldOptimisticallyUpdateSearch(
    currentSearchQueryJSON: Readonly<SearchQueryJSON>,
    iouReport: OnyxEntry<OnyxTypes.Report>,
    isInvoice: boolean | undefined,
    currentUserAccountID: number,
    transaction?: OnyxEntry<OnyxTypes.Transaction>,
) {
    if (
        currentSearchQueryJSON.type !== CONST.SEARCH.DATA_TYPES.INVOICE &&
        currentSearchQueryJSON.type !== CONST.SEARCH.DATA_TYPES.EXPENSE &&
        currentSearchQueryJSON.type !== CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT
    ) {
        return false;
    }

    if (!matchesPolicyFilter(currentSearchQueryJSON, iouReport?.policyID)) {
        return false;
    }

    const shouldOptimisticallyUpdateByStatus = isEligibleForStatus(currentSearchQueryJSON, iouReport, transaction?.reportID);
    if (!shouldOptimisticallyUpdateByStatus) {
        return false;
    }

    // Merchant filters can be checked locally, so matching expenses must not wait for a server response, especially offline.
    const merchantFilters = currentSearchQueryJSON.flatFilters.filter((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);
    if (merchantFilters.length) {
        if (!transaction) {
            return false;
        }
        const merchant = getMerchant(transaction).toLowerCase();
        const matchesMerchantFilters = merchantFilters.every(({filters}) => {
            // Values in a positive clause are alternatives; a negated clause must exclude every listed value.
            if (filters.at(0)?.operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
                return filters.every((filter) => merchant !== String(filter.value).toLowerCase());
            }
            return filters.some((filter) => {
                const value = String(filter.value).toLowerCase();
                if (filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS) {
                    return merchant.includes(value);
                }
                return filter.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && merchant === value;
            });
        });
        if (!matchesMerchantFilters) {
            return false;
        }
    }

    const validSearchTypes =
        (!isInvoice && currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE) ||
        (isInvoice && currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.INVOICE) ||
        (iouReport?.type === CONST.REPORT.TYPE.EXPENSE && currentSearchQueryJSON.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);

    if (!validSearchTypes) {
        return false;
    }

    const flatFilters = currentSearchQueryJSON.flatFilters.filter((filter) => !FOOTER_FILTER_KEYS.has(filter.key) && filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.MERCHANT);

    // `status` and `policyID` are regular filters now, but they used to be root keys. They are already accounted for by the
    // status/policyID checks above, so they don't count as restrictive flat filters when deciding whether to optimistically update.
    const hasNoFlatFilters = flatFilters.every((filter) => filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS || filter.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);

    const onlyFromFilter = flatFilters.length === 1 ? flatFilters.at(0) : undefined;
    const matchesFromQuery: boolean =
        onlyFromFilter?.key === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM &&
        onlyFromFilter.filters.some((f) => f.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && String(f.value) === String(currentUserAccountID));

    if (hasNoFlatFilters || matchesFromQuery) {
        return true;
    }

    const suggestedSearches = getSuggestedSearches(currentUserAccountID);
    const submitQueryJSON = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.SUBMIT].searchQueryJSON;
    const approveQueryJSON = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.APPROVE].searchQueryJSON;
    const unapprovedCashSimilarSearchHash = suggestedSearches[CONST.SEARCH.SEARCH_KEYS.UNAPPROVED_CASH].similarSearchHash;

    const matchesSubmitQuery = submitQueryJSON?.similarSearchHash === currentSearchQueryJSON.similarSearchHash && expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.DRAFTS](iouReport);

    const matchesApproveQuery =
        approveQueryJSON?.similarSearchHash === currentSearchQueryJSON.similarSearchHash && expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING](iouReport);

    const matchesUnapprovedCashQuery =
        unapprovedCashSimilarSearchHash === currentSearchQueryJSON.similarSearchHash &&
        isExpenseReport(iouReport) &&
        (expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.DRAFTS](iouReport) || expenseStatusActionMapping[CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING](iouReport)) &&
        !!transaction?.reimbursable;

    return matchesSubmitQuery || matchesApproveQuery || matchesUnapprovedCashQuery;
}

/**
 * The default Spend > Expenses and Reports pages render from the canned suggested-search snapshots
 * (`type:expense` / `type:expense_report`). Those snapshots normally get their `search.inputQuery`
 * only from the `search()` action when the page is actually opened (see Search.ts).
 * If the user never opened the page before going offline, that snapshot has no recorded query, so the
 * fan-out loop in `getSearchOnyxUpdate` never patches the snapshot the page reads and it stays empty.
 *
 * These canned queries are deterministic and don't depend on a visit, so we register their hashes here
 * and let the existing loop patch them exactly as it would after a visit. This is cheap: the query
 * strings are trivial to build and `buildSearchQueryJSON` is internally cached.
 */
function getDefaultSearchQueriesByHash(): Record<string, string> {
    return getQueriesByHash([buildCannedSearchQuery(), buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT})]);
}

function getQueriesByHash(queryStrings: string[]): Record<string, string> {
    const queriesByHash: Record<string, string> = {};
    for (const queryString of queryStrings) {
        const queryJSON = buildSearchQueryJSON(queryString);
        if (!queryJSON) {
            continue;
        }
        queriesByHash[queryJSON.hash] = queryString;
    }
    return queriesByHash;
}

type CandidateSearchQuery = {
    queryJSON: Readonly<SearchQueryJSON>;
    snapshot: OnyxEntry<OnyxTypes.SearchResults>;
};

/** Returns the searches whose snapshots may need a new item: the active one, every loaded one and the given defaults. A search can be returned more than once. */
function getCandidateSearchQueries(defaultQueriesByHash: Record<string, string>): CandidateSearchQuery[] {
    const candidates: CandidateSearchQuery[] = [];
    const remainingDefaultQueries = {...defaultQueriesByHash};
    const allSnapshots = getAllSnapshots() ?? {};

    // 1. Always cover the currently-active search query. Its snapshot may not exist yet
    //    (e.g. user opened the filter for the first time while offline), but Onyx MERGE will create it.
    const currentSearchQueryJSON = getCurrentSearchQueryJSON();
    if (currentSearchQueryJSON) {
        candidates.push({queryJSON: currentSearchQueryJSON, snapshot: allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchQueryJSON.hash}`]});
    }

    // 2. Cover every other loaded snapshot. This catches cases like creating an expense from a chat while a `from:<me>`
    //    filter or `groupBy:from` view is loaded but not the currently active search. Each snapshot records the
    //    query it was searched with in `search.inputQuery` (see Search.ts), so an evicted snapshot drops out on its own.
    //    The deterministic default canned hashes (see getDefaultSearchQueriesByHash) are also covered so the
    //    default Spend pages are patched even when they were never visited. Recorded
    //    queries take precedence so a real visited entry is never shadowed by the canned default.
    const snapshotPrefixLength = ONYXKEYS.COLLECTION.SNAPSHOT.length;
    for (const [snapshotKey, snapshot] of Object.entries(allSnapshots)) {
        const inputQuery = snapshot?.search?.inputQuery;
        if (!inputQuery) {
            continue;
        }
        delete remainingDefaultQueries[snapshotKey.slice(snapshotPrefixLength)];
        const queryJSON = buildSearchQueryJSON(inputQuery);
        if (!queryJSON) {
            continue;
        }
        candidates.push({queryJSON, snapshot});
    }
    for (const [hashString, queryString] of Object.entries(remainingDefaultQueries)) {
        if (!queryString) {
            continue;
        }
        const queryJSON = buildSearchQueryJSON(queryString);
        if (!queryJSON) {
            continue;
        }
        candidates.push({queryJSON, snapshot: allSnapshots[`${ONYXKEYS.COLLECTION.SNAPSHOT}${hashString}`]});
    }

    return candidates;
}

/** Written with the snapshots so a snapshot the batch creates or restores after an eviction always has an access record. */
function getSnapshotAccessUpdate(writtenHashes: Set<number>): OnyxUpdate<typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS> {
    const lastAccessed = Date.now();
    return {
        onyxMethod: Onyx.METHOD.MERGE,
        key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
        value: Object.fromEntries([...writtenHashes].map((hash) => [hash, {lastAccessed}])),
    };
}

function getSearchOnyxUpdate({
    participant,
    transaction,
    iouReport,
    iouAction,
    policy,
    transactionThreadReportID,
    isFromOneTransactionReport,
    isInvoice,
    previousMoneyRequestAction,
    currentUserPersonalDetails: passedCurrentUserPersonalDetails,
    writtenSnapshotPolicyKeys,
}: GetSearchOnyxUpdateParams):
    | {optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>>; successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>}
    | undefined {
    const toAccountID = participant?.accountID;
    // Callers that already have the current user's details (e.g. read from the CurrentUserPersonalDetails context) pass them in.
    // The rest fall back to the Onyx subscription until they are migrated.
    const currentUserPersonalDetails = passedCurrentUserPersonalDetails ?? getCurrentUserPersonalDetails();
    const fromAccountID = currentUserPersonalDetails?.accountID;

    if (toAccountID === undefined || fromAccountID === undefined) {
        return;
    }

    // Common transaction payload merged into every matching snapshot.
    const baseSnapshotData: NullishDeep<SearchResultDataType> = {};
    baseSnapshotData[ONYXKEYS.PERSONAL_DETAILS_LIST] = {
        [toAccountID]: {
            accountID: toAccountID,
            displayName: participant?.displayName,
            login: participant?.login,
        },
        [fromAccountID]: {
            accountID: fromAccountID,
            avatar: currentUserPersonalDetails?.avatar,
            displayName: currentUserPersonalDetails?.displayName,
            login: currentUserPersonalDetails?.login,
        },
    };
    const hasGenuineModifiedMerchant = !!transaction.modifiedMerchant && !isInvalidMerchantValue(transaction.modifiedMerchant);
    baseSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = {
        ...(transactionThreadReportID && {transactionThreadReportID}),
        ...(isFromOneTransactionReport && {isFromOneTransactionReport}),
        ...transaction,
        // Onyx.merge can't clear a key by spreading `undefined`, so a stale snapshot `modifiedMerchant` (e.g. the
        // `(none)`/`Expense` placeholder a self-DM split inherits) would win over `merchant` in `isMerchantMissing`
        // and show a false "Missing Merchant". Clear it with `''` unless it's a genuine user edit (#99500).
        modifiedMerchant: hasGenuineModifiedMerchant ? transaction.modifiedMerchant : '',
        modifiedAmount: transaction.modifiedAmount ?? '',
        modifiedCurrency: transaction.modifiedCurrency ?? '',
        modifiedCreated: transaction.modifiedCreated ?? transaction.created,
    };
    if (iouReport) {
        baseSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`] = iouReport;
    }
    if (iouAction?.reportActionID) {
        const actionReportID = iouReport?.reportID ?? iouAction.reportID;
        if (actionReportID && actionReportID !== CONST.REPORT.UNREPORTED_REPORT_ID) {
            baseSnapshotData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${actionReportID}`] = {[iouAction.reportActionID]: iouAction};
        }
    }
    if (previousMoneyRequestAction) {
        baseSnapshotData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${previousMoneyRequestAction.reportID}`] = {
            [previousMoneyRequestAction.reportActionID]: {
                originalMessage: {
                    IOUTransactionID: null,
                },
            },
        };
    }

    const isOptimisticToAccountData = isOptimisticPersonalDetail(toAccountID);
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const writtenHashes = new Set<number>();

    // A filtered view may first match a later expense. Track actual writes so it and each grouped
    // child get the policy without making Onyx merge large contact lists for every expense.
    const buildSnapshotData = (targetHash: number): NullishDeep<SearchResultDataType> => {
        const snapshotData: NullishDeep<SearchResultDataType> = {...baseSnapshotData};
        if (policy) {
            const key = `${targetHash}:${policy.id}`;
            if (!writtenSnapshotPolicyKeys?.has(key)) {
                snapshotData[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] = policy;
                writtenSnapshotPolicyKeys?.add(key);
            }
        }
        return snapshotData;
    };

    const writeForQuery = (queryJSON: Readonly<SearchQueryJSON>, existingSnapshot: OnyxEntry<OnyxTypes.SearchResults>) => {
        if (writtenHashes.has(queryJSON.hash)) {
            return;
        }
        if (!shouldOptimisticallyUpdateSearch(queryJSON, iouReport, isInvoice, fromAccountID, transaction)) {
            return;
        }

        const snapshotData = buildSnapshotData(queryJSON.hash);

        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
        const alreadyInSnapshot = !!existingSnapshot?.data?.[transactionKey];
        if (queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM && !alreadyInSnapshot) {
            const groupKey = `${CONST.SEARCH.GROUP_PREFIX}${fromAccountID}` as const;
            const existingGroup = existingSnapshot?.data?.[groupKey];

            // The group total is in the group's currency, so we can't add an amount in a different currency to it
            const transactionCurrency = getCurrency(transaction);
            const isSameCurrencyAsGroup = !existingGroup?.currency || transactionCurrency === existingGroup.currency;
            snapshotData[groupKey] = {
                accountID: fromAccountID,
                count: (existingGroup?.count ?? 0) + 1,
                total: (existingGroup?.total ?? 0) + (isSameCurrencyAsGroup ? getTransactionDisplayAmount(transaction, iouReport, policy) : 0),
                currency: existingGroup?.currency ?? transactionCurrency,
            };
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const,
            value: {
                search: {
                    // `hash` is what makes an optimistically-created snapshot renderable. The Search page gates
                    // rendering on `isSearchDataLoaded`, which requires `snapshot.search.hash === queryJSON.hash`.
                    // When the page was visited before, `search()` already stamped this hash on the snapshot, so a
                    // partial MERGE renders; on a never-visited page the snapshot is created by this MERGE, so it
                    // must carry the hash itself or `isSearchDataLoaded` stays false and the page shows "Nothing to show".
                    hash: queryJSON.hash,
                    type: queryJSON.type,
                    hasResults: true,
                    isLoading: false,
                },
                data: snapshotData,
            },
        });
        writtenHashes.add(queryJSON.hash);

        if (isOptimisticToAccountData) {
            // The optimistic personal detail is cleared from PERSONAL_DETAILS_LIST on API success, but the snapshot's report still references
            // that optimistic accountID via report.managerID. Re-merging the personal detail into the snapshot in successData prevents the
            // "To" column from briefly going blank before Search API delivers the real data.
            // See https://github.com/Expensify/App/issues/61310 for more information.
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const,
                value: {
                    data: {
                        [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                            [toAccountID]: {
                                accountID: toAccountID,
                                displayName: participant?.displayName,
                                login: participant?.login,
                            },
                        },
                    },
                },
            });
        }

        // For a group-by:from view, also pre-populate the per-member transactions snapshot
        // so that opening the group row immediately shows the new transaction.
        if (queryJSON.groupBy === CONST.SEARCH.GROUP_BY.FROM) {
            const newFlatFilters = queryJSON.flatFilters.filter((filter) => filter.key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
            newFlatFilters.push({
                key: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM,
                filters: [
                    {
                        operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                        value: fromAccountID,
                    },
                ],
            });

            const groupTransactionsQueryJSON = buildSearchQueryJSON(
                buildSearchQueryString({
                    ...queryJSON,
                    groupBy: undefined,
                    // Must match buildSpecificGroupQuery, which drops `limit` so it only bounds the group count.
                    // `limit` is part of the query hash, so keeping it here would write the snapshot under a hash the group row never reads.
                    limit: undefined,
                    flatFilters: newFlatFilters,
                }),
            );

            if (groupTransactionsQueryJSON?.hash && !writtenHashes.has(groupTransactionsQueryJSON.hash)) {
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${groupTransactionsQueryJSON.hash}` as const,
                    value: {
                        search: {
                            // See the note above: the per-member snapshot must carry its own hash to be renderable when created optimistically.
                            hash: groupTransactionsQueryJSON.hash,
                            type: groupTransactionsQueryJSON.type,
                            offset: 0,
                            hasMoreResults: false,
                            hasResults: true,
                            isLoading: false,
                        },
                        data: buildSnapshotData(groupTransactionsQueryJSON.hash),
                    },
                });
                writtenHashes.add(groupTransactionsQueryJSON.hash);
            }
        }
    };

    for (const {queryJSON, snapshot} of getCandidateSearchQueries(getDefaultSearchQueriesByHash())) {
        writeForQuery(queryJSON, snapshot);
    }

    if (optimisticData.length === 0) {
        return;
    }

    return {
        optimisticData: [...optimisticData, getSnapshotAccessUpdate(writtenHashes)],
        successData,
    };
}

type GetBillSearchOnyxUpdateParams = {
    bill: OnyxTypes.Report;

    /** Details of the vendor and the receiver, which the bill's From and To columns show */
    personalDetails: OnyxTypes.PersonalDetailsList;
};

type BillSearchOnyxUpdate = {
    optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>>;
    failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>>;
};

/**
 * Adds a new bill to every bill search it is known to match, so Spend shows it before the server responds. A bill has
 * no transaction in the app until then, so it can't use getSearchOnyxUpdate.
 *
 * It needs no successData: Onyx copies the live report's `pendingFields` to the snapshots that hold the report.
 */
function getBillSearchOnyxUpdate({bill, personalDetails}: GetBillSearchOnyxUpdateParams): BillSearchOnyxUpdate | undefined {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const writtenHashes = new Set<number>();
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}` as const;

    for (const {queryJSON} of getCandidateSearchQueries(getQueriesByHash([buildCannedSearchQuery({type: CONST.SEARCH.DATA_TYPES.BILL})]))) {
        const matchesBill =
            queryJSON.type === CONST.SEARCH.DATA_TYPES.BILL &&
            !queryJSON.groupBy &&
            hasOnlyStatusAndPolicyFilters(queryJSON) &&
            matchesPolicyFilter(queryJSON, bill.policyID) &&
            isEligibleForStatus(queryJSON, bill);
        if (!matchesBill || writtenHashes.has(queryJSON.hash)) {
            continue;
        }
        writtenHashes.add(queryJSON.hash);

        const snapshotKey = `${ONYXKEYS.COLLECTION.SNAPSHOT}${queryJSON.hash}` as const;
        const data: NullishDeep<SearchResultDataType> = {personalDetailsList: personalDetails};
        data[reportKey] = bill;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: snapshotKey,
            value: {
                // The page only renders a snapshot that carries its own hash, which a never-visited one doesn't have yet.
                search: {hash: queryJSON.hash, type: queryJSON.type, hasResults: true, isLoading: false},
                data,
            },
        });

        const failedData: NullishDeep<SearchResultDataType> = {};
        failedData[reportKey] = null;
        failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: snapshotKey, value: {data: failedData}});
    }

    if (optimisticData.length === 0) {
        return;
    }
    return {optimisticData: [...optimisticData, getSnapshotAccessUpdate(writtenHashes)], failureData};
}

/**
 * Marks whole group rows as pending delete in a grouped search snapshot.
 *
 * A group row's own snapshot entry is the only thing that outlives its child transactions: the children are
 * cleared from their per-group sub-snapshot as soon as the delete succeeds, while the group entry survives until
 * the next Search response drops it. Flagging the entry is what keeps the row out of the list across that gap.
 *
 * The flag needs no successData: the Search response replaces the whole snapshot, so it clears itself.
 */
function getGroupPendingDeleteOnyxUpdate(hash: number | undefined, groupKeys: SearchGroupKey[]): OnyxData<typeof ONYXKEYS.COLLECTION.SNAPSHOT> | undefined {
    if (hash === undefined || groupKeys.length === 0) {
        return;
    }

    const buildGroupData = (pendingAction: OnyxCommon.PendingAction | null): NullishDeep<SearchResultDataType> => {
        const groupData: NullishDeep<SearchResultDataType> = {};
        for (const groupKey of groupKeys) {
            groupData[groupKey] = {pendingAction};
        }
        return groupData;
    };

    return {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {data: buildGroupData(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)},
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}` as const,
                value: {data: buildGroupData(null)},
            },
        ],
    };
}

export {getBillSearchOnyxUpdate, getGroupPendingDeleteOnyxUpdate, getSearchOnyxUpdate, shouldOptimisticallyUpdateSearch};
