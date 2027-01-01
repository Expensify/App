import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

jest.mock('../utils/waitForBatchedUpdates');

const mockedWaitForBatchedUpdates = jest.mocked(waitForBatchedUpdates);
const originalMerge = Onyx.merge;
const originalMultiSet = Onyx.multiSet;

function createMergeMock(getResult: () => Promise<void> = () => Promise.resolve()) {
    let callCount = 0;
    const method: typeof Onyx.merge = () => {
        callCount += 1;
        return getResult();
    };
    return {method, getCallCount: () => callCount};
}

function createMultiSetMock(getResult: () => Promise<void> = () => Promise.resolve()) {
    let callCount = 0;
    const method: typeof Onyx.multiSet = () => {
        callCount += 1;
        return getResult();
    };
    return {method, getCallCount: () => callCount};
}

function createValueMock<TArgs extends unknown[], TResult>(getResult: (...args: TArgs) => Promise<TResult>) {
    let receivedArgs: TArgs | undefined;
    const method = jest.fn();
    method.mockImplementation((...args: TArgs) => {
        receivedArgs = args;
        return getResult(...args);
    });
    return {method, getCallCount: () => method.mock.calls.length, getArgs: () => receivedArgs};
}

describe('wrapOnyxWithWaitForBatchedUpdates', () => {
    beforeEach(() => {
        Onyx.merge = originalMerge;
        Onyx.multiSet = originalMultiSet;
        mockedWaitForBatchedUpdates.mockReset();
        mockedWaitForBatchedUpdates.mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
        Onyx.merge = originalMerge;
        Onyx.multiSet = originalMultiSet;
    });

    it('wraps each Onyx write once and preserves results, arguments, and ordering', async () => {
        // Given Onyx write methods that resolve with distinct values after recording their completion
        const mergeResult = {source: 'merge'};
        const multiSetResult = {source: 'multiSet'};
        const executionOrder: string[] = [];
        const merge = createValueMock<Parameters<typeof Onyx.merge>, typeof mergeResult>(() =>
            Promise.resolve(mergeResult).then((result) => {
                executionOrder.push('merge-resolved');
                return result;
            }),
        );
        const multiSet = createValueMock<Parameters<typeof Onyx.multiSet>, typeof multiSetResult>(() =>
            Promise.resolve(multiSetResult).then((result) => {
                executionOrder.push('multiSet-resolved');
                return result;
            }),
        );
        const mergeChanges = {email: 'test@example.com'};
        const multiSetData = {[ONYXKEYS.SESSION]: {email: 'test@example.com'}};
        Onyx.merge = merge.method;
        Onyx.multiSet = multiSet.method;
        mockedWaitForBatchedUpdates
            .mockImplementationOnce(() => {
                executionOrder.push('wait-after-merge');
                return Promise.resolve();
            })
            .mockImplementationOnce(() => {
                executionOrder.push('wait-after-multiSet');
                return Promise.resolve();
            });

        // When the helper is called repeatedly and both writes are made
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        const wrappedMerge = Onyx.merge;
        const wrappedMultiSet = Onyx.multiSet;
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        const resolvedMerge = await Onyx.merge(ONYXKEYS.SESSION, mergeChanges);
        const resolvedMultiSet = await Onyx.multiSet(multiSetData);

        // Then each method keeps one wrapper, forwards its arguments and result, and waits after it resolves
        expect(Onyx.merge).toBe(wrappedMerge);
        expect(Onyx.multiSet).toBe(wrappedMultiSet);
        expect(merge.getArgs()).toEqual([ONYXKEYS.SESSION, mergeChanges]);
        expect(multiSet.getArgs()).toEqual([multiSetData]);
        expect(resolvedMerge).toBe(mergeResult);
        expect(resolvedMultiSet).toBe(multiSetResult);
        expect(executionOrder).toEqual(['merge-resolved', 'wait-after-merge', 'multiSet-resolved', 'wait-after-multiSet']);
        expect(merge.getCallCount()).toBe(1);
        expect(multiSet.getCallCount()).toBe(1);
        expect(mockedWaitForBatchedUpdates).toHaveBeenCalledTimes(2);
    });

    it('propagates synchronous merge and multiSet throws without waiting', () => {
        // Given Onyx methods that throw synchronously
        const mergeError = new Error('merge failed synchronously');
        const multiSetError = new Error('multiSet failed synchronously');
        const merge: typeof Onyx.merge = () => {
            throw mergeError;
        };
        const multiSet: typeof Onyx.multiSet = () => {
            throw multiSetError;
        };
        Onyx.merge = merge;
        Onyx.multiSet = multiSet;
        wrapOnyxWithWaitForBatchedUpdates(Onyx);

        // When each throwing write is called
        // Then each exact error propagates without waiting
        expect(() => Onyx.merge(ONYXKEYS.SESSION, {email: 'test@example.com'})).toThrow(mergeError);
        expect(() => Onyx.multiSet({[ONYXKEYS.SESSION]: {email: 'test@example.com'}})).toThrow(multiSetError);
        expect(mockedWaitForBatchedUpdates).not.toHaveBeenCalled();
    });

    it('wraps a replacement method without invoking its old wrapper', async () => {
        // Given wrapped methods and replacements assigned after the first wrapping
        const oldMerge = createMergeMock();
        const oldMultiSet = createMultiSetMock();
        Onyx.merge = oldMerge.method;
        Onyx.multiSet = oldMultiSet.method;
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        const oldWrappedMerge = Onyx.merge;
        const oldWrappedMultiSet = Onyx.multiSet;
        const newMerge = createMergeMock();
        const newMultiSet = createMultiSetMock();
        Onyx.merge = newMerge.method;
        Onyx.multiSet = newMultiSet.method;

        // When the helper wraps the replacement methods and they are called
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await Onyx.merge(ONYXKEYS.SESSION, {email: 'test@example.com'});
        await Onyx.multiSet({[ONYXKEYS.SESSION]: {email: 'test@example.com'}});

        // Then only the replacement methods run and each gets one wait
        expect(Onyx.merge).not.toBe(oldWrappedMerge);
        expect(Onyx.multiSet).not.toBe(oldWrappedMultiSet);
        expect(oldMerge.getCallCount()).toBe(0);
        expect(oldMultiSet.getCallCount()).toBe(0);
        expect(newMerge.getCallCount()).toBe(1);
        expect(newMultiSet.getCallCount()).toBe(1);
        expect(mockedWaitForBatchedUpdates).toHaveBeenCalledTimes(2);
    });

    it('keeps an already-wrapped method after spying and restoring it', async () => {
        // Given a method that has already been wrapped
        const merge = createMergeMock();
        Onyx.merge = merge.method;
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        const wrappedMerge = Onyx.merge;
        const mergeSpy = jest.spyOn(Onyx, 'merge');

        // When the spy is restored, the helper is called again, and the wrapped method is called
        mergeSpy.mockRestore();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await Onyx.merge(ONYXKEYS.SESSION, {email: 'test@example.com'});

        // Then the wrapped method remains installed and waits once
        expect(Onyx.merge).toBe(wrappedMerge);
        expect(merge.getCallCount()).toBe(1);
        expect(mockedWaitForBatchedUpdates).toHaveBeenCalledTimes(1);
    });

    it('wraps a restored original method once when spied on before the first wrap', async () => {
        // Given a method that is spied on before the helper is called
        const multiSet = createMultiSetMock();
        Onyx.multiSet = multiSet.method;
        const multiSetSpy = jest.spyOn(Onyx, 'multiSet');

        // When the method is wrapped, restored, wrapped again, and called
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        multiSetSpy.mockRestore();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        const wrappedMultiSet = Onyx.multiSet;
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await Onyx.multiSet({[ONYXKEYS.SESSION]: {email: 'test@example.com'}});

        // Then the restored original is wrapped once and waits once
        expect(Onyx.multiSet).not.toBe(multiSet.method);
        expect(Onyx.multiSet).toBe(wrappedMultiSet);
        expect(multiSet.getCallCount()).toBe(1);
        expect(mockedWaitForBatchedUpdates).toHaveBeenCalledTimes(1);
    });

    it('propagates merge and multiSet rejections without waiting', async () => {
        // Given write methods that reject with known errors
        const mergeError = new Error('merge failed');
        const multiSetError = new Error('multiSet failed');
        Onyx.merge = createMergeMock(() => Promise.reject(mergeError)).method;
        Onyx.multiSet = createMultiSetMock(() => Promise.reject(multiSetError)).method;
        wrapOnyxWithWaitForBatchedUpdates(Onyx);

        // When each rejected write is called and awaited
        const mergeResult = Onyx.merge(ONYXKEYS.SESSION, {email: 'test@example.com'});
        const multiSetResult = Onyx.multiSet({[ONYXKEYS.SESSION]: {email: 'test@example.com'}});

        // Then each exact error propagates without waiting
        await expect(mergeResult).rejects.toBe(mergeError);
        await expect(multiSetResult).rejects.toBe(multiSetError);
        expect(mockedWaitForBatchedUpdates).not.toHaveBeenCalled();
    });
});
