import {renderHook} from '@testing-library/react-native';

import useSearchActionPress from '@hooks/useSearchActionPress';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

const mockInterceptSearchSubmitPress = jest.fn<boolean, [string | undefined]>();

jest.mock('@components/ReportSubmitToPopoverAnchor', () => ({
    useSearchSubmitPopoverGuard: () => ({interceptSearchSubmitPress: mockInterceptSearchSubmitPress}),
}));

const AMOUNT_OWED = 1234;

describe('useSearchActionPress', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockInterceptSearchSubmitPress.mockReset().mockReturnValue(false);
        await Onyx.set(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);
    });

    afterEach(() => Onyx.clear());

    it('intercepts the press before the first await when the submit-to popover just closed', async () => {
        // Given this press just dismissed the submit-to popover, so the intercept reports it
        mockInterceptSearchSubmitPress.mockReturnValue(true);
        const {result} = renderHook(() => useSearchActionPress());

        // When the row reads its press-time inputs for Submit
        const pendingInputs = result.current(CONST.SEARCH.ACTION_TYPES.SUBMIT);

        // Then the intercept ran before the first await, ahead of the microtask that resets the flag
        expect(mockInterceptSearchSubmitPress).toHaveBeenCalledTimes(1);
        expect(mockInterceptSearchSubmitPress).toHaveBeenCalledWith(CONST.SEARCH.ACTION_TYPES.SUBMIT);
        await expect(pendingInputs).resolves.toBeUndefined();
    });

    it('reads the amount owed for Submit', async () => {
        // Given an amount owed in Onyx and no popover to intercept the press
        const {result} = renderHook(() => useSearchActionPress());

        // When the row reads its press-time inputs
        const inputs = await result.current(CONST.SEARCH.ACTION_TYPES.SUBMIT);

        // Then it gets the current amount, because Submit is blocked for a workspace that owes money past its grace period
        expect(inputs).toEqual({amountOwed: AMOUNT_OWED});
    });

    it('skips the read for an action that only navigates', async () => {
        // Given an amount owed in Onyx and no popover to intercept the press
        const {result} = renderHook(() => useSearchActionPress());

        // When the row reads its press-time inputs for View
        const inputs = await result.current(CONST.SEARCH.ACTION_TYPES.VIEW);

        // Then the amount is left out, because opening the row doesn't depend on it, and the press still goes ahead
        expect(inputs).toEqual({amountOwed: undefined});
    });
});
