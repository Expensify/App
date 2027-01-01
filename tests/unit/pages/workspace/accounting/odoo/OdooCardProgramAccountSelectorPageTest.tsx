import {render} from '@testing-library/react-native';

import {updateOdooCardProgramAccount} from '@libs/actions/connections/Odoo';

import OdooCardProgramAccountSelectorPage from '@pages/workspace/accounting/odoo/export/OdooCardProgramAccountSelectorPage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {CombinedCardFeed} from '@src/types/onyx/CardFeeds';
import type {OdooAccount} from '@src/types/onyx/Policy';

import React from 'react';

import createRandomPolicy from '../../../../../utils/collections/policies';
import createMock from '../../../../../utils/createMock';

type CapturedRow = {value: string; text: string; isSelected: boolean};

const FEED = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
const FEED_WITH_DOMAIN_ID = `${FEED}${CONST.COMPANY_CARD.FEED_KEY_SEPARATOR}1` as const;
const POLICY_ID = 'policy-1';
let mockPolicy = createMock<Policy>({});
const mockCardFeeds = {[FEED_WITH_DOMAIN_ID]: createMock<CombinedCardFeed>({feed: FEED})};

type OdooCardProgramAccountSelectorPageProps = React.ComponentProps<typeof OdooCardProgramAccountSelectorPage>;

// Capture the rows and the select handler so the tests can check the picker without rendering the list
let mockListedAccounts: CapturedRow[] = [];
let mockSelectRow: ((item: CapturedRow) => void) | undefined;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({})}));
jest.mock('@hooks/useSelectionListSearch', () => (data: unknown[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@hooks/useCardFeeds', () => () => [mockCardFeeds]);
jest.mock('@hooks/useCardsLists', () => () => [{}]);
jest.mock('@libs/CardFeedUtils', () => ({findMatchingCards: () => [{cardID: 1}]}));
jest.mock('@libs/CardUtils', () => ({getCustomOrFormattedFeedName: () => 'Visa'}));
jest.mock('@libs/ListUtils', () => ({sortDefaultToTop: (data: unknown[]) => data, clearTrailingDefaultSeparator: (data: unknown[]) => data}));
jest.mock('@libs/actions/connections/Odoo', () => ({clearOdooErrorField: jest.fn(), updateOdooCardProgramAccount: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => (props: Record<string, unknown>) => (
    <WrappedComponent
        // eslint-disable-next-line react/jsx-props-no-spreading -- The mock forwards the route the test renders the page with
        {...props}
        policy={mockPolicy}
    />
));
jest.mock('@components/SelectionScreen', () => ({data, onSelectRow}: {data: CapturedRow[]; onSelectRow: (item: CapturedRow) => void}) => {
    mockListedAccounts = data.map(({value, text, isSelected}) => ({value, text, isSelected}));
    mockSelectRow = onSelectRow;
    return null;
});

function createAccount(id: string, type: string): OdooAccount {
    return {id, code: id, name: `Account ${id}`, displayName: `${id} Account ${id}`, type, isReconcilable: false};
}

function renderPage(cardProgramAccounts?: Record<string, string>) {
    mockPolicy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        id: POLICY_ID,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The picker only reads the accounts and the account settings, so the rest of the connection config is left out.
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                config: {export: {creditCardAccountID: 'card', cardProgramAccounts}},
                data: {accounts: [createAccount('card', CONST.ODOO_ACCOUNT_TYPE.CREDIT_CARD), createAccount('bank', CONST.ODOO_ACCOUNT_TYPE.BANK_AND_CASH)]},
            },
        } as Policy['connections'],
    };
    render(<OdooCardProgramAccountSelectorPage {...createMock<OdooCardProgramAccountSelectorPageProps>({route: {params: {policyID: POLICY_ID, feed: FEED_WITH_DOMAIN_ID}}})} />);
}

describe('OdooCardProgramAccountSelectorPage', () => {
    beforeEach(() => {
        mockListedAccounts = [];
        mockSelectRow = undefined;
        jest.clearAllMocks();
    });

    it('marks the company card account as the default and selects it for a feed without its own account', () => {
        // Given a card feed that has no account of its own
        renderPage();

        // When the admin opens the feed's account picker
        // Then the company card account is labeled as the default and selected, because that's where the feed's expenses export
        expect(mockListedAccounts).toEqual([
            {value: 'card', text: 'common.default - card Account card', isSelected: true},
            {value: 'bank', text: 'bank Account bank', isSelected: false},
        ]);
    });

    it("clears the feed's own account when the admin picks the default", () => {
        // Given a card feed that exports to its own bank account
        renderPage({[FEED]: 'bank'});

        // When the admin picks the company card account
        mockSelectRow?.({value: 'card', text: 'common.default - card Account card', isSelected: false});

        // Then an empty account is saved so the feed follows the company card account again, and the old account is kept for the failure data
        expect(updateOdooCardProgramAccount).toHaveBeenCalledWith(POLICY_ID, FEED, '', 'bank');
    });
});
