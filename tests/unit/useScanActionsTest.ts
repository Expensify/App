import {act, renderHook} from '@testing-library/react-native';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';

import useScanActions from '@pages/inbox/sidebar/FABPopoverContent/useScanActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createPolicyExpenseChat} from '../utils/collections/reports';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@hooks/useCurrentUserPersonalDetails');
jest.mock('@libs/actions/IOU/MoneyRequest', () => ({startMoneyRequest: jest.fn()}));
jest.mock('@libs/interceptAnonymousUser', () => jest.fn((callback: () => void) => callback()));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@userActions/Tab', () => ({setSelectedTab: jest.fn()}));

const CURRENT_USER_ACCOUNT_ID = 1;
const SIGNED_IN_SESSION = {accountID: 777, email: 'signed-in@test.com'};
const DRAFT_TRANSACTION_ID = 'draft5001';
const ACTIVE_POLICY_ID = '5002';
const POLICY_CHAT_REPORT_ID = '5003';
const WORKSPACE_OWNER_ACCOUNT_ID = 5004;
const PAST_GRACE_PERIOD_END = 1000;
const AMOUNT_OWED = 500;

const seedWorkspaceChat = async () => {
    await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, ACTIVE_POLICY_ID);
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {
        ...createRandomPolicy(Number(ACTIVE_POLICY_ID), CONST.POLICY.TYPE.TEAM),
        ownerAccountID: WORKSPACE_OWNER_ACCOUNT_ID,
    });
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${POLICY_CHAT_REPORT_ID}`, {
        ...createPolicyExpenseChat(Number(POLICY_CHAT_REPORT_ID)),
        reportID: POLICY_CHAT_REPORT_ID,
        policyID: ACTIVE_POLICY_ID,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    });
    await waitForBatchedUpdates();
};

describe('useScanActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.mocked(useCurrentUserPersonalDetails).mockReturnValue({accountID: CURRENT_USER_ACCOUNT_ID});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    describe('startScan', () => {
        it('starts a scan request with the stored session and draft IDs', async () => {
            // Given a signed-in user with a stored transaction draft
            await Onyx.merge(ONYXKEYS.SESSION, SIGNED_IN_SESSION);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_TRANSACTION_ID}`, {transactionID: DRAFT_TRANSACTION_ID});
            const {result} = renderHook(() => useScanActions());
            await waitForBatchedUpdates();

            // When the user long presses the create button
            await act(async () => {
                await result.current.startScan();
            });

            // Then the stored session is checked for an anonymous user and the scan request starts with the stored draft ID
            expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining(SIGNED_IN_SESSION));
            expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), [DRAFT_TRANSACTION_ID], CONST.IOU.REQUEST_TYPE.SCAN, false, undefined, true);
        });
    });

    describe('startQuickScan', () => {
        it('starts a scan request in the workspace chat with the stored session and draft IDs', async () => {
            // Given a signed-in user with a stored transaction draft and a workspace chat for the active workspace
            await Onyx.merge(ONYXKEYS.SESSION, SIGNED_IN_SESSION);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${DRAFT_TRANSACTION_ID}`, {transactionID: DRAFT_TRANSACTION_ID});
            await seedWorkspaceChat();
            const {result} = renderHook(() => useScanActions());
            await waitForBatchedUpdates();

            // When the user presses the scan button
            await act(async () => {
                await result.current.startQuickScan();
            });

            // Then the stored session is checked for an anonymous user and the scan request starts in the workspace chat with the stored draft ID
            expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), expect.objectContaining(SIGNED_IN_SESSION));
            expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, POLICY_CHAT_REPORT_ID, [DRAFT_TRANSACTION_ID], CONST.IOU.REQUEST_TYPE.SCAN, true, undefined, true);
        });

        it('restricts the scan request when the workspace owner is past the stored billing grace period', async () => {
            // Given a workspace owned by another user whose stored billing grace period has already ended
            await seedWorkspaceChat();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${WORKSPACE_OWNER_ACCOUNT_ID}`, {value: PAST_GRACE_PERIOD_END});
            const {result} = renderHook(() => useScanActions());
            await waitForBatchedUpdates();

            // When the user presses the scan button
            await act(async () => {
                await result.current.startQuickScan();
            });

            // Then the user lands on the restricted action page instead of starting the request
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(ACTIVE_POLICY_ID));
            expect(startMoneyRequest).not.toHaveBeenCalled();
        });

        it('restricts the scan request when the user owns the workspace and owes an amount past the stored grace period', async () => {
            // Given the current user owns the workspace, owes money and is past their own grace period
            await seedWorkspaceChat();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${ACTIVE_POLICY_ID}`, {ownerAccountID: CURRENT_USER_ACCOUNT_ID});
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END, PAST_GRACE_PERIOD_END);
            await Onyx.merge(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, AMOUNT_OWED);
            const {result} = renderHook(() => useScanActions());
            await waitForBatchedUpdates();

            // When the user presses the scan button
            await act(async () => {
                await result.current.startQuickScan();
            });

            // Then the user lands on the restricted action page instead of starting the request
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(ACTIVE_POLICY_ID));
            expect(startMoneyRequest).not.toHaveBeenCalled();
        });
    });
});
