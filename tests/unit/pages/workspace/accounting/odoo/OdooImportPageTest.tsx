import {render} from '@testing-library/react-native';

import {updateOdooFieldMapping, updateOdooSyncTaxRates} from '@libs/actions/connections/Odoo';

import OdooImportPage from '@pages/workspace/accounting/odoo/import/OdooImportPage';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {OdooCoding, OdooConnectionData} from '@src/types/onyx/Policy';

import React from 'react';

import createRandomPolicy from '../../../../../utils/collections/policies';

type CapturedRow = {
    title: string;
    isActive: boolean;
    disabled?: boolean;
    onToggle: () => void;
};

// Capture each toggle row so the tests can check what the page offers without rendering the real switches
let mockRows: CapturedRow[] = [];

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@libs/actions/connections/Odoo', () => ({
    clearOdooErrorField: jest.fn(),
    updateOdooEnableNewCategories: jest.fn(),
    updateOdooFieldMapping: jest.fn(),
    updateOdooSyncTaxRates: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn()}));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: React.ComponentType) => Component);
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => (row: CapturedRow) => {
    mockRows.push(row);
    return null;
});

const ANALYTIC_PLAN = {id: 'plan-1', name: 'Department'};

function renderImportPage(odooData: OdooConnectionData, coding?: Partial<OdooCoding>) {
    const policy: Policy = {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
        id: 'policy-1',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The page only reads the import settings and the imported data, so the rest of the connection config is left out.
        connections: {[CONST.POLICY.CONNECTIONS.NAME.ODOO]: {config: {enableNewCategories: false, coding}, data: odooData}} as Policy['connections'],
    };
    // @ts-expect-error - withPolicyConnections is mocked out, so the page only needs the policy
    render(<OdooImportPage policy={policy} />);
}

function findRow(title: string) {
    return mockRows.find((row) => row.title === title);
}

describe('OdooImportPage', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockRows = [];
    });

    it('keeps the chart of accounts locked on', () => {
        // Given a workspace connected to Odoo
        renderImportPage({});

        // When the import settings are shown
        const accountsRow = findRow('workspace.accounting.accounts');

        // Then the accounts row is on and can't be changed, because Odoo accounts always import as categories
        expect(accountsRow?.isActive).toBe(true);
        expect(accountsRow?.disabled).toBe(true);
    });

    it('shows each analytic plan off by default and imports it as tags when turned on', () => {
        // Given an Odoo company with an analytic plan the admin hasn't imported yet
        renderImportPage({analyticPlans: [ANALYTIC_PLAN]});

        // When the admin turns the plan on
        const planRow = findRow(ANALYTIC_PLAN.name);
        planRow?.onToggle();

        // Then the row uses Odoo's plan name, starts off, and turning it on maps the plan to tags
        expect(planRow?.isActive).toBe(false);
        expect(updateOdooFieldMapping).toHaveBeenCalledWith('policy-1', ANALYTIC_PLAN.id, CONST.ODOO_MAPPING_VALUE.TAG, undefined);
    });

    it('stops importing an analytic plan that was imported', () => {
        // Given an analytic plan that already imports as tags
        renderImportPage({analyticPlans: [ANALYTIC_PLAN]}, {fieldMappings: {[ANALYTIC_PLAN.id]: CONST.ODOO_MAPPING_VALUE.TAG}});

        // When the admin turns the plan off
        findRow(ANALYTIC_PLAN.name)?.onToggle();

        // Then the plan is mapped to nothing, and the old mapping is passed so a failure can restore it
        expect(updateOdooFieldMapping).toHaveBeenCalledWith('policy-1', ANALYTIC_PLAN.id, CONST.ODOO_MAPPING_VALUE.NONE, CONST.ODOO_MAPPING_VALUE.TAG);
    });

    it('hides the Taxes row when Odoo returned no taxes', () => {
        // Given an Odoo company without purchase taxes
        renderImportPage({taxRates: []});

        // When the import settings are shown
        const taxesRow = findRow('workspace.accounting.taxes');

        // Then there is no Taxes row, since there would be nothing to import
        expect(taxesRow).toBeUndefined();
    });

    it('shows the Taxes row off by default when Odoo returned taxes', () => {
        // Given an Odoo company with a purchase tax
        renderImportPage({taxRates: [{id: 'tax-1', name: 'VAT 20%'}]});

        // When the admin turns taxes on
        const taxesRow = findRow('workspace.accounting.taxes');
        taxesRow?.onToggle();

        // Then the row starts off and turning it on starts importing taxes
        expect(taxesRow?.isActive).toBe(false);
        expect(updateOdooSyncTaxRates).toHaveBeenCalledWith('policy-1', true, false);
    });
});
