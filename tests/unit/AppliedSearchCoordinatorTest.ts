import createAppliedSearchCoordinator from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchTransport, SearchDestination} from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchCommit, AppliedSearchQuery} from '@libs/AppliedSearch/types';

jest.mock('@libs/Log', () => ({warn: jest.fn()}));

const expenses: SearchDestination = {accountID: 1, scope: '1:expenses', routeKey: 'expenses-route', navigatorKey: 'search-navigator'};
const reports: SearchDestination = {...expenses, scope: '1:reports', routeKey: 'reports-route'};

function createTransport() {
    const commits = new Map<string, AppliedSearchCommit>();
    const callbacks = new Set<(scope?: string) => void>();
    const transport: AppliedSearchTransport = {
        read: jest.fn(async (scope) => commits.get(scope)),
        write: jest.fn(async (scope: string, query: AppliedSearchQuery) => {
            const commit = {...query, scope, revision: (commits.get(scope)?.revision ?? 0) + 1};
            commits.set(scope, commit);
            return commit;
        }),
        subscribe: (callback) => {
            callbacks.add(callback);
            return () => callbacks.delete(callback);
        },
        clear: async () => {
            for (const [scope, commit] of commits) {
                commits.set(scope, {scope, q: '', revision: commit.revision + 1, isDeleted: true});
            }
        },
    };
    return {
        transport,
        commits,
        notify: (scope?: string) => {
            for (const callback of callbacks) {
                callback(scope);
            }
        },
    };
}

