import {NativeEventEmitter} from 'react-native';

describe('Jest setup', () => {
    it('provides a removable subscription for native events', () => {
        // Given a mocked emitter for an event from a native module
        const emitter = new NativeEventEmitter();

        // When a library subscribes to the event
        const subscription = emitter.addListener('testEvent', jest.fn());

        // Then it can remove the subscription during cleanup
        expect(() => subscription.remove()).not.toThrow();
    });

    it('provides structuredClone in the jsdom environment', () => {
        // Given a value with a nested collection that JSON serialization cannot preserve
        const original = {values: new Set([1])};

        // When a test makes a copy
        const copy = structuredClone(original);

        // Then the copy preserves the collection without sharing it with the original
        expect(copy).toEqual(original);
        expect(copy.values).not.toBe(original.values);
    });
});
