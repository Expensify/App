import {render, screen} from '@testing-library/react-native';

import type {WorkspaceExpensifyCardTableRowData} from '@components/Tables/WorkspaceExpensifyCardsTable';

import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';

import type {WorkspaceSplitNavigatorParamList} from '@navigation/types';

import WorkspaceExpensifyCardListPage from '@pages/workspace/expensifyCard/WorkspaceExpensifyCardListPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {Card, ExpensifyCardSettings, Policy, WorkspaceCardsList} from '@src/types/onyx';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const policyID = 'policy123';
const fundID = 100;
const adminAccountID = 1;
const cardholderAccountID = 2;
const freezerAccountID = 3;
const cardholderLogin = 'cardholder@example.com';
const route = createMock<PlatformStackRouteProp<WorkspaceSplitNavigatorParamList, typeof SCREENS.WORKSPACE.EXPENSIFY_CARD>>({params: {policyID}});
const card = createMock<Card>({
    cardID: 10,
    accountID: cardholderAccountID,
    bank: CONST.EXPENSIFY_CARD.BANK,
    state: CONST.EXPENSIFY_CARD.STATE.OPEN,
    nameValuePairs: {cardTitle: 'Ops card', frozen: {byAccountID: freezerAccountID, date: '2026-11-30 10:00:00'}},
});
const cardsList = createMock<WorkspaceCardsList>({[card.cardID]: card});

jest.mock('@components/Button', () => {
    const {Text, View} = jest.requireActual<typeof ReactNative>('react-native');
    function MockButton({children}: {children: React.ReactNode}) {
        return <View>{children}</View>;
    }
    function MockButtonText({children}: {children: React.ReactNode}) {
        return <Text>{children}</Text>;
    }
    MockButton.Icon = () => null;
    MockButton.Text = MockButtonText;
    return {__esModule: true, default: MockButton};
});
jest.mock('@components/ButtonWithDropdownMenu', () => () => null);
jest.mock('@components/CardFeedIcon', () => () => null);
jest.mock('@components/DelegateNoAccessModalProvider', () => ({useDelegateNoAccessActions: () => ({}), useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false})}));
jest.mock('@components/FeedSelector', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <Text>FeedSelector</Text>;
});
jest.mock(
    '@components/Header/composed/HeaderCentralPane',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/LockedAccountModalProvider', () => ({useLockedAccountActions: () => ({}), useLockedAccountState: () => ({isAccountLocked: false})}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
// The real table needs a FlashList and text measurement; the rows the page builds are what this test checks
jest.mock('@components/Tables/WorkspaceExpensifyCardsTable', () => {
    const {Text, View} = jest.requireActual<typeof ReactNative>('react-native');
    return ({cards, headerComponent}: {cards: WorkspaceExpensifyCardTableRowData[]; headerComponent?: React.ReactElement}) => (
        <View>
            {headerComponent}
            {cards.map((row) => (
                <View key={row.keyForList}>
                    <Text>{`cardholder:${row.cardholder?.displayName ?? ''}`}</Text>
                    <Text>{`frozenBy:${row.frozenByDisplayName ?? ''}`}</Text>
                </View>
            ))}
        </View>
    );
});
jest.mock('@hooks/useAndroidBackButtonHandler', () => () => {});
jest.mock('@hooks/useCleanupSelectedOptions', () => () => {});
jest.mock('@hooks/useConfirmModal', () => ({__esModule: true, default: () => ({showConfirmModal: jest.fn()})}));
jest.mock('@hooks/useCurrencyForExpensifyCard', () => () => 'USD');
jest.mock('@hooks/useCurrencyList', () => ({useCurrencyListActions: () => ({convertToDisplayString: jest.fn()})}));
jest.mock('@hooks/useEmptyViewHeaderHeight', () => () => 0);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({Plus: 'Plus'})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, formatPhoneNumber: (phone: string) => phone}));
jest.mock('@hooks/useMobileSelectionMode', () => () => false);
jest.mock('@hooks/usePersonalDetailByLogin', () => ({usePersonalDetailsByLogins: () => ({[cardholderLogin]: {accountID: cardholderAccountID, login: cardholderLogin}})}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: true}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: false, isMediumScreenWidth: false, isInLandscapeMode: false}));
jest.mock('@hooks/useShouldDisplayButtonsInSeparateLine', () => () => false);
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useWindowDimensions', () => () => ({windowHeight: 800}));

function renderPage() {
    render(
        <WorkspaceExpensifyCardListPage
            route={route}
            cardsList={cardsList}
            fundID={fundID}
        />,
    );
}

describe('WorkspaceExpensifyCardListPage reads', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: adminAccountID, email: 'admin@example.com'});
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            createMock<Policy>({
                id: policyID,
                role: CONST.POLICY.ROLE.ADMIN,
                policyAccountID: fundID,
                employeeList: {[cardholderLogin]: {email: cardholderLogin}},
            }),
        );
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [cardholderAccountID]: {accountID: cardholderAccountID, login: cardholderLogin, displayName: 'Carol Holder'},
            [freezerAccountID]: {accountID: freezerAccountID, login: 'freezer@example.com', displayName: 'Fred Freezer'},
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the feed selector when the admin has a configured Expensify Card feed', async () => {
        // Given a US feed with a settlement account that backs the workspace the user admins
        await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${fundID}`, createMock<ExpensifyCardSettings>({[CONST.COUNTRY.US]: {paymentBankAccountID: 5}}));

        // When the card list renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the page selects that feed from the policies and shows the feed selector
        expect(screen.getByText('FeedSelector')).toBeOnTheScreen();
    });

    it('should hide the feed selector when no Expensify Card feed is configured', async () => {
        // Given no card settings, so the admin has no feed to pick from

        // When the card list renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then there is nothing to switch between, so the feed selector stays hidden
        expect(screen.queryByText('FeedSelector')).not.toBeOnTheScreen();
    });

    it('should show the cardholder and frozen-by names of the listed cards', async () => {
        // Given a frozen card whose holder and freezer both have personal details

        // When the card list renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the page reads personal details for both accounts, since it no longer reads the whole list
        expect(screen.getByText('cardholder:Carol Holder')).toBeOnTheScreen();
        expect(screen.getByText('frozenBy:Fred Freezer')).toBeOnTheScreen();
    });
});
