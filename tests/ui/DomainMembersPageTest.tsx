/** Covers the member rows the domain Members page builds and the data its bulk close-account action reads when it runs. */
import {act, cleanup, render, waitFor} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {approveDomainAccountMergeRequest, closeUserAccount, denyDomainAccountMergeRequest} from '@libs/actions/Domain';
import Growl from '@libs/Growl';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {DomainSplitNavigatorParamList} from '@libs/Navigation/types';

import BaseDomainMembersPage from '@pages/domain/BaseDomainMembersPage';
import DomainMembersPage from '@pages/domain/Members/DomainMembersPage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {buildPersonalDetails} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const DOMAIN_ACCOUNT_ID = 123;
const ADMIN_ACCOUNT_ID = 456;
const MEMBER_ACCOUNT_ID = 1001;
const OTHER_MEMBER_ACCOUNT_ID = 1002;
const MEMBER_WITHOUT_DETAILS_ACCOUNT_ID = 1003;
const OUTSIDER_ACCOUNT_ID = 2001;
const DOMAIN_NAME = 'company.com';
const MEMBER_LOGIN = `member@${DOMAIN_NAME}`;
const ADMIN_ACCESS_KEY = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${ADMIN_ACCOUNT_ID}` as const;
const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1` as const;
const OTHER_SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}2` as const;
const DOMAIN_KEY = `${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}` as const;
const MERGE_REQUESTS_KEY = `${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${DOMAIN_ACCOUNT_ID}` as const;
const MERGE_REQUEST = {
    requestID: 'request-1',
    requesterAccountID: MEMBER_ACCOUNT_ID,
    sourceAccountID: MEMBER_ACCOUNT_ID,
    targetAccountID: OUTSIDER_ACCOUNT_ID,
    sourceDomainAccountID: DOMAIN_ACCOUNT_ID,
    targetDomainAccountID: 789,
    createdAt: '2026-12-01T00:00:00Z',
};
const SECOND_REQUEST_ID = 'request-2';
const DENIAL_ERROR_TIMESTAMP = '1700000000000000';
const currentUser = {accountID: ADMIN_ACCOUNT_ID, login: `admin@${DOMAIN_NAME}`};

const mockShowCloseAccountModal = jest.fn();

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => ({}),
    useMemoizedLazyExpensifyIcons: () => ({}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn(), goBack: jest.fn(), dismissModal: jest.fn(), popToSidebar: jest.fn()},
}));

jest.mock('@libs/actions/Domain', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Domain'),
    closeUserAccount: jest.fn(),
    denyDomainAccountMergeRequest: jest.fn(() => Promise.resolve()),
    approveDomainAccountMergeRequest: jest.fn(() => Promise.resolve()),
}));

jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn(), success: jest.fn()}}));

jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: jest.fn()})}));
jest.mock('@hooks/useCloseDomainAccountModal', () => ({__esModule: true, default: () => ({showCloseAccountModal: mockShowCloseAccountModal})}));
jest.mock('@hooks/useDomainDocumentTitle', () => ({__esModule: true, default: jest.fn()}));

// The page hands its rows and bulk actions to the table as props, so the table itself is outside what these tests cover
jest.mock('@pages/domain/BaseDomainMembersPage', () => jest.fn(() => null));

function renderPage() {
    const props = createMock<PlatformStackScreenProps<DomainSplitNavigatorParamList, typeof SCREENS.DOMAIN.MEMBERS>>({
        route: {key: 'domain-members-route', name: SCREENS.DOMAIN.MEMBERS, params: {domainAccountID: DOMAIN_ACCOUNT_ID}},
    });
    return render(
        <NavigationContainer>
            <OnyxListItemProvider>
                <CurrentUserPersonalDetailsContext.Provider value={currentUser}>
                    <LocaleContextProvider>
                        <DomainMembersPage {...props} />
                    </LocaleContextProvider>
                </CurrentUserPersonalDetailsContext.Provider>
            </OnyxListItemProvider>
        </NavigationContainer>,
    );
}

function getTableProps() {
    const props = jest.mocked(BaseDomainMembersPage).mock.lastCall?.[0];
    if (!props) {
        throw new Error('The members table was not rendered');
    }
    return props;
}

describe('DomainMembersPage', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await IntlStore.load(CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.SESSION, {accountID: ADMIN_ACCOUNT_ID, email: currentUser.login});
            await Onyx.set(DOMAIN_KEY, {
                accountID: DOMAIN_ACCOUNT_ID,
                email: `+@${DOMAIN_NAME}`,
                validated: true,
                [ADMIN_ACCESS_KEY]: ADMIN_ACCOUNT_ID,
                [SECURITY_GROUP_KEY]: {name: 'Employees', shared: {[MEMBER_ACCOUNT_ID]: 'read', [MEMBER_WITHOUT_DETAILS_ACCOUNT_ID]: 'read'}},
                [OTHER_SECURITY_GROUP_KEY]: {name: 'Contractors', shared: {[OTHER_MEMBER_ACCOUNT_ID]: 'read'}},
            });
            await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
                [MEMBER_ACCOUNT_ID]: buildPersonalDetails(MEMBER_LOGIN, MEMBER_ACCOUNT_ID, 'Member'),
                [OTHER_MEMBER_ACCOUNT_ID]: buildPersonalDetails(`other@${DOMAIN_NAME}`, OTHER_MEMBER_ACCOUNT_ID, 'Other'),
                [OUTSIDER_ACCOUNT_ID]: buildPersonalDetails('outsider@elsewhere.com', OUTSIDER_ACCOUNT_ID, 'Outsider'),
            });
            await waitForBatchedUpdatesWithAct();
        });
    });

    afterEach(async () => {
        cleanup();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    it('should list only the domain members whose personal details are loaded', async () => {
        // Given a verified domain with three members, one of them without personal details, and a known user outside the domain

        // When the admin opens the Members page
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the table gets a row for each member it can name, with that member's group, and none for the outsider
        const rows = getTableProps().members.map(({accountID, name, login, groupName}) => ({accountID, name, login, groupName}));
        expect(rows).toHaveLength(2);
        expect(rows).toEqual(
            expect.arrayContaining([
                {accountID: MEMBER_ACCOUNT_ID, name: 'Member User', login: MEMBER_LOGIN, groupName: 'Employees'},
                {accountID: OTHER_MEMBER_ACCOUNT_ID, name: 'Other User', login: `other@${DOMAIN_NAME}`, groupName: 'Contractors'},
            ]),
        );
    });

    it('should update a member row when that member is renamed', async () => {
        // Given the Members page is open
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a domain member's display name changes
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[MEMBER_ACCOUNT_ID]: {displayName: 'Renamed Member'}});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the row shows the new name, because the page still follows the personal details of its own members
        const renamedRow = getTableProps().members.find((member) => member.accountID === MEMBER_ACCOUNT_ID);
        expect(renamedRow?.name).toBe('Renamed Member');
    });

    it('should close the selected account with the security group the member is in when the admin confirms', async () => {
        // Given the admin selected one member on the Members page
        renderPage();
        await waitForBatchedUpdatesWithAct();
        act(() => {
            getTableProps().setSelectedMembers?.(new Set([String(MEMBER_ACCOUNT_ID)]));
        });

        // And the member moved to another group while the close account flow was still open
        mockShowCloseAccountModal.mockImplementationOnce(async () => {
            await Onyx.merge(DOMAIN_KEY, {
                [SECURITY_GROUP_KEY]: {shared: {[MEMBER_ACCOUNT_ID]: null}},
                [OTHER_SECURITY_GROUP_KEY]: {shared: {[MEMBER_ACCOUNT_ID]: 'read'}},
            });
            return false;
        });

        // When the admin picks Close account and confirms a safe close
        const closeAccountOption = getTableProps().bulkActionOptions?.find((option) => option.value === CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES.CLOSE_ACCOUNT);
        await act(async () => {
            closeAccountOption?.onSelected?.();
            await waitForBatchedUpdatesWithAct();
        });

        // Then the account is closed with the group the member is in at that moment, so a failed close restores the right membership
        await waitFor(() => expect(closeUserAccount).toHaveBeenCalledTimes(1));
        expect(mockShowCloseAccountModal).toHaveBeenCalledWith(1);
        expect(closeUserAccount).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, MEMBER_LOGIN, MEMBER_ACCOUNT_ID, expect.objectContaining({key: OTHER_SECURITY_GROUP_KEY}), false);

        // And the selection is cleared
        expect(getTableProps().selectedMembers).toEqual(new Set());
    });

    it('submits an approval once and ignores a conflicting denial in the same tick', async () => {
        // Given a reviewable request on the page, rendering it must never approve it on its own
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(approveDomainAccountMergeRequest).not.toHaveBeenCalled();
        const row = getTableProps().mergeRequests?.[0];

        // When both controls are pressed before Onyx can mark the request pending
        await act(async () => {
            row?.approve?.();
            row?.deny?.();
            row?.approve?.();
            await waitForBatchedUpdatesWithAct();
        });

        // Then only the first press is submitted and queue insertion alone shows no growl
        expect(approveDomainAccountMergeRequest).toHaveBeenCalledTimes(1);
        expect(approveDomainAccountMergeRequest).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, MERGE_REQUEST.requestID);
        expect(denyDomainAccountMergeRequest).not.toHaveBeenCalled();
        expect(Growl.success).not.toHaveBeenCalled();
    });

    it('shows the success growl once the approval is confirmed and removes its row', async () => {
        // Given an approval submitted from this page, its growl must wait for server confirmation
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            getTableProps().mergeRequests?.[0]?.approve?.();
            await waitForBatchedUpdatesWithAct();
        });
        expect(Growl.success).not.toHaveBeenCalled();

        // When the backend confirms the approval: successData marks it confirmed and drops the review entry
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {
                accountMergeRequest: {[MERGE_REQUEST.requestID]: null},
                accountMergeRequestApproveSuccess: {[MERGE_REQUEST.requestID]: true},
            });
            await Onyx.merge(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the success growl is shown once at confirmation time, no denial growl fires, and the row is gone
        expect(Growl.success).toHaveBeenCalledTimes(1);
        expect(Growl.success).toHaveBeenCalledWith({bodyText: 'Account merge approved.', position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
        expect(Growl.error).not.toHaveBeenCalled();
        expect(getTableProps().mergeRequests).toEqual([]);
    });

    it('keeps the row with a retryable error and shows no growl when the approval fails', async () => {
        // Given an approval submitted from this page that the backend has not confirmed
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            getTableProps().mergeRequests?.[0]?.approve?.();
            await waitForBatchedUpdatesWithAct();
        });

        // When the backend rejects the approval: failureData clears the pending action, sets an error, and leaves the review entry in place
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {accountMergeRequest: {[MERGE_REQUEST.requestID]: {pendingAction: null}}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${DOMAIN_ACCOUNT_ID}`, {
                accountMergeRequestErrors: {[MERGE_REQUEST.requestID]: {errors: {[DENIAL_ERROR_TIMESTAMP]: 'domain.admins.approveRequestError'}}},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then no success growl is fabricated, the row stays with its retryable error, and pressing approve again resubmits
        expect(Growl.success).not.toHaveBeenCalled();
        const failedRow = getTableProps().mergeRequests?.[0];
        expect(failedRow?.disabled).toBe(false);
        expect(failedRow?.errors).not.toEqual({});
        await act(async () => {
            failedRow?.approve?.();
            await waitForBatchedUpdatesWithAct();
        });
        expect(approveDomainAccountMergeRequest).toHaveBeenCalledTimes(2);
    });

    it('submits an explicit denial once and suppresses duplicate presses', async () => {
        // Given a request the backend authorizes this admin to review
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(denyDomainAccountMergeRequest).not.toHaveBeenCalled();
        const deny = getTableProps().mergeRequests?.[0]?.deny;

        // When the same control is pressed twice before the next render
        await act(async () => {
            deny?.();
            deny?.();
            await waitForBatchedUpdatesWithAct();
        });

        // Then only one denial is submitted and queue insertion alone shows no growl
        expect(denyDomainAccountMergeRequest).toHaveBeenCalledTimes(1);
        expect(denyDomainAccountMergeRequest).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, MERGE_REQUEST.requestID);
        expect(Growl.error).not.toHaveBeenCalled();
    });

    it('shows the danger growl once the denial is confirmed and removes its row', async () => {
        // Given a reviewable request on the page
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the admin denies it, queue insertion alone shows no growl
        const deny = getTableProps().mergeRequests?.[0]?.deny;
        await act(async () => {
            deny?.();
            await waitForBatchedUpdatesWithAct();
        });
        expect(Growl.error).not.toHaveBeenCalled();

        // When the backend confirms the denial: successData marks it confirmed and drops the review entry
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {
                accountMergeRequest: {[MERGE_REQUEST.requestID]: null},
                accountMergeRequestDenySuccess: {[MERGE_REQUEST.requestID]: true},
            });
            await Onyx.merge(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the danger growl is shown once at confirmation time and the row is gone
        expect(Growl.error).toHaveBeenCalledTimes(1);
        expect(Growl.error).toHaveBeenCalledWith({bodyText: 'Account merge denied.', position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
        expect(getTableProps().mergeRequests).toEqual([]);
    });

    it('clears a confirmation marker that landed while away without replaying its growl', async () => {
        // Given a denial that the backend confirmed while the page was unmounted: the marker is persisted but the review entry is already gone
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {accountMergeRequestDenySuccess: {[MERGE_REQUEST.requestID]: true}});

        // When the admin opens Members days later
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then no stale growl fires, and the orphaned marker is cleared so it can never replay
        expect(Growl.error).not.toHaveBeenCalled();
        const pendingActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`);
        expect(pendingActions?.accountMergeRequestDenySuccess?.[MERGE_REQUEST.requestID]).toBeFalsy();
    });

    it('keeps the row with a retryable error and shows no growl when the denial fails', async () => {
        // Given a reviewable request on the page
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the admin denies it
        const deny = getTableProps().mergeRequests?.[0]?.deny;
        await act(async () => {
            deny?.();
            await waitForBatchedUpdatesWithAct();
        });

        // When the backend rejects the denial: failureData clears the pending action, sets an error, and leaves the review entry in place
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {accountMergeRequest: {[MERGE_REQUEST.requestID]: {pendingAction: null}}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${DOMAIN_ACCOUNT_ID}`, {
                accountMergeRequestErrors: {[MERGE_REQUEST.requestID]: {errors: {[DENIAL_ERROR_TIMESTAMP]: 'domain.admins.declineRequestError'}}},
            });
            await waitForBatchedUpdatesWithAct();
        });

        // Then no growl is shown, the row stays with its retryable error, and pressing deny again resubmits
        expect(Growl.error).not.toHaveBeenCalled();
        const failedRow = getTableProps().mergeRequests?.[0];
        expect(failedRow?.keyForList).toBe('merge-request-request-1');
        expect(failedRow?.errors).not.toEqual({});
        await act(async () => {
            failedRow?.deny?.();
            await waitForBatchedUpdatesWithAct();
        });
        expect(denyDomainAccountMergeRequest).toHaveBeenCalledTimes(2);
    });

    it('does not submit a denial for a request that is already pending', async () => {
        // Given a reviewable request whose denial is already in flight, tracked on the pending-actions key the OpenDomainPage response never replaces
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {
            accountMergeRequest: {[MERGE_REQUEST.requestID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When its deny control is pressed
        const deny = getTableProps().mergeRequests?.[0]?.deny;
        await act(async () => {
            deny?.();
            await waitForBatchedUpdatesWithAct();
        });

        // Then no duplicate write is emitted
        expect(denyDomainAccountMergeRequest).not.toHaveBeenCalled();
    });

    it.each([
        {
            description: 'restores member bulk actions',
            selectedKeys: [String(MEMBER_ACCOUNT_ID), 'merge-request-request-1'],
            expectedKeys: [String(MEMBER_ACCOUNT_ID)],
            hasMemberActions: true,
        },
        {description: 'clears the effective selection', selectedKeys: ['merge-request-request-1'], expectedKeys: [], hasMemberActions: false},
        {
            description: 'preserves another selected request',
            selectedKeys: [String(MEMBER_ACCOUNT_ID), 'merge-request-request-1', 'merge-request-request-2'],
            expectedKeys: [String(MEMBER_ACCOUNT_ID), 'merge-request-request-2'],
            hasMemberActions: false,
        },
    ])('should ignore a removed merge request and $description', async ({selectedKeys, expectedKeys, hasMemberActions}) => {
        // Given selected merge requests and members on the open page
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
            await Onyx.set(MERGE_REQUESTS_KEY, {
                [MERGE_REQUEST.requestID]: MERGE_REQUEST,
                [SECOND_REQUEST_ID]: {...MERGE_REQUEST, requestID: SECOND_REQUEST_ID},
            });
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();
        act(() => getTableProps().setSelectedMembers?.(new Set(selectedKeys)));
        expect(getTableProps().selectedMembers).toEqual(new Set(selectedKeys));

        // When the request is approved, denied or expired in another session
        await act(async () => {
            await Onyx.merge(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then counts and bulk actions use only selections that still exist
        expect(getTableProps().selectedMembers).toEqual(new Set(expectedKeys));
        const closeAccountOption = getTableProps().bulkActionOptions?.find((option) => option.value === CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES.CLOSE_ACCOUNT);
        expect(!!closeAccountOption).toBe(hasMemberActions);
    });

    it('deselects a denied request so it cannot block the members bulk actions', async () => {
        // Given a member and a merge request both selected on the open page
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        act(() => getTableProps().setSelectedMembers?.(new Set([String(MEMBER_ACCOUNT_ID), `merge-request-${MERGE_REQUEST.requestID}`])));

        // When the request is denied
        const deny = getTableProps().mergeRequests?.[0]?.deny;
        await act(async () => {
            deny?.();
            await waitForBatchedUpdatesWithAct();
        });

        // Then the request drops out of the selection, leaving only the member so its bulk actions stay available
        expect(denyDomainAccountMergeRequest).toHaveBeenCalledTimes(1);
        expect(getTableProps().selectedMembers).toEqual(new Set([String(MEMBER_ACCOUNT_ID)]));
        const closeAccountOption = getTableProps().bulkActionOptions?.find((option) => option.value === CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES.CLOSE_ACCOUNT);
        expect(!!closeAccountOption).toBe(true);
    });
});