describe('applied Search coordinator', () => {
    it('keeps durable Apply current when a subscriber projects and acknowledges it before Apply returns', async () => {
        // Given synchronous adoption during the accepted-commit notification
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        coordinator.subscribe(() => {
            const projection = coordinator.project();
            if (projection) {
                coordinator.acknowledge(projection);
            }
        });
        // When persistence notifies adoption before the Apply continuation
        const application = await coordinator.apply({q: 'type:expense amount:10'});
        if (!application) {
            throw new Error('Expected a durable Apply result');
        }
        // Then acknowledgement consumed only navigation bookkeeping, not the application result
        expect(coordinator.isApplicationCurrent(application)).toBe(true);
        expect(coordinator.isProjectionCurrent(application)).toBe(false);
        expect(transport.write).toHaveBeenCalledTimes(1);
        // A newer durable application must still supersede it
        await coordinator.apply({q: 'type:expense amount:20'});
        expect(coordinator.isApplicationCurrent(application)).toBe(false);
    });
    it('does not resurrect an older projection while a newer Apply is pending', async () => {
        // Given an older write that settles after a second Apply has already started.
        const {transport} = createTransport();
        const complete: Array<(commit: AppliedSearchCommit) => void> = [];
        jest.mocked(transport.write).mockImplementation(
            () =>
                new Promise((resolve) => {
                    complete.push(resolve);
                }),
        );
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const first = coordinator.apply({q: 'type:expense amount:10'});
        const second = coordinator.apply({q: 'type:expense amount:20'});

        // When the first write commits normally while the second remains pending.
        complete.at(0)?.({scope: expenses.scope, q: 'type:expense amount:10', revision: 1});

        // Then it is retained as applied state, but cannot navigate over the newer intent.
        await expect(first).resolves.toBeUndefined();
        complete.at(1)?.({scope: expenses.scope, q: 'type:expense amount:20', revision: 2});
        const projection = await second;
        expect(projection && coordinator.acknowledge(projection)).toBe(true);
    });

    it('clears another tab through an ordered tombstone and accepts its next Apply', async () => {
        // Given two tabs that have accepted several revisions.
        const {transport, notify} = createTransport();
        const first = createAppliedSearchCoordinator(transport);
        const second = createAppliedSearchCoordinator(transport);
        first.setDestination(expenses);
        second.setDestination(expenses);
        const stop = second.listen();
        for (let index = 0; index < 5; index++) {
            await first.apply({q: `type:expense amount:${index}`});
        }
        await second.refresh(expenses.scope);

        // When one tab clears and then applies another query.
        await first.clear();
        notify();
        await Promise.resolve();
        expect(second.getCommit(expenses.scope)).toBeUndefined();
        await first.apply({q: 'type:expense amount:10'});
        notify(expenses.scope);
        await Promise.resolve();

        // Then reset cannot strand the second tab behind its previous revision watermark.
        expect(second.getCommit(expenses.scope)?.q).toBe('type:expense amount:10');
        expect(second.getCommit(expenses.scope)?.revision).toBe(7);
        stop();
    });

    it('uses committed revisions rather than promise completion order when Applies overlap', async () => {
        // Given two writes whose completion callbacks can be delivered independently.
        const {transport} = createTransport();
        const complete: Array<(commit: AppliedSearchCommit) => void> = [];
        jest.mocked(transport.write).mockImplementation(
            () =>
                new Promise((resolve) => {
                    complete.push(resolve);
                }),
        );
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const first = coordinator.apply({q: 'type:expense amount:10'});
        const second = coordinator.apply({q: 'type:expense amount:20'});

        // When the durable winner settles before an older transaction's callback.
        complete.at(1)?.({scope: expenses.scope, q: 'type:expense amount:20', revision: 2});
        const winner = await second;
        complete.at(0)?.({scope: expenses.scope, q: 'type:expense amount:10', revision: 1});

        // Then the older completion cannot create a projection or replace the winner.
        await expect(first).resolves.toBeUndefined();
        expect(coordinator.getCommit(expenses.scope)?.revision).toBe(2);
        expect(winner && coordinator.isProjectionCurrent(winner)).toBe(true);
    });

    it('keeps a persisted Apply in its captured scope without navigating a newly activated scope', async () => {
        // Given an Apply captured in Expenses before its transaction finishes.
        const {transport} = createTransport();
        let complete: (commit: AppliedSearchCommit) => void = () => {};
        jest.mocked(transport.write).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    complete = resolve;
                }),
        );
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const pending = coordinator.apply({q: 'type:expense amount:10'});

        // When Reports becomes active before the Expenses commit completes.
        coordinator.setDestination(reports);
        complete({scope: expenses.scope, q: 'type:expense amount:10', revision: 1});

        // Then Expenses retains the Apply but its stale navigation callback has no destination.
        await expect(pending).resolves.toBeUndefined();
        expect(coordinator.getCommit(expenses.scope)?.q).toBe('type:expense amount:10');
        expect(coordinator.getCommit(reports.scope)).toBeUndefined();
    });

    it('leaves accepted state unchanged when persistence fails', async () => {
        // Given an accepted query and an unavailable storage transaction.
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        await coordinator.apply({q: 'type:expense amount:10'});
        jest.mocked(transport.write).mockRejectedValueOnce(new Error('Storage unavailable'));

        // When the next Apply cannot be committed.
        await expect(coordinator.apply({q: 'type:expense amount:20'})).rejects.toThrow('Storage unavailable');

        // Then no uncommitted query is presented as accepted or safe to navigate to.
        expect(coordinator.getCommit(expenses.scope)?.q).toBe('type:expense amount:10');
    });

    it('converges two tabs on the durable winner even when notifications arrive in reverse order', async () => {
        // Given two independent coordinators sharing one transaction-ordered store.
        const {transport, notify} = createTransport();
        const first = createAppliedSearchCoordinator(transport);
        const second = createAppliedSearchCoordinator(transport);
        first.setDestination(expenses);
        second.setDestination(expenses);
        const stopFirst = first.listen();
        const stopSecond = second.listen();

        // When both Apply and an older notification follows the newer one.
        await Promise.all([first.apply({q: 'type:expense amount:10'}), second.apply({q: 'type:expense amount:20'})]);
        notify(expenses.scope);
        notify(expenses.scope);
        await Promise.resolve();

        // Then both query consumers see the same complete winning query.
        expect(first.getCommit(expenses.scope)).toEqual(second.getCommit(expenses.scope));
        expect(first.getCommit(expenses.scope)?.q).toBe('type:expense amount:20');
        stopFirst();
        stopSecond();
    });

    it('retains independent heads through interleaved scope updates and a delayed older read', async () => {
        // Given an Expenses read that began before a later Expenses Apply.
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        await coordinator.apply({q: 'type:expense amount:10'});
        const older = coordinator.getCommit(expenses.scope);
        let resolveRead: (value: AppliedSearchCommit | undefined) => void = () => {};
        jest.mocked(transport.read).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveRead = resolve;
                }),
        );
        const read = coordinator.refresh(expenses.scope);

        // When Reports and then Expenses advance before that read finishes.
        coordinator.setDestination(reports);
        await coordinator.apply({q: 'type:expense-report'});
        coordinator.setDestination(expenses);
        await coordinator.apply({q: 'type:expense amount:20'});
        resolveRead(older);
        await read;

        // Then neither scope overwrites the other and the old read cannot roll Expenses back.
        expect(coordinator.getCommit(expenses.scope)?.q).toBe('type:expense amount:20');
        expect(coordinator.getCommit(reports.scope)?.q).toBe('type:expense-report');
    });

    it('does not let an old acknowledgement consume newer identical-query work', async () => {
        // Given two distinct Applies producing the same query.
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const first = await coordinator.apply({q: 'type:expense amount:10'});
        const second = await coordinator.apply({q: 'type:expense amount:10'});
        expect(first).toBeDefined();
        expect(second).toBeDefined();
        if (!first || !second) {
            throw new Error('Expected navigation projections');
        }

        // When the older route completes after newer work was issued.
        expect(coordinator.acknowledge(first)).toBe(false);

        // Then only the newer operation can acknowledge, once.
        expect(coordinator.isProjectionCurrent(second)).toBe(true);
        expect(coordinator.acknowledge(second)).toBe(true);
        expect(coordinator.acknowledge(first)).toBe(false);
        expect(coordinator.acknowledge(second)).toBe(false);
    });

    it('invalidates a delayed projection after leaving and returning to the same route', async () => {
        // Given a projection captured for an earlier Expenses activation.
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const projection = await coordinator.apply({q: 'type:expense amount:10'});
        if (!projection) {
            throw new Error('Expected a navigation projection');
        }

        // When the user visits Reports and returns before a dismissal callback runs.
        coordinator.setDestination(reports);
        coordinator.setDestination(expenses);

        // Then the callback cannot mutate the new activation, despite matching route/query values.
        expect(coordinator.isProjectionCurrent(projection)).toBe(false);
        expect(coordinator.getCommit(expenses.scope)?.q).toBe('type:expense amount:10');
    });

    it('ignores a delayed read from a previous account session', async () => {
        // Given a pending read for the original effective account.
        const {transport} = createTransport();
        let resolveRead: (value: AppliedSearchCommit | undefined) => void = () => {};
        jest.mocked(transport.read).mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    resolveRead = resolve;
                }),
        );
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const read = coordinator.refresh(expenses.scope);

        // When account switching completes before the read.
        coordinator.setDestination({...expenses, accountID: 2, scope: '2:expenses'});
        resolveRead({...expenses, q: 'type:expense amount:10', revision: 10});
        await read;

        // Then old account data cannot enter the new account's accepted state.
        expect(coordinator.getCommit(expenses.scope)).toBeUndefined();
    });

    it('refreshes after a missed notification without publishing the restored query', async () => {
        // Given an accepted query persisted while this tab was suspended.
        const {transport, commits, notify} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        const stop = coordinator.listen();
        commits.set(expenses.scope, {scope: expenses.scope, q: 'type:expense amount:20', revision: 3});

        // When the transport signals a foreground reconciliation rather than an Apply.
        notify();
        await Promise.resolve();

        // Then it adopts the durable head and does not create another commit.
        expect(coordinator.getCommit(expenses.scope)?.revision).toBe(3);
        expect(transport.write).not.toHaveBeenCalled();
        stop();
    });

    it('replaces the entire query bundle and explicitly removes an obsolete raw query', async () => {
        // Given a previous natural-language query bundle.
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);
        await coordinator.apply({q: 'type:expense', rawQuery: 'lunch', searchKey: 'expenses'});

        // When an explicit filter query replaces it.
        await coordinator.apply({q: 'type:expense amount:10', rawQuery: undefined, searchKey: 'expenses'});

        // Then stale raw filters cannot survive a partial merge.
        expect(coordinator.getCommit(expenses.scope)).toEqual({scope: expenses.scope, revision: 2, q: 'type:expense amount:10', rawQuery: undefined, searchKey: 'expenses'});
    });

    it('does not publish when restoring a panel baseline', async () => {
        // Given a route-restored panel query and an empty shared store.
        const {transport} = createTransport();
        const coordinator = createAppliedSearchCoordinator(transport);
        coordinator.setDestination(expenses);

        // When the caller only reconciles applied state, without an explicit Apply.
        await coordinator.refresh(expenses.scope);

        // Then hydration cannot replace a newer search in another tab.
        expect(transport.write).not.toHaveBeenCalled();
        expect(coordinator.getCommit(expenses.scope)).toBeUndefined();
    });
});
