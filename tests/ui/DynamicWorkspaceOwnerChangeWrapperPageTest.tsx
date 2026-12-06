import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {setHasRadio} from '@libs/NetworkState';

import type {SettingsNavigatorParamList} from '@navigation/types';

import DynamicWorkspaceOwnerChangeWrapperPage from '@pages/workspace/members/DynamicWorkspaceOwnerChangeWrapperPage';

import {addSubscriptionPaymentCard} from '@userActions/PaymentMethods';
import {checkBulkTransferPolicyBillingOwner, clearWorkspaceOwnerChangeFlow, queueBulkTransferPolicyBillingOwner, requestWorkspaceOwnerChange} from '@userActions/Policy/Member';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {SubscriptionTransfer} from '@src/types/onyx/BillingTakeoverPolicies';
import type Policy from '@src/types/onyx/Policy';

import type * as NativeNavigation from '@react-navigation/native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockIsFocused = true;
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => mockIsFocused,
    useNavigationState: () => false,
    usePreventRemove: () => {},
}));
jest.mock('@src/hooks/useResponsiveLayout');
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({__esModule: true, default: () => ({didScreenTransitionEnd: true})}));
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));
jest.mock('@hooks/useScreenBoundDynamicRoute', () => jest.fn(() => (path: string) => path));
jest.mock('@hooks/useNavigateToCardAuthenticationOnLink', () => jest.fn());
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'admin@example.com'}));
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: React.PropsWithChildren) =>
            children,
);
jest.mock('@pages/workspace/members/WorkspaceOwnerPaymentCardForm', () => {
    const Text = jest.requireActual<{default: React.ComponentType<React.PropsWithChildren<{onPress: () => void}>>}>('@components/Text').default;
    return ({onAddPaymentCard}: {onAddPaymentCard?: (cardData: Record<string, string>) => void}) => (
        <Text onPress={() => onAddPaymentCard?.({cardNumber: '4242424242424242', currency: 'USD'})}>Save card</Text>
    );
});
jest.mock('@userActions/PaymentMethods', () => ({
    addSubscriptionPaymentCard: jest.fn(),
}));
jest.mock('@userActions/Policy/Member', () => ({
    checkBulkTransferPolicyBillingOwner: jest.fn(),
    queueBulkTransferPolicyBillingOwner: jest.fn(),
    requestWorkspaceOwnerChange: jest.fn(),
    clearWorkspaceOwnerChangeFlow: jest.fn(),
}));

type OwnerChangePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_CHECK>;

const mockCheckBulkTransferPolicyBillingOwner = jest.mocked(checkBulkTransferPolicyBillingOwner);

const CURRENT_USER_ACCOUNT_ID = 1;
const OWNER_ACCOUNT_ID = 2;
const OWNER_EMAIL = 'owner@example.com';
const SECOND_POLICY_ID = '2';

function setOffline(isOffline: boolean) {
    act(() => setHasRadio(!isOffline));
}

function createOwnerPolicy(id: string, overrides: Partial<Policy> = {}): Policy {
    return createMock<Policy>({
        id,
        name: `Workspace ${id}`,
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: OWNER_EMAIL,
        ownerAccountID: OWNER_ACCOUNT_ID,
        ...overrides,
    });
}

async function answerCheck(policyIDs: string[], subscriptionTransfers: Record<string, SubscriptionTransfer> = {}) {
    const checkID = mockCheckBulkTransferPolicyBillingOwner.mock.calls.at(-1)?.[1];
    await Onyx.set(ONYXKEYS.BILLING_TAKEOVER_POLICIES, {checkID, policyIDs, subscriptionTransfers, isLoading: false});
    await waitForBatchedUpdatesWithAct();
}

async function setPolicies(...policies: Policy[]) {
    await Promise.all(policies.map((policy) => Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy)));
}

function renderOwnerChangePage(error: ValueOf<typeof CONST.POLICY.OWNERSHIP_ERRORS> = CONST.POLICY.OWNERSHIP_ERRORS.AMOUNT_OWED) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <DynamicWorkspaceOwnerChangeWrapperPage
                route={{
                    key: 'ownerChange',
                    name: SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_CHECK,
                    params: {policyID: '1', accountID: CURRENT_USER_ACCOUNT_ID, error},
                }}
                navigation={createMock<OwnerChangePageProps['navigation']>({})}
            />
        </ComposeProviders>,
    );
}

