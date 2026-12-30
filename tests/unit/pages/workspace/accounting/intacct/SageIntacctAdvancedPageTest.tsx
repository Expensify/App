import {render} from '@testing-library/react-native';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

type ToggleProps = {
    title?: string;
    isActive?: boolean;
    switchSentryLabel?: string;
};

const mockRenderedToggles: ToggleProps[] = [];

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);

const SageIntacctAdvancedPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/intacct/advanced/SageIntacctAdvancedPage').default;

jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock(
    '@components/Accordion',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock(
    '@components/OfflineWithFeedback',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/MenuItem', () => {
    const Root = ({children}: {children: ReactNode}) => children;
    const BrickRoadIndicator = () => null;
    const Chevron = () => null;
    const HelpText = () => null;
    return {
        __esModule: true,
        default: {Root, BrickRoadIndicator, Chevron, HelpText},
    };
});
jest.mock('@components/MenuItem/presets/MenuItemField', () => {
    const MenuItemField = () => null;
    MenuItemField.Row = ({children}: {children: ReactNode}) => children;
    return {
        __esModule: true,
        default: MenuItemField,
    };
});
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => (props: ToggleProps) => {
    mockRenderedToggles.push(props);
    return null;
});

jest.mock('@hooks/useAccordionAnimation', () => ({
    __esModule: true,
    default: () => ({isAccordionExpanded: false, shouldAnimateAccordionSection: false}),
}));
jest.mock('@hooks/useCanConfigureCurrencyConversionFees', () => ({
    __esModule: true,
    default: () => false,
}));
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string, ...args: string[]) => (args.length ? `${key}:${args.join(',')}` : key)}),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [undefined],
}));
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn(), navigate: jest.fn()},
}));
jest.mock('@userActions/Session', () => ({
    callIfAuthenticated: (fn: () => void) => fn,
}));
jest.mock('@userActions/connections/SageIntacct', () => ({
    updateSageIntacctApprovalMode: jest.fn(),
    updateSageIntacctCanCreateVendors: jest.fn(),
    updateSageIntacctImportEmployees: jest.fn(),
    updateSageIntacctSyncReimbursementAccountID: jest.fn(),
    updateSageIntacctSyncReimbursedReports: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => ({
    clearSageIntacctErrorField: jest.fn(),
}));

function buildIntacctPolicy(nonReimbursable: string, canCreateVendors?: boolean): Policy {
    return createMock<Policy>({
        id: 'policy-intacct-1',
        connections: {
            intacct: {
                config: {
                    canCreateVendors,
                    export: {
                        nonReimbursable,
                    },
                },
                data: {
                    bankAccounts: [],
                    expenseAccounts: [],
                },
            },
        },
    });
}

describe('SageIntacctAdvancedPage', () => {
    beforeEach(() => {
        mockRenderedToggles.length = 0;
        jest.clearAllMocks();
    });

    it('shows the Create Sage Intacct vendors toggle off by default when exporting non-reimbursables as Credit Card Charge', () => {
        // Given a Sage Intacct workspace exporting company card expenses as Credit Card Charge with canCreateVendors unset
        const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE);

        // When SageIntacctAdvancedPage renders
        render(<SageIntacctAdvancedPage policy={policy} />);

        // Then the Create Sage Intacct vendors toggle is rendered and defaults to off
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.CAN_CREATE_VENDORS_SWITCH);
        expect(createVendorsToggle).toBeDefined();
        expect(createVendorsToggle?.isActive).toBe(false);
    });

    it('hides the Create Sage Intacct vendors toggle when exporting non-reimbursables as Vendor Bill', () => {
        // Given a Sage Intacct workspace exporting company card expenses as Vendor Bill
        const policy = buildIntacctPolicy(CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL, true);

        // When SageIntacctAdvancedPage renders
        render(<SageIntacctAdvancedPage policy={policy} />);

        // Then the Create Sage Intacct vendors toggle is not rendered
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.SAGE_INTACCT.CAN_CREATE_VENDORS_SWITCH);
        expect(createVendorsToggle).toBeUndefined();
    });
});
