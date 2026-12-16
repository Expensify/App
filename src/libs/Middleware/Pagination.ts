import {getApplyingFlushPromise, getCurrentFlushPromise, getQueuedCollectionMember} from '@libs/actions/QueuedOnyxUpdates';
import type {ApiCommand} from '@libs/API/types';
import Log from '@libs/Log';
import {rand64} from '@libs/NumberUtils';
import {isRecord} from '@libs/ObjectUtils';
import {mergeAndSortContinuousPages, mergePagesByIDOverlap} from '@libs/PaginationUtils';

import CONST from '@src/CONST';
import type {OnyxPagesKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction, ReportActions, ReportLoadingState, ReportPaginationState, Request} from '@src/types/onyx';
import type Pages from '@src/types/onyx/Pages';
import type {AnyOnyxUpdate, PaginatedRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxCollection, OnyxKey} from 'react-native-onyx';

import {fastMerge} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type Middleware from './types';

type ReportActionsCollectionKey = typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS;

// Report actions are the only paginated resource (see registerReportActionsPagination), so the config is typed for them
type PaginationCommonConfig = {
    resourceCollectionKey: ReportActionsCollectionKey;
    pageCollectionKey: OnyxPagesKey;
    sortItems: (items: ReportActions, reportID: string) => ReportAction[];
    getItemID: (item: ReportAction) => string;
};

type PaginationConfig = PaginationCommonConfig & {
    initialCommand: ApiCommand;
    previousCommand: ApiCommand;
    nextCommand: ApiCommand;
    additionalReadyPromise?: Promise<void>;
};

type PaginationConfigMapValue = PaginationCommonConfig & {
    type: 'initial' | 'next' | 'previous';
    readyPromise: Promise<void>;
};

// Map of API commands to their pagination configs
const paginationConfigs = new Map<string, PaginationConfigMapValue>();

// Local cache of paginated Onyx resources
const resources = new Map<ReportActionsCollectionKey, OnyxCollection<ReportActions>>();

// Local cache of Onyx pages objects
const pages = new Map<OnyxPagesKey, OnyxCollection<Pages>>();

// Updates to this RAM-only state land only when the update manager accepts a response, so it records what accepted responses fetched.
// It is a subscription because no-unsafe-onyx-read bans Onyx.get in src/libs and treats this middleware's PascalCase name as a component.
let reportLoadingStates: OnyxCollection<ReportLoadingState>;
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
    callback: (value) => {
        reportLoadingStates = value;
    },
});

function registerPaginationConfig({initialCommand, previousCommand, nextCommand, additionalReadyPromise = Promise.resolve(), ...config}: PaginationConfig): Promise<void> {
    const resourceSnapshot = Promise.withResolvers<void>();
    const pageSnapshot = Promise.withResolvers<void>();
    const readyPromise = Promise.all([resourceSnapshot.promise, pageSnapshot.promise, additionalReadyPromise]).then(() => undefined);

    const commonConfig = {...config, readyPromise};
    paginationConfigs.set(initialCommand, {...commonConfig, type: 'initial'});
    paginationConfigs.set(previousCommand, {...commonConfig, type: 'previous'});
    paginationConfigs.set(nextCommand, {...commonConfig, type: 'next'});
    Onyx.connectWithoutView<ReportActionsCollectionKey>({
        key: config.resourceCollectionKey,
        callback: (data) => {
            resources.set(config.resourceCollectionKey, data);
            resourceSnapshot.resolve();
        },
    });
    Onyx.connectWithoutView<OnyxPagesKey>({
        key: config.pageCollectionKey,
        callback: (data) => {
            pages.set(config.pageCollectionKey, data);
            pageSnapshot.resolve();
        },
    });

    return readyPromise;
}

function isPaginatedRequest<TKey extends OnyxKey>(request: Request<TKey> | PaginatedRequest<TKey>): request is PaginatedRequest<TKey> {
    return 'isPaginated' in request && request.isPaginated;
}

function getNewestID(pageList: Pages | undefined): string | undefined {
    return pageList?.find((page) => page.at(0) === CONST.PAGINATION_START_ID)?.at(1);
}

function isPageList(value: unknown): value is Pages {
    return Array.isArray(value) && value.every((page: unknown) => Array.isArray(page) && page.every((id: unknown) => typeof id === 'string'));
}

