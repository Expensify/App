import {act, renderHook} from '@testing-library/react-native';

import useNetwork from '@hooks/useNetwork';
import useShouldOpenSelfDMExpenseInSpend from '@hooks/useShouldOpenSelfDMExpenseInSpend';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {IntroSelected} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const USER_EMAIL = 'member@company.com';
const WORKSPACE = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, 'Company workspace'),
    role: CONST.POLICY.ROLE.USER,
    pendingAction: undefined,
    archived: undefined,
    employeeList: {[USER_EMAIL]: {email: USER_EMAIL, role: CONST.POLICY.ROLE.USER}},
};
const WORKSPACE_KEY = `${ONYXKEYS.COLLECTION.POLICY}${WORKSPACE.id}` as const;

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

const mockUseNetwork = jest.mocked(useNetwork);

async function renderWithIntent(introSelected: IntroSelected) {
    await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, introSelected);
    const rendered = renderHook(() => useShouldOpenSelfDMExpenseInSpend());
    await waitForBatchedUpdatesWithAct();
    return rendered;
}

describe('useShouldOpenSelfDMExpenseInSpend', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockUseNetwork.mockReturnValue({isOffline: false});
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {email: USER_EMAIL});
        await waitForBatchedUpdatesWithAct();
    });

    it('switches from Spend to the self-DM once an admin approves the join request', async () => {
        // Given a user who asked to join a workspace, so they have the Submit intent and nowhere to submit yet
        await Onyx.merge(WORKSPACE_KEY, {isJoinRequestPending: true});
        const {result} = await renderWithIntent({choice: CONST.ONBOARDING_CHOICES.SUBMIT});

        // Then their expenses open in Spend, because the self-DM offers to submit them to an employer they haven't joined
        expect(result.current).toBe(true);

        // When an admin approves the request
        await act(async () => {
            await Onyx.set(WORKSPACE_KEY, WORKSPACE);
        });
        await waitForBatchedUpdatesWithAct();

        // Then they behave like any other Submit user, because they have a workspace to submit to
        expect(result.current).toBe(false);
    });

    it('opens Spend for a requester whose pending request is not on this device', async () => {
        // Given a user who asked to join on another device, where only the Submit intent is restored from the server
        // When the hook reads their data
        const {result} = await renderWithIntent({choice: CONST.ONBOARDING_CHOICES.SUBMIT});

        // Then their expenses still open in Spend, because the rule depends on having no workspace and not on the pending request
        expect(result.current).toBe(true);
    });

    it.each(Object.values(CONST.ONBOARDING_INVITE_TYPES))('keeps the self-DM for a Submit user invited through %s', async (inviteType) => {
        // Given a user who has the Submit intent because someone invited them, and who has no workspace
        // When the hook reads their data
        const {result} = await renderWithIntent({choice: CONST.ONBOARDING_CHOICES.SUBMIT, inviteType});

        // Then nothing changes for them, because they never asked to join a workspace
        expect(result.current).toBe(false);
    });

    it('opens Spend for "Something else" users even when they have a workspace', async () => {
        // Given a user who picked "Something else" and later joined a workspace
        await Onyx.set(WORKSPACE_KEY, WORKSPACE);

        // When the hook reads their data
        const {result} = await renderWithIntent({choice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND});

        // Then their own expenses keep opening in Spend, because that choice never depended on having a workspace
        expect(result.current).toBe(true);
    });

    it('keeps the self-DM for other onboarding choices', async () => {
        // Given a user without a workspace who picked a choice that has nothing to do with joining one
        // When the hook reads their data
        const {result} = await renderWithIntent({choice: CONST.ONBOARDING_CHOICES.EMPLOYER});

        // Then their own expenses open in the self-DM
        expect(result.current).toBe(false);
    });

    it.each([CONST.ONBOARDING_CHOICES.LOOKING_AROUND, CONST.ONBOARDING_CHOICES.SUBMIT])('keeps the self-DM while offline (%s)', async (choice) => {
        // Given a user whose expenses open in Spend while online
        // When they are offline
        mockUseNetwork.mockReturnValue({isOffline: true});
        const {result} = await renderWithIntent({choice});

        // Then the self-DM opens instead, because Spend can't load its results offline and would be empty
        expect(result.current).toBe(false);
    });
});
