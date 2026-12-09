import {act, renderHook} from '@testing-library/react-native';

import usePayAndDowngrade from '@hooks/usePayAndDowngrade';

import Navigation from '@libs/Navigation/Navigation';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const DYNAMIC_PAY_AND_DOWNGRADE_ROUTE = 'workspaces/pay-and-downgrade';

jest.mock('@hooks/useScreenBoundDynamicRoute', () => ({
    __esModule: true,
    default: () => () => DYNAMIC_PAY_AND_DOWNGRADE_ROUTE,
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
}));

async function finishCalculatingBill(shouldBill: boolean) {
    await act(async () => {
        await Onyx.multiSet({
            [ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE]: true,
            [ONYXKEYS.SHOULD_BILL_WHEN_DOWNGRADING]: shouldBill,
        });
        await waitForBatchedUpdates();
        await Onyx.set(ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE, false);
        await waitForBatchedUpdates();
    });
}

describe('usePayAndDowngrade', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('opens the given pay route when a final bill is due', async () => {
        // Given the Close account flow, which passes its own screen for collecting the final bill
        const continueAction = jest.fn();
        const {result} = renderHook(() => usePayAndDowngrade(continueAction, ROUTES.SETTINGS_CLOSE_ACCOUNT_PAY_FINAL_BILL));

        // When the bill check finishes and says a final bill is due
        act(() => result.current.setIsDeletingPaidWorkspace(true));
        await finishCalculatingBill(true);

        // Then the user is sent to that screen instead of the workspace Pay & downgrade screen, and the flow waits for the payment
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_PAY_FINAL_BILL);
        expect(continueAction).not.toHaveBeenCalled();
    });

    it('opens the workspace Pay & downgrade screen when no pay route is given', async () => {
        // Given the workspace delete flow, which doesn't pass a pay route
        const continueAction = jest.fn();
        const {result} = renderHook(() => usePayAndDowngrade(continueAction));

        // When the bill check finishes and says a final bill is due
        act(() => result.current.setIsDeletingPaidWorkspace(true));
        await finishCalculatingBill(true);

        // Then the user still lands on the workspace Pay & downgrade screen
        expect(Navigation.navigate).toHaveBeenCalledWith(DYNAMIC_PAY_AND_DOWNGRADE_ROUTE);
    });

    it('continues the flow without opening a pay screen when no final bill is due', async () => {
        // Given the Close account flow
        const continueAction = jest.fn();
        const {result} = renderHook(() => usePayAndDowngrade(continueAction, ROUTES.SETTINGS_CLOSE_ACCOUNT_PAY_FINAL_BILL));

        // When the bill check finishes and says nothing is owed
        act(() => result.current.setIsDeletingPaidWorkspace(true));
        await finishCalculatingBill(false);

        // Then the flow moves on to its next step without charging the user
        expect(continueAction).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
