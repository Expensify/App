import {renderHook} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';
import type * as PolicyConnectionUtils from '@libs/PolicyUtils/connections';

import type * as AccountingUtils from '@pages/workspace/accounting/utils';
import useAccountingConnectionListings from '@pages/workspace/connections/useAccountingConnectionListings';

import CONST from '@src/CONST';
import type ONYXKEYS_TYPE from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyConnectionSyncProgress} from '@src/types/onyx';
import type {ConnectionName} from '@src/types/onyx/Policy';

import createRandomPolicy from '../utils/collections/policies';

const mockStartIntegrationFlow = jest.fn();
const mockShowReadOnlyModal = jest.fn();
let mockCanWrite = true;
let mockConnectedIntegration: ConnectionName | undefined;
let mockConnectionSyncProgress: PolicyConnectionSyncProgress | undefined;
let mockIsIntuitEnterpriseSuiteConnectionPending = false;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key, datetimeToRelative: () => '', getLocalDateFromDatetime: jest.fn()}));
let mockEnabledBetas: string[] = [];
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: (beta: string) => mockEnabledBetas.includes(beta)}));
jest.mock('@hooks/useOnyx', () => (key: string) => {
    const ONYXKEYS = jest.requireActual<{default: typeof ONYXKEYS_TYPE}>('@src/ONYXKEYS').default;
    if (key === ONYXKEYS.PENDING_INTUIT_ENTERPRISE_SUITE_CONNECTIONS) {
        return [mockIsIntuitEnterpriseSuiteConnectionPending];
    }
    return [key.startsWith(ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS) ? mockConnectionSyncProgress : undefined];
});
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: mockCanWrite, showReadOnlyModal: mockShowReadOnlyModal}));
jest.mock('@libs/actions/connections', () => ({isConnectionInProgress: () => !!mockConnectionSyncProgress, isConnectionUnverified: () => false}));

jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@libs/PolicyUtils', () => ({
    getConnectedIntegration: () => mockConnectedIntegration,
    isConnectPageConnectionName: jest.requireActual<typeof PolicyConnectionUtils>('@libs/PolicyUtils/connections').isConnectPageConnectionName,
    getIntegrationLastSuccessfulDate: () => undefined,
    shouldShowReimbursableExportDestinationAccountError: () => false,
}));
jest.mock('@pages/workspace/accounting/AccountingContext', () => ({
    useAccountingActions: () => ({startIntegrationFlow: mockStartIntegrationFlow}),
    useAccountingState: () => ({popoverAnchorRefs: {current: {}}}),
}));
jest.mock('@pages/workspace/accounting/utils', () => ({
    getAccountingIntegrationData: (name: string) => ({title: name}),
    getActiveIntegrationToConnect: jest.requireActual<typeof AccountingUtils>('@pages/workspace/accounting/utils').getActiveIntegrationToConnect,
    getAvailableAccountingIntegrations: jest.requireActual<typeof AccountingUtils>('@pages/workspace/accounting/utils').getAvailableAccountingIntegrations,
    getConnectedAndSyncingIntegrations: jest.requireActual<typeof AccountingUtils>('@pages/workspace/accounting/utils').getConnectedAndSyncingIntegrations,
    getSynchronizationErrorMessage: () => undefined,
    isIntuitEnterpriseSuiteConnectionOrSync: jest.requireActual<typeof AccountingUtils>('@pages/workspace/accounting/utils').isIntuitEnterpriseSuiteConnectionOrSync,
}));

const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), id: 'policy-1'};

function findListing(key: string, policyOverride: Policy = policy) {
    const {result} = renderHook(() => useAccountingConnectionListings(policyOverride));
    return result.current.find((listing) => listing.key === key);
}

