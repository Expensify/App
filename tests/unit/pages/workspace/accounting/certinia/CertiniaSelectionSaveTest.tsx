import {act, render} from '@testing-library/react-native';

import SelectionScreen from '@components/SelectionScreen';

import * as actions from '@libs/actions/connections/FinancialForce';
import Navigation from '@libs/Navigation/Navigation';

import type {Policy} from '@src/types/onyx';

import type {ComponentType} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@components/SelectionScreen', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyIllustrations: () => ({Telescope: 1})}));
jest.mock('@hooks/useDynamicBackPath', () => ({__esModule: true, default: () => 'original-back-path'}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({login: 'owner@example.com'})}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {goBack: jest.fn()}}));
jest.mock('@libs/actions/connections/FinancialForce', () => ({
    clearFinancialForceErrorField: jest.fn(),
    updateFinancialForceCompany: jest.fn(),
    updateFinancialForceParentTagMapping: jest.fn(),
    updateFinancialForceDimension1Mapping: jest.fn(),
    updateFinancialForceDimension2Mapping: jest.fn(),
    updateFinancialForceDimension3Mapping: jest.fn(),
    updateFinancialForceDimension4Mapping: jest.fn(),
    updateFinancialForceReportExportStatus: jest.fn(),
    updateFinancialForceExporter: jest.fn(),
    updateFinancialForceExportStatus: jest.fn(),
    updateFinancialForceExportDate: jest.fn(),
    updateFinancialForceDefaultVendor: jest.fn(),
}));
jest.mock('@libs/PolicyUtils', () => ({
    settingsPendingAction: () => undefined,
    isExpensifyTeam: () => false,
    getAccountingWriterEmployees: () => [{email: 'owner@example.com'}, {email: 'second@example.com'}],
    getCertiniaVendors: () => [
        {id: '1', name: 'First'},
        {id: '2', name: 'Second'},
    ],
}));
const policy = createMock<Policy>({
    id: '1',
    owner: 'owner@example.com',
    connections: {
        financialforce: {
            config: {hasPSA: false, company: '1', export: {vendorAccount: '1'}},
            data: {
                companies: [
                    {id: '1', name: 'First'},
                    {id: '2', name: 'Second'},
                ],
            },
        },
    },
});
const CASES = [
    ['CertiniaCompanySelectorPage', actions.updateFinancialForceCompany],
    ['import/CertiniaTagsMappingPage', actions.updateFinancialForceParentTagMapping],
    ['import/CertiniaDimensionMappingPage', actions.updateFinancialForceDimension1Mapping],
    ['export/CertiniaReportExportStatusPage', actions.updateFinancialForceReportExportStatus],
    ['export/CertiniaPreferredExporterPage', actions.updateFinancialForceExporter],
    ['export/CertiniaExportStatusPage', actions.updateFinancialForceExportStatus],
    ['export/CertiniaExportDatePage', actions.updateFinancialForceExportDate],
    ['export/CertiniaDefaultVendorPage', actions.updateFinancialForceDefaultVendor],
] as const;
function getScreen() {
    const props = jest.mocked(SelectionScreen).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('Expected selector');
    }
    return props;
}
function open(path: string) {
    const Page = require<{default: ComponentType<{policy: Policy; route: {params: {dimension: string}}}>}>(`@pages/workspace/accounting/certinia/${path}`).default;
    return render(
        <Page
            policy={policy}
            route={{params: {dimension: 'dimension1'}}}
        />,
    );
}
function select(index: number) {
    act(() => getScreen().onSelectRow(getScreen().data[index]));
}
function save() {
    act(() => getScreen().confirmButtonOptions?.onConfirm?.());
}
describe('Certinia settings Save', () => {
    beforeEach(() => jest.clearAllMocks());
    it.each(CASES)('%s stages choices and commits only on Save', (path, action) => {
        // Given: the existing setting, normalized default, or no selection.
        open(path);
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
        const original = getScreen().data.findIndex((row) => row.isSelected);
        const next = getScreen().data.findIndex((row) => !row.isSelected);
        // When: the draft changes and is confirmed.
        select(next);
        expect(action).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
        if (original >= 0) {
            select(original);
            expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
            select(next);
        }
        expect(getScreen().data[next].isSelected).toBe(true);
        save();
        save();
        // Then: only the confirmed setting is written, once.
        expect(action).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
    });
    it.each(CASES)('%s discards its draft on Back', (path, action) => {
        // Given: a changed selection.
        const page = open(path);
        select(getScreen().data.findIndex((row) => !row.isSelected));
        // When: Back closes the page and it is reopened.
        act(() => getScreen().onBackButtonPress?.());
        page.unmount();
        open(path);
        // Then: the original persisted state remains unchanged.
        expect(action).not.toHaveBeenCalled();
        expect(getScreen().confirmButtonOptions?.isDisabled).toBe(true);
    });
    it('preserves empty-string vendor clearing and its raw rollback value', () => {
        // Given: an existing configured vendor.
        open('export/CertiniaDefaultVendorPage');
        // When: None is selected and explicitly saved.
        select(0);
        save();
        // Then: empty string is a real clearing value, not an absent draft.
        expect(actions.updateFinancialForceDefaultVendor).toHaveBeenCalledWith('1', '', '1');
    });
});
