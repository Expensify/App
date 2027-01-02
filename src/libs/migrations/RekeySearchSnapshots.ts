/** Keeps cached searches available when their recorded query receives a different hash after an App update. */
import type {SearchQueryJSON} from '@components/Search/types';

import Log from '@libs/Log';
import readOnceOnyxValue from '@libs/readOnceOnyxValue';
import {getTransactionDisplayAmount} from '@libs/ReportUtils';
import {buildSpecificGroupQuery} from '@libs/SearchGroupQueryUtils';
import {isReportEntry} from '@libs/SearchKeyUtils';
import {buildSearchQueryJSON, getQueryHashes, matchesSearchFilterClauses} from '@libs/SearchQueryUtils';
import {isEligibleForStatus} from '@libs/SearchSuggestionUtils';
import {getCurrency} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, SearchResults} from '@src/types/onyx';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';

import type {OnyxCollection, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function getLegacyQueryHash(query: SearchQueryJSON): number {
    // Before this hash change only the first workspace and status clauses contributed to the key.
    const seenKeys = new Set<string>();
    const legacyFilters = query.flatFilters.filter(({key}) => {
        if (key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID && key !== CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS) {
            return true;
        }
        if (seenKeys.has(key)) {
            return false;
        }
        seenKeys.add(key);
        return true;
    });
    return getQueryHashes({...query, flatFilters: legacyFilters}).primaryHash;
}

/** Recovers only rows whose workspace and status can be checked without trusting an attempted query. */
function getRecoverableLegacySnapshot(snapshot: SearchResults, query: SearchQueryJSON, oldHash: string, snapshots: OnyxCollection<SearchResults>): SearchResults | undefined {
    if (
        snapshot.search.resultsInputQuery !== undefined ||
        (query.type !== CONST.SEARCH.DATA_TYPES.EXPENSE && query.type !== CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) ||
        snapshot.search.type !== query.type ||
        String(snapshot.search.hash) !== oldHash ||
        (query.groupBy && (query.groupBy !== CONST.SEARCH.GROUP_BY.FROM || query.type !== CONST.SEARCH.DATA_TYPES.EXPENSE)) ||
        snapshot.search.state !== CONST.SEARCH.SNAPSHOT_STATE.LOADED ||
        snapshot.search.isLoading ||
        Object.keys(snapshot.errors ?? {}).length > 0 ||
        (snapshot.search.responseJsonCode !== undefined && snapshot.search.responseJsonCode !== CONST.JSON_CODE.SUCCESS) ||
        !snapshot.data ||
        String(getLegacyQueryHash(query)) !== oldHash
    ) {
        return;
    }

    if (query.groupBy === CONST.SEARCH.GROUP_BY.FROM) {
        const data: SearchResultDataType = {};
        let recoveredGroups = 0;
        const groupKeys = Object.keys(snapshot.data).filter((key): key is `${typeof CONST.SEARCH.GROUP_PREFIX}${string}` => key.startsWith(CONST.SEARCH.GROUP_PREFIX));
        for (const groupKey of groupKeys) {
            const group = snapshot.data[groupKey];
            if (!group || !('accountID' in group) || 'handledBy' in group || group.accountID <= 0 || group.pendingAction || groupKey !== `${CONST.SEARCH.GROUP_PREFIX}${group.accountID}`) {
                continue;
            }
            const childQuery = buildSpecificGroupQuery(query, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, group.accountID);
            if (!childQuery) {
                continue;
            }
            const childHash = getLegacyQueryHash(childQuery);
            const child = snapshots?.[`${ONYXKEYS.COLLECTION.SNAPSHOT}${childHash}`];
            if (!child || child.search.inputQuery !== childQuery.inputQuery || child.search.offset !== 0 || child.search.hasMoreResults !== false) {
                continue;
            }
            const recovered = getRecoverableLegacySnapshot(child, childQuery, String(childHash), snapshots);
            if (!recovered) {
                continue;
            }
            const transactionKeys = Object.keys(recovered.data).filter((entry): entry is `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}` =>
                entry.startsWith(ONYXKEYS.COLLECTION.TRANSACTION),
            );
            // A partial page or mixed currencies cannot establish the group's count and total offline.
            if (
                child.search.count !== transactionKeys.length ||
                transactionKeys.some((entry) => !Number.isFinite(recovered.data[entry].amount) || getCurrency(recovered.data[entry]) !== group.currency)
            ) {
                continue;
            }
            const total = transactionKeys.reduce((sum, entry) => {
                const transaction = recovered.data[entry];
                const report = recovered.data[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`];
                return sum + getTransactionDisplayAmount(transaction, report, recovered.data[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`]);
            }, 0);
            if (!Number.isFinite(total)) {
                continue;
            }
            Object.assign(data, recovered.data);
            // The parent may still contain totals from a broader query, so only its validated child rows supply this group.
            data[groupKey] = {accountID: group.accountID, count: transactionKeys.length, total, currency: group.currency};
            recoveredGroups++;
        }
        if (!recoveredGroups) {
            return;
        }
        return {...snapshot, data, search: {...snapshot.search, hash: query.hash, offset: 0, count: undefined, total: undefined, hasResults: true, hasMoreResults: true}};
    }

    const policyFilters = query.flatFilters.filter(({key}) => key === CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID);
    const isReportRecoverable = (report: Report | undefined, reportID: string | undefined) =>
        !!report &&
        !report.pendingAction &&
        !Object.values(report.pendingFields ?? {}).some(Boolean) &&
        report.reportID === reportID &&
        typeof report.policyID === 'string' &&
        typeof report.stateNum === 'number' &&
        typeof report.statusNum === 'number' &&
        matchesSearchFilterClauses(policyFilters, (value, operator) => operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && report.policyID === String(value)) &&
        isEligibleForStatus(query, report, query.type === CONST.SEARCH.DATA_TYPES.EXPENSE ? reportID : undefined);
    const transactionKeys = Object.keys(snapshot.data).filter((key): key is `${typeof ONYXKEYS.COLLECTION.TRANSACTION}${string}` => key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION));
    // Reports renders every money report in the cache, so checking only one row could expose an excluded workspace.
    const reportKeys = Object.keys(snapshot.data)
        .filter(isReportEntry)
        .filter((key) => snapshot.data[key]?.type !== CONST.REPORT.TYPE.CHAT);
    // Queued edits still settle at the old key, so copying pending rows would leave their new copy stale.
    const canRecoverRows =
        query.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT
            ? reportKeys.length > 0 &&
              reportKeys.every((key) => {
                  const report = snapshot.data[key];
                  return (report?.type === CONST.REPORT.TYPE.EXPENSE || report?.type === CONST.REPORT.TYPE.IOU) && isReportRecoverable(report, key.slice(ONYXKEYS.COLLECTION.REPORT.length));
              }) &&
              transactionKeys.every((key) => !snapshot.data[key]?.pendingAction && !Object.values(snapshot.data[key]?.pendingFields ?? {}).some(Boolean))
            : transactionKeys.length > 0 &&
              transactionKeys.every((key) => {
                  const transaction = snapshot.data[key];
                  const report = transaction?.reportID ? snapshot.data[`${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}`] : undefined;
                  return (
                      transaction?.transactionID === key.slice(ONYXKEYS.COLLECTION.TRANSACTION.length) &&
                      !transaction.pendingAction &&
                      !Object.values(transaction.pendingFields ?? {}).some(Boolean) &&
                      isReportRecoverable(report, transaction.reportID)
                  );
              });
    if (!canRecoverRows) {
        return;
    }

    // These rows match, but the old cache cannot prove completeness. Keep pagination open and omit unverified aggregates.
    return {
        ...snapshot,
        search: {...snapshot.search, hash: query.hash, offset: 0, count: undefined, reportCount: undefined, total: undefined, hasResults: true, hasMoreResults: true},
    };
}

