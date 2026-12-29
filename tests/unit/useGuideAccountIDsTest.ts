import {act, renderHook} from '@testing-library/react-native';

import useGuideAccountIDs, {guideAccountIDsSelector} from '@hooks/useGuideAccountIDs';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import {mergePersonalDetailsList, setPersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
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
            await setPersonalDetailsList({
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
            await mergePersonalDetailsList({[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed member'}});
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
            await mergePersonalDetailsList({[NEW_GUIDE_ACCOUNT_ID]: {accountID: NEW_GUIDE_ACCOUNT_ID, login: `new.guide@${CONST.EMAIL.GUIDES_DOMAIN}`}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then consumers get a new sorted list, so guide chats are recognized for the new guide too
        expect(result.current).not.toBe(initialGuideAccountIDs);
        expect(result.current).toEqual([NEW_GUIDE_ACCOUNT_ID, GUIDE_ACCOUNT_ID]);
    });
});

describe('guideAccountIDsSelector', () => {
    const guideAccountID = 8;
    const otherGuideAccountID = 3;
    const memberAccountID = 1;
    const guideLogin = `guide@${CONST.EMAIL.GUIDES_DOMAIN}`;
    const otherGuideLogin = `another.guide@${CONST.EMAIL.GUIDES_DOMAIN}`;

    it('should return an empty list when there are no personal details', () => {
        // Given no personal details, or an empty list
        // When the guide accountIDs are selected
        // Then nothing is a guide
        expect(guideAccountIDsSelector(undefined)).toEqual([]);
        expect(guideAccountIDsSelector({})).toEqual([]);
    });

    it('should collect only the accounts whose login is on the guides domain', () => {
        // Given a member and a guide
        const list: PersonalDetailsList = {
            [memberAccountID]: {accountID: memberAccountID, login: 'member@example.com'},
            [guideAccountID]: {accountID: guideAccountID, login: guideLogin},
        };

        // When the guide accountIDs are selected
        // Then only the guide is returned, since guides are identified by their login domain
        expect(guideAccountIDsSelector(list)).toEqual([guideAccountID]);
    });

    it('should ignore entries without a login', () => {
        // Given an entry with no login next to a guide
        const list: PersonalDetailsList = {
            [memberAccountID]: {accountID: memberAccountID},
            [guideAccountID]: {accountID: guideAccountID, login: guideLogin},
        };

        // When the guide accountIDs are selected
        // Then the entry without a login is skipped, since its domain is unknown
        expect(guideAccountIDsSelector(list)).toEqual([guideAccountID]);
    });

    it('should select a deep-equal sorted array when an unrelated personal detail changes', () => {
        // Given the same guides in a different key order, plus an avatar change and a new member
        const guideListedLast: PersonalDetailsList = {
            [otherGuideAccountID]: {accountID: otherGuideAccountID, login: otherGuideLogin},
            [guideAccountID]: {accountID: guideAccountID, login: guideLogin},
        };
        const sameGuidesPlusAnAvatarChange: PersonalDetailsList = {
            [guideAccountID]: {accountID: guideAccountID, login: guideLogin, avatar: 'https://example.com/avatar.png'},
            [memberAccountID]: {accountID: memberAccountID, login: 'member@example.com'},
            [otherGuideAccountID]: {accountID: otherGuideAccountID, login: otherGuideLogin},
        };

        // When the guide accountIDs are selected from both
        // Then both are sorted the same, so useOnyx's deep-equal check skips the re-render
        expect(guideAccountIDsSelector(guideListedLast)).toEqual([otherGuideAccountID, guideAccountID]);
        expect(guideAccountIDsSelector(sameGuidesPlusAnAvatarChange)).toEqual([otherGuideAccountID, guideAccountID]);
    });

    it('should select a shorter list when a guide is removed', () => {
        // Given two guides, then only one of them left in the personal details
        const twoGuides: PersonalDetailsList = {
            [guideAccountID]: {accountID: guideAccountID, login: guideLogin},
            [otherGuideAccountID]: {accountID: otherGuideAccountID, login: otherGuideLogin},
        };
        const oneGuide: PersonalDetailsList = {[guideAccountID]: {accountID: guideAccountID, login: guideLogin}};

        // When the guide accountIDs are selected from both
        // Then the removed guide is gone, so consumers stop treating their chats as guide chats
        expect(guideAccountIDsSelector(twoGuides)).toEqual([otherGuideAccountID, guideAccountID]);
        expect(guideAccountIDsSelector(oneGuide)).toEqual([guideAccountID]);
    });

    it('should share one result between consumers reading the same personal details list', () => {
        // Given one personal details list, as every mounted consumer receives it after a write
        const list: PersonalDetailsList = {[guideAccountID]: {accountID: guideAccountID, login: guideLogin}};

        // When the selector runs once per consumer
        const firstConsumerResult = guideAccountIDsSelector(list);
        const secondConsumerResult = guideAccountIDsSelector(list);

        // Then the second consumer reuses the first scan instead of walking the list again
        expect(secondConsumerResult).toBe(firstConsumerResult);

        // And a new list from the next write is scanned again, so a new guide is not missed
        const nextList: PersonalDetailsList = {...list, [otherGuideAccountID]: {accountID: otherGuideAccountID, login: otherGuideLogin}};
        expect(guideAccountIDsSelector(nextList)).toEqual([otherGuideAccountID, guideAccountID]);
    });
});
