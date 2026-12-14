import {act, renderHook} from '@testing-library/react-native';

import useDismissModalsOnSessionChange from '@components/Modal/Global/useDismissModalsOnSessionChange';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

describe('useDismissModalsOnSessionChange', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'original-token'});
    });

    it('does not dismiss while the initial session hydrates', async () => {
        // Given a hook mounted before the initial session is available.
        await Onyx.set(ONYXKEYS.SESSION, null);
        const dismissModals = jest.fn();
        renderHook(() => useDismissModalsOnSessionChange(dismissModals));
        await act(waitForBatchedUpdates);
        expect(dismissModals).not.toHaveBeenCalled();

        // When Onyx delivers the first authenticated session rather than replacing an account.
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 1, authToken: 'initial-token'});
            await waitForBatchedUpdates();
        });

        // Then initial loading does not act as logout or an account switch.
        expect(dismissModals).not.toHaveBeenCalled();
    });

    it.each([
        ['session removal', null],
        ['authentication loss with the same account ID', {accountID: 1}],
    ])('dismisses on %s', async (_description, session) => {
        // Given an authenticated session observed by the hook.
        const dismissModals = jest.fn();
        renderHook(() => useDismissModalsOnSessionChange(dismissModals));
        await act(waitForBatchedUpdates);
        expect(dismissModals).not.toHaveBeenCalled();

        // When authentication is lost, with or without clearing the account ID.
        await act(async () => {
            await Onyx.set(ONYXKEYS.SESSION, session);
            await waitForBatchedUpdates();
        });

        // Then the transition requests modal dismissal exactly once.
        expect(dismissModals).toHaveBeenCalledTimes(1);
    });

    it('dismisses when entering and leaving a delegated account without losing authentication', async () => {
        // Given an authenticated session and a hook that stays mounted during account changes.
        const dismissModals = jest.fn();
        renderHook(() => useDismissModalsOnSessionChange(dismissModals));
        await act(waitForBatchedUpdates);
        expect(dismissModals).not.toHaveBeenCalled();

        // When Copilot entry and return each update the effective account ID.
        for (const accountID of [2, 1]) {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {accountID});
                await waitForBatchedUpdates();
            });
        }

        // Then each account change dismisses its outgoing dialogs.
        expect(dismissModals).toHaveBeenCalledTimes(2);
    });

    it('does not dismiss on same-account token refresh or unrelated session updates', async () => {
        // Given an authenticated account with no identity transition.
        const dismissModals = jest.fn();
        renderHook(() => useDismissModalsOnSessionChange(dismissModals));
        await act(waitForBatchedUpdates);

        // When its token and unrelated session fields change while authentication remains active.
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {authToken: 'refreshed-token', creationDate: 123});
            await waitForBatchedUpdates();
        });

        // Then existing dialogs remain unaffected.
        expect(dismissModals).not.toHaveBeenCalled();
    });

    it('uses the latest callback without treating a rerender as a session change', async () => {
        // Given a mounted hook whose caller supplies a new function on rerender.
        const originalDismiss = jest.fn();
        const latestDismiss = jest.fn();
        const {rerender} = renderHook(({dismissModals}) => useDismissModalsOnSessionChange(dismissModals), {initialProps: {dismissModals: originalDismiss}});
        await act(waitForBatchedUpdates);

        // When only the callback changes, followed by a real account switch.
        rerender({dismissModals: latestDismiss});
        await act(waitForBatchedUpdates);
        expect(originalDismiss).not.toHaveBeenCalled();
        expect(latestDismiss).not.toHaveBeenCalled();
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: 2});
            await waitForBatchedUpdates();
        });

        // Then only the current callback handles the transition.
        expect(originalDismiss).not.toHaveBeenCalled();
        expect(latestDismiss).toHaveBeenCalledTimes(1);
    });
});