export default async function RekeySearchSnapshots(): Promise<void> {
    const snapshots = await readOnceOnyxValue(ONYXKEYS.COLLECTION.SNAPSHOT);
    const access = await readOnceOnyxValue(ONYXKEYS.SEARCH_SNAPSHOT_ACCESS);
    const updates: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.SNAPSHOT | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS>> = [];
    const movedKeys = new Set<string>();
    for (const [key, snapshot] of Object.entries(snapshots ?? {})) {
        const inputQuery = snapshot?.search?.resultsInputQuery ?? snapshot?.search?.inputQuery;
        if (!snapshot || typeof inputQuery !== 'string' || !inputQuery || inputQuery !== snapshot.search.inputQuery) {
            continue;
        }
        const query = buildSearchQueryJSON(inputQuery);
        const hasRepeatedClauses = [CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID, CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS].some(
            (filterKey) => (query?.flatFilters.filter(({key: keyInQuery}) => keyInQuery === filterKey).length ?? 0) > 1,
        );
        const newKey = query ? (`${ONYXKEYS.COLLECTION.SNAPSHOT}${query.hash}` as const) : undefined;
        if (!query || !newKey || !hasRepeatedClauses || key === newKey) {
            continue;
        }

        const oldHash = key.slice(ONYXKEYS.COLLECTION.SNAPSHOT.length);
        if (snapshot.search.resultsInputQuery === undefined) {
            if (snapshots?.[newKey] || movedKeys.has(newKey)) {
                continue;
            }
            const recovered = getRecoverableLegacySnapshot(snapshot, query, oldHash, snapshots);
            if (!recovered) {
                continue;
            }
            // Preserve the source and do not invent a producing-query marker or transfer its pinned status.
            updates.push({onyxMethod: Onyx.METHOD.SET, key: newKey, value: recovered});
            updates.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
                value: {[query.hash]: access?.[query.hash] ?? {lastAccessed: access?.[oldHash]?.lastAccessed ?? 0, isPinned: false}},
            });
            movedKeys.add(newKey);
            continue;
        }

        // The old hash can also belong to a different, shorter query. Only the recorded query identifies these rows.
        const shouldCopySnapshot = !snapshots?.[newKey] && !movedKeys.has(newKey);
        if (shouldCopySnapshot) {
            updates.push({onyxMethod: Onyx.METHOD.SET, key: newKey, value: {...snapshot, search: {...snapshot.search, hash: query.hash}}});
            movedKeys.add(newKey);
        }
        updates.push({onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${oldHash}`, value: null});
        updates.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
            value: {[oldHash]: null, ...(shouldCopySnapshot && !access?.[query.hash] && {[query.hash]: access?.[oldHash] ?? {lastAccessed: 0, isPinned: false}})},
        });
    }
    if (updates.length === 0) {
        return;
    }
    try {
        await Onyx.update(updates);
        Log.info('[Migrate Onyx] Ran RekeySearchSnapshots migration');
    } catch (error) {
        // A cache migration must not prevent the App from starting. It can retry on the next launch.
        Log.warn('[Migrate Onyx] RekeySearchSnapshots failed', {error});
    }
}
