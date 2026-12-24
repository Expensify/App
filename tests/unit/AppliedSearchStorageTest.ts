import type {AppliedSearchCommit} from '@libs/AppliedSearch/types';

jest.mock('@libs/Log', () => ({warn: jest.fn()}));

function createDatabase() {
    const request: {result?: AppliedSearchCommit; onsuccess?: () => void} = {};
    const cursorRequest: {result?: {value: AppliedSearchCommit; update: jest.Mock; continue: jest.Mock}; onsuccess?: () => void} = {};
    const store = {get: jest.fn(() => request), put: jest.fn(), openCursor: jest.fn(() => cursorRequest)};
    const transaction: {objectStore: jest.Mock; oncomplete?: () => void; onabort?: () => void; error?: DOMException} = {objectStore: jest.fn(() => store)};
    const db = {transaction: jest.fn(() => transaction), close: jest.fn(), createObjectStore: jest.fn()};
    const openRequest: {result: typeof db; onsuccess?: () => void; onerror?: () => void; onupgradeneeded?: () => void; error?: DOMException} = {result: db};
    const indexedDBMock = {open: jest.fn(() => openRequest)};
    return {request, cursorRequest, store, transaction, db, openRequest, indexedDBMock};
}

describe('applied Search web storage transaction boundaries', () => {
    const originalIndexedDB = global.indexedDB;
    const originalBroadcastChannel = global.BroadcastChannel;

    afterEach(() => {
        global.indexedDB = originalIndexedDB;
        global.BroadcastChannel = originalBroadcastChannel;
        jest.resetModules();
    });

    it('clears query contents without resetting the cross-tab revision sequence', async () => {
        // Given persisted query text that another tab has already observed at revision 4.
        const {cursorRequest, transaction, openRequest, indexedDBMock} = createDatabase();
        Object.defineProperty(global, 'indexedDB', {value: indexedDBMock, configurable: true, writable: true});
        const postMessage = jest.fn();
        Object.defineProperty(global, 'BroadcastChannel', {value: jest.fn(() => ({postMessage, close: jest.fn()})), configurable: true, writable: true});
        const {default: storage} = await import('@libs/AppliedSearch/AppliedSearchStorage.web');
        const update = jest.fn();
        const advance = jest.fn();
        cursorRequest.result = {value: {scope: '1:expenses', q: 'type:expense merchant:Coffee', rawQuery: 'coffee', revision: 4}, update, continue: advance};

        // When clearing atomically replaces that row with a tombstone.
        const pending = storage.clear();
        openRequest.onsuccess?.();
        await Promise.resolve();
        cursorRequest.onsuccess?.();

        // Then query data is erased but the ordered reset remains visible to other tabs.
        expect(update).toHaveBeenCalledWith({scope: '1:expenses', q: '', revision: 5, isDeleted: true});
        expect(advance).toHaveBeenCalledTimes(1);
        expect(postMessage).not.toHaveBeenCalled();
        transaction.oncomplete?.();
        await pending;
        expect(postMessage).toHaveBeenCalledWith(null);
    });

    it('reads and replaces the winner in one readwrite transaction and announces only after commit', async () => {
        // Given an existing revision in the durable store.
        const {request, store, transaction, db, openRequest, indexedDBMock} = createDatabase();
        Object.defineProperty(global, 'indexedDB', {value: indexedDBMock, configurable: true, writable: true});
        const postMessage = jest.fn();
        const close = jest.fn();
        Object.defineProperty(global, 'BroadcastChannel', {value: jest.fn(() => ({postMessage, close})), configurable: true, writable: true});
        const {default: storage} = await import('@libs/AppliedSearch/AppliedSearchStorage.web');
        request.result = {scope: '1:expenses', q: 'type:expense amount:10', revision: 4, rawQuery: 'old query'};

        // When the read succeeds, but the transaction has not committed yet.
        const pending = storage.write('1:expenses', {q: 'type:expense amount:20'});
        openRequest.onsuccess?.();
        await Promise.resolve();
        request.onsuccess?.();

        // Then allocation and replacement use the same store and no uncommitted value is announced.
        expect(db.transaction).toHaveBeenCalledTimes(1);
        expect(db.transaction).toHaveBeenCalledWith('queries', 'readwrite');
        expect(store.get).toHaveBeenCalledWith('1:expenses');
        expect(store.put).toHaveBeenCalledWith({scope: '1:expenses', q: 'type:expense amount:20', revision: 5});
        expect(postMessage).not.toHaveBeenCalled();
        transaction.oncomplete?.();
        await expect(pending).resolves.toEqual({scope: '1:expenses', q: 'type:expense amount:20', revision: 5});
        expect(postMessage).toHaveBeenCalledWith('1:expenses');
        expect(close).toHaveBeenCalledTimes(1);
    });

    it('does not announce a write when its transaction aborts', async () => {
        // Given a transaction that fails after its put was requested.
        const {request, transaction, openRequest, indexedDBMock} = createDatabase();
        Object.defineProperty(global, 'indexedDB', {value: indexedDBMock, configurable: true, writable: true});
        const postMessage = jest.fn();
        Object.defineProperty(global, 'BroadcastChannel', {value: jest.fn(() => ({postMessage, close: jest.fn()})), configurable: true, writable: true});
        const {default: storage} = await import('@libs/AppliedSearch/AppliedSearchStorage.web');

        // When storage aborts instead of completing.
        const pending = storage.write('1:expenses', {q: 'type:expense'});
        const rejected = expect(pending).rejects.toThrow('Storage unavailable');
        openRequest.onsuccess?.();
        await Promise.resolve();
        request.onsuccess?.();
        transaction.error = new DOMException('Storage unavailable');
        transaction.onabort?.();

        // Then callers can handle failure without another tab adopting an uncommitted query.
        await rejected;
        expect(postMessage).not.toHaveBeenCalled();
    });

    it('rereads the store on invalidation rather than accepting a message as query data', async () => {
        // Given a subscriber and an arbitrary cross-tab message.
        const channel: {onmessage?: (event: MessageEvent<unknown>) => void; close: jest.Mock} = {close: jest.fn()};
        Object.defineProperty(global, 'BroadcastChannel', {value: jest.fn(() => channel), configurable: true, writable: true});
        const {default: storage} = await import('@libs/AppliedSearch/AppliedSearchStorage.web');
        const notify = jest.fn();
        const unsubscribe = storage.subscribe(notify);

        // When a malformed message and then a valid scope arrive.
        channel.onmessage?.(new MessageEvent('message', {data: {q: 'type:expense amount:99'}}));
        channel.onmessage?.(new MessageEvent('message', {data: '1:expenses'}));

        // Then only a scope invalidation reaches the coordinator, and disposal closes the channel.
        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledWith('1:expenses');
        unsubscribe();
        expect(channel.close).toHaveBeenCalledTimes(1);
    });

    it('reconciles on resume and removes every event listener on disposal', async () => {
        // Given a mounted transport subscription.
        Object.defineProperty(global, 'BroadcastChannel', {value: undefined, configurable: true, writable: true});
        const {default: storage} = await import('@libs/AppliedSearch/AppliedSearchStorage.web');
        const notify = jest.fn();
        const unsubscribe = storage.subscribe(notify);

        // When a foreground event or fallback storage invalidation arrives.
        window.dispatchEvent(new Event('focus'));
        window.dispatchEvent(new StorageEvent('storage', {key: 'ExpensifyAppliedSearchChanged', newValue: '1:expenses'}));

        // Then both trigger reconciliation, but nothing triggers after disposal.
        expect(notify.mock.calls).toEqual([[], ['1:expenses']]);
        unsubscribe();
        window.dispatchEvent(new Event('focus'));
        window.dispatchEvent(new Event('pageshow'));
        expect(notify).toHaveBeenCalledTimes(2);
    });
});
