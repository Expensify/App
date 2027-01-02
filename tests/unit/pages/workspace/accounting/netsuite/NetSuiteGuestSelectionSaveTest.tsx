import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import {updateNetSuiteGuestExportPoolEmployee, updateNetSuiteGuestExportPoolVendor} from '@libs/actions/connections/NetSuiteCommands';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';
import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

let mockExpenseType: string = CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE;
jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useSelectionListSearch', () => ({__esModule: true, default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}})}));
jest.mock('@react-navigation/native', () => ({...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'), useRoute: () => ({params: {expenseType: mockExpenseType}})}));
jest.mock('@libs/PolicyUtils', () => ({settingsPendingAction: () => undefined}));
jest.mock('@libs/NetSuiteUtils', () => {
    const options = (_policy: unknown, selected: string) => ['1', '2'].map((id) => ({value: id, keyForList: id, text: id, isSelected: selected === id}));
    return {getNetSuiteVendorOptions: options, getNetSuiteEmployeeOptions: options};
});
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/NetSuiteCommands', () => ({updateNetSuiteGuestExportPoolEmployee: jest.fn(), updateNetSuiteGuestExportPoolVendor: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({clearNetSuiteErrorField: jest.fn()}));
const Page = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesGuestEntitySelectPage').default;

function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.lastCall?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
describe('NetSuite guest entity Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it.each([
        [CONST.NETSUITE_EXPENSE_TYPE.REIMBURSABLE, updateNetSuiteGuestExportPoolVendor],
        [CONST.NETSUITE_EXPENSE_TYPE.NON_REIMBURSABLE, updateNetSuiteGuestExportPoolEmployee],
    ] as const)('stages %s pool selection and explicit Match email clearing', (expenseType, action) => {
        // Given: the relevant vendor/employee pool is configured.
        mockExpenseType = expenseType;
        const policy = createMock<Policy>({
            id: '1',
            connections: {
                netsuite: {
                    options: {
                        config: {
                            guestExportPoolVendor: '1',
                            guestExportPoolEmployee: '1',
                            reimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL,
                            nonreimbursableExpensesExportDestination: CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT,
                        },
                    },
                },
            },
        });
        render(<Page policy={policy} />);
        // When: Match email is selected, then Save is pressed twice.
        const row = getScreen().data.find((option) => option.value === '');
        if (!row) {
            throw new Error('Expected Match email');
        }
        act(() => getScreen().onSelectRow(row));
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        act(() => getScreen().confirmButtonOptions?.onConfirm?.());
        act(() => getScreen().confirmButtonOptions?.onConfirm?.());
        // Then: empty string reaches only the correct pool updater once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(action).toHaveBeenCalledWith('1', '', '1');
    });
});
