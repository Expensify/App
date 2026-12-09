import {act, renderHook, waitFor} from '@testing-library/react-native';

import {useAppLoadSkeletonVisibility, useIsAppLoadPending, useIsLoadingBarPending, useIsReportLoadPending} from '@hooks/useInFlightRequests';

import {WRITE_COMMANDS} from '@libs/API/types';
import type {WriteCommand} from '@libs/API/types';
import type * as NetworkStateModule from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';
import type {AnyRequest} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// The module under test imports useNetwork, whose import chain (NetworkState -> Log -> Network ->
// SequentialQueue -> PersistedRequests) loads the real request-queue engine. Left alone, the engine picks
// up the fake requests these tests write to the queue keys, processes them, and clears the keys mid-test.
// Forcing the network state to offline keeps the engine inert (SequentialQueue.flush returns early while
// offline), so the fake queue contents stay exactly as written. This also pins `useAppLoadSkeletonVisibility`
// to its offline branch.
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkStateModule>('@libs/NetworkState'),
    getIsOffline: () => true,
}));

const buildRequest = (command: WriteCommand, data: Record<string, unknown> = {}, extra: Partial<AnyRequest> = {}): AnyRequest => ({command, data, ...extra});

const setPersistedRequests = (requests: AnyRequest[]) => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, requests).then(waitForBatchedUpdates);

const setOngoingRequest = (request: AnyRequest | null) => Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, request).then(waitForBatchedUpdates);

const setIsLoadingApp = (isLoadingApp: boolean) => Onyx.set(ONYXKEYS.IS_LOADING_APP, isLoadingApp).then(waitForBatchedUpdates);

const setHasLoadedApp = (hasLoadedApp: boolean) => Onyx.set(ONYXKEYS.HAS_LOADED_APP, hasLoadedApp).then(waitForBatchedUpdates);

