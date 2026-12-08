import {act, renderHook} from '@testing-library/react-native';

import useGuideAccountIDs from '@hooks/useGuideAccountIDs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const GUIDE_ACCOUNT_ID = 8;
const MEMBER_ACCOUNT_ID = 1;
const NEW_GUIDE_ACCOUNT_ID = 3;
const GUIDE_LOGIN = `guide@${CONST.EMAIL.GUIDES_DOMAIN}`;

describe('useGuideAccountIDs', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [GUIDE_ACCOUNT_ID]: {accountID: GUIDE_ACCOUNT_ID, login: GUIDE_LOGIN},
                [MEMBER_ACCOUNT_ID]: {accountID: MEMBER_ACCOUNT_ID, login: 'member@example.com', displayName: 'Member'},
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should keep the same array when a personal detail unrelated to guides changes', async () => {
        // Given the hook has selected the guide from the personal details list
        const {result} = renderHook(() => useGuideAccountIDs());
        await waitForBatchedUpdatesWithAct();
        const initialGuideAccountIDs = result.current;
        expect(initialGuideAccountIDs).toEqual([GUIDE_ACCOUNT_ID]);

        // When a member who is not a guide is renamed
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed member'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the same array comes back, so consumers that compare by reference don't re-render
        expect(result.current).toBe(initialGuideAccountIDs);
    });

    it('should return a new array when a guide joins', async () => {
        // Given the hook has selected the guide from the personal details list
        const {result} = renderHook(() => useGuideAccountIDs());
        await waitForBatchedUpdatesWithAct();
        const initialGuideAccountIDs = result.current;

        // When another guide is added to the personal details
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[NEW_GUIDE_ACCOUNT_ID]: {accountID: NEW_GUIDE_ACCOUNT_ID, login: `new.guide@${CONST.EMAIL.GUIDES_DOMAIN}`}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then consumers get a new sorted list, so guide chats are recognized for the new guide too
        expect(result.current).not.toBe(initialGuideAccountIDs);
        expect(result.current).toEqual([NEW_GUIDE_ACCOUNT_ID, GUIDE_ACCOUNT_ID]);
    });
});
