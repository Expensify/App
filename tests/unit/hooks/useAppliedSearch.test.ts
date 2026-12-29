import {act, renderHook} from '@testing-library/react-native';

import useAppliedSearch from '@components/Search/hooks/useAppliedSearch';

import createAppliedSearchCoordinator from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchTransport} from '@libs/AppliedSearch/createAppliedSearchCoordinator';
import type {AppliedSearchCommit} from '@libs/AppliedSearch/types';
import Growl from '@libs/Growl';
import Navigation from '@libs/Navigation/Navigation';

jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn()}}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {setParams: jest.fn()}}));

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: Error) => void;
    const promise = new Promise<T>((resolvePromise, rejectPromise) => {
        resolve = resolvePromise;
        reject = rejectPromise;
    });
    return {promise, resolve, reject};
}

function setup() {
    const pending = [deferred<AppliedSearchCommit>(), deferred<AppliedSearchCommit>()];
    let index = 0;
    const transport: AppliedSearchTransport = {
        read: async () => undefined,
        write: () => pending[index++].promise,
        subscribe: () => () => {},
        clear: async () => {},
    };
    const coordinator = createAppliedSearchCoordinator(transport);
    const route = {q: 'type:expense', searchKey: 'expenses', routeKey: 'search', navigatorKey: 'navigator'};
    const rendered = renderHook(({accountID, searchRoute}) => useAppliedSearch(accountID, searchRoute, coordinator), {initialProps: {accountID: 1, searchRoute: route}});
    return {...rendered, pending, route, coordinator};
}

