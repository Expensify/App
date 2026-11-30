import {act, renderHook} from '@testing-library/react-native';

import useBiggestChangesGroupBy from '@pages/Insights/details/useBiggestChangesGroupBy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ADMIN_LOGIN = 'admin@example.com';

jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({login: 'admin@example.com'})));

/** Stores a group workspace with the given members, where the admin login is an admin. */
async function setPolicy(memberLogins: string[]) {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
        role: CONST.POLICY.ROLE.ADMIN,
        employeeList: Object.fromEntries(memberLogins.map((email) => [email, {email, role: email === ADMIN_LOGIN ? CONST.POLICY.ROLE.ADMIN : CONST.POLICY.ROLE.USER}])),
    };
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
}

describe('useBiggestChangesGroupBy', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    afterEach(async () => {
        await act(() => Onyx.clear());
        await waitForBatchedUpdatesWithAct();
    });

    it('offers Spenders to someone who can see Top spenders', async () => {
        // Given an admin of a workspace with two members, who sees Top spenders
        await setPolicy([ADMIN_LOGIN, 'member@example.com']);

        // When the Biggest changes options are resolved
        const {result} = renderHook(() => useBiggestChangesGroupBy([]));
        await waitForBatchedUpdatesWithAct();

        // Then Spenders is offered after Categories and Merchants
        expect(result.current.options).toEqual([CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.GROUP_BY.MERCHANT, CONST.SEARCH.GROUP_BY.FROM]);
    });

    it('falls back to Categories when the saved Spenders grouping is not offered', async () => {
        // Given a saved Spenders grouping, on a workspace with only the admin, where Top spenders isn't shown
        await setPolicy([ADMIN_LOGIN]);
        await Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.FROM);

        // When the Biggest changes options are resolved
        const {result} = renderHook(() => useBiggestChangesGroupBy([]));
        await waitForBatchedUpdatesWithAct();

        // Then only Categories and Merchants are offered and Categories is picked, so no member data is shown
        expect(result.current.options).toEqual([CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.GROUP_BY.MERCHANT]);
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.CATEGORY);
    });

    it('keeps the grouping it opened with when another session saves a different one', async () => {
        // Given a panel opened with Merchants saved
        await setPolicy([ADMIN_LOGIN, 'member@example.com']);
        await act(() => Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.MERCHANT));
        const {result} = renderHook(() => useBiggestChangesGroupBy([]));
        await waitForBatchedUpdatesWithAct();

        // When another session saves Spenders
        await act(() => Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.FROM));
        await waitForBatchedUpdatesWithAct();

        // Then the open panel stays on Merchants, so its section doesn't switch under the user
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.MERCHANT);
    });

    it('shows the saved Spenders grouping once it becomes available', async () => {
        // Given a panel opened with Spenders saved, on a workspace with only the admin, so it shows Categories
        await setPolicy([ADMIN_LOGIN]);
        await act(() => Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.FROM));
        const {result} = renderHook(() => useBiggestChangesGroupBy([]));
        await waitForBatchedUpdatesWithAct();
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.CATEGORY);

        // When a member joins, so Top spenders and the Spenders option become available
        await act(() => setPolicy([ADMIN_LOGIN, 'member@example.com']));
        await waitForBatchedUpdatesWithAct();

        // Then the section switches to the saved Spenders grouping, which the panel then fetches
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
    });
});