describe('useInFlightRequests', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear().then(waitForBatchedUpdates);
        // Module-level state survives `Onyx.clear()`. Mount every hook that owns some once so their effects
        // reset it before each test.
        const {unmount: unmountAppLoad} = renderHook(() => useIsAppLoadPending());
        const {unmount: unmountReportLoad} = renderHook(() => useIsReportLoadPending('1234'));
        await act(() => waitForBatchedUpdates());
        unmountAppLoad();
        unmountReportLoad();
    });

    describe('useIsAppLoadPending', () => {
        it('returns false when the queue is empty', async () => {
            const {result} = renderHook(() => useIsAppLoadPending());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('returns true when a persisted OpenApp request is queued', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP)]);
            const {result} = renderHook(() => useIsAppLoadPending());
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('returns false for a ReconnectApp request (background reconnect is not an app load)', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.RECONNECT_APP)]);
            const {result} = renderHook(() => useIsAppLoadPending());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('returns true when the ongoing request is an app-load request', async () => {
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.OPEN_APP));
            const {result} = renderHook(() => useIsAppLoadPending());
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('returns false for an unrelated command', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1'})]);
            const {result} = renderHook(() => useIsAppLoadPending());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('does not apply the offline filter (only the loadingBar group does)', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: true})]);
            const {result} = renderHook(() => useIsAppLoadPending());
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('updates reactively when the queue changes', async () => {
            const {result} = renderHook(() => useIsAppLoadPending());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);

            await act(() => setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP)]));
            await waitFor(() => expect(result.current).toBe(true));

            await act(() => setPersistedRequests([]));
            await waitFor(() => expect(result.current).toBe(false));
        });

        it('stays pending across the OpenApp flush window even when the app was already loaded (account switch)', async () => {
            // An account switch preserves HAS_LOADED_APP=true and seeds IS_LOADING_APP=true before firing OpenApp.
            // The request's data and its IS_LOADING_APP clear are deferred until the queue drains, but the request
            // itself leaves the queue earlier, so gating on the queue alone (or on HAS_LOADED_APP, already true here)
            // would drop the skeleton mid-flush and render cleared account data.
            await setHasLoadedApp(true);
            await setIsLoadingApp(true);

            // OpenApp observed in the queue.
            await act(() => setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP)]));
            const {result: queuedResult, unmount: unmountQueuedConsumer} = renderHook(() => useIsAppLoadPending());
            await waitFor(() => expect(queuedResult.current).toBe(true));
            unmountQueuedConsumer();

            // Request removed but its deferred updates have not flushed (IS_LOADING_APP still true). A consumer that
            // mounts now, during the flush window, must still report pending even though HAS_LOADED_APP is true.
            await act(() => setPersistedRequests([]));
            const {result: flushingResult} = renderHook(() => useIsAppLoadPending());
            await act(() => waitForBatchedUpdates());
            expect(flushingResult.current).toBe(true);

            // Deferred updates flush and clear the flag: resolved.
            await act(() => setIsLoadingApp(false));
            await waitFor(() => expect(flushingResult.current).toBe(false));
        });

        it('ignores an IS_LOADING_APP flag stranded on disk when no OpenApp ran this session', async () => {
            // A fresh reload after an interrupted load: IS_LOADING_APP is stranded true from a previous session,
            // but this session runs ReconnectApp, not OpenApp, so no OpenApp is ever observed in the queue.
            await setHasLoadedApp(true);
            await setIsLoadingApp(true);
            const {result} = renderHook(() => useIsAppLoadPending());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });
    });

    describe('useAppLoadSkeletonVisibility', () => {
        it('returns true when a persisted OpenApp request was queued while online', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP)]);
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await waitFor(() => expect(result.current).toBe(true));
        });

        // The one behaviour that separates this hook from useIsAppLoadPending, which reports true here.
        it('returns false for a persisted OpenApp request that was initiated offline', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: true})]);
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        // Reaching the ongoing key means the request was being sent, so the offline stamp is stale by then.
        it('returns true for an ongoing OpenApp request even when it was initiated offline', async () => {
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: true}));
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('returns false while offline with nothing queued', async () => {
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('returns false for a ReconnectApp request', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.RECONNECT_APP)]);
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('stays pending across the OpenApp flush window, after the request has left both queue keys', async () => {
            await setIsLoadingApp(true);

            await act(() => setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP)]));
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await waitFor(() => expect(result.current).toBe(true));

            // The request is gone from both keys but its deferred updates have not flushed, so the data it
            // fetched is not on screen yet. Dropping to false here would show an empty page mid-load.
            await act(() => setPersistedRequests([]));
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(true);

            await act(() => setIsLoadingApp(false));
            await waitFor(() => expect(result.current).toBe(false));
        });

        // The latch is per variant for this reason: an offline-initiated request must not leave a mark that
        // makes the flush window read as pending, which is precisely the offline cold start this hook excludes.
        it('does not latch on an offline-initiated request, so the flush window stays false', async () => {
            await setIsLoadingApp(true);

            await act(() => setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: true})]));
            const {result} = renderHook(() => useAppLoadSkeletonVisibility());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);

            await act(() => setPersistedRequests([]));
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });
    });

    describe('useIsReportLoadPending', () => {
        it('returns true only for a matching reportID', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1234'})]);

            const {result: matching} = renderHook(() => useIsReportLoadPending('1234'));
            await waitFor(() => expect(matching.current).toBe(true));

            const {result: nonMatching} = renderHook(() => useIsReportLoadPending('9999'));
            await act(() => waitForBatchedUpdates());
            expect(nonMatching.current).toBe(false);
        });

        it('matches the ongoing OpenReport request when the reportID matches', async () => {
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1234'}));

            const {result: matching} = renderHook(() => useIsReportLoadPending('1234'));
            await waitFor(() => expect(matching.current).toBe(true));

            const {result: nonMatching} = renderHook(() => useIsReportLoadPending('5678'));
            await act(() => waitForBatchedUpdates());
            expect(nonMatching.current).toBe(false);
        });

        it('returns false for an undefined reportID even when an OpenReport is queued', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1234'})]);
            const {result} = renderHook(() => useIsReportLoadPending(undefined));
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('waits for the terminal loading update only after observing a matching OpenReport request', async () => {
            const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1234` as const;
            await Onyx.merge(loadingStateKey, {isLoadingInitialReportActions: true}).then(waitForBatchedUpdates);

            const {result} = renderHook(() => useIsReportLoadPending('1234'));
            await act(() => waitForBatchedUpdates());

            expect(result.current).toBe(false);

            await act(() => setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1234'})]));
            await waitFor(() => expect(result.current).toBe(true));

            await act(() => setPersistedRequests([]));
            await waitFor(() => expect(result.current).toBe(true));

            await act(() => Onyx.merge(loadingStateKey, {isLoadingInitialReportActions: false}).then(waitForBatchedUpdates));
            await waitFor(() => expect(result.current).toBe(false));
        });

        it('shares the observed loading lifecycle with a consumer that mounts after the request leaves the queue', async () => {
            const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1234` as const;
            await Onyx.merge(loadingStateKey, {isLoadingInitialReportActions: true}).then(waitForBatchedUpdates);
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1234'})]);

            const {result: firstConsumer} = renderHook(() => useIsReportLoadPending('1234'));
            await waitFor(() => expect(firstConsumer.current).toBe(true));

            await act(() => setPersistedRequests([]));
            await waitFor(() => expect(firstConsumer.current).toBe(true));

            const {result: lateConsumer} = renderHook(() => useIsReportLoadPending('1234'));
            await act(() => waitForBatchedUpdates());
            expect(lateConsumer.current).toBe(true);

            await act(() => Onyx.merge(loadingStateKey, {isLoadingInitialReportActions: false}).then(waitForBatchedUpdates));
            await waitFor(() => {
                expect(firstConsumer.current).toBe(false);
                expect(lateConsumer.current).toBe(false);
            });
        });

        it('does not carry an armed lifecycle to a new reportID with a stranded loading flag', async () => {
            const firstLoadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}1234` as const;
            const secondLoadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}5678` as const;
            await Promise.all([Onyx.merge(firstLoadingStateKey, {isLoadingInitialReportActions: true}), Onyx.merge(secondLoadingStateKey, {isLoadingInitialReportActions: true})]).then(
                waitForBatchedUpdates,
            );
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT, {reportID: '1234'})]);

            const {result, rerender} = renderHook(({reportID}: {reportID: string}) => useIsReportLoadPending(reportID), {
                initialProps: {reportID: '1234'},
            });
            await waitFor(() => expect(result.current).toBe(true));

            await act(() => setPersistedRequests([]));
            await waitFor(() => expect(result.current).toBe(true));

            rerender({reportID: '5678'});
            expect(result.current).toBe(false);
        });
    });

    describe('useIsLoadingBarPending', () => {
        it('returns true for any relevant persisted command', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_REPORT)]);
            const {result} = renderHook(() => useIsLoadingBarPending());
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('ignores a ReadNewestAction that waits behind a slow write', async () => {
            // Given a payment in flight, with the read receipt for the paid report queued behind it
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.PAY_MONEY_REQUEST));
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION)]);

            // When the loading bar state is read
            const {result} = renderHook(() => useIsLoadingBarPending());
            await act(() => waitForBatchedUpdates());

            // Then the bar stays off, because nothing on screen is loading while the read receipt waits
            expect(result.current).toBe(false);
        });

        it('still counts an OpenReport queued next to a waiting ReadNewestAction', async () => {
            // Given a report that is loading, with a read receipt waiting in the same queue
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION), buildRequest(WRITE_COMMANDS.OPEN_REPORT)]);

            // When the loading bar state is read
            const {result} = renderHook(() => useIsLoadingBarPending());

            // Then the bar shows, because ignoring the waiting read receipt must not hide a real report load
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('ignores a ReadNewestAction that waits while nothing is being sent', async () => {
            // Given a read receipt left in the queue while it is paused, for example during gap recovery or a retry backoff
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION)]);

            // When the loading bar state is read
            const {result} = renderHook(() => useIsLoadingBarPending());
            await act(() => waitForBatchedUpdates());

            // Then the bar stays off until the read receipt is actually sent
            expect(result.current).toBe(false);
        });

        it('counts a ReadNewestAction once it is the ongoing request', async () => {
            // Given the read receipt is the request being sent
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION));

            // When the loading bar state is read
            const {result} = renderHook(() => useIsLoadingBarPending());

            // Then the bar shows, as it did before ReadNewestAction stopped counting while it waits
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('counts a ReadNewestAction being sent while another one waits behind it', async () => {
            // Given two read receipts for different reports, one being sent and one waiting
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION, {reportID: '1'}));
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION, {reportID: '2'})]);

            // When the loading bar state is read
            const {result} = renderHook(() => useIsLoadingBarPending());

            // Then the bar shows, because ignoring the waiting read receipt must not hide the one being sent
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('keeps the bar on when a waiting ReadNewestAction takes over from a finished OpenReport', async () => {
            // Given a report that is loading, with a read receipt waiting behind it
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.OPEN_REPORT));
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION)]);
            const renderedValues: boolean[] = [];
            renderHook(() => {
                const isPending = useIsLoadingBarPending();
                renderedValues.push(isPending);
                return isPending;
            });
            await waitFor(() => expect(renderedValues.at(-1)).toBe(true));
            renderedValues.length = 0;

            // When the queue finishes OpenReport and starts sending the read receipt in the same synchronous block
            await act(async () => {
                Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION)], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null});
                Onyx.multiSet({[ONYXKEYS.PERSISTED_REQUESTS]: [], [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: buildRequest(WRITE_COMMANDS.READ_NEWEST_ACTION)});
                await waitForBatchedUpdates();
            });

            // Then no render sees the bar off, because a gap between the two requests would make the bar flicker
            expect(renderedValues).not.toContain(false);
        });

        it('filters out persisted requests initiated offline', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: true})]);
            const {result} = renderHook(() => useIsLoadingBarPending());
            await act(() => waitForBatchedUpdates());
            expect(result.current).toBe(false);
        });

        it('counts persisted requests not initiated offline', async () => {
            await setPersistedRequests([buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: false})]);
            const {result} = renderHook(() => useIsLoadingBarPending());
            await waitFor(() => expect(result.current).toBe(true));
        });

        it('does NOT filter the ongoing request by initiatedOffline', async () => {
            await setOngoingRequest(buildRequest(WRITE_COMMANDS.OPEN_APP, {}, {initiatedOffline: true}));
            const {result} = renderHook(() => useIsLoadingBarPending());
            await waitFor(() => expect(result.current).toBe(true));
        });
    });
});