describe('applied Search persistence completion', () => {
    beforeEach(() => jest.clearAllMocks());

    it('returns applied when its accepted commit was already projected and acknowledged before Apply resumes', async () => {
        // Given a subscriber that consumes projection bookkeeping synchronously during acceptance
        const {result, pending, coordinator} = setup();
        coordinator.subscribe(() => {
            const projection = coordinator.project();
            if (projection) {
                coordinator.acknowledge(projection);
            }
        });
        let completion!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            completion = result.current.applySearchQuery({q: 'type:expense merchant:Accepted'});
        });
        // When storage completes and adoption runs before the awaiting caller resumes
        await act(async () => {
            pending[0].resolve({scope: '1:["","view:expenses"]', q: 'type:expense merchant:Accepted', revision: 1});
            await completion;
        });
        // Then popup callers receive successful/current completion instead of retaining a successfully applied draft
        await expect(completion).resolves.toMatchObject({status: 'applied'});
        expect((await completion).isCurrent()).toBe(true);
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it('allows overlapping type transitions without changing the visible destination while writes are pending', async () => {
        // Given two submissions from Expenses into the Reports scope
        const {result, pending} = setup();
        let first!: ReturnType<typeof result.current.applySearchQuery>;
        let second!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            first = result.current.applySearchQuery({q: 'type:expense-report merchant:Old', searchKey: 'reports'});
            second = result.current.applySearchQuery({q: 'type:expense-report merchant:New', searchKey: 'reports'});
        });
        // When the newer transaction wins before the older completion arrives
        await act(async () => {
            pending[1].resolve({scope: '1:["","view:reports"]', q: 'type:expense-report merchant:New', revision: 2});
            await second;
        });
        await act(async () => {
            pending[0].resolve({scope: '1:["","view:reports"]', q: 'type:expense-report merchant:Old', revision: 1});
            await first;
        });
        // Then both writes were allowed but only the current one can project
        await expect(first).resolves.toMatchObject({status: 'superseded'});
        await expect(second).resolves.toMatchObject({status: 'applied'});
        expect(Navigation.setParams).toHaveBeenCalledTimes(1);
    });

    it('allows retry after an edit supersedes a failed type transition', async () => {
        // Given a type-changing Apply whose draft is edited before storage fails
        const {result, pending} = setup();
        let editorCurrent = true;
        let first!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            first = result.current.applySearchQuery({q: 'type:expense-report', searchKey: 'reports'}, () => editorCurrent);
        });
        editorCurrent = false;
        await act(async () => {
            pending[0].reject(new Error('Unavailable'));
            await first;
        });
        // When the edited draft is explicitly retried
        let retry!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            retry = result.current.applySearchQuery({q: 'type:expense-report merchant:Retry', searchKey: 'reports'});
        });
        await act(async () => {
            pending[1].resolve({scope: '1:["","view:reports"]', q: 'type:expense-report merchant:Retry', revision: 1});
            await retry;
        });
        // Then the original visible destination is still usable and only the retry projects
        await expect(retry).resolves.toMatchObject({status: 'applied'});
        expect(Navigation.setParams).toHaveBeenCalledTimes(1);
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it('persists a type-changing scope transition before projecting its new search key', async () => {
        // Given an Expenses view and an explicit transition to Reports
        const {result, pending, route} = setup();
        let completion!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            completion = result.current.applySearchQuery({q: 'type:expense-report', searchKey: 'reports'});
        });
        expect(Navigation.setParams).not.toHaveBeenCalled();
        // When the destination scope transaction completes
        await act(async () => {
            pending[0].resolve({scope: '1:["","view:reports"]', q: 'type:expense-report', searchKey: 'reports', revision: 1});
            await completion;
        });
        // Then both the query and logical key are projected only after persistence
        await expect(completion).resolves.toMatchObject({status: 'applied'});
        expect(Navigation.setParams).toHaveBeenCalledWith(expect.objectContaining({q: 'type:expense-report', searchKey: 'reports'}), route.routeKey, route.navigatorKey);
    });

    it('awaits persistence and reports failure using the existing error without changing the applied query', async () => {
        // Given storage has not yet completed an explicit Apply
        const {result, pending} = setup();
        let completion!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            completion = result.current.applySearchQuery({q: 'type:expense merchant:New'});
        });
        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(Growl.error).not.toHaveBeenCalled();
        // When persistence rejects
        await act(async () => {
            pending[0].reject(new Error('Quota exceeded'));
            await completion;
        });
        // Then callers can retain their drafts, and no unpersisted query is projected
        await expect(completion).resolves.toMatchObject({status: 'failed'});
        expect(result.current.query.q).toBe('type:expense');
        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(Growl.error).toHaveBeenCalledWith(expect.objectContaining({bodyText: 'common.genericErrorMessage'}));
    });

    it.each(['resolve', 'reject'] as const)('ignores an obsolete %s after a newer submission', async (settlement) => {
        // Given two overlapping submissions in the same view
        const {result, pending} = setup();
        const scope = result.current.scope;
        let first!: ReturnType<typeof result.current.applySearchQuery>;
        let second: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            first = result.current.applySearchQuery({q: 'type:expense merchant:Old'});
            second = result.current.applySearchQuery({q: 'type:expense merchant:New'});
        });
        // When the newer one finishes first and the older one settles later
        await act(async () => {
            pending[1].resolve({scope, q: 'type:expense merchant:New', revision: 2});
            await second;
        });
        jest.mocked(Navigation.setParams).mockClear();
        await act(async () => {
            if (settlement === 'resolve') {
                pending[0].resolve({scope, q: 'type:expense merchant:Old', revision: 1});
            } else {
                pending[0].reject(new Error('Old failure'));
            }
            await first;
        });
        // Then the stale operation cannot navigate or show an error over the newer work
        await expect(first).resolves.toMatchObject({status: 'superseded'});
        expect(result.current.query.q).toContain('merchant:New');
        expect(Navigation.setParams).not.toHaveBeenCalled();
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it.each(['edit', 'view', 'account', 'unmount'] as const)('suppresses failure after an intervening %s', async (intervening) => {
        // Given an in-flight operation with a captured editor generation
        const {result, pending, rerender, route, unmount} = setup();
        let editorIsCurrent = true;
        let completion!: ReturnType<typeof result.current.applySearchQuery>;
        act(() => {
            completion = result.current.applySearchQuery({q: 'type:expense merchant:Old'}, () => editorIsCurrent);
        });
        // When an edit or view lifecycle transition supersedes it
        if (intervening === 'edit') {
            editorIsCurrent = false;
        }
        if (intervening === 'view') {
            rerender({accountID: 1, searchRoute: {...route, routeKey: 'another-search'}});
        }
        if (intervening === 'account') {
            rerender({accountID: 2, searchRoute: route});
        }
        if (intervening === 'unmount') {
            unmount();
        }
        await act(async () => {
            pending[0].reject(new Error('Obsolete failure'));
            await completion;
        });
        // Then no stale failure feedback or navigation escapes
        await expect(completion).resolves.toMatchObject({status: 'superseded'});
        expect(Growl.error).not.toHaveBeenCalled();
        expect(Navigation.setParams).not.toHaveBeenCalled();
    });
});
