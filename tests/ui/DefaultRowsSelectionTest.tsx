/**
 * The default tax rates and the default card rule can't be selected, but their rows open. The arrow keys skip a row whose
 * data is `disabled`, so the pages have to use `isSelectionDisabled` for them.
 */
import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import type {TableData} from '@components/Table/types';

import RulesCardRestrictionsTab from '@pages/workspace/rules/tabs/RulesCardRestrictionsTab';
import WorkspaceTaxesPage from '@pages/workspace/taxes/WorkspaceTaxesPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockTable = jest.fn<null, [{taxes?: TableData[]; rulesData?: TableData[]}]>(() => null);

jest.mock('@components/Tables/WorkspaceTaxesTable', () => (props: Parameters<typeof mockTable>[0]) => mockTable(props));
jest.mock('@components/Tables/WorkspaceSpendRulesTable', () => (props: Parameters<typeof mockTable>[0]) => mockTable(props));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useFocusEffect: jest.fn(),
    useNavigation: jest.fn(() => ({navigate: jest.fn(), addListener: jest.fn(() => jest.fn())})),
    useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
}));

// The real wrappers inject the policy and check access. The test passes the policy itself.
jest.mock('@pages/workspace/withPolicyAndFullscreenLoading', () => (component: unknown) => component);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
// A deleted rate only stays in the table while offline
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: true})));
jest.mock('@components/Header/composed/HeaderCentralPane', () => jest.fn(() => null));

const POLICY_ID = 'policy1';

const policy: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
    id: POLICY_ID,
    areExpensifyCardsEnabled: true,
    taxRates: {
        name: 'Tax',
        defaultExternalID: 'default',
        foreignTaxDefault: 'default',
        defaultValue: '0%',
        taxes: {
            default: {name: 'Tax exempt', value: '0%'},
            other: {name: 'Other', value: '5%'},
            deleted: {name: 'Deleted', value: '10%', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        },
    },
};

/** What decides about the selection and the arrow keys, for each row the page last gave its table */
function getRowStates(name: 'taxes' | 'rulesData') {
    const rows = mockTable.mock.lastCall?.[0][name] ?? [];
    return rows.map(({keyForList, disabled, isSelectionDisabled}) => ({keyForList, disabled: !!disabled, isSelectionDisabled: !!isSelectionDisabled}));
}

async function renderPage(page: React.ReactElement) {
    render(<ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, ModalProvider]}>{page}</ComposeProviders>);
    await waitForBatchedUpdatesWithAct();
}

describe('Rows that open but can not be selected', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('only disables the tax rates that are being deleted', async () => {
        // Given a default rate, which opens for editing but can't be deleted, another one, and one that is being deleted
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the mocked wrapper returns the page itself, which reads only these props
        const Page = WorkspaceTaxesPage as unknown as React.ComponentType<{policy: Policy; route: {params: {policyID: string}}}>;

        // When the page renders
        await renderPage(
            <Page
                policy={policy}
                route={{params: {policyID: POLICY_ID}}}
            />,
        );

        // Then the arrow keys can reach the default rate, though it can't be selected
        expect(getRowStates('taxes')).toEqual([
            {keyForList: 'default', disabled: false, isSelectionDisabled: true},
            {keyForList: 'other', disabled: false, isSelectionDisabled: false},
            {keyForList: 'deleted', disabled: true, isSelectionDisabled: false},
        ]);
    });

    it('does not disable the default card rule', async () => {
        // Given a workspace with the Expensify Card, which has a default rule that opens an explanation
        // When the card restrictions render
        await renderPage(
            <RulesCardRestrictionsTab
                policyID={POLICY_ID}
                canWriteRules
                selectedKeys={[]}
                onSelectionChange={jest.fn()}
            />,
        );

        // Then the arrow keys can reach it, though it can't be selected
        expect(getRowStates('rulesData')).toEqual([{keyForList: 'default-rule', disabled: false, isSelectionDisabled: true}]);
    });
});
