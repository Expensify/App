import {render} from '@testing-library/react-native';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';
import type {ValueOf} from 'type-fest';

import React from 'react';

import createMock from '../../../../../utils/createMock';

type ToggleProps = {
    isActive?: boolean;
    switchSentryLabel?: string;
};

const mockRenderedToggles: ToggleProps[] = [];

jest.mock('@pages/workspace/withPolicy', () => ({
    __esModule: true,
    default: (Component: ComponentType) => Component,
}));

jest.mock('@components/ConnectionLayout', () => {
    function MockConnectionLayout({children}: {children: ReactNode}) {
        return children;
    }
    return {
        __esModule: true,
        default: MockConnectionLayout,
    };
});
jest.mock('@components/Accordion', () => {
    function MockAccordion({children}: {children: ReactNode}) {
        return children;
    }
    return {
        __esModule: true,
        default: MockAccordion,
    };
});
jest.mock('@components/OfflineWithFeedback', () => {
    function MockOfflineWithFeedback({children}: {children: ReactNode}) {
        return children;
    }
    return {
        __esModule: true,
        default: MockOfflineWithFeedback,
    };
});
jest.mock('@components/MenuItem', () => {
    function Root({children}: {children: ReactNode}) {
        return children;
    }
    function BrickRoadIndicator() {
        return null;
    }
    function Chevron() {
        return null;
    }
    function HelpText() {
        return null;
    }
    return {
        __esModule: true,
        default: {Root, BrickRoadIndicator, Chevron, HelpText},
    };
});
jest.mock('@components/MenuItem/presets/MenuItemField', () => {
    function Row({children}: {children: ReactNode}) {
        return children;
    }
    function MenuItemField() {
        return null;
    }
    MenuItemField.Row = Row;
    return {
        __esModule: true,
        default: MenuItemField,
    };
});
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => {
    function MockToggleSettingOptionRow({isActive, switchSentryLabel}: ToggleProps) {
        mockRenderedToggles.push({isActive, switchSentryLabel});
        return null;
    }
    return {
        __esModule: true,
        default: MockToggleSettingOptionRow,
    };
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

const SageIntacctAdvancedPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/intacct/advanced/SageIntacctAdvancedPage').default;

function buildIntacctPolicy(nonReimbursable: ValueOf<typeof CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE>, canCreateVendors?: boolean): Policy {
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
