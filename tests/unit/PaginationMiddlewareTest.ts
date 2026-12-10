import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type * as PaginationModuleNamespace from '@libs/Middleware/Pagination';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';
import type {PaginatedRequest} from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

type MockConnectOptions = {
    key: string;
    callback: (value: Record<string, unknown> | undefined) => void;
};

const mockLogHmmm = jest.fn();
const mockConnectWithoutView = jest.fn<void, [MockConnectOptions]>();
const mockGetSortedReportActionsForDisplay = jest.fn((reportActions: Record<string, ReportAction>) => Object.values(reportActions));

jest.mock('@libs/Log', () => ({
    __esModule: true,
    default: {
        hmmm: (...args: unknown[]): void => {
            mockLogHmmm(...args);
        },
    },
}));

jest.mock('@libs/ReportActionsUtils', () => ({
    getSortedReportActionsForDisplay: (reportActions: Record<string, ReportAction>) => mockGetSortedReportActionsForDisplay(reportActions),
}));

jest.mock('@libs/ReportUtils', () => ({
    canUserPerformWriteAction: () => true,
}));

jest.mock('react-native-onyx', () => ({
    __esModule: true,
    default: {
        METHOD: {
            MERGE: 'merge',
            SET: 'set',
        },
        connectWithoutView: (options: MockConnectOptions): void => {
            mockConnectWithoutView(options);
        },
    },
}));

type PaginationModule = typeof PaginationModuleNamespace;
type ReportActionsKey = typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS;

const REPORT_ID = '1';
const REPORT_ACTION: ReportAction = {
    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
    created: '2026-08-21 10:00:00.000',
    reportActionID: '2',
};
const CACHED_REPORT_ACTION: ReportAction = {
    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
    created: '2026-08-21 09:00:00.000',
    reportActionID: '1',
};

function createRequest(): PaginatedRequest<ReportActionsKey> {
    return {
        command: WRITE_COMMANDS.OPEN_REPORT,
        isPaginated: true,
        resourceID: REPORT_ID,
    };
}

function createResponse(): Response<ReportActionsKey> {
    return {
        hasNewerActions: false,
        hasOlderActions: false,
        onyxData: [
            {
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                onyxMethod: 'merge',
                value: {[REPORT_ACTION.reportActionID]: REPORT_ACTION},
            },
        ],
    };
}

function registerReportActionsPagination({registerPaginationConfig}: PaginationModule): Promise<void> {
    return registerPaginationConfig({
        initialCommand: WRITE_COMMANDS.OPEN_REPORT,
        previousCommand: READ_COMMANDS.GET_OLDER_ACTIONS,
        nextCommand: READ_COMMANDS.GET_NEWER_ACTIONS,
        resourceCollectionKey: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
        pageCollectionKey: ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES,
        sortItems: (items) => [REPORT_ACTION, CACHED_REPORT_ACTION].filter((reportAction) => Object.hasOwn(items, reportAction.reportActionID)),
        getItemID: (reportAction) => reportAction.reportActionID,
    });
}

