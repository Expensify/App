/** Covers the member rows the domain Members page builds and the data its bulk close-account action reads when it runs. */
import {act, cleanup, render, waitFor} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsContext} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {closeUserAccount, denyDomainAccountMergeRequest} from '@libs/actions/Domain';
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
    denyDomainAccountMergeRequest: jest.fn(),
}));

jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn()}}));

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
            getTableProps().setSelectedMembers?.([String(MEMBER_ACCOUNT_ID)]);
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
        expect(getTableProps().selectedMembers).toEqual([]);
    });

    it('submits only explicit denial, suppresses duplicate presses and shows the growl only after success', async () => {
        // Given a request the backend authorizes this admin to review
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(denyDomainAccountMergeRequest).not.toHaveBeenCalled();
        expect(Growl.error).not.toHaveBeenCalled();
        const deny = getTableProps().mergeRequests?.[0]?.deny;

        // When the same control is pressed twice before the next render
        await act(async () => {
            await Promise.all([deny?.(), deny?.()]);
        });

        // Then only one denial is submitted and queue insertion does not show a growl
        expect(denyDomainAccountMergeRequest).toHaveBeenCalledTimes(1);
        expect(denyDomainAccountMergeRequest).toHaveBeenCalledWith(DOMAIN_ACCOUNT_ID, MERGE_REQUEST.requestID);
        expect(Growl.error).not.toHaveBeenCalled();

        // When the confirmed API response sets its completion marker
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {accountMergeRequest: {[MERGE_REQUEST.requestID]: {isDenied: true}}});
            await waitForBatchedUpdatesWithAct();
        });

        // Then the danger growl is displayed once and its marker is consumed
        expect(Growl.error).toHaveBeenCalledTimes(1);
        expect(Growl.error).toHaveBeenCalledWith({bodyText: 'Account merge request denied'});
        expect((await Onyx.get(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`))?.accountMergeRequest?.[MERGE_REQUEST.requestID]).toBeFalsy();
    });

    it.each(['removed', 'unauthorized', 'pending'] as const)('does not submit a stale denial when the request is %s', async (state) => {
        // Given an eligible request and a retained callback from its rendered row
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS]);
        await Onyx.set(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: MERGE_REQUEST});
        renderPage();
        await waitForBatchedUpdatesWithAct();
        const deny = getTableProps().mergeRequests?.[0]?.deny;

        // When authoritative state changes before that callback runs
        await act(async () => {
            if (state === 'removed') {
                await Onyx.merge(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: null});
            } else if (state === 'unauthorized') {
                await Onyx.merge(DOMAIN_KEY, {[ADMIN_ACCESS_KEY]: null});
            } else {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, {
                    accountMergeRequest: {[MERGE_REQUEST.requestID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                });
            }
            await deny?.();
        });

        // Then no write or misleading success growl is emitted
        expect(denyDomainAccountMergeRequest).not.toHaveBeenCalled();
        expect(Growl.error).not.toHaveBeenCalled();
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
        act(() => getTableProps().setSelectedMembers?.(selectedKeys));
        expect(getTableProps().selectedMembers).toEqual(selectedKeys);

        // When the request is approved, denied or expired in another session
        await act(async () => {
            await Onyx.merge(MERGE_REQUESTS_KEY, {[MERGE_REQUEST.requestID]: null});
            await waitForBatchedUpdatesWithAct();
        });

        // Then counts and bulk actions use only selections that still exist
        expect(getTableProps().selectedMembers).toEqual(expectedKeys);
        const closeAccountOption = getTableProps().bulkActionOptions?.find((option) => option.value === CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES.CLOSE_ACCOUNT);
        expect(!!closeAccountOption).toBe(hasMemberActions);
    });
});
