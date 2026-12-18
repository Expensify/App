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

/** Stores a group workspace with the given members and approvals and categories turned on, where the admin login is an admin. */
async function setPolicy(memberLogins: string[], areCategoriesEnabled = true) {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
        role: CONST.POLICY.ROLE.ADMIN,
        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        areCategoriesEnabled,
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
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.SPEND, []));
        await waitForBatchedUpdatesWithAct();

        // Then Spenders is offered after Categories and Merchants
        expect(result.current.options).toEqual([CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.GROUP_BY.MERCHANT, CONST.SEARCH.GROUP_BY.FROM]);
    });

    it('falls back to Categories when the saved Spenders grouping is not offered', async () => {
        // Given a saved Spenders grouping, on a workspace with only the admin, where Top spenders isn't shown
        await setPolicy([ADMIN_LOGIN]);
        await Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.FROM);

        // When the Biggest changes options are resolved
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.SPEND, []));
        await waitForBatchedUpdatesWithAct();

        // Then only Categories and Merchants are offered and Categories is shown, so no member data is shown,
        // while requests still ask for Spenders so the backend doesn't save Categories over it
        expect(result.current.options).toEqual([CONST.SEARCH.GROUP_BY.CATEGORY, CONST.SEARCH.GROUP_BY.MERCHANT]);
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.CATEGORY);
        expect(result.current.requestedGroupBy).toBe(CONST.SEARCH.GROUP_BY.FROM);
    });

    it('falls back to Merchants when no workspace in scope shows Top categories', async () => {
        // Given a workspace with categories turned off, where Top categories isn't shown
        await setPolicy([ADMIN_LOGIN, 'member@example.com'], false);

        // When the Biggest changes options are resolved
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.SPEND, []));
        await waitForBatchedUpdatesWithAct();

        // Then Categories isn't offered and the panel opens on Merchants, the first grouping offered
        expect(result.current.options).toEqual([CONST.SEARCH.GROUP_BY.MERCHANT, CONST.SEARCH.GROUP_BY.FROM]);
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.MERCHANT);
    });

    it('keeps the grouping it opened with when another session saves a different one', async () => {
        // Given a panel opened with Merchants saved
        await setPolicy([ADMIN_LOGIN, 'member@example.com']);
        await act(() => Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.MERCHANT));
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.SPEND, []));
        await waitForBatchedUpdatesWithAct();

        // When another session saves Spenders
        await act(() => Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.FROM));
        await waitForBatchedUpdatesWithAct();

        // Then the open panel stays on Merchants, so its section doesn't switch under the user
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.MERCHANT);
    });

    it('offers violation types, submitters and approvers on Compliance', async () => {
        // Given an admin of a workspace with two members and approvals, who sees Violations by submitter and by approver
        await setPolicy([ADMIN_LOGIN, 'member@example.com']);

        // When the Biggest changes options of a Compliance panel are resolved
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, []));
        await waitForBatchedUpdatesWithAct();

        // Then all three groupings are offered, starting with violation types
        expect(result.current.options).toEqual([CONST.SEARCH.GROUP_BY.VIOLATION, CONST.SEARCH.GROUP_BY.FROM, CONST.SEARCH.GROUP_BY.APPROVER]);
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
    });

    it('opens Compliance with its own saved grouping', async () => {
        // Given Approvers saved on Compliance and Merchants saved on Spend
        await setPolicy([ADMIN_LOGIN, 'member@example.com']);
        await Onyx.set(ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.APPROVER);
        await Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.MERCHANT);

        // When a Compliance panel opens
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, []));
        await waitForBatchedUpdatesWithAct();

        // Then it shows and asks for Approvers, ignoring Spend's grouping
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.APPROVER);
        expect(result.current.requestedGroupBy).toBe(CONST.SEARCH.GROUP_BY.APPROVER);
    });

    it("saves Compliance's grouping apart from the one saved for Spend", async () => {
        // Given Merchants saved on Spend, which the Compliance backend rejects
        await setPolicy([ADMIN_LOGIN, 'member@example.com']);
        await Onyx.set(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY, CONST.SEARCH.GROUP_BY.MERCHANT);
        const {result} = renderHook(() => useBiggestChangesGroupBy(CONST.INSIGHTS.DASHBOARD.COMPLIANCE, []));
        await waitForBatchedUpdatesWithAct();

        // When the user picks Approvers on Compliance
        const groupByBeforePick = result.current.requestedGroupBy;
        act(() => result.current.setGroupBy(CONST.SEARCH.GROUP_BY.APPROVER));
        await waitForBatchedUpdatesWithAct();

        // Then Compliance started from violation types, saves Approvers to its own key, and Spend's Merchants stays
        expect(groupByBeforePick).toBe(CONST.SEARCH.GROUP_BY.VIOLATION);
        expect(result.current.groupBy).toBe(CONST.SEARCH.GROUP_BY.APPROVER);
        expect(await Onyx.get(ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY)).toBe(CONST.SEARCH.GROUP_BY.APPROVER);
        expect(await Onyx.get(ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY)).toBe(CONST.SEARCH.GROUP_BY.MERCHANT);
    });
});
