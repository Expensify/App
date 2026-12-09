import {renderHook, waitFor} from '@testing-library/react-native';

import useAppIntents from '@libs/Navigation/AppNavigator/AppIntentsHandler/useAppIntents';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import AppIntents from '@expensify/react-native-app-intents';

jest.mock('@expensify/react-native-app-intents', () => ({
    __esModule: true,
    default: {
        addInvocationListener: jest.fn(),
        getPendingInvocations: jest.fn(),
        removePendingInvocation: jest.fn(),
        setEntityCatalog: jest.fn(),
        clearAll: jest.fn(),
    },
}));

const mockedAppIntents = jest.mocked(AppIntents);

function buildInvocation(id: string): AppIntentInvocation {
    return {id, name: 'scanReceipt', params: {}, createdAt: 0};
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
        mockedAppIntents.getPendingInvocations.mockResolvedValue([]);
    });

    it('subscribes before it reads the queue, so an invocation queued in between is not missed', async () => {
        // Given a queue that is read only after the hook has started listening
        const calls: string[] = [];
        mockedAppIntents.addInvocationListener.mockImplementation((listener) => {
            calls.push('subscribe');
            emitInvocation = listener;
            return {remove: removeSubscription};
        });
        mockedAppIntents.getPendingInvocations.mockImplementation(() => {
            calls.push('read');
            return Promise.resolve([]);
        });

        // When the hook mounts
        renderHook(() => useAppIntents(jest.fn()));

        // Then the listener is attached first, because reading first would leave a window where an invocation is in neither
        await waitFor(() => expect(calls).toEqual(['subscribe', 'read']));
    });

    it('hands the invocations queued before JavaScript started to the handler once', async () => {
        // Given two invocations Siri queued while NewDot was not running
        const queued = [buildInvocation('a'), buildInvocation('b')];
        mockedAppIntents.getPendingInvocations.mockResolvedValue(queued);
        const handler = jest.fn();

        // When the hook mounts
        renderHook(() => useAppIntents(handler));

        // Then the handler gets the whole queue with no new invocation, since nothing arrived live
        await waitFor(() => expect(handler).toHaveBeenCalledWith(queued, null));
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('ignores a live invocation it already got from the queue, because delivery is at least once', async () => {
        // Given an invocation that is both in the queue and sent again as an event
        const invocation = buildInvocation('a');
        mockedAppIntents.getPendingInvocations.mockResolvedValue([invocation]);
        const handler = jest.fn();
        renderHook(() => useAppIntents(handler));
        await waitFor(() => expect(handler).toHaveBeenCalledTimes(1));

        // When the same invocation arrives as an event
        emitInvocation(invocation);

        // Then the handler is not called for it again, so the request does not run twice
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('calls the handler for a new invocation only after the previous call finished', async () => {
        // Given a handler that is still busy with the queued invocations
        let finishFirstCall: () => void = () => {};
        const handler = jest.fn().mockImplementationOnce(
            () =>
                new Promise<void>((resolve) => {
                    finishFirstCall = resolve;
                }),
        );
        renderHook(() => useAppIntents(handler));
        await waitFor(() => expect(handler).toHaveBeenCalledTimes(1));

        // When a new invocation arrives in the meantime
        const newInvocation = buildInvocation('new');
        mockedAppIntents.getPendingInvocations.mockResolvedValue([newInvocation]);
        emitInvocation(newInvocation);
        await new Promise<void>((resolve) => {
            setTimeout(resolve, 0);
        });

        // Then it waits for the first call, so two requests never run at the same time
        expect(handler).toHaveBeenCalledTimes(1);
        finishFirstCall();
        await waitFor(() => expect(handler).toHaveBeenLastCalledWith([newInvocation], newInvocation));
    });

    it('stops listening when it unmounts', async () => {
        // Given a mounted hook
        const {unmount} = renderHook(() => useAppIntents(jest.fn()));
        await waitFor(() => expect(mockedAppIntents.getPendingInvocations).toHaveBeenCalled());

        // When the component that owns it goes away, as AuthScreens does on sign-out
        unmount();

        // Then the subscription is removed, so a later invocation does not reach a handler of a signed-out session
        expect(removeSubscription).toHaveBeenCalledTimes(1);
    });
});
