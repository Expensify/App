import {render} from '@testing-library/react-native';

import {updateBusinessCentralCanCreateVendors} from '@libs/actions/connections/BusinessCentral';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

type ToggleProps = {
    title?: string;
    subtitle?: string;
    isActive?: boolean;
    switchSentryLabel?: string;
    onToggle?: (isEnabled: boolean) => void;
};

const mockRenderedToggles: ToggleProps[] = [];
let mockIsVendorMatchingBetaEnabled = true;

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
    function MockToggleSettingOptionRow({title, subtitle, isActive, switchSentryLabel, onToggle}: ToggleProps) {
        mockRenderedToggles.push({title, subtitle, isActive, switchSentryLabel, onToggle});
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
jest.mock('@hooks/useExpensifyCardProgramFeeds', () => ({
    __esModule: true,
    default: () => ({}),
}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [undefined],
}));
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => mockIsVendorMatchingBetaEnabled}),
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
jest.mock('@libs/actions/connections/BusinessCentral', () => ({
    clearBusinessCentralErrorField: jest.fn(),
    updateBusinessCentralAutoCreateEntities: jest.fn(),
    updateBusinessCentralAutoSync: jest.fn(),
    updateBusinessCentralCanCreateVendors: jest.fn(),
    updateBusinessCentralExportToNextOpenPeriod: jest.fn(),
    updateBusinessCentralSyncExpensifyCardSettlements: jest.fn(),
    updateBusinessCentralSyncReimbursedReports: jest.fn(),
}));

const BusinessCentralAdvancedPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/businessCentral/advanced/BusinessCentralAdvancedPage').default;

function buildBusinessCentralPolicy(isConfigured: boolean, canCreateVendors?: boolean): Policy {
    return createMock<Policy>({
        id: 'policy-bc-1',
        connections: {
            businessCentral: {
                config: {
                    isConfigured,
                    canCreateVendors,
                },
                data: {
                    bankAccounts: [],
                },
            },
        },
    });
}

describe('BusinessCentralAdvancedPage', () => {
    beforeEach(() => {
        mockRenderedToggles.length = 0;
        mockIsVendorMatchingBetaEnabled = true;
        jest.clearAllMocks();
    });

    it('shows the Create Dynamics 365 Business Central vendors toggle off by default and dispatches updateBusinessCentralCanCreateVendors when toggled', () => {
        // Given a configured Business Central workspace with canCreateVendors unset and vendor matching beta enabled
        const policy = buildBusinessCentralPolicy(true);

        // When BusinessCentralAdvancedPage renders and the admin toggles Create Dynamics 365 Business Central vendors on
        render(<BusinessCentralAdvancedPage policy={policy} />);
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.CAN_CREATE_VENDORS_SWITCH);
        const autoCreateEntitiesToggle = mockRenderedToggles.find(
            (props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.AUTO_CREATE_ENTITIES_SWITCH,
        );

        // Then auto-create employees/vendors includes its description, and Create vendors renders off by default and dispatches on toggle
        expect(autoCreateEntitiesToggle?.subtitle).toBe('workspace.businessCentral.advanced.autoCreateEntitiesDescription');
        expect(createVendorsToggle).toBeDefined();
        expect(createVendorsToggle?.isActive).toBe(false);
        createVendorsToggle?.onToggle?.(true);
        expect(updateBusinessCentralCanCreateVendors).toHaveBeenCalledWith('policy-bc-1', true, undefined);
    });

    it('hides the Create Dynamics 365 Business Central vendors toggle when the connection is not configured', () => {
        // Given an unconfigured Business Central workspace
        const policy = buildBusinessCentralPolicy(false, true);

        // When BusinessCentralAdvancedPage renders
        render(<BusinessCentralAdvancedPage policy={policy} />);

        // Then the Create Dynamics 365 Business Central vendors toggle is not rendered
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.CAN_CREATE_VENDORS_SWITCH);
        expect(createVendorsToggle).toBeUndefined();
    });

    it('hides the Create Dynamics 365 Business Central vendors toggle when the vendor matching beta is disabled', () => {
        // Given a configured Business Central workspace with vendor matching beta disabled
        mockIsVendorMatchingBetaEnabled = false;
        const policy = buildBusinessCentralPolicy(true, true);

        // When BusinessCentralAdvancedPage renders
        render(<BusinessCentralAdvancedPage policy={policy} />);

        // Then the Create Dynamics 365 Business Central vendors toggle is not rendered
        const createVendorsToggle = mockRenderedToggles.find((props) => props.switchSentryLabel === CONST.SENTRY_LABEL.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL.CAN_CREATE_VENDORS_SWITCH);
        expect(createVendorsToggle).toBeUndefined();
    });
});
