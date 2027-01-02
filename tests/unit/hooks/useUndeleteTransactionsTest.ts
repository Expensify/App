import {act, renderHook} from '@testing-library/react-native';

import useUndeleteTransactions from '@hooks/useUndeleteTransactions';

import {undeleteTransactions} from '@libs/actions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/actions/Transaction', () => ({undeleteTransactions: jest.fn()}));

// The handler passes these hooks' values straight through, so they are stubbed. The test checks the values the handler reads from Onyx.
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: jest.fn(() => ({getCurrencyDecimals: jest.fn(() => 2), getCurrencySymbol: jest.fn(() => '$')}))}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({accountID: 1, email: 'me@example.com'})));
jest.mock('@hooks/useDelegateAccountID', () => jest.fn(() => undefined));
jest.mock('@hooks/usePermissions', () => jest.fn(() => ({isBetaEnabled: jest.fn(() => false), isBetaEnabledOrUnknown: jest.fn(() => false)})));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({useGetPersonalDetailsByLogin: jest.fn(() => () => ({}))}));

const POLICY_ID = 'policy1';
const PERSONAL_CARD_ID = 1;
const WORKSPACE_CARD_ID = 999;

describe('useUndeleteTransactions', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('passes the stored cards, tags, rules and track intent to the undelete', async () => {
        // Given a personal workspace with tags and a rule, a card, and a user who picked a track intent during onboarding
        const policyTagList = createMock<OnyxTypes.PolicyTagLists>({Department: {name: 'Department', orderWeight: 0, required: false, tags: {}}});
        const cardList = createMock<OnyxTypes.CardList>({[PERSONAL_CARD_ID]: {cardID: PERSONAL_CARD_ID, bank: CONST.PERSONAL_CARDS.BANK_NAME.CHASE}});
        const workspaceCard = createMock<OnyxTypes.Card>({cardID: WORKSPACE_CARD_ID, bank: CONST.PERSONAL_CARDS.BANK_NAME.CHASE, accountID: 200, fundID: '123'});
        const rule = createMock<OnyxTypes.Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID});
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_POLICY_ID]: POLICY_ID,
            [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: createMock<OnyxTypes.Policy>({id: POLICY_ID}),
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const]: policyTagList,
            [ONYXKEYS.CARD_LIST]: cardList,
            [`${ONYXKEYS.COLLECTION.RULE}rule1` as const]: rule,
            [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL},
        });
        const {result} = renderHook(() => useUndeleteTransactions());
        await waitForBatchedUpdates();
        const transaction = createMock<OnyxTypes.Transaction>({transactionID: 'txn1'});
        await Onyx.set(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}123_chase`, {[WORKSPACE_CARD_ID]: workspaceCard});

        // When the deleted expense is restored
        await act(async () => {
            await result.current([transaction]);
        });

        // Then the stored values still reach the undelete instead of empty ones
        expect(undeleteTransactions).toHaveBeenCalledWith(
            expect.objectContaining({
                transactionIDs: ['txn1'],
                policyTagList,
                cardList,
                searchCardList: {...cardList, [WORKSPACE_CARD_ID]: workspaceCard},
                isTrackIntentUser: true,
                rules: {[`${ONYXKEYS.COLLECTION.RULE}rule1`]: rule},
            }),
        );
    });
});
