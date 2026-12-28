import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import BaseFloatingCameraButton from '@components/FloatingCameraButton/BaseFloatingCameraButton';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import type * as MoneyRequestActions from '@libs/actions/IOU/MoneyRequest';
import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import type * as SubscriptionUtils from '@libs/SubscriptionUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Session} from '@src/types/onyx';
import type Transaction from '@src/types/onyx/Transaction';
import type IconAsset from '@src/types/utils/IconAsset';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createPolicyExpenseChat} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockInterceptAnonymousUser = jest.fn<void, [() => void, unknown]>((callback) => callback());
jest.mock('@libs/interceptAnonymousUser', () => (callback: () => void, session: unknown) => mockInterceptAnonymousUser(callback, session));

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    ...jest.requireActual<typeof MoneyRequestActions>('@libs/actions/IOU/MoneyRequest'),
    startMoneyRequest: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@libs/SubscriptionUtils', () => ({
    ...jest.requireActual<typeof SubscriptionUtils>('@libs/SubscriptionUtils'),
    shouldRestrictUserBillableActions: jest.fn(() => false),
}));

const ACCOUNT_ID = 42;
const SESSION: Session = {accountID: ACCOUNT_ID, email: 'user@test.com', authToken: 'token-at-press'};
const DRAFT_ID = 'draft-1';
// A draft that was only merged into has no transactionID, so its ID has to come from its key
const MERGED_DRAFT_ID = 'draft-2';
const OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;
const USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${ACCOUNT_ID}` as const;
const USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const ACTIVE_POLICY_ID = '1234';
const POLICY_CHAT_REPORT_ID = '1235';
const mockIcon: IconAsset = () => null;

describe('BaseFloatingCameraButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('checks billing and starts a scan in the workspace chat with the stored values', async () => {
        // Given a signed-in user with an active workspace, their chat in it, an unpaid bill in its grace period and a receipt draft
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: SESSION,
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: ACTIVE_POLICY_ID,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: OWNER_BILLING_GRACE_PERIOD_END,
                [USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {...createRandomPolicy(Number(ACTIVE_POLICY_ID), CONST.POLICY.TYPE.TEAM), pendingAction: null});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
                ...createPolicyExpenseChat(Number(POLICY_CHAT_REPORT_ID)),
                reportID: POLICY_CHAT_REPORT_ID,
                policyID: ACTIVE_POLICY_ID,
                ownerAccountID: ACCOUNT_ID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_ID}`, {...createRandomTransaction(0), transactionID: DRAFT_ID} satisfies Transaction);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${MERGED_DRAFT_ID}`, {amount: 100});
        });
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>
                <BaseFloatingCameraButton icon={mockIcon} />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the user presses the camera button
        fireEvent.press(screen.getByTestId('floating-camera-button'), {nativeEvent: {}});
        await waitForBatchedUpdatesWithAct();

        // Then the anonymous check gets the stored session
        expect(mockInterceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining(SESSION));
        // And the billing check gets the stored billing state
        expect(shouldRestrictUserBillableActions).toHaveBeenCalledWith(
            expect.objectContaining({id: ACTIVE_POLICY_ID}),
            OWNER_BILLING_GRACE_PERIOD_END,
            {[USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END},
            AMOUNT_OWED,
            ACCOUNT_ID,
        );
        // And the scan starts in the workspace chat with the stored drafts
        expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, POLICY_CHAT_REPORT_ID, [DRAFT_ID, MERGED_DRAFT_ID], CONST.IOU.REQUEST_TYPE.SCAN, true, undefined, true);
    });
});
