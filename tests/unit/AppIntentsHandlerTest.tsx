import {render, waitFor} from '@testing-library/react-native';

import type {AppIntentHandler} from '@hooks/useAppIntents';
import type {AppIntentResult} from '@hooks/useRunAppIntent';
import {APP_INTENT_OUTCOMES} from '@hooks/useRunAppIntent';

import AppIntentsHandler from '@libs/Navigation/AppNavigator/AppIntentsHandler/index.ios';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import AppIntents from '@expensify/react-native-app-intents';
import React from 'react';

let deliverInvocation: AppIntentHandler = () => {};
const mockRunAppIntent = jest.fn<Promise<AppIntentResult>, [AppIntentInvocation]>(() => Promise.resolve({outcome: APP_INTENT_OUTCOMES.OPENED}));

jest.mock('@hooks/useAppIntents', () => (handler: AppIntentHandler) => {
    deliverInvocation = handler;
});
jest.mock('@hooks/useRunAppIntent', () => ({
    __esModule: true,
    ...jest.requireActual<Record<string, unknown>>('@hooks/useRunAppIntent'),
    default: () => mockRunAppIntent,
}));
jest.mock('@libs/Navigation/Navigation', () => ({waitForProtectedRoutes: jest.fn(() => Promise.resolve())}));
jest.mock('@expensify/react-native-app-intents', () => ({
    __esModule: true,
    default: {removePendingInvocation: jest.fn(() => Promise.resolve())},
}));

const invocation: AppIntentInvocation = {id: 'a', name: 'scanReceipt', params: {}, createdAt: 0};

describe('AppIntentsHandler', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        render(<AppIntentsHandler />);
    });

    it('takes a request out of the queue before it runs it', async () => {
        // Given the order in which the queue and the request are touched
        const calls: string[] = [];
        jest.mocked(AppIntents.removePendingInvocation).mockImplementationOnce(() => {
            calls.push('remove');
            return Promise.resolve();
        });
        mockRunAppIntent.mockImplementationOnce(() => {
            calls.push('run');
            return Promise.resolve({outcome: APP_INTENT_OUTCOMES.OPENED});
        });

        // When a request arrives
        await deliverInvocation(invocation);

        // Then it leaves the queue first, so a crash while it runs cannot run it again on the next launch
        expect(calls).toEqual(['remove', 'run']);
    });

    it('still runs a request the queue could not drop', async () => {
        // Given a queue that cannot be written
        jest.mocked(AppIntents.removePendingInvocation).mockRejectedValueOnce(new Error('disk full'));

        // When a request arrives
        await deliverInvocation(invocation);

        // Then the user still gets what they asked Siri for
        await waitFor(() => expect(mockRunAppIntent).toHaveBeenCalledWith(invocation));
    });
});
