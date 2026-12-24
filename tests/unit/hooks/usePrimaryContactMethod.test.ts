import {act, renderHook} from '@testing-library/react-native';

import usePrimaryContactMethod from '@hooks/usePrimaryContactMethod';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

describe('usePrimaryContactMethod', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdates();
        });
    });

    it('should return account primaryLogin when set', async () => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: 'primary@expensify.com'});
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'session@expensify.com'});
            await waitForBatchedUpdates();
        });

        const {result} = renderHook(() => usePrimaryContactMethod());

        expect(result.current).toBe('primary@expensify.com');
    });

    it('does not rerender when only the account loading state changes', async () => {
        // Given a component that reads the primary contact of a loaded account
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: 'primary@expensify.com', isLoading: false});
            await waitForBatchedUpdates();
        });
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return usePrimaryContactMethod();
        });
        const initialRenderCount = renderCount;

        // When the account starts loading and the primary contact stays the same
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: true});
            await waitForBatchedUpdates();
        });

        // Then the component keeps the same contact without rendering again
        expect(result.current).toBe('primary@expensify.com');
        expect(renderCount).toBe(initialRenderCount);
    });

    it('should fall back to session email when primaryLogin is absent', async () => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {});
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'session-only@expensify.com'});
            await waitForBatchedUpdates();
        });

        const {result} = renderHook(() => usePrimaryContactMethod());

        expect(result.current).toBe('session-only@expensify.com');
    });

    it('should fall back to session email when primaryLogin is an empty string', async () => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: ''});
            await Onyx.merge(ONYXKEYS.SESSION, {email: 'session-only@expensify.com'});
            await waitForBatchedUpdates();
        });

        const {result} = renderHook(() => usePrimaryContactMethod());

        expect(result.current).toBe('session-only@expensify.com');
    });

    it('should return empty string when primaryLogin is empty and there is no session email', async () => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {primaryLogin: ''});
            await Onyx.merge(ONYXKEYS.SESSION, {});
            await waitForBatchedUpdates();
        });

        const {result} = renderHook(() => usePrimaryContactMethod());

        expect(result.current).toBe('');
    });

    it('should return empty string when neither primaryLogin nor session email exist', async () => {
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {});
            await Onyx.merge(ONYXKEYS.SESSION, {});
            await waitForBatchedUpdates();
        });

        const {result} = renderHook(() => usePrimaryContactMethod());

        expect(result.current).toBe('');
    });

    it('should return empty string when account and session are unset', async () => {
        const {result} = renderHook(() => usePrimaryContactMethod());

        expect(result.current).toBe('');
    });
});
