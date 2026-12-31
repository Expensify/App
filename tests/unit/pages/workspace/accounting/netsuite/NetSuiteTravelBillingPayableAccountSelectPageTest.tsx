import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateNetSuiteTravelBillingPayableAccount} from '@libs/actions/connections/NetSuiteCommands';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);

const NetSuiteTravelBillingPayableAccountSelectPage = require<{
    default: ComponentType<{policy: Policy}>;
}>('@pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingPayableAccountSelectPage').default;

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@components/BlockingViews/BlockingView', () => jest.fn(() => null));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/NetSuiteCommands', () => ({updateNetSuiteTravelBillingPayableAccount: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({clearNetSuiteErrorField: jest.fn()}));

function getSelectionScreenProps() {
    const props = jest.mocked(SelectionScreen).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Expected SelectionScreen to render');
    }
    return props;
}

describe('NetSuiteTravelBillingPayableAccountSelectPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
    });

    it('saves the staged account after search hides both the saved and staged accounts', () => {
        // Given: enough imported accounts to expose search, with a different account already saved.
        const savedAccount = {id: 'saved', name: 'Saved payable account'};
        const stagedAccount = {id: 'staged', name: 'Staged payable account'};
        const matchingAccount = {id: 'matching', name: 'Search result'};
        const payableList = [
            savedAccount,
            stagedAccount,
            matchingAccount,
            ...Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT}, (_, index) => ({id: `other-${index}`, name: `Other account ${index}`})),
        ];
        const policy = createMock<Policy>({
            id: '1',
            connections: {
                netsuite: {
                    options: {
                        config: {travelInvoicingPayableAccountID: savedAccount.id},
                        data: {payableList},
                    },
                },
            },
        });
        render(<NetSuiteTravelBillingPayableAccountSelectPage policy={policy} />);
        expect(getSelectionScreenProps().data).toHaveLength(payableList.length);
        expect(getSelectionScreenProps().textInputOptions?.label).toBe('common.search');
        expect(getSelectionScreenProps().confirmButtonOptions?.isDisabled).toBe(true);
        const stagedRow = getSelectionScreenProps().data.find((row) => row.value === stagedAccount.id);
        if (!stagedRow) {
            throw new Error('Expected the staged account in the initial list');
        }

        // When: a draft is chosen, then a real search query hides it and the saved account without remounting.
        act(() => getSelectionScreenProps().onSelectRow(stagedRow));
        expect(updateNetSuiteTravelBillingPayableAccount).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(getSelectionScreenProps().confirmButtonOptions?.isDisabled).toBe(false);
        act(() => getSelectionScreenProps().textInputOptions?.onChangeText?.(matchingAccount.name));
        act(() => jest.advanceTimersByTime(CONST.TIMING.SEARCH_OPTION_LIST_DEBOUNCE_TIME));

        // Then: the latest Save handler still commits the hidden draft using the complete account list.
        expect(getSelectionScreenProps().data.map((row) => row.value)).toEqual([matchingAccount.id]);
        expect(getSelectionScreenProps().confirmButtonOptions?.showButton).toBe(true);
        expect(getSelectionScreenProps().confirmButtonOptions?.isDisabled).toBe(false);
        act(() => getSelectionScreenProps().confirmButtonOptions?.onConfirm?.());
        expect(updateNetSuiteTravelBillingPayableAccount).toHaveBeenCalledTimes(1);
        expect(updateNetSuiteTravelBillingPayableAccount).toHaveBeenCalledWith(policy.id, stagedAccount.id, savedAccount.id);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_NETSUITE_TRAVEL_BILLING_CONFIGURATION.getRoute(policy.id));
    });
});
