import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import usePolicy from '@hooks/usePolicy';

import * as actions from '@libs/actions/connections/SageIntacct';
import Navigation from '@libs/Navigation/Navigation';

import type {Policy} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';
import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicy', () => (Component: ComponentType) => Component);
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@hooks/usePolicy', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@hooks/useSelectionListSearch', () => ({__esModule: true, default: (data: unknown[]) => ({filteredData: data, textInputOptions: {}})}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useRoute: () => ({params: {policyID: '1', expenseType: 'nonReimbursable', reimbursable: 'nonreimbursable'}}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn(), dismissModal: jest.fn()}}));
jest.mock('@libs/actions/connections/SageIntacct', () => ({
    clearSageIntacctErrorField: jest.fn(),
    updateSageIntacctEntity: jest.fn(),
    updateSageIntacctMappingValue: jest.fn(),
    UpdateSageIntacctTaxSolutionID: jest.fn(),
    updateSageIntacctReimbursableExpensesExportDestination: jest.fn(),
    changeMappingsValueFromDefaultToTag: jest.fn(),
    updateSageIntacctExporter: jest.fn(),
    updateSageIntacctExportDate: jest.fn(),
    updateSageIntacctNonreimbursableExpensesExportDestination: jest.fn(),
    updateSageIntacctNonreimbursableExpensesExportAccount: jest.fn(),
    updateSageIntacctDefaultVendor: jest.fn(),
    updateSageIntacctSyncReimbursementAccountID: jest.fn(),
    updateSageIntacctAccountingMethod: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => ({clearSageIntacctErrorField: jest.fn()}));
jest.mock('@libs/PolicyUtils', () => ({
    getRequiredSageIntacctMapping: () => undefined,
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    getSageIntacctNonReimbursableActiveDefaultVendor: () => '1',
    getSageIntacctVendors: () => [
        {keyForList: '1', value: '1', text: 'First', isSelected: true},
        {keyForList: '2', value: '2', text: 'Second'},
    ],
    getSageIntacctBankAccounts: () => [
        {keyForList: '1', value: '1', text: 'First', isSelected: true},
        {keyForList: '2', value: '2', text: 'Second'},
    ],
    getSageIntacctCreditCards: () => [
        {keyForList: 'First', value: 'First', text: 'First', isSelected: true},
        {keyForList: 'Second', value: 'Second', text: 'Second'},
    ],
}));

const mockPolicy = createMock<Policy>({
    id: '1',
    owner: 'owner@example.com',
    connections: {
        intacct: {
            config: {entity: '1', mappings: {departments: 'TAG'}, tax: {taxSolutionID: 'first'}, autoSync: {enabled: true}, export: {}},
            data: {
                entities: [
                    {id: '1', name: 'First'},
                    {id: '2', name: 'Second'},
                ],
                taxSolutionIDs: ['first', 'second'],
            },
        },
    },
});
const CASES = [
    ['SageIntacctEntityPage', actions.updateSageIntacctEntity],
    ['import/SageIntacctMappingsTypePage', actions.updateSageIntacctMappingValue],
    ['import/SageIntacctImportTaxMappingPage', actions.UpdateSageIntacctTaxSolutionID],
    ['export/SageIntacctReimbursableExpensesDestinationPage', actions.updateSageIntacctReimbursableExpensesExportDestination],
    ['export/SageIntacctPreferredExporterPage', actions.updateSageIntacctExporter],
    ['export/SageIntacctDatePage', actions.updateSageIntacctExportDate],
    ['export/DynamicSageIntacctNonReimbursableExpensesDestinationPage', actions.updateSageIntacctNonreimbursableExpensesExportDestination],
    ['export/DynamicSageIntacctNonReimbursableCreditCardAccountPage', actions.updateSageIntacctNonreimbursableExpensesExportAccount],
    ['export/DynamicSageIntacctDefaultVendorPage', actions.updateSageIntacctDefaultVendor],
    ['advanced/SageIntacctPaymentAccountPage', actions.updateSageIntacctSyncReimbursementAccountID],
    ['advanced/DynamicSageIntacctAccountingMethodPage', actions.updateSageIntacctAccountingMethod],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {policyID: string; mapping: string}}}>}>(`@pages/workspace/accounting/intacct/${path}`).default;
    return render(
        <Page
            policy={mockPolicy}
            route={{params: {policyID: '1', mapping: 'departments'}}}
        />,
    );
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
describe('Intacct settings Save', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(usePolicy).mockReturnValue(mockPolicy);
    });
    it.each(CASES)('%s stages without writes and saves once', (path, action) => {
        // Given: an existing setting or an unconfigured selector.
        open(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);
        // When: a different row is chosen, optionally restored, and finally saved.
        select(next);
        expect(action).not.toHaveBeenCalled();
        expect(actions.changeMappingsValueFromDefaultToTag).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        if (original >= 0) {
            select(original);
            expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
            select(next);
        }
        expect(getScreen().data[next].isSelected).toBe(true);
        save();
        save();
        // Then: only confirmation invokes the original commit path.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards the draft on Back', (path, action) => {
        // Given: a staged choice.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: the picker is dismissed and reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: the original state remains and no update was made.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('saves the empty top-level entity key rather than its display label', () => {
        // Given: a selected named entity.
        open('SageIntacctEntityPage');
        // When: Top level is staged and saved.
        select(0);
        save();
        // Then: the original empty-key payload and rollback entity are preserved.
        expect(actions.updateSageIntacctEntity).toHaveBeenCalledWith('1', '', '1');
    });
});
