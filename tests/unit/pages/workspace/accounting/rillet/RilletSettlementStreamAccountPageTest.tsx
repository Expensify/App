import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';
import type {ListItem} from '@components/SelectionList/types';

import {updateRilletSettlementStreamBankAccount} from '@libs/actions/connections/Rillet';
import Navigation from '@libs/Navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {RilletSettlementStream} from '@src/types/onyx/Policy';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../../../utils/createMock';

type PageProps = {policy: Policy; route: {params: {policyID: string; currency: string}}};

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);

const RilletSettlementStreamAccountPage = require<{default: ComponentType<PageProps>}>('@pages/workspace/accounting/rillet/advanced/RilletSettlementStreamAccountPage').default;

const POLICY_ID = '1';
const WORKSPACE_ACCOUNT_ID = 1234;
const CARD_SETTINGS_KEY = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${WORKSPACE_ACCOUNT_ID}` as const;
const GBP_BANK_ACCOUNT = {id: 'gbp-bank-1', accountCode: '1010', name: 'GBP Checking', currency: CONST.CURRENCY.GBP, status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE};
const GBP_INACTIVE_ACCOUNT = {id: 'gbp-bank-inactive', accountCode: '1011', name: 'Closed GBP', currency: CONST.CURRENCY.GBP, status: CONST.RILLET_ACCOUNT_STATUS.INACTIVE};
const USD_BANK_ACCOUNT = {id: 'usd-bank-1', accountCode: '1000', name: 'USD Checking', currency: CONST.CURRENCY.USD, status: CONST.RILLET_ACCOUNT_STATUS.ACTIVE};

jest.mock('@pages/workspace/AccessOrNotFoundWrapper', () => jest.fn(({children}: {children: ReactNode}) => children));

jest.mock('@components/ScreenWrapper', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));

jest.mock('@components/Header', () => {
    const Header = ({children}: {children: ReactNode}) => children;
    Header.BackButton = () => null;
    Header.Title = () => null;
    return {
        __esModule: true,
        default: Header,
    };
});

jest.mock('@components/OfflineWithFeedback', () => ({
    __esModule: true,
    default: ({children}: {children: ReactNode}) => children,
}));

jest.mock('@components/SelectionList', () => jest.fn(() => null));

jest.mock('@components/SelectionList/ListItem/SingleSelectListItem', () => () => null);

jest.mock('@components/BlockingViews/BlockingView', () => () => null);

jest.mock('@components/ErrorMessageRow', () => () => null);

jest.mock('@components/Text', () => () => null);

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key}),
}));

jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => ({Telescope: 1}),
}));

jest.mock('@hooks/useSelectionListSearch', () => ({
    __esModule: true,
    default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}}),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn()},
}));

jest.mock('@libs/actions/connections/Rillet', () => ({
    updateRilletSettlementStreamBankAccount: jest.fn(),
    clearRilletErrorField: jest.fn(),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: jest.fn(() => false)},
}));

function buildPolicy(stream: RilletSettlementStream = {}, areExpensifyCardsEnabled = true): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        policyAccountID: WORKSPACE_ACCOUNT_ID,
        areExpensifyCardsEnabled,
        connections: {
            rillet: {
                config: {sync: {settlementStreams: {[CONST.RILLET_SETTLEMENT_STREAM.GBP]: stream}}},
                data: {bankAccounts: [GBP_BANK_ACCOUNT, GBP_INACTIVE_ACCOUNT, USD_BANK_ACCOUNT]},
            },
        },
    });
}

function renderPicker(currency: string, stream?: RilletSettlementStream, areExpensifyCardsEnabled = true) {
    render(
        <RilletSettlementStreamAccountPage
            policy={buildPolicy(stream, areExpensifyCardsEnabled)}
            route={{params: {policyID: POLICY_ID, currency}}}
        />,
    );
    const accessProps = jest.mocked(AccessOrNotFoundWrapper).mock.calls.at(-1)?.[0];
    const selectionListProps = jest.mocked(SelectionList).mock.calls.at(-1)?.[0];
    if (!accessProps || !selectionListProps) {
        throw new Error('Expected AccessOrNotFoundWrapper and SelectionList to render');
    }
    return {accessProps, selectionListProps};
}

function getOption(data: ListItem[], accountID: string) {
    const option = data.find((item) => item.keyForList === accountID);
    if (!option) {
        throw new Error('Expected the bank account to be listed');
    }
    return option;
}

describe('RilletSettlementStreamAccountPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.set(CARD_SETTINGS_KEY, {preferredPolicy: POLICY_ID, GB: {paymentBankAccountID: 123, currency: CONST.CURRENCY.GBP}});
    });

    it('lists only active bank accounts in the stream currency and saves the selection', () => {
        // Given the GBP bank account picker for a workspace with GBP, inactive GBP, and USD bank accounts
        const {accessProps, selectionListProps} = renderPicker(CONST.CURRENCY.GBP);

        // Then only the active GBP bank account is offered
        expect(accessProps.shouldBeBlocked).toBe(false);
        expect(selectionListProps.data.map((item) => item.keyForList)).toEqual([GBP_BANK_ACCOUNT.id]);

        // When the admin selects the GBP bank account
        act(() => selectionListProps.onSelectRow(getOption(selectionListProps.data, GBP_BANK_ACCOUNT.id)));
        expect(updateRilletSettlementStreamBankAccount).not.toHaveBeenCalled();
        act(() => jest.mocked(SelectionList).mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then it is saved under the GBP stream and navigation returns to the Rillet advanced page
        expect(updateRilletSettlementStreamBankAccount).toHaveBeenCalledWith(POLICY_ID, CONST.RILLET_SETTLEMENT_STREAM.GBP, GBP_BANK_ACCOUNT.id, undefined);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_RILLET_ADVANCED.getRoute(POLICY_ID));
    });

    it('blocks a link to an unsupported currency', () => {
        // Given the currency comes from the route URL

        // When the picker opens for USD, which is not a UK/EU settlement stream
        const {accessProps, selectionListProps} = renderPicker(CONST.CURRENCY.USD);

        // Then the page is blocked with no options so an edited link cannot write an unsupported stream
        expect(accessProps.shouldBeBlocked).toBe(true);
        expect(selectionListProps.data).toEqual([]);
    });

    it('blocks the picker of a stream the workspace cannot set up', () => {
        // Given a workspace whose UK/EU cards settle in GBP, so EUR is not available

        // When a link opens the EUR bank account picker
        const {accessProps} = renderPicker(CONST.CURRENCY.EUR);

        // Then it is blocked, matching how the advanced page hides the EUR section
        expect(accessProps.shouldBeBlocked).toBe(true);
    });

    it('blocks the account picker for an enabled stream after Expensify Cards are disabled', () => {
        // Given an enabled GBP stream with a saved account
        const stream = {enabled: true, bankAccountID: GBP_BANK_ACCOUNT.id};

        // When an admin opens the picker directly after the workspace disables Cards
        const {accessProps} = renderPicker(CONST.CURRENCY.GBP, stream, false);

        // Then the admin cannot select a replacement account
        expect(accessProps.shouldBeBlocked).toBe(true);
    });

    it('keeps Save disabled without navigating when re-selecting the saved bank account', () => {
        // Given the GBP picker where the active GBP bank account is already selected
        const {selectionListProps} = renderPicker(CONST.CURRENCY.GBP, {bankAccountID: GBP_BANK_ACCOUNT.id});

        // When the admin selects the same bank account again
        act(() => selectionListProps.onSelectRow(getOption(selectionListProps.data, GBP_BANK_ACCOUNT.id)));

        // Then it returns to the advanced page without issuing a redundant update
        expect(updateRilletSettlementStreamBankAccount).not.toHaveBeenCalled();
        expect(jest.mocked(SelectionList).mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(true);
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });
});
