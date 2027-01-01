import type detectSkippedOnyxSaves from '@libs/detectSkippedOnyxSaves';

import ONYXKEYS from '@src/ONYXKEYS';

type TestCache = {
    get: (key: string) => {name: string};
    set: (key: string, value: unknown) => void;
    merge: (data: Record<string, unknown>) => void;
    hydrate: (data: Record<string, unknown>) => void;
    hasValueChanged: (key: string, value: unknown) => boolean;
};

const KEY = `${ONYXKEYS.COLLECTION.POLICY}1`;

describe('detectSkippedOnyxSaves', () => {
    const onSkippedSave = jest.fn();
    let cache: TestCache;
    let install: typeof detectSkippedOnyxSaves;

    beforeEach(() => {
        onSkippedSave.mockClear();
        // A separate cache, because the global check in jest/failOnSkippedOnyxSave.ts would fail these tests on purpose
        jest.isolateModules(() => {
            cache = jest.requireActual<{default: TestCache}>('react-native-onyx/dist/OnyxCache').default;
            install = jest.requireActual<{default: typeof detectSkippedOnyxSaves}>('@libs/detectSkippedOnyxSaves').default;
            install(onSkippedSave);
        });
    });

    it.each(['set', 'merge', 'hydrate'] as const)('should report a value added with %s that is edited in place before it is saved', (method) => {
        // Given a value in the cache
        const policy = {id: '1', name: 'Old'};
        if (method === 'set') {
            cache.set(KEY, policy);
        } else {
            cache[method]({[KEY]: policy});
        }

        // When the cached object itself is edited and saved
        const cachedPolicy = cache.get(KEY);
        cachedPolicy.name = 'New';
        const hasChanged = cache.hasValueChanged(KEY, {...cachedPolicy});

        // Then Onyx sees no change, and the skipped save is reported once
        expect(hasChanged).toBe(false);
        expect(onSkippedSave).toHaveBeenCalledTimes(1);
        expect(onSkippedSave).toHaveBeenCalledWith(KEY);
        cache.hasValueChanged(KEY, cachedPolicy);
        expect(onSkippedSave).toHaveBeenCalledTimes(1);
    });

    it('should not report an edited copy or a value that did not change', () => {
        // Given a value in the cache
        cache.set(KEY, {id: '1', name: 'Old'});

        // When an edited copy and an equal value are saved
        const hasCopyChanged = cache.hasValueChanged(KEY, {id: '1', name: 'New'});
        const hasEqualValueChanged = cache.hasValueChanged(KEY, {id: '1', name: 'Old'});

        // Then nothing is reported
        expect(hasCopyChanged).toBe(true);
        expect(hasEqualValueChanged).toBe(false);
        expect(onSkippedSave).not.toHaveBeenCalled();
    });

    it('should report a skipped save once when it is installed twice', () => {
        // Given a second install
        install(onSkippedSave);
        const policy = {id: '1', name: 'Old'};
        cache.set(KEY, policy);

        // When a cached value is edited in place and saved
        policy.name = 'New';
        cache.hasValueChanged(KEY, policy);

        // Then it is reported once
        expect(onSkippedSave).toHaveBeenCalledTimes(1);
    });

    it('should not break a write whose value cannot be serialized', () => {
        // Given a value that refers to itself
        const policy: Record<string, unknown> = {id: '1'};
        policy.self = policy;

        // When it is saved
        // Then the write goes through
        expect(() => cache.set(KEY, policy)).not.toThrow();
        expect(cache.get(KEY)).toBe(policy);
    });

    it('should not report the session creationDate, which is edited in place on purpose', () => {
        // Given a session in the cache
        const session = {accountID: 1, creationDate: 1};
        cache.set(ONYXKEYS.SESSION, session);

        // When only its creationDate is edited in place
        session.creationDate = 2;
        cache.hasValueChanged(ONYXKEYS.SESSION, session);

        // Then nothing is reported
        expect(onSkippedSave).not.toHaveBeenCalled();
    });
});