describe('DynamicWorkspaceOwnerChangeWrapperPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.restoreAllMocks();
        jest.clearAllMocks();
        jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        jest.spyOn(Navigation, 'setParams').mockImplementation(() => {});
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'admin@example.com'});
        await Onyx.set(ONYXKEYS.HAS_LOADED_APP, true);
        setOffline(false);
        mockIsFocused = true;
        mockCheckBulkTransferPolicyBillingOwner.mockImplementation((policyIDs, checkID) => {
            Onyx.set(ONYXKEYS.BILLING_TAKEOVER_POLICIES, {checkID, isLoading: true});
        });
    });

    it('offers to take over all of the owner workspaces when the user can take over billing for them together', async () => {
        // Given the owner has two paid workspaces the user is an admin on, and the server can take over both together
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_EMAIL, displayName: 'Test Card'}});

        // When the user opens the transfer flow for the first workspace
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck(['1', '2']);

        // Then nothing is transferred yet, and the user is asked whether to take over both of the owner's workspaces
        expect(mockCheckBulkTransferPolicyBillingOwner).toHaveBeenCalledWith(['1', '2'], expect.any(String));
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
        expect(screen.getByText(/^Test Card owns 2 workspaces where you're an admin/)).toBeOnTheScreen();
        expect(screen.getByText('Yes, all 2')).toBeOnTheScreen();

        // When the user takes over all of them
        fireEvent.press(screen.getByText('Yes, all 2'));

        // Then billing for both is taken over together
        expect(queueBulkTransferPolicyBillingOwner).toHaveBeenCalledWith('1', ['1', '2'], false);
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
    });

    it('keeps loading after taking over all workspaces until the success page opens', async () => {
        // Given the user is asked whether to take over both of the owner's workspaces
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck(['1', '2']);

        // When the user takes over both and the transfer is queued
        fireEvent.press(screen.getByText('Yes, all 2'));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: true});
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: false, isChangeOwnerSuccessful: true, changeOwnerPolicyCount: 2});
        await waitForBatchedUpdatesWithAct();

        // Then the question doesn't come back while the success page opens
        expect(screen.queryByText('Yes, all 2')).not.toBeOnTheScreen();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
    });

    it('shows the confirmation step when taking over all workspaces needs one', async () => {
        // Given the user is asked whether to take over both of the owner's workspaces
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck(['1', '2']);

        // When the user takes over both and the server answers with a step to confirm
        fireEvent.press(screen.getByText('Yes, all 2'));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: true});
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: false, isChangeOwnerFailed: true, errorFields: {changeOwner: {[CONST.POLICY.OWNERSHIP_ERRORS.AMOUNT_OWED]: 'error'}}});
        await waitForBatchedUpdatesWithAct();

        // Then the step shows instead of loading forever
        expect(Navigation.setParams).toHaveBeenCalledWith({error: CONST.POLICY.OWNERSHIP_ERRORS.AMOUNT_OWED});
        expect(screen.getByText('Outstanding balance')).toBeOnTheScreen();
    });

    it('starts a new transfer when an earlier transfer of this workspace finished', async () => {
        // Given an earlier transfer finished while the user was away, so the workspace is still marked as transferred
        await setPolicies(createOwnerPolicy('1', {isChangeOwnerSuccessful: true}), createOwnerPolicy('2'));

        // When the user opens the transfer flow again
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck([]);

        // Then a new transfer starts instead of the success page opening
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CURRENT_USER_ACCOUNT_ID, 'admin@example.com');
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('continues with this workspace only when the user picks it', async () => {
        // Given the user is asked whether to take over both of the owner's workspaces
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck(['1', '2']);

        // When the user picks just this workspace
        fireEvent.press(screen.getByText('No, just this one'));
        await waitForBatchedUpdatesWithAct();

        // Then only this workspace goes through the usual transfer
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CURRENT_USER_ACCOUNT_ID, 'admin@example.com');
        expect(queueBulkTransferPolicyBillingOwner).not.toHaveBeenCalled();
        expect(screen.queryByText('No, just this one')).not.toBeOnTheScreen();
    });

    it('transfers this workspace without asking when the server can only take over this one', async () => {
        // Given the user isn't an admin on all of the owner's workspaces, so the server returns only this one
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));

        // When the user opens the transfer flow
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck([]);

        // Then the usual transfer runs, so its duplicate subscription step can explain why
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CURRENT_USER_ACCOUNT_ID, 'admin@example.com');
        expect(screen.queryByText('No, just this one')).not.toBeOnTheScreen();
    });

    it('skips the check when the owner has no other workspace the user is an admin on', async () => {
        // Given the owner's only other paid workspace is one the user isn't an admin on
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2', {role: CONST.POLICY.ROLE.USER}));

        // When the user opens the transfer flow
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();

        // Then the usual transfer starts right away
        expect(mockCheckBulkTransferPolicyBillingOwner).not.toHaveBeenCalled();
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CURRENT_USER_ACCOUNT_ID, 'admin@example.com');
    });

    it('offers to take over the annual subscription together with the last workspace', async () => {
        // Given the owner is on an annual subscription, so taking over their last workspace takes it over too
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck(['1', SECOND_POLICY_ID], {[SECOND_POLICY_ID]: {ownerUserCount: 5, totalUserCount: 8, endDate: '2027-01-01'}});

        // Then the step says how much the user's subscription grows
        expect(screen.getByText(/increase your subscription size by 5 members making your new subscription size 8/)).toBeOnTheScreen();

        // When the user takes over all of them
        fireEvent.press(screen.getByText('Yes, all 2'));

        // Then the transfer takes over the annual subscription too
        expect(queueBulkTransferPolicyBillingOwner).toHaveBeenCalledWith('1', ['1', '2'], true);
    });

    it('ignores the answer an earlier check left behind', async () => {
        // Given an earlier check said both workspaces could be taken over together
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        await Onyx.set(ONYXKEYS.BILLING_TAKEOVER_POLICIES, {policyIDs: ['1', '2']});

        // When the user opens the transfer flow
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();

        // Then the page runs a new check instead of offering what the earlier one said
        expect(mockCheckBulkTransferPolicyBillingOwner).toHaveBeenCalledWith(['1', '2'], expect.any(String));
        expect(screen.queryByText('Yes, all 2')).not.toBeOnTheScreen();

        // When this check only returns this workspace
        await answerCheck([]);

        // Then the usual transfer runs instead of the question
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CURRENT_USER_ACCOUNT_ID, 'admin@example.com');
        expect(screen.queryByText('Yes, all 2')).not.toBeOnTheScreen();
    });

    it.each([false, true])('shows the offline blocking view instead of a pending transfer spinner (has other workspaces: %s)', async (hasOtherWorkspaces) => {
        // Given the user is offline and a queued transfer is still loading
        setOffline(true);
        await setPolicies(createOwnerPolicy('1', {isLoading: true}));
        if (hasOtherWorkspaces) {
            await setPolicies(createOwnerPolicy('2'));
        }

        // When the user opens the transfer flow
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();

        // Then the offline message replaces the spinner without queuing another transfer
        expect(screen.getByText('You appear to be offline.')).toBeOnTheScreen();
        expect(screen.getByText('This feature requires an active internet connection.')).toBeOnTheScreen();
        expect(screen.UNSAFE_queryByType(ActivityIndicator)).toBeNull();
        expect(mockCheckBulkTransferPolicyBillingOwner).not.toHaveBeenCalled();
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();

        // When the user leaves the offline flow using the back button
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        fireEvent.press(screen.getByLabelText('Back'));

        // Then back navigation remains available outside the blocking view
        expect(clearWorkspaceOwnerChangeFlow).toHaveBeenCalledWith('1');
        expect(Navigation.goBack).toHaveBeenCalledWith('');
    });

    it.each([false, true])('waits for connectivity and any bulk question before requesting a transfer (has other workspaces: %s)', async (hasOtherWorkspaces) => {
        // Given an offline visit must not queue a transfer
        setOffline(true);
        await setPolicies(createOwnerPolicy('1'));
        if (hasOtherWorkspaces) {
            await setPolicies(createOwnerPolicy('2'));
        }
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();

        // When connectivity returns while the user is still on the page
        setOffline(false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace A'});
        await waitForBatchedUpdatesWithAct();

        if (hasOtherWorkspaces) {
            // An offline visit must not bypass a question that the online check would offer
            expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
            expect(mockCheckBulkTransferPolicyBillingOwner).toHaveBeenCalledTimes(1);
            await answerCheck(['1', '2']);
            expect(screen.getByText('Yes, all 2')).toBeOnTheScreen();
            expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
            fireEvent.press(screen.getByText('No, just this one'));
        }

        // Then the deferred request starts exactly once, even when its result causes another render
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledTimes(1);
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledWith(expect.objectContaining({id: '1'}), CURRENT_USER_ACCOUNT_ID, 'admin@example.com');
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: true});
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: false, errorFields: {changeOwner: {[CONST.POLICY.OWNERSHIP_ERRORS.AMOUNT_OWED]: 'error'}}});
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText('You appear to be offline.')).not.toBeOnTheScreen();
        expect(screen.getByText('Outstanding balance')).toBeOnTheScreen();
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledTimes(1);
    });

    it('does not request a transfer after leaving the offline page and reconnecting', async () => {
        // Given the offline check would otherwise allow an automatic transfer
        setOffline(true);
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        const {unmount} = renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        expect(mockCheckBulkTransferPolicyBillingOwner).not.toHaveBeenCalled();
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();

        // When the user leaves before connectivity returns
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        fireEvent.press(screen.getByLabelText('Back'));
        unmount();
        setOffline(false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: false});
        await waitForBatchedUpdatesWithAct();

        // Then no ownership write was queued for reconnection to send
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
    });

    it.each([false, true])('keeps an unanswered bulk question after reconnecting on another workspace (shared check replaced: %s)', async (shouldReplaceCheck) => {
        // Given this visit has offered a subscription transfer but the user has not answered
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        await answerCheck(['1', '2'], {[SECOND_POLICY_ID]: {ownerUserCount: 5, totalUserCount: 8, endDate: '2027-01-01'}});
        expect(screen.getByText('Yes, all 2')).toBeOnTheScreen();

        // When navigation retains this page offline, possibly alongside another transfer visit
        setOffline(true);
        mockIsFocused = false;
        if (shouldReplaceCheck) {
            await Onyx.set(ONYXKEYS.BILLING_TAKEOVER_POLICIES, {checkID: 'anotherVisit', policyIDs: [], isLoading: false});
        } else {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace A'});
        }
        await waitForBatchedUpdatesWithAct();
        setOffline(false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace A'});
        await waitForBatchedUpdatesWithAct();

        // Then reconnecting cannot transfer or navigate from a hidden page
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
        expect(queueBulkTransferPolicyBillingOwner).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(Navigation.setParams).not.toHaveBeenCalled();

        // When the user returns, the original unanswered question still requires an explicit choice
        mockIsFocused = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace 1'});
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('Yes, all 2')).toBeOnTheScreen();
        expect(screen.getByText(/increase your subscription size by 5 members making your new subscription size 8/)).toBeOnTheScreen();
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
        fireEvent.press(screen.getByText('Yes, all 2'));
        expect(queueBulkTransferPolicyBillingOwner).toHaveBeenCalledWith('1', ['1', '2'], true);
    });

    it('does not start an automatic transfer when an unfocused single-workspace page reconnects', async () => {
        // Given navigation retains an offline transfer page rather than unmounting it
        setOffline(true);
        await setPolicies(createOwnerPolicy('1'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();

        // When the user reconnects from another workspace
        mockIsFocused = false;
        setOffline(false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace A'});
        await waitForBatchedUpdatesWithAct();

        // Then only returning to the transfer page can start its automatic request
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
        mockIsFocused = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace 1'});
        await waitForBatchedUpdatesWithAct();
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledTimes(1);
    });

    it('waits for focus before acting on a bulk-check answer', async () => {
        // Given a check was started before the user navigated away
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();
        mockIsFocused = false;

        // When the server allows only this workspace while its transfer page is hidden
        await answerCheck([]);

        // Then the retained page cannot start a transfer until it is visible again
        expect(requestWorkspaceOwnerChange).not.toHaveBeenCalled();
        mockIsFocused = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace A'});
        await waitForBatchedUpdatesWithAct();
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledTimes(1);
    });

    it('does not navigate to a completed transfer until its page regains focus', async () => {
        // Given an online transfer has already started
        await setPolicies(createOwnerPolicy('1'));
        renderOwnerChangePage();
        await waitForBatchedUpdatesWithAct();

        // When it loads and finishes after the user navigates to another workspace
        mockIsFocused = false;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: true});
        await waitForBatchedUpdatesWithAct();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {isLoading: false, isChangeOwnerSuccessful: true});
        await waitForBatchedUpdatesWithAct();

        // Then background completion cannot replace the other workspace's page
        expect(Navigation.navigate).not.toHaveBeenCalled();
        mockIsFocused = true;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Workspace A'});
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(requestWorkspaceOwnerChange).toHaveBeenCalledTimes(1);
    });

    it('asks about all of the owner workspaces once the user saves a billing card', async () => {
        // Given the user has no billing card, so the check fails and the card form shows
        await setPolicies(createOwnerPolicy('1'), createOwnerPolicy('2'));
        renderOwnerChangePage(CONST.POLICY.OWNERSHIP_ERRORS.NO_BILLING_CARD);
        await waitForBatchedUpdatesWithAct();
        await answerCheck([]);

        // When the user saves a card
        fireEvent.press(screen.getByText('Save card'));
        await waitForBatchedUpdatesWithAct();

        // Then the card is saved without taking over this workspace, and the check runs again
        expect(addSubscriptionPaymentCard).toHaveBeenCalledTimes(1);
        expect(mockCheckBulkTransferPolicyBillingOwner).toHaveBeenCalledTimes(2);

        // When the new check returns both workspaces
        await answerCheck(['1', '2']);

        // Then the user is asked whether to take over both instead of seeing the card form
        expect(screen.getByText('Yes, all 2')).toBeOnTheScreen();
        expect(screen.queryByText('Save card')).not.toBeOnTheScreen();
    });
});