describe('useAccountingConnectionListings', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockCanWrite = true;
        mockConnectedIntegration = undefined;
        mockConnectionSyncProgress = undefined;
        mockIsIntuitEnterpriseSuiteConnectionPending = false;
        mockEnabledBetas = [];
    });

    it('should start the connect flow for a workspace with no accounting integration', () => {
        // Given a workspace with nothing connected
        const netSuite = findListing(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);

        // When the admin connects NetSuite, which has no Connect page
        netSuite?.onConnect?.();

        // Then NetSuite's flow starts with nothing to disconnect
        expect(mockStartIntegrationFlow).toHaveBeenCalledWith({name: CONST.POLICY.CONNECTIONS.NAME.NETSUITE, isIntuitEnterpriseSuite: undefined});
    });

    it('should replace the connected integration when the admin connects another one', () => {
        // Given a workspace already connected to QuickBooks Online, since only one accounting integration can be connected
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.QBO;
        const netSuite = findListing(CONST.POLICY.CONNECTIONS.NAME.NETSUITE);

        // When the admin connects NetSuite
        netSuite?.onConnect?.();

        // Then the flow is told to disconnect QuickBooks Online first, which asks the admin before replacing it
        expect(mockStartIntegrationFlow).toHaveBeenCalledWith({
            name: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
            isIntuitEnterpriseSuite: undefined,
            integrationToDisconnect: CONST.POLICY.CONNECTIONS.NAME.QBO,
            shouldDisconnectIntegrationBeforeConnecting: true,
        });
    });

    it('should open the Connect page instead of starting the flow for an integration that has one', () => {
        // Given a workspace with nothing connected
        const xero = findListing(CONST.POLICY.CONNECTIONS.NAME.XERO);

        // When the admin connects Xero, whose flow would otherwise leave the app right away
        xero?.onConnect?.();

        // Then the Xero Connect page opens and the flow waits for the admin to press Connect there
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(policy.id, CONST.POLICY.CONNECTIONS.NAME.XERO, undefined));
        expect(mockStartIntegrationFlow).not.toHaveBeenCalled();
    });

    it('should open the Intuit Enterprise Suite variant of the Connect page from its card', () => {
        // Given a workspace with nothing connected
        const intuitEnterpriseSuite = findListing(CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE);

        // When the admin connects Intuit Enterprise Suite, which shares the QBO connection
        intuitEnterpriseSuite?.onConnect?.();

        // Then the QBO Connect page opens in its Intuit Enterprise Suite variant
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(policy.id, CONST.POLICY.CONNECTIONS.NAME.QBO, true));
    });

    it('should only show the read-only modal to a member who cannot edit accounting', () => {
        // Given a member without write access to accounting
        mockCanWrite = false;
        const xero = findListing(CONST.POLICY.CONNECTIONS.NAME.XERO);

        // When they try to connect Xero
        xero?.onConnect?.();

        // Then they are told they can't, and no flow starts
        expect(mockShowReadOnlyModal).toHaveBeenCalledTimes(1);
        expect(mockStartIntegrationFlow).not.toHaveBeenCalled();
    });

    it('should show the connected integration with its status', () => {
        // Given a workspace connected to QuickBooks Online
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.QBO;

        // When the listings are built
        const qbo = findListing(CONST.POLICY.CONNECTIONS.NAME.QBO);

        // Then QuickBooks Online carries a healthy status, so it shows in the connected section with Configure
        expect(qbo?.status?.isBroken).toBe(false);
    });

    it.each([
        {
            isIntuitEnterpriseSuiteConnectionPending: true,
            syncingKey: CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE,
            idleKey: CONST.POLICY.CONNECTIONS.NAME.QBO,
        },
        {
            isIntuitEnterpriseSuiteConnectionPending: false,
            syncingKey: CONST.POLICY.CONNECTIONS.NAME.QBO,
            idleKey: CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE,
        },
    ])(
        'should show the first QBO sync on the $syncingKey card when the Intuit Enterprise Suite connect pending flag is $isIntuitEnterpriseSuiteConnectionPending',
        ({isIntuitEnterpriseSuiteConnectionPending, syncingKey, idleKey}) => {
            // Given a first QBO sync started from the Connect page, before the saved connection has the Intuit Enterprise Suite scope
            mockConnectionSyncProgress = {
                connectionName: CONST.POLICY.CONNECTIONS.NAME.QBO,
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.STARTING_IMPORT_QBO,
                timestamp: new Date().toISOString(),
            };
            mockIsIntuitEnterpriseSuiteConnectionPending = isIntuitEnterpriseSuiteConnectionPending;
            const policyWithoutConnections: Policy = {...policy, connections: undefined};

            // When the Connections grid builds its listings
            const syncingListing = findListing(syncingKey, policyWithoutConnections);
            const idleListing = findListing(idleKey, policyWithoutConnections);

            // Then only the card the flow was started for shows the sync, and the other one still offers to connect
            expect(syncingListing?.status?.isSyncing).toBe(true);
            expect(idleListing?.status).toBeUndefined();
        },
    );
    it.each([{enabledBetas: []}, {enabledBetas: ['campfire']}])('should offer Campfire with beta enrollment $enabledBetas', ({enabledBetas}) => {
        // Given a workspace with no accounting connection
        mockEnabledBetas = enabledBetas;

        // When the accounting listings are built
        const campfire = findListing(CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE);

        // Then Campfire is offered, because it no longer needs a beta, and Business Central stays hidden without its beta
        expect(campfire).toBeDefined();
        expect(findListing(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL)).toBeUndefined();
    });

    it('should offer the Sage Accounting waitlist right after Sage Intacct', () => {
        // Given a workspace with no accounting integration
        const {result} = renderHook(() => useAccountingConnectionListings(policy));

        // When the accounting listings are built
        const keys = result.current.map((listing) => listing.key);

        // Then Sage Accounting follows Sage Intacct and offers its waitlist instead of a connect flow
        expect(keys.indexOf(CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING)).toBe(keys.indexOf(CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT) + 1);
        expect(findListing(CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING)?.onConnect).toBeUndefined();
    });

    it('should offer the Sage Accounting waitlist to users in the beta too', () => {
        // Given a user in the Sage Accounting beta, which has no connector to offer until a later release
        mockEnabledBetas = [CONST.BETAS.SAGE_ACCOUNTING];

        // When the accounting listings are built
        const sageAccounting = findListing(CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING);

        // Then they see the same waitlist card as everyone else
        expect(sageAccounting).toBeDefined();
        expect(sageAccounting?.onConnect).toBeUndefined();
    });

    it('should offer only the Odoo waitlist, right after Sage Accounting, to a workspace without the Odoo beta', () => {
        // Given a workspace with no accounting integration and no Odoo beta
        const {result} = renderHook(() => useAccountingConnectionListings(policy));

        // When the accounting listings are built
        const keys = result.current.map((listing) => listing.key);
        const odooListings = result.current.filter((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.ODOO);

        // Then Odoo follows Sage Accounting as a waitlist card, and its connector stays hidden without the beta
        expect(keys.indexOf(CONST.POLICY.CONNECTIONS.NAME.ODOO)).toBe(keys.indexOf(CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING) + 1);
        expect(odooListings).toHaveLength(1);
        expect(odooListings.at(0)?.onConnect).toBeUndefined();
    });

    it('should offer the Odoo connector instead of its waitlist to a workspace in the Odoo beta', () => {
        // Given a workspace enrolled in the Odoo beta
        mockEnabledBetas = [CONST.BETAS.ODOO];

        // When the accounting listings are built
        const {result} = renderHook(() => useAccountingConnectionListings(policy));
        const odooListings = result.current.filter((listing) => listing.key === CONST.POLICY.CONNECTIONS.NAME.ODOO);

        // Then there is a single Odoo card and it can connect, so beta users don't also see the waitlist card
        expect(odooListings).toHaveLength(1);
        expect(odooListings.at(0)?.onConnect).toBeDefined();
    });

    it('should offer the Acumatica waitlist right after Certinia', () => {
        // Given a workspace with no accounting integration
        const {result} = renderHook(() => useAccountingConnectionListings(policy));

        // When the accounting listings are built
        const keys = result.current.map((listing) => listing.key);

        // Then Acumatica follows Certinia, as in the design, and offers its waitlist instead of a connect flow because its connector isn't released yet
        expect(keys.indexOf(CONST.POLICY.CONNECTIONS.NAME.ACUMATICA)).toBe(keys.indexOf(CONST.POLICY.CONNECTIONS.NAME.CERTINIA) + 1);
        expect(findListing(CONST.POLICY.CONNECTIONS.NAME.ACUMATICA)?.onConnect).toBeUndefined();
    });

    it('should keep offering the Acumatica waitlist when the workspace is connected to another integration', () => {
        // Given a workspace already connected to NetSuite, since joining a waitlist doesn't replace the connected integration
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;

        // When the accounting listings are built
        const acumatica = findListing(CONST.POLICY.CONNECTIONS.NAME.ACUMATICA);

        // Then Acumatica is still listed with no connection status, so the grid shows its waitlist card
        expect(acumatica).toBeDefined();
        expect(acumatica?.status).toBeUndefined();
        expect(acumatica?.onConnect).toBeUndefined();
    });

    it('should start the COUNT sign-in flow from its card for a workspace in the COUNT beta', () => {
        // Given a workspace enrolled in the COUNT beta
        mockEnabledBetas = [CONST.BETAS.COUNT];

        // When the admin presses Connect on the COUNT card
        findListing(CONST.POLICY.CONNECTIONS.NAME.COUNT)?.onConnect?.();

        // Then the COUNT flow starts right away, because COUNT has no Connect page to open first
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(mockStartIntegrationFlow).toHaveBeenCalledWith({name: CONST.POLICY.CONNECTIONS.NAME.COUNT, isIntuitEnterpriseSuite: undefined});
    });

    it('should offer Business Central alongside Campfire to a workspace in the Business Central beta', () => {
        // Given a workspace enrolled in the Business Central beta
        mockEnabledBetas = [CONST.BETAS.BUSINESS_CENTRAL];

        // When the accounting listings are built
        const businessCentral = findListing(CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL);

        // Then both integrations are available
        expect(businessCentral).toBeDefined();
        expect(findListing(CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE)).toBeDefined();
    });

    it('should offer Zoho Books to a workspace without any beta', () => {
        // Given a workspace with no accounting connection and no betas
        mockEnabledBetas = [];

        // When the accounting listings are built
        const zohoBooks = findListing(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS);

        // Then Zoho Books is offered, because it no longer needs a beta
        expect(zohoBooks).toBeDefined();
    });

    it('should offer Digits to a workspace without any beta', () => {
        // Given a workspace with no accounting connection and no betas
        mockEnabledBetas = [];

        // When the accounting listings are built
        const digits = findListing(CONST.POLICY.CONNECTIONS.NAME.DIGITS);

        // Then Digits is offered, because it no longer needs a beta
        expect(digits).toBeDefined();
    });

    it('should pass a failed Zoho Books connect error to the Zoho Books card', () => {
        // Given the Zoho Books OAuth flow failed after leaving the app, so the backend left its error on the policy
        const connectError = 'Zoho Books organizations with multiple locations are not supported yet.';
        const policyWithConnectError: Policy = {...policy, connectErrors: {[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: connectError}};

        // When the accounting listings are built
        const zohoBooks = findListing(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, policyWithConnectError);

        // Then the Zoho Books card carries the error, so the admin sees why it didn't connect, and other cards carry none
        expect(zohoBooks?.connectError).toBe(connectError);
        expect(findListing(CONST.POLICY.CONNECTIONS.NAME.XERO, policyWithConnectError)?.connectError).toBeUndefined();
    });

    it('should hide a failed Zoho Books connect error once another accounting integration is connected', () => {
        // Given Zoho Books failed to connect, and the admin then connected Campfire instead, which leaves the saved Zoho Books error in place
        mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
        const policyWithConnectError: Policy = {
            ...policy,
            connectErrors: {[CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: 'Zoho Books organizations with multiple locations are not supported yet.'},
        };

        // When the accounting listings are built
        const zohoBooks = findListing(CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS, policyWithConnectError);

        // Then the Zoho Books card shows no error, because the workspace is already connected to accounting and the old failure no longer applies
        expect(zohoBooks?.connectError).toBeUndefined();
    });
});
