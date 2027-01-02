import {render} from '@testing-library/react-native';

import {updateXeroCanCreateVendors} from '@userActions/connections/Xero';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

type ToggleProps = {
    isActive?: boolean;
    switchSentryLabel?: string;
    onToggle?: (isEnabled: boolean) => void;
};

const mockRenderedToggles: ToggleProps[] = [];

jest.mock('@pages/workspace/withPolicyConnections', () => ({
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
jest.mock('@components/MenuItem/presets/MenuItemSectionRoot', () => {
    function MockMenuItemSectionRoot({children}: {children: ReactNode}) {
        return children;
    }
    return {
        __esModule: true,
        default: MockMenuItemSectionRoot,
    };
});
jest.mock('@components/MenuItem', () => {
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
        default: {BrickRoadIndicator, Chevron, HelpText},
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
    function MockToggleSettingOptionRow({isActive, switchSentryLabel, onToggle}: ToggleProps) {
        mockRenderedToggles.push({isActive, switchSentryLabel, onToggle});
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
jest.mock('@hooks/useThemeStyles', () => ({
    __esModule: true,
    default: () => ({}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {goBack: jest.fn(), navigate: jest.fn()},
}));
jest.mock('@userActions/connections/Xero', () => ({
    updateXeroCanCreateVendors: jest.fn(),
    updateXeroSyncSyncReimbursedReports: jest.fn(),
}));
jest.mock('@userActions/Policy/Policy', () => ({
    clearXeroErrorField: jest.fn(),
}));

const XeroAdvancedPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/xero/advanced/XeroAdvancedPage').default;

function buildXeroPolicy(isConfigured: boolean, canCreateVendors?: boolean): Policy {
    return createMock<Policy>({
        id: 'policy-xero-1',
        connections: {
            xero: {
                config: {
                    isConfigured,
                    canCreateVendors,
                },
                data: {
                    bankAccounts: [],
                    expenseAccounts: [],
                },
            },
        },
    });
}

describe('XeroAdvancedPage', () => {
    beforeEach(() => {
        mockRenderedToggles.length = 0;
        jest.clearAllMocks();
    });

    it('shows the Create Xero vendors toggle off by default and dispatches updateXeroCanCreateVendors when toggled', () => {
        // Given a configured Xero workspace with canCreateVendors unset
        const policy = buildXeroPolicy(true);

        // When XeroAdvancedPage renders and the admin toggles Create Xero vendors on
        render(<XeroAdvancedPage policy={policy} />);
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.XERO.CAN_CREATE_VENDORS_SWITCH);

        // Then the toggle is rendered off by default and toggling dispatches updateXeroCanCreateVendors
        expect(createVendorsToggle).toBeDefined();
        expect(createVendorsToggle?.isActive).toBe(false);
        createVendorsToggle?.onToggle?.(true);
        expect(updateXeroCanCreateVendors).toHaveBeenCalledWith('policy-xero-1', true, undefined);
    });

    it('hides the Create Xero vendors toggle when the Xero connection is not configured', () => {
        // Given an unconfigured Xero workspace
        const policy = buildXeroPolicy(false, true);

        // When XeroAdvancedPage renders
        render(<XeroAdvancedPage policy={policy} />);

        // Then the Create Xero vendors toggle is not rendered
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.XERO.CAN_CREATE_VENDORS_SWITCH);
        expect(createVendorsToggle).toBeUndefined();
    });
});
