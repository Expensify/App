import {act, render, screen} from '@testing-library/react-native';

import Text from '@components/Text';

import {connect} from '@libs/actions/Delegate';

import DelegatorConnectGuard from '@navigation/AppNavigator/DelegatorConnectGate';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The guard only mounts the gate when the URL carries a delegatorEmail, so pin one.
jest.mock('@libs/Navigation/currentUrl', () => ({
    __esModule: true,
    default: () => 'https://new.expensify.com/transition?delegatorEmail=delegator%40example.com',
}));

// connect() stays in flight, so the gate keeps suspending and React keeps re-running it, which is when a second call could happen.
jest.mock('@libs/actions/Delegate', () => ({
    connect: jest.fn(() => new Promise<boolean | undefined>(() => {})),
}));

function renderGuard() {
    return render(
        <DelegatorConnectGuard>
            <Text>connected</Text>
        </DelegatorConnectGuard>,
    );
}

describe('DelegatorConnectGuard', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('calls connect() once across re-renders and remounts while the connect is in flight', async () => {
        // Given the guard mounted with a delegatorEmail in the URL. Mounting a tree that suspends synchronously logs
        // React's "suspended inside an act scope" notice, which is expected here and not a failure.
        const suspendWarningSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const firstRender = renderGuard();
        await waitForBatchedUpdatesWithAct();

        // When the gate re-renders on Onyx changes, then unmounts and mounts again, as it does when connect() clears Onyx
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'delegate@example.com'});
        });
        await waitForBatchedUpdatesWithAct();
        firstRender.unmount();
        renderGuard();
        await waitForBatchedUpdatesWithAct();
        suspendWarningSpy.mockRestore();

        // Then connect() ran only once, with the delegator from the URL, and the children stay suspended behind it.
        // A second call would clear Onyx again and start another delegate session.
        expect(connect).toHaveBeenCalledTimes(1);
        expect(jest.mocked(connect).mock.calls.at(0)?.[0].email).toBe('delegator@example.com');
        expect(screen.queryByText('connected')).toBeNull();
    });
});
