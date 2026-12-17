import {renderHook, waitFor} from '@testing-library/react-native';

import useAppIntents from '@hooks/useAppIntents';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import AppIntents from '@expensify/react-native-app-intents';

jest.mock('@expensify/react-native-app-intents', () => ({
    __esModule: true,
    default: {
        addInvocationListener: jest.fn(),
        emitPendingInvocations: jest.fn(),
        removePendingInvocation: jest.fn(),
        clearAll: jest.fn(),
    },
}));

const mockedAppIntents = jest.mocked(AppIntents);

function buildInvocation(id: string): AppIntentInvocation {
    return {id, name: 'scanReceipt', params: {}, createdAt: 0};
}

function flushDeliveries() {
    return new Promise<void>((resolve) => {
        setTimeout(resolve, 0);
    });
}

describe('useAppIntents', () => {
    let emitInvocation: (invocation: AppIntentInvocation) => void;
    const removeSubscription = jest.fn();

    beforeEach(() => {
        jest.clearAllMocks();
        emitInvocation = () => {};
        mockedAppIntents.addInvocationListener.mockImplementation((listener) => {
            emitInvocation = listener;
            return {remove: removeSubscription};
        });
        mockedAppIntents.emitPendingInvocations.mockImplementation(() => {});
    });

    it('asks for the queue only after it listens, so an invocation queued in between is not missed', () => {
        // Given native calls that record their order
        const calls: string[] = [];
        mockedAppIntents.addInvocationListener.mockImplementation((listener) => {
            calls.push('subscribe');
            emitInvocation = listener;
            return {remove: removeSubscription};
        });
        mockedAppIntents.emitPendingInvocations.mockImplementation(() => {
            calls.push('emitPending');
        });

        // When the hook mounts
        renderHook(() => useAppIntents(jest.fn()));

        // Then the listener is attached first, because asking first would leave a window where an invocation reaches no one
        expect(calls).toEqual(['subscribe', 'emitPending']);
    });

    it('hands each invocation the queue sends to the handler, oldest first', async () => {
        // Given two invocations Siri queued while NewDot was not running, which native sends once the hook asks
        const queued = [buildInvocation('a'), buildInvocation('b')];
        mockedAppIntents.emitPendingInvocations.mockImplementation(() => {
            for (const invocation of queued) {
                emitInvocation(invocation);
            }
        });
        const handler = jest.fn();

        // When the hook mounts
        renderHook(() => useAppIntents(handler));

        // Then the handler gets them one by one, in the order the user made them
        await waitFor(() => expect(handler).toHaveBeenCalledTimes(2));
        expect(handler).toHaveBeenNthCalledWith(1, queued.at(0));
        expect(handler).toHaveBeenNthCalledWith(2, queued.at(1));
    });

    it('ignores an invocation it already got, because delivery is at least once', async () => {
        // Given an invocation that was delivered when it was queued
        const invocation = buildInvocation('a');
        const handler = jest.fn();
        renderHook(() => useAppIntents(handler));
        emitInvocation(invocation);
        await waitFor(() => expect(handler).toHaveBeenCalledTimes(1));

        // When it comes again, as it does when the queue is sent before the handler removed it
        emitInvocation(invocation);
        await flushDeliveries();

        // Then the handler is not called for it again, so the request does not run twice
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('calls the handler for a new invocation only after the previous call finished', async () => {
        // Given a handler that is still busy with the first invocation
        let finishFirstCall: () => void = () => {};
        const handler = jest.fn().mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishFirstCall = resolve;
                }),
        );
        renderHook(() => useAppIntents(handler));
        emitInvocation(buildInvocation('first'));
        await waitFor(() => expect(handler).toHaveBeenCalledTimes(1));

        // When a new invocation arrives in the meantime
        const newInvocation = buildInvocation('new');
        emitInvocation(newInvocation);
        await flushDeliveries();

        // Then it waits for the first call, so two requests never run at the same time
        expect(handler).toHaveBeenCalledTimes(1);
        finishFirstCall();
        await waitFor(() => expect(handler).toHaveBeenLastCalledWith(newInvocation));
    });

    it('stops listening when it unmounts', async () => {
        // Given a mounted hook
        const handler = jest.fn();
        const {unmount} = renderHook(() => useAppIntents(handler));

        // When the component that owns it goes away, as AuthScreens does on sign-out
        unmount();
        emitInvocation(buildInvocation('late'));
        await flushDeliveries();

        // Then the subscription is removed and nothing reaches the handler of a signed-out session
        expect(removeSubscription).toHaveBeenCalledTimes(1);
        expect(handler).not.toHaveBeenCalled();
    });
});