function expectPageMetadata(response: Response<ReportActionsKey> | void) {
    expect(response?.paginationOnyxData).toEqual(
        expect.arrayContaining([
            {
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`,
                onyxMethod: 'set',
                value: [[CONST.PAGINATION_START_ID, REPORT_ACTION.reportActionID, CONST.PAGINATION_END_ID]],
            },
        ]),
    );
}

async function loadPaginationModule(): Promise<PaginationModule> {
    return import('@libs/Middleware/Pagination');
}

describe('Pagination middleware registration readiness', () => {
    beforeEach(() => {
        jest.resetModules();
        mockLogHmmm.mockReset();
        mockConnectWithoutView.mockReset();
        mockConnectWithoutView.mockImplementation(({callback}) => callback({}));
        mockGetSortedReportActionsForDisplay.mockImplementation((reportActions) => Object.values(reportActions));
    });

    it('registers the report actions pagination config only once', async () => {
        const {default: registerReportActionsPaginationConfig} = await import('@libs/registerReportActionsPagination');
        mockConnectWithoutView.mockClear();

        const firstReadyPromise = registerReportActionsPaginationConfig();
        const secondReadyPromise = registerReportActionsPaginationConfig();

        expect(secondReadyPromise).toBe(firstReadyPromise);
        await firstReadyPromise;
        expect(mockConnectWithoutView).toHaveBeenCalledTimes(4);
    });

    it.each([
        [CONST.REPORT.ACTIONS.TYPE.FORWARDED, WRITE_COMMANDS.OPEN_REPORT, true],
        [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, WRITE_COMMANDS.OPEN_REPORT, false],
        [CONST.REPORT.ACTIONS.TYPE.FORWARDED, READ_COMMANDS.GET_NEWER_ACTIONS, false],
        [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, READ_COMMANDS.GET_NEWER_ACTIONS, true],
        [CONST.REPORT.ACTIONS.TYPE.FORWARDED, READ_COMMANDS.GET_OLDER_ACTIONS, true],
        [CONST.REPORT.ACTIONS.TYPE.SUBMITTED, READ_COMMANDS.GET_OLDER_ACTIONS, true],
    ] as const)('keeps the %s routed row in pages but uses server cursors for %s (hasNewerActions: %s)', async (actionName, command, hasNewerActions) => {
        // Given a response whose newest action produces a routed row that the server does not know about
        const forwardedAction: ReportAction = {
            actionName,
            created: '2026-08-21 11:00:00.000',
            reportActionID: '3',
        };
        const routedAction: ReportAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
            created: '2026-08-21 11:00:00.001',
            reportActionID: '3DEW',
        };
        mockGetSortedReportActionsForDisplay.mockImplementation((reportActions) =>
            [routedAction, forwardedAction, REPORT_ACTION].filter((reportAction) => Object.hasOwn(reportActions, reportAction.reportActionID.replace('DEW', ''))),
        );
        const {default: registerReportActionsPaginationConfig} = await import('@libs/registerReportActionsPagination');
        const {Pagination} = await loadPaginationModule();
        await registerReportActionsPaginationConfig();
        const response: Response<ReportActionsKey> = {
            hasNewerActions,
            hasOlderActions: false,
            onyxData: [
                {
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
                    onyxMethod: 'merge',
                    value: {[REPORT_ACTION.reportActionID]: REPORT_ACTION, [forwardedAction.reportActionID]: forwardedAction},
                },
            ],
        };

        // When the pagination middleware processes the response
        const result = await Pagination(Promise.resolve(response), {...createRequest(), command}, false);

        // Then the page keeps the routed row for display, but only server IDs are saved for the requested direction
        expect(result?.paginationOnyxData).toEqual(
            expect.arrayContaining([
                {
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`,
                    onyxMethod: 'set',
                    value: [
                        [
                            ...(!hasNewerActions ? [CONST.PAGINATION_START_ID] : []),
                            routedAction.reportActionID,
                            forwardedAction.reportActionID,
                            REPORT_ACTION.reportActionID,
                            CONST.PAGINATION_END_ID,
                        ],
                    ],
                },
                {
                    key: `${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${REPORT_ID}`,
                    onyxMethod: 'merge',
                    value:
                        command === READ_COMMANDS.GET_OLDER_ACTIONS
                            ? {oldestFetchedReportActionID: REPORT_ACTION.reportActionID}
                            : {newestFetchedReportActionID: forwardedAction.reportActionID},
                },
            ]),
        );
    });

    it('processes responses with a synchronously registered config', async () => {
        const paginationModule = await loadPaginationModule();
        await registerReportActionsPagination(paginationModule);

        const result = await paginationModule.Pagination(Promise.resolve(createResponse()), createRequest(), false);

        expectPageMetadata(result);
    });

    it('keeps the page of a read response apart from its items', async () => {
        // Given a read request for newer actions that has its own finallyData
        const paginationModule = await loadPaginationModule();
        await registerReportActionsPagination(paginationModule);
        const requestUpdate = {key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, onyxMethod: 'merge', value: {}} as const;
        const request: PaginatedRequest<ReportActionsKey> = {
            ...createRequest(),
            command: READ_COMMANDS.GET_NEWER_ACTIONS,
            cursorID: REPORT_ACTION.reportActionID,
            data: {apiRequestType: CONST.API_REQUEST_TYPE.READ},
            finallyData: [requestUpdate],
        };

        // When the pagination middleware processes the response
        const result = await paginationModule.Pagination(Promise.resolve(createResponse()), request, false);

        // Then the page is not written in the same batch as the items, because Onyx can apply it first and lists would show a partial range.
        // It isn't in finallyData either, because finallyData is applied even when an already-applied response skips its onyxData.
        expect(result?.onyxData?.map((update) => update.key)).toEqual([`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]);
        expect(request.finallyData).toEqual([requestUpdate]);
        expectPageMetadata(result);
    });

    it('keeps the page in the response of a write request', async () => {
        // Given an OpenReport write request
        const paginationModule = await loadPaginationModule();
        await registerReportActionsPagination(paginationModule);
        const request: PaginatedRequest<ReportActionsKey> = {...createRequest(), data: {apiRequestType: CONST.API_REQUEST_TYPE.WRITE}};

        // When the pagination middleware processes the response
        const result = await paginationModule.Pagination(Promise.resolve(createResponse()), request, false);

        // Then the page stays in the response's onyxData, because a write flushes all its updates together and a later update
        // can land long before the items, which makes the linked-message check give up on a link that is still loading
        expect(result?.onyxData?.map((update) => update.key)).toEqual([
            `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`,
            `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`,
            `${ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE}${REPORT_ID}`,
            `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`,
        ]);
        expect(result?.paginationOnyxData).toBeUndefined();
        expect(request.finallyData).toBeUndefined();
    });

    describe('newest page of a linked request', () => {
        // Not `as const`: the response type only lists report action keys, so the pages key is compared as a plain string.
        const pagesKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`;
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}` as const;
        const newestPages = {[pagesKey]: [[CONST.PAGINATION_START_ID, REPORT_ACTION.reportActionID]]};
        const linkedRequest: PaginatedRequest<ReportActionsKey> = {...createRequest(), cursorID: CACHED_REPORT_ACTION.reportActionID};
        const createLinkedResponse = (): Response<ReportActionsKey> => ({
            hasNewerActions: true,
            hasOlderActions: true,
            onyxData: [{key: actionsKey, onyxMethod: 'merge', value: {[CACHED_REPORT_ACTION.reportActionID]: CACHED_REPORT_ACTION}}],
        });

        /** Starts the middleware with the given pages on disk and returns the callbacks that deliver later page and loading state writes. */
        async function loadWithPagesOnDisk(pagesOnDisk: Record<string, unknown>) {
            let deliverPages: MockConnectOptions['callback'] | undefined;
            let deliverLoadingStates: MockConnectOptions['callback'] | undefined;
            mockConnectWithoutView.mockImplementation(({key, callback}) => {
                if (key === ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES) {
                    deliverPages = callback;
                    callback(pagesOnDisk);
                    return;
                }
                if (key === ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE) {
                    deliverLoadingStates = callback;
                }
                callback(key === ONYXKEYS.COLLECTION.REPORT_ACTIONS ? {[actionsKey]: {[REPORT_ACTION.reportActionID]: REPORT_ACTION}} : {});
            });
            const paginationModule = await loadPaginationModule();
            await registerReportActionsPagination(paginationModule);
            return {paginationModule, deliverPages, deliverLoadingStates};
        }

        function confirmNewestAction(deliverLoadingStates: MockConnectOptions['callback'] | undefined, reportActionID: string) {
            deliverLoadingStates?.({[`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`]: {confirmedNewestReportActionID: reportActionID}});
        }

        async function getLinkedPages(paginationModule: PaginationModule) {
            const result = await paginationModule.Pagination(Promise.resolve(createLinkedResponse()), linkedRequest, false);
            return result?.paginationOnyxData?.find((update) => update.key === pagesKey)?.value;
        }

        it('drops a marker loaded from disk that no response confirmed this session', async () => {
            // Given a newest page cached by an earlier session, while the server may have newer actions now
            const {paginationModule} = await loadWithPagesOnDisk(newestPages);

            // When a linked request returns an older slice that has newer actions
            const pages = await getLinkedPages(paginationModule);

            // Then the unconfirmed marker is dropped, so forward pagination can still fetch the newer actions
            expect(pages).toEqual([[REPORT_ACTION.reportActionID], [CACHED_REPORT_ACTION.reportActionID]]);
        });

        it('drops a marker loaded from disk when the response that matched it never reached Onyx', async () => {
            // Given a newest page cached by an earlier session, and a newest-page response the update manager discards as stale
            const {paginationModule} = await loadWithPagesOnDisk(newestPages);
            await paginationModule.Pagination(Promise.resolve(createResponse()), createRequest(), false);

            // When a linked request then returns an older slice
            const pages = await getLinkedPages(paginationModule);

            // Then the discarded response confirmed nothing, because only pages that reached Onyx count
            expect(pages).toEqual([[REPORT_ACTION.reportActionID], [CACHED_REPORT_ACTION.reportActionID]]);
        });

        it('records the newest action of a newest page it builds', async () => {
            // Given a chat without pages
            const {paginationModule} = await loadWithPagesOnDisk({});

            // When a response confirms the newest page
            const result = await paginationModule.Pagination(Promise.resolve(createResponse()), createRequest(), false);

            // Then the confirmation travels with the page, so it only lands if the update manager accepts the response
            expect(result?.paginationOnyxData).toContainEqual({
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`,
                onyxMethod: 'merge',
                value: {confirmedNewestReportActionID: REPORT_ACTION.reportActionID},
            });
        });

        it('drops a marker when the newest page no longer starts with the action an accepted response confirmed', async () => {
            // Given an accepted response confirmed an earlier newest action, and GetOlderActions then rebuilt the page around a newer Pusher message
            const {paginationModule, deliverPages, deliverLoadingStates} = await loadWithPagesOnDisk({});
            confirmNewestAction(deliverLoadingStates, 'confirmedEarlier');
            deliverPages?.(newestPages);

            // When a linked request returns an older slice
            const pages = await getLinkedPages(paginationModule);

            // Then the marker is dropped, because no response fetched the messages between the confirmed action and the Pusher message
            expect(pages).toEqual([[REPORT_ACTION.reportActionID], [CACHED_REPORT_ACTION.reportActionID]]);
        });

        it('keeps a marker that an accepted response confirmed this session', async () => {
            // Given a newest page whose first action an accepted response confirmed after startup
            const {paginationModule, deliverPages, deliverLoadingStates} = await loadWithPagesOnDisk({});
            confirmNewestAction(deliverLoadingStates, REPORT_ACTION.reportActionID);
            deliverPages?.(newestPages);

            // When a linked request returns an older slice that does not reach the newest page
            const pages = await getLinkedPages(paginationModule);

            // Then the newest page keeps its marker, because a historical slice says nothing about it
            expect(pages).toEqual([[CONST.PAGINATION_START_ID, REPORT_ACTION.reportActionID], [CACHED_REPORT_ACTION.reportActionID]]);
        });
    });

    it('observes a rejected response while the initial snapshots are pending', async () => {
        let pageSnapshotCallback: MockConnectOptions['callback'] | undefined;
        mockConnectWithoutView.mockImplementation(({key, callback}) => {
            if (key === ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES) {
                pageSnapshotCallback = callback;
                return;
            }

            callback({});
        });
        const paginationModule = await loadPaginationModule();
        registerReportActionsPagination(paginationModule);
        const responseError = new Error('OpenReport failed');

        const resultPromise = paginationModule.Pagination(Promise.reject(responseError), createRequest(), false);

        await expect(resultPromise).rejects.toBe(responseError);
        pageSnapshotCallback?.({});
    });

    it('waits for the initial page snapshot before preserving cached page metadata', async () => {
        let pageSnapshotCallback: MockConnectOptions['callback'] | undefined;
        mockConnectWithoutView.mockImplementation(({key, callback}) => {
            if (key === ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES) {
                pageSnapshotCallback = callback;
                return;
            }

            callback({
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`]: {
                    [CACHED_REPORT_ACTION.reportActionID]: CACHED_REPORT_ACTION,
                },
            });
        });
        const paginationModule = await loadPaginationModule();
        const paginationConfigReady = registerReportActionsPagination(paginationModule);

        const resultPromise = paginationModule.Pagination(Promise.resolve(createResponse()), createRequest(), false);
        const onSettled = jest.fn();
        const trackedResultPromise = resultPromise.then((result) => {
            onSettled();
            return result;
        });
        await Promise.resolve();

        expect(onSettled).not.toHaveBeenCalled();
        expect(pageSnapshotCallback).toBeDefined();

        pageSnapshotCallback?.({
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`]: [[CONST.PAGINATION_START_ID, CACHED_REPORT_ACTION.reportActionID]],
        });
        await paginationConfigReady;

        const result = await trackedResultPromise;
        const pageUpdate = result?.paginationOnyxData?.find((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}`);
        expect(pageUpdate).toEqual(
            expect.objectContaining({
                value: expect.arrayContaining([expect.arrayContaining([CACHED_REPORT_ACTION.reportActionID])]),
            }),
        );
    });

    it('passes a paginated response through when no config is registered', async () => {
        const paginationModule = await loadPaginationModule();
        const response = createResponse();

        const result = await paginationModule.Pagination(Promise.resolve(response), createRequest(), false);

        expect(result).toBe(response);
        expect(response.onyxData).toHaveLength(1);
    });
});
