import {act, render} from '@testing-library/react-native';

import * as BusinessCentral from '@libs/actions/connections/BusinessCentral';

import BusinessCentralDefaultVendorSelectPage from '@pages/workspace/accounting/businessCentral/export/BusinessCentralDefaultVendorSelectPage';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import React from 'react';

import createMock from '../../utils/createMock';

type Option = {value: string; text: string; isSelected?: boolean};
type SelectionProps = {data: Option[]; onSelectRow: (item: Option) => void; confirmButtonOptions?: {onConfirm?: () => void}};

const mockSelectionScreen = jest.fn<null, [SelectionProps]>().mockReturnValue(null);
let mockPolicy: Policy;

jest.mock('@components/SelectionScreen', () => (props: SelectionProps) => mockSelectionScreen(props));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, localeCompare: (a: string, b: string) => a.localeCompare(b)}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useSelectionListSearch', () => (data: Option[]) => ({filteredData: data, textInputOptions: {value: ''}}));
jest.mock('@libs/actions/connections/BusinessCentral');
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<WithPolicyConnectionsProps>) => {
    function MockPolicyConnections(props: WithPolicyConnectionsProps) {
        return (
            <WrappedComponent
                {...props}
                policy={mockPolicy}
            />
        );
    }
    return MockPolicyConnections;
});

function renderPage() {
    render(
        <BusinessCentralDefaultVendorSelectPage
            route={createMock<WithPolicyConnectionsProps['route']>({params: {policyID: 'policy-1'}})}
            isConnectionDataFetchNeeded={false}
        />,
    );
    const props = mockSelectionScreen.mock.calls.at(-1)?.at(0);
    if (!props) {
        throw new Error('Expected vendor selection screen');
    }
    return props;
}

function saveSelection() {
    act(() => mockSelectionScreen.mock.calls.at(-1)?.[0].confirmButtonOptions?.onConfirm?.());
}

describe('BusinessCentralDefaultVendorSelectPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockPolicy = createMock<Policy>({
            id: 'policy-1',
            connections: {
                businessCentral: {
                    config: {export: {nonReimbursable: CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY, defaultVendorID: 'vendor-1'}},
                    data: {vendors: [{id: 'vendor-1', name: 'Vendor'}]},
                },
            },
        });
    });

    it('clears the selected vendor in general journal mode', () => {
        // Given a journal export with a default vendor.
        const props = renderPage();

        // When the admin selects the first, None option.
        expect(props.data.at(0)?.text).toBe('common.none');
        act(() => props.onSelectRow(props.data[0]));
        expect(BusinessCentral.updateBusinessCentralDefaultVendor).not.toHaveBeenCalled();
        saveSelection();

        // Then the empty ID is sent with the old value for rollback.
        expect(BusinessCentral.updateBusinessCentralDefaultVendor).toHaveBeenCalledWith('policy-1', '', 'vendor-1');
    });

    it('does not offer None for purchase invoices', () => {
        // Given purchase invoices require a vendor.
        const config = mockPolicy.connections?.businessCentral?.config?.export;
        if (!config) {
            throw new Error('Expected Business Central export settings');
        }
        config.nonReimbursable = CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE;

        // When the picker opens.
        const props = renderPage();

        // Then only the vendor is offered.
        expect(props.data.map((item) => item.value)).toEqual(['vendor-1']);
    });

    it('offers None even when no vendors are available', () => {
        // Given the selected vendor is no longer in the synced list.
        const data = mockPolicy.connections?.businessCentral?.data;
        if (!data) {
            throw new Error('Expected Business Central data');
        }
        data.vendors = [];

        // When the picker opens.
        const props = renderPage();

        // Then the admin can still clear the stale selection.
        expect(props.data.map((item) => item.value)).toEqual(['']);
        act(() => props.onSelectRow(props.data[0]));
        saveSelection();
        expect(BusinessCentral.updateBusinessCentralDefaultVendor).toHaveBeenCalledWith('policy-1', '', 'vendor-1');
    });
});