async function processResponse<TKey extends OnyxKey>(
    requestResponse: Promise<Response<TKey> | void>,
    request: PaginatedRequest<TKey>,
    paginationConfig: PaginationConfigMapValue,
): Promise<Response<TKey> | void> {
    const {resourceCollectionKey, pageCollectionKey, sortItems, getItemID, type} = paginationConfig;
    const {resourceID, cursorID} = request;
    const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${resourceID}` as const;

    /**
     * Builds the page updates of a response. Returns undefined when there is no page to write, and null while a buffered collection replacement hides what will be stored.
     *
     * @param shouldRequireStoredItems true when the page is rebuilt after the flush that stored the response's items. That flush can drop them, so the page is skipped
     * unless every item is in Onyx. False when the page lands together with its items.
     */
    const buildPaginationUpdates = (response: Response<TKey>, shouldRequireStoredItems = false): AnyOnyxUpdate[] | null | undefined => {
        const resourceKey = `${resourceCollectionKey}${resourceID}` as const;
        const pageKey = `${pageCollectionKey}${resourceID}` as const;

        // Create a new page based on the response
        const pageValue = response.onyxData?.find((data) => data.key === resourceKey)?.value;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the response value for a report actions key is the server's report actions, and checking each action would need a decoder
        const pageItems = (isRecord(pageValue) ? pageValue : {}) as ReportActions;
        const sortedPageItems = sortItems(pageItems, resourceID);
        if (sortedPageItems.length === 0) {
            // Must have at least 1 action to create a page.
            Log.hmmm(`[Pagination] Did not receive any items in the response to ${request.command}`);
            return undefined;
        }

        const newPage = sortedPageItems.map((item) => getItemID(item));

        const shouldMarkNoNewerActions = response.hasNewerActions === false || response.hasNewerActions === null || (type === 'initial' && !cursorID && response.hasNewerActions !== true);
        if (shouldMarkNoNewerActions) {
            newPage.unshift(CONST.PAGINATION_START_ID);
        }
        if (response.hasOlderActions === false || response.hasOlderActions === null) {
            newPage.push(CONST.PAGINATION_END_ID);
        }

        const resourceCollections = resources.get(resourceCollectionKey) ?? {};
        const pagesCollections = pages.get(pageCollectionKey) ?? {};
        const existingResource = resourceCollections[resourceKey];
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- queued updates are untyped and isRecord only checks for an object, so this trusts that the app queued report actions for a report actions key
        const existingItems = getQueuedCollectionMember<Record<string, unknown>>(resourceCollectionKey, resourceID, isRecord(existingResource) ? existingResource : {}, isRecord) as
            | ReportActions
            | null
            | undefined;
        const bufferedPages = getQueuedCollectionMember(pageCollectionKey, resourceID, pagesCollections[pageKey] ?? [], isPageList);
        if (existingItems === null || bufferedPages === null) {
            Log.hmmm('[Pagination] Skipping page metadata during a buffered collection replacement', {resourceCollectionKey, pageCollectionKey});
            return null;
        }
        // A replacement can drop the items it shared a flush with, and a stale response never stores its items. Neither gets a page.
        if (shouldRequireStoredItems && !Object.keys(pageItems).every((id) => Object.hasOwn(existingItems ?? {}, id))) {
            return undefined;
        }
        const existingPages = bufferedPages ?? [];

        const allItems = fastMerge(existingItems ?? {}, pageItems, true);
        const sortedAllItems = sortItems(allItems, resourceID);
        const isMiddleInitialSlice = type === 'initial' && !cursorID && response.hasNewerActions === true && response.hasOlderActions === true;

        // A historical slice has newer actions by definition. It can only invalidate a newest page confirmed this session if it reaches that page.
        // Any other newest page can be stale, such as one loaded from disk or one GetOlderActions rebuilt around a Pusher message, so the slice strips its marker.
        const isHistoricalSlice = type === 'initial' && !!cursorID && response.hasNewerActions === true;
        const newestKnownID = isHistoricalSlice ? getNewestID(existingPages) : undefined;
        const isNewestPageConfirmedThisSession =
            !!newestKnownID &&
            newestKnownID ===
                getQueuedCollectionMember<Record<string, unknown>>(ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE, resourceID, reportLoadingStates?.[loadingStateKey] ?? {}, isRecord)
                    ?.confirmedNewestReportActionID;
        const newestKnownIndex = isNewestPageConfirmedThisSession ? sortedAllItems.findIndex((item) => getItemID(item) === newestKnownID) : -1;
        const incomingNewestID = newPage.at(0);
        const isBeforeKnownNewest = newestKnownIndex >= 0 && newestKnownIndex < sortedAllItems.findIndex((item) => getItemID(item) === incomingNewestID);
        const shouldStripStartMarker = response.hasNewerActions === true && !isBeforeKnownNewest;
        const sanitizedExistingPages = shouldStripStartMarker ? existingPages.map((page) => page.filter((id) => id !== CONST.PAGINATION_START_ID)) : existingPages;

        const mergedPages: Pages =
            isMiddleInitialSlice || isBeforeKnownNewest
                ? mergePagesByIDOverlap(sortedAllItems, [...sanitizedExistingPages, newPage], getItemID)
                : mergeAndSortContinuousPages(sortedAllItems, [...sanitizedExistingPages, newPage], getItemID);

        const paginationUpdates: AnyOnyxUpdate[] = [
            {
                key: pageKey,
                onyxMethod: Onyx.METHOD.SET,
                value: mergedPages,
            },
        ];

        // Store cursor IDs scoped to pagination direction so backfill (getOlderActions)
        // doesn't overwrite the forward cursor used by auto-pagination.
        // Display sorting adds DEW routed rows that belong in pages, but the API only accepts IDs returned by the server.
        const newestFetchedID = newPage.find((id) => id !== CONST.PAGINATION_START_ID && id !== CONST.PAGINATION_END_ID && Object.hasOwn(pageItems, id));
        const oldestFetchedID = newPage.findLast((id) => id !== CONST.PAGINATION_START_ID && id !== CONST.PAGINATION_END_ID);
        const isOlderDirection = type === 'previous';
        const value: ReportPaginationState = {};
        if (newestFetchedID && !isOlderDirection) {
            value.newestFetchedReportActionID = newestFetchedID;
        }
        if (request.liveTailRequestID && newestFetchedID && shouldMarkNoNewerActions && response.jsonCode === CONST.JSON_CODE.SUCCESS) {
            // The update manager discards this receipt together with the page if the response is stale.
            value.liveTailRequestResults = {[request.liveTailRequestID]: {newestActionID: newestFetchedID}};
        }
        if (oldestFetchedID && isOlderDirection) {
            value.oldestFetchedReportActionID = oldestFetchedID;
        }
        if (Object.keys(value).length > 0) {
            paginationUpdates.push({
                key: `${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${resourceID}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value,
            });
        }
        if (shouldMarkNoNewerActions) {
            paginationUpdates.push({
                key: loadingStateKey,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {confirmedNewestReportActionID: getNewestID(mergedPages)},
            });
        }

        return paginationUpdates;
    };

    // A replacement from the previous flush can still be writing. Its subscribers update the collection copies above before it settles.
    const [response] = await Promise.all([requestResponse, paginationConfig.readyPromise]);
    await getApplyingFlushPromise();
    if (!response?.onyxData) {
        return response;
    }

    const paginationUpdates = buildPaginationUpdates(response);
    if (paginationUpdates === null) {
        if (request.liveTailRequestID) {
            // Keep the server items. The caller retries after the replacement commits instead of acknowledging an unverified page.
            (response.onyxData as AnyOnyxUpdate[]).push({
                key: `${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${resourceID}`,
                onyxMethod: Onyx.METHOD.MERGE,
                value: {liveTailRequestResults: {[request.liveTailRequestID]: {shouldRetry: true}}},
            });
            return response;
        }
        // The replacement and these items land in the same flush. Without a page the items would be stored with no way to load the ones around them,
        // so the page is built from what that flush left in Onyx. The marker lands with the items, so a response discarded as stale gets no page.
        const pageRebuildID = rand64();
        (response.onyxData as AnyOnyxUpdate[]).push({key: loadingStateKey, onyxMethod: Onyx.METHOD.MERGE, value: {acceptedPageRebuilds: {[pageRebuildID]: true}}});
        const rebuildPageAfterFlush = async () => {
            // flushQueue already logs a failed flush, and the page is only written for items that are stored.
            await getCurrentFlushPromise().catch(() => {});
            if (!reportLoadingStates?.[loadingStateKey]?.acceptedPageRebuilds?.[pageRebuildID]) {
                return;
            }
            const clearMarker: AnyOnyxUpdate = {key: loadingStateKey, onyxMethod: Onyx.METHOD.MERGE, value: {acceptedPageRebuilds: {[pageRebuildID]: null}}};
            await Onyx.update([...(buildPaginationUpdates(response, true) ?? []), clearMarker]);
        };
        rebuildPageAfterFlush().catch((error: unknown) =>
            Log.hmmm('[Pagination] Failed to write the page after a collection replacement', {error: error instanceof Error ? error.message : String(error)}),
        );
        return response;
    }
    if (!paginationUpdates) {
        return response;
    }

    // Write responses queue all their updates into one flush, where later updates can land long before the items.
    // OpenReport's linked-message check would then see a finished load without the linked action, so writes keep the page in onyxData.
    if (request.data?.apiRequestType === CONST.API_REQUEST_TYPE.WRITE) {
        (response.onyxData as AnyOnyxUpdate[]).push(...paginationUpdates);
        return response;
    }

    // A page written in the same batch as its items can land first, and lists then show only the cached items inside its range
    response.paginationOnyxData = [];
    (response.paginationOnyxData as AnyOnyxUpdate[]).push(...paginationUpdates);
    return response;
}

/**
 * This middleware handles paginated requests marked with isPaginated: true. It works by:
 *
 * 1. Extracting the paginated resources from the response
 * 2. Sorting them
 * 3. Merging the new page of resources with any preexisting pages it overlaps with
 * 4. Updating the saved pages in Onyx for that resource.
 *
 * It does this to keep track of what it's fetched via pagination and what may have showed up from other sources,
 * so it can keep track of and fill any potential gaps in paginated lists.
 */
const Pagination: Middleware = (requestResponse, request) => {
    if (!isPaginatedRequest(request)) {
        return requestResponse;
    }

    const paginationConfig = paginationConfigs.get(request.command);
    if (!paginationConfig) {
        return requestResponse;
    }

    return processResponse(requestResponse, request, paginationConfig);
};

export {Pagination, registerPaginationConfig};
