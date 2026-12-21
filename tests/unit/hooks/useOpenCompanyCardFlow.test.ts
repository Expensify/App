import {act, renderHook} from '@testing-library/react-native';

import useOpenCompanyCardFlow from '@hooks/useOpenCompanyCardFlow';

import Navigation from '@navigation/Navigation';

import {enableCompanyCards} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({enableCompanyCards: jest.fn()}));

async function addAdminPolicy(policyID: string, areCompanyCardsEnabled: boolean) {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        ...createRandomPolicy(Number(policyID.length), CONST.POLICY.TYPE.CORPORATE),
        id: policyID,
        role: CONST.POLICY.ROLE.ADMIN,
        pendingAction: null,
        errors: null,
        areCompanyCardsEnabled,
    });
    await waitForBatchedUpdates();
}

describe('useOpenCompanyCardFlow', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {email: 'admin@example.com', accountID: 1});
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
    });

    it('opens Company cards of the only admin workspace and turns the feature on', async () => {
        // Given an admin of one workspace that doesn't use company cards yet
        await addAdminPolicy('A1', false);
        const {result} = renderHook(() => useOpenCompanyCardFlow());

        // When the company card flow opens
        act(() => result.current.openCompanyCardFlow());

        // Then Company cards is turned on and that workspace's page opens
        expect(enableCompanyCards).toHaveBeenCalledWith('A1', true, false);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute('A1'));
    });

    it('does not turn Company cards on again when the only admin workspace already uses it', async () => {
        // Given an admin of one workspace with Company cards on
        await addAdminPolicy('A1', true);
        const {result} = renderHook(() => useOpenCompanyCardFlow());

        // When the company card flow opens
        act(() => result.current.openCompanyCardFlow());

        // Then the page opens without another enable request
        expect(enableCompanyCards).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute('A1'));
    });

    it('opens the workspaces list when the user admins several workspaces', async () => {
        // Given an admin of two workspaces
        await addAdminPolicy('A1', true);
        await addAdminPolicy('B22', false);
        const {result} = renderHook(() => useOpenCompanyCardFlow());

        // When the company card flow opens
        act(() => result.current.openCompanyCardFlow());

        // Then they pick the workspace from the list
        expect(enableCompanyCards).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACES_LIST.route);
    });
});
