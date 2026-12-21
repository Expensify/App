import {renderHook} from '@testing-library/react-native';

import type * as AccountingUtils from '@libs/AccountingUtils';

import useConnectedAccountingIntegration from '@pages/workspace/accounting/useConnectedAccountingIntegration';

import CONST from '@src/CONST';
import type {Policy} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';
import type {ConnectionName} from '@src/types/onyx/Policy';

import createRandomPolicy from '../utils/collections/policies';

const mockSyncConnection = jest.fn();
let mockConnectedIntegration: ConnectionName | undefined;
let mockSynchronizationError: string | undefined;
let mockIsAuthenticationError = false;
let mockCanWriteAccounting = true;
let mockIsConnectionUnverified = false;
let mockHasAccountingConnection = true;
let mockSettingsPendingAction: PendingAction | undefined;
let mockHasSettingsErrors = false;
let mockIsReconciliationFeedFullySetUp = false;
let mockAccountingIntegrationData: {onCardReconciliationPagePress?: () => void} | undefined;

jest.mock('@hooks/useCardFeeds', () => () => [undefined]);
jest.mock('@hooks/useCardsLists', () => () => [undefined]);
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn()}));
jest.mock('@hooks/useEnvironment', () => () => ({environment: 'development'}));
jest.mock('@hooks/useHasReusablePoliciesConnectedTo', () => () => false);
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({})}));
jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    datetimeToRelative: () => '',
    getLocalDateFromDatetime: jest.fn(),
    dateFnsLocale: undefined,
}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));
jest.mock('@hooks/useOnyx', () => () => [undefined]);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/usePolicyFeatureWriteAccess', () => () => ({canWrite: mockCanWriteAccounting, showReadOnlyModal: jest.fn()}));
jest.mock('@hooks/useReconciliationCardFeeds', () => () => ({candidates: [], defaultFundID: 0}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useWorkspaceAccountID', () => () => undefined);
jest.mock('@libs/AccountingUtils', () => ({
    ...jest.requireActual<typeof AccountingUtils>('@libs/AccountingUtils'),
    getQBORefreshTokenExpiryDate: () => undefined,
    getQBORefreshTokenExpiryStatus: () => undefined,
}));
jest.mock('@libs/actions/connections', () => ({
    isAuthenticationError: () => mockIsAuthenticationError,
    isConnectionInProgress: () => false,
    isConnectionUnverified: () => mockIsConnectionUnverified,
    removePolicyConnection: jest.fn(),
    // Lazy wrapper so mockSyncConnection is resolved at call time
    syncConnection: (...args: unknown[]) => {
        mockSyncConnection(...args);
    },
}));
jest.mock('@libs/CardUtils', () => ({isReconciliationFeedFullySetUp: () => mockIsReconciliationFeedFullySetUp}));
jest.mock('@libs/DateUtils', () => ({formatToLongDateInUTC: jest.fn()}));
jest.mock('@libs/Environment/Environment', () => ({
    getEnvironmentURL: () => Promise.resolve(''),
    getOldDotURLFromEnvironment: () => '',
}));
jest.mock('@components/TextLink', () => ({__esModule: true, default: () => null}));
jest.mock('@libs/PolicyUtils', () => ({
    areSettingsInErrorFields: () => mockHasSettingsErrors,
    findCurrentXeroOrganization: () => undefined,
    getConnectedIntegration: () => mockConnectedIntegration,
    getCurrentSageIntacctEntityName: () => '',
    getCurrentXeroOrganizationName: () => '',
    getIntegrationLastSuccessfulDate: () => undefined,
    getXeroTenants: () => [],
    hasAccountingConnections: () => mockHasAccountingConnection,
    hasSupportedOnlyOnOldDotIntegration: () => false,
    settingsPendingAction: () => mockSettingsPendingAction,
    shouldShowReimbursableExportDestinationAccountError: () => false,
    shouldShowSyncError: () => false,
}));
jest.mock('@navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@userActions/Policy/Policy', () => ({openPolicyExpensifyCardsPage: jest.fn()}));
jest.mock('@pages/workspace/accounting/AccountingContext', () => ({
    useAccountingActions: () => ({startIntegrationFlow: jest.fn()}),
    useAccountingState: () => ({activeIntegration: undefined}),
}));
jest.mock('@pages/workspace/accounting/certinia/utils', () => ({
    getCertiniaSelectedCompanyID: () => undefined,
    isCertiniaFFAConnection: () => false,
}));
jest.mock('@pages/workspace/accounting/utils', () => ({
    getAccountingIntegrationData: () => mockAccountingIntegrationData,
    getAccountingIntegrationDisplayName: () => '',
    getAvailableAccountingIntegrations: () => jest.requireActual<{default: typeof CONST}>('@src/CONST').default.POLICY.CONNECTIONS.ACCOUNTING_CONNECTION_NAMES,
    getSynchronizationErrorMessage: () => mockSynchronizationError,
    isIntuitEnterpriseSuiteConnectionOrSync: () => false,
}));

const policy: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE), id: 'policy-1'};

const zohoBooksPolicy: Policy = {
    ...policy,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the entity list and the selected entity, so the rest of the connection config is left out.
    connections: {
        [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: {
            config: {subsidiaryID: 'org-1'},
            data: {
                organizations: [
                    {id: 'org-1', name: 'Organization One', currency: 'USD'},
                    {id: 'org-2', name: 'Organization Two', currency: 'USD'},
                ],
            },
        },
    } as Policy['connections'],
};

const netSuitePolicy: Policy = {
    ...policy,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the selected subsidiary and the subsidiary list, so the rest of the connection config is left out.
    connections: {
        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
            options: {
                config: {subsidiary: 'Subsidiary One'},
                data: {
                    subsidiaryList: [
                        {internalID: '1', name: 'Subsidiary One'},
                        {internalID: '2', name: 'Subsidiary Two'},
                    ],
                },
            },
        },
    } as Policy['connections'],
};

const campfirePolicy: Policy = {
    ...policy,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the entity list and the selected entity, so the rest of the connection config is left out.
    connections: {
        [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
            config: {subsidiaryID: 'subsidiary-1'},
            data: {
                subsidiaries: [
                    {id: 'subsidiary-1', name: 'Subsidiary One', currency: 'USD'},
                    {id: 'subsidiary-2', name: 'Subsidiary Two', currency: 'USD'},
                ],
            },
        },
    } as Policy['connections'],
};

const DIGITS_COMPANY_NAME = 'Acme Inc.';

const digitsPolicy: Policy = {
    ...policy,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the connected company, so the rest of the connection is left out.
    connections: {
        [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
            data: {company: {id: 'company-1', name: DIGITS_COMPANY_NAME, currency: CONST.CURRENCY.USD}},
        },
    } as Policy['connections'],
};

const COUNT_WORKSPACE_NAME = 'Test Business';

const countPolicy: Policy = {
    ...policy,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the connected COUNT workspace, so the rest of the connection is left out.
    connections: {
        [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
            data: {workspace: {id: 'workspace-1', name: COUNT_WORKSPACE_NAME, currency: CONST.CURRENCY.USD, country: 'US'}},
        },
    } as Policy['connections'],
};

function createOdooPolicy(subsidiaries: Array<{id: string; name: string; currency: string}>): Policy {
    return {
        ...policy,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the company list and the selected company, so the rest of the connection config is left out.
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                config: {subsidiaryID: 'company-1'},
                data: {subsidiaries},
            },
        } as Policy['connections'],
    };
}

const ODOO_COMPANY_ONE = {id: 'company-1', name: 'Company One', currency: 'USD'};
const ODOO_COMPANY_TWO = {id: 'company-2', name: 'Company Two', currency: 'EUR'};

function createNetSuitePolicy(netSuiteConnection: Record<string, unknown>): Policy {
    return {
        ...policy,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The hook only reads the auth type of the NetSuite connection, so the rest of the connection is left out.
        connections: {[CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: netSuiteConnection} as Policy['connections'],
    };
}

const netSuiteOAuthPolicy = createNetSuitePolicy({accountID: 'TSTDRV123', config: {authType: CONST.NETSUITE_CONFIG.TOKEN_INPUT.AUTH_TYPE.OAUTH2}});
const netSuiteTBAPolicy = createNetSuitePolicy({accountID: 'TSTDRV123', tokenID: 'token-id', tokenSecret: 'token-secret', config: {}});

const credentialsMenuTextKeys = new Set(['workspace.accounting.enterCredentials', 'workspace.accounting.reconnect', 'workspace.accounting.updateCredentials']);

function getCredentialsItemText(policyToRender: Policy) {
    const {result} = renderHook(() => useConnectedAccountingIntegration(policyToRender));
    return result.current.overflowMenu.find((item) => credentialsMenuTextKeys.has(item.text))?.text;
}

function getSettingsMenuItemDescriptions(policyToRender: Policy) {
    const {result} = renderHook(() => useConnectedAccountingIntegration(policyToRender));
    const entityRow = result.current.connectionDetails?.entityRow;
    return entityRow ? [entityRow.description] : [];
}

function getEntityRow(policyToRender: Policy) {
    const {result} = renderHook(() => useConnectedAccountingIntegration(policyToRender));
    return result.current.connectionDetails?.entityRow;
}

function getSettingsMenuItemTitles(policyToRender: Policy) {
    const {result} = renderHook(() => useConnectedAccountingIntegration(policyToRender));
    return result.current.connectionDetails?.configurationRows.map((item) => item.title);
}

function getSyncNowItem() {
    const {result} = renderHook(() => useConnectedAccountingIntegration(policy));
    return result.current.overflowMenu.find((item) => item.text === 'workspace.accounting.syncNow');
}

describe('useConnectedAccountingIntegration', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockConnectedIntegration = undefined;
        mockSynchronizationError = undefined;
        mockIsAuthenticationError = false;
        mockCanWriteAccounting = true;
        mockIsConnectionUnverified = false;
        mockHasAccountingConnection = true;
        mockSettingsPendingAction = undefined;
        mockHasSettingsErrors = false;
        mockIsReconciliationFeedFullySetUp = false;
        mockAccountingIntegrationData = undefined;
    });

    describe('Sync now menu item', () => {
        it('should call syncConnection with forceDataRefresh true when connected to QBD', () => {
            // Given a workspace connected to QuickBooks Desktop
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.QBD;

            // When the user selects "Sync now"
            getSyncNowItem()?.onSelected?.();

            // Then syncConnection is called with forceDataRefresh true so IS forces a full data refresh from Codat
            expect(mockSyncConnection).toHaveBeenCalledWith(policy, CONST.POLICY.CONNECTIONS.NAME.QBD, true);
        });

        it('should call syncConnection with forceDataRefresh false for non-QBD integrations', () => {
            // Given a workspace connected to QuickBooks Online
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.QBO;

            // When the user selects "Sync now"
            getSyncNowItem()?.onSelected?.();

            // Then syncConnection is called with forceDataRefresh false since only QBD uses Codat's cached data
            expect(mockSyncConnection).toHaveBeenCalledWith(policy, CONST.POLICY.CONNECTIONS.NAME.QBO, false);
        });
    });

    describe('Integration-specific settings row on a failed sync', () => {
        it('should keep the Zoho Books organization row when the last sync failed', () => {
            // Given a workspace connected to Zoho Books with two organizations whose last sync failed
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS;
            mockSynchronizationError = 'Sync failed';

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(zohoBooksPolicy);

            // Then the organization row is still shown, because the selected organization can be what broke the sync and admins need the row to switch it
            expect(descriptions).toContain('workspace.zohoBooks.organization');
        });

        it('should keep the NetSuite subsidiary row when the last sync failed without an authentication error', () => {
            // Given a workspace connected to NetSuite with two subsidiaries whose last sync failed for a reason other than authentication
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
            mockSynchronizationError = 'Sync failed';

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(netSuitePolicy);

            // Then the subsidiary row is still shown, because the selected subsidiary can be what broke the sync and admins need the row to switch it
            expect(descriptions).toContain('workspace.netsuite.subsidiary');
        });

        it('should keep the integration-specific row for other connectors when the last sync failed without an authentication error', () => {
            // Given a workspace connected to Campfire with two entities whose last sync failed for a reason other than authentication
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
            mockSynchronizationError = 'Sync failed';

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(campfirePolicy);

            // Then the entity row is still shown, since the rule is shared by every connector with an entity selector
            expect(descriptions).toContain('workspace.campfire.entity');
        });

        it('should drop the integration-specific row when the last sync failed with an authentication error', () => {
            // Given a workspace connected to NetSuite whose last sync failed because the credentials are no longer valid
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
            mockSynchronizationError = 'Authentication failed';
            mockIsAuthenticationError = true;

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(netSuitePolicy);

            // Then the subsidiary row is hidden, since switching the subsidiary cannot fix invalid credentials
            expect(descriptions).not.toContain('workspace.netsuite.subsidiary');
        });

        it('should keep the Zoho Books organization row when the last sync failed with an authentication error', () => {
            // Given a workspace connected to Zoho Books with two organizations whose last sync failed because the credentials are no longer valid
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS;
            mockSynchronizationError = 'Authentication failed';
            mockIsAuthenticationError = true;

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(zohoBooksPolicy);

            // Then the organization row is still shown, since the authentication rule leaves Zoho Books' existing behavior unchanged
            expect(descriptions).toContain('workspace.zohoBooks.organization');
        });
    });

    describe('Credentials menu item on a NetSuite authentication error', () => {
        beforeEach(() => {
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
            mockSynchronizationError = 'Authentication failed';
            mockIsAuthenticationError = true;
        });

        it('should say Reconnect for an OAuth connection', () => {
            // Given a NetSuite OAuth connection whose last sync failed to authenticate

            // When the overflow menu is built
            const text = getCredentialsItemText(netSuiteOAuthPolicy);

            // Then the item says Reconnect, because the admin authorizes Expensify again in NetSuite instead of typing new credentials
            expect(text).toBe('workspace.accounting.reconnect');
        });

        it('should keep Enter your credentials for a Token-Based Authentication connection', () => {
            // Given a NetSuite Token-Based Authentication connection whose last sync failed to authenticate

            // When the overflow menu is built
            const text = getCredentialsItemText(netSuiteTBAPolicy);

            // Then the item keeps the Enter your credentials label, since only OAuth connections say Reconnect
            expect(text).toBe('workspace.accounting.enterCredentials');
        });
    });

    describe('Credentials menu item on a working NetSuite connection', () => {
        beforeEach(() => {
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
        });

        it('should offer Update credentials for an OAuth connection', () => {
            // Given a NetSuite OAuth connection whose last sync succeeded

            // When the overflow menu is built
            const text = getCredentialsItemText(netSuiteOAuthPolicy);

            // Then the item says Update credentials, so the admin can move the connection back to TBA during the OAuth rollout
            expect(text).toBe('workspace.accounting.updateCredentials');
        });

        it('should offer Update credentials for an OAuth connection whose last sync failed without an auth error', () => {
            // Given a NetSuite OAuth connection whose last sync failed for a reason other than authentication
            mockSynchronizationError = 'Sync failed';

            // When the overflow menu is built
            const text = getCredentialsItemText(netSuiteOAuthPolicy);

            // Then the item still says Update credentials, because only an auth error changes it to Reconnect
            expect(text).toBe('workspace.accounting.updateCredentials');
        });

        it('should not offer a credentials item for a Token-Based Authentication connection', () => {
            // Given a working NetSuite Token-Based Authentication connection

            // When the overflow menu is built
            const text = getCredentialsItemText(netSuiteTBAPolicy);

            // Then no credentials item is shown, because a TBA submit on a working connection resets its settings
            expect(text).toBeUndefined();
        });
    });

    describe('Configuration rows for Digits', () => {
        it('should show the Import, Export and Advanced rows', () => {
            // Given a workspace connected to Digits, which now has all three configuration pages
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.DIGITS;

            // When the connected integration's settings rows are built
            const titles = getSettingsMenuItemTitles(policy);

            // Then all three rows show, the same as for Campfire, whose pages Digits copies
            expect(titles).toEqual(expect.arrayContaining(['workspace.accounting.import', 'workspace.accounting.export', 'workspace.accounting.advanced']));
        });
    });

    describe('Separate entity and configuration rows', () => {
        it('keeps the entity readable without actions or configuration rows for read-only members', () => {
            // Given a connected workspace whose member cannot change accounting settings.
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
            mockCanWriteAccounting = false;

            // When the entity and configuration data are derived independently.
            const {result} = renderHook(() => useConnectedAccountingIntegration(campfirePolicy));

            // Then the selected entity remains visible without allowing navigation or exposing configuration actions.
            expect(result.current.connectionDetails?.entityRow).toMatchObject({title: 'Subsidiary One', description: 'workspace.campfire.entity'});
            expect(result.current.connectionDetails?.entityRow?.onPress).toBeUndefined();
            expect(result.current.connectionDetails?.configurationRows).toEqual([]);
        });

        it('hides configuration until verification without hiding the selected entity', () => {
            // Given a connection that has not yet been verified.
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
            mockIsConnectionUnverified = true;

            // When the connected integration is rendered.
            const {result} = renderHook(() => useConnectedAccountingIntegration(campfirePolicy));

            // Then the entity can still be corrected but unverified configuration pages are not exposed.
            expect(result.current.connectionDetails?.entityRow?.title).toBe('Subsidiary One');
            expect(result.current.connectionDetails?.configurationRows).toEqual([]);
        });

        it('hides both row groups when the accounting connection is absent', () => {
            // Given a connector whose saved connection is no longer available.
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
            mockHasAccountingConnection = false;

            // When the settings data are derived.
            const {result} = renderHook(() => useConnectedAccountingIntegration(campfirePolicy));

            // Then stale entity data do not leak into the page and configuration is unavailable.
            expect(result.current.connectionDetails?.entityRow).toBeUndefined();
            expect(result.current.connectionDetails?.configurationRows).toEqual([]);
        });

        it('only allows entity selection when multiple entities are available', () => {
            // Given an administrator with two selectable Campfire entities.
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE;
            const campfireConnection = campfirePolicy.connections?.campfire;
            if (!campfireConnection) {
                throw new Error('Expected a Campfire connection');
            }
            const {result, rerender} = renderHook(({workspace}) => useConnectedAccountingIntegration(workspace), {initialProps: {workspace: campfirePolicy}});
            expect(result.current.connectionDetails?.entityRow?.onPress).toEqual(expect.any(Function));

            // When only the currently selected entity remains.
            rerender({
                workspace: {
                    ...campfirePolicy,
                    connections: {
                        ...campfirePolicy.connections,
                        campfire: {
                            ...campfireConnection,
                            data: {subsidiaries: campfireConnection.data?.subsidiaries?.slice(0, 1)},
                        },
                    },
                },
            });

            // Then the value stays visible but no longer offers a selector action or chevron.
            expect(result.current.connectionDetails?.entityRow?.title).toBe('Subsidiary One');
            expect(result.current.connectionDetails?.entityRow?.onPress).toBeUndefined();
        });

        it('retains pending and error feedback on the separate row contracts', () => {
            // Given a Zoho organization and configuration settings with outstanding changes and validation errors.
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS;
            mockSettingsPendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
            mockHasSettingsErrors = true;
            const zohoConnection = zohoBooksPolicy.connections?.zohoBooks;
            if (!zohoConnection) {
                throw new Error('Expected a Zoho Books connection');
            }

            // When the entity and configuration data are built.
            const {result} = renderHook(() =>
                useConnectedAccountingIntegration({
                    ...zohoBooksPolicy,
                    connections: {
                        zohoBooks: {
                            ...zohoConnection,
                            config: {
                                ...zohoConnection.config,
                                pendingFields: {subsidiaryID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                errorFields: {subsidiaryID: {error: 'Invalid organization'}},
                            },
                        },
                    },
                }),
            );

            // Then both groups retain their feedback and configuration ordering is unchanged.
            expect(result.current.connectionDetails?.entityRow).toMatchObject({pendingAction: 'update', brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR});
            expect(result.current.connectionDetails?.configurationRows.map((row) => row.title)).toEqual([
                'workspace.accounting.import',
                'workspace.accounting.export',
                'workspace.accounting.advanced',
            ]);
            for (const row of result.current.connectionDetails?.configurationRows ?? []) {
                expect(row).toMatchObject({pendingAction: 'update', brickRoadIndicator: CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR});
            }
        });
    });

    describe('Entity row for Digits', () => {
        it('should show the connected company in a read-only Entity row', () => {
            // Given a workspace connected to Digits whose sync saved the company the admin signed in to
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.DIGITS;

            // When the connected integration's settings rows are built
            const entityRow = getEntityRow(digitsPolicy);

            // Then the row names the company and can't be pressed, because a Digits sign-in covers exactly one company and there is nothing to switch to
            expect(entityRow?.title).toBe(DIGITS_COMPANY_NAME);
            expect(entityRow?.description).toBe('workspace.digits.entity');
            expect(entityRow?.onPress).toBeUndefined();
        });

        it('should leave out the Entity row until the first sync saves the company', () => {
            // Given a workspace connected to Digits whose first sync hasn't saved the company yet
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.DIGITS;

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(policy);

            // Then there is no Entity row, so the card never shows a row with an empty company name
            expect(descriptions).not.toContain('workspace.digits.entity');
        });

        it('should drop the Entity row when the last sync failed with an authentication error', () => {
            // Given a workspace connected to Digits whose last sync failed because the Digits access was revoked
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.DIGITS;
            mockSynchronizationError = 'Authentication failed';
            mockIsAuthenticationError = true;

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(digitsPolicy);

            // Then the Entity row is hidden like other connectors' rows, since the admin has to sign in to Digits again first
            expect(descriptions).not.toContain('workspace.digits.entity');
        });
    });

    describe('COUNT connection', () => {
        beforeEach(() => {
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.COUNT;
        });

        it('should show the Import and Export rows but not the Advanced row', () => {
            // Given a workspace connected to COUNT, whose Advanced page comes in a later release

            // When the connected integration's settings rows are built
            const titles = getSettingsMenuItemTitles(policy);

            // Then Import and Export show, and Advanced stays hidden so admins never open a page that doesn't exist yet
            expect(titles).toEqual(['workspace.accounting.import', 'workspace.accounting.export']);
        });

        it('should say Reconnect when the COUNT sign-in has expired', () => {
            // Given a COUNT connection whose last sync failed to authenticate
            mockSynchronizationError = 'Authentication failed';
            mockIsAuthenticationError = true;

            // When the overflow menu is built
            const text = getCredentialsItemText(policy);

            // Then the item says Reconnect, because the admin signs in to COUNT again instead of typing credentials
            expect(text).toBe('workspace.accounting.reconnect');
        });

        it('should offer only Sync now and Disconnect in the three-dot menu while the connection works', () => {
            // Given a working COUNT connection

            // When the overflow menu is built
            const {result} = renderHook(() => useConnectedAccountingIntegration(countPolicy));
            const texts = result.current.overflowMenu.map((item) => item.text);

            // Then the admin can sync or disconnect, and there are no credentials to enter because COUNT signs in with OAuth
            expect(texts).toEqual(['workspace.accounting.syncNow', 'workspace.accounting.disconnect']);
        });

        it('should show the connected COUNT workspace in a read-only Workspace row', () => {
            // Given a workspace connected to COUNT whose sync saved the COUNT workspace the admin signed in to

            // When the connected integration's settings rows are built
            const entityRow = getEntityRow(countPolicy);

            // Then the row names the COUNT workspace and can't be pressed, because a COUNT sign-in covers exactly one COUNT workspace and there is nothing to switch to
            expect(entityRow?.title).toBe(COUNT_WORKSPACE_NAME);
            expect(entityRow?.description).toBe('workspace.count.workspace');
            expect(entityRow?.onPress).toBeUndefined();
        });

        it('should leave out the Workspace row until the first sync saves the COUNT workspace', () => {
            // Given a workspace connected to COUNT whose first sync hasn't saved the COUNT workspace yet

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(policy);

            // Then there is no Workspace row, so the card never shows a row with an empty name
            expect(descriptions).not.toContain('workspace.count.workspace');
        });

        it('should drop the Workspace row when the last sync failed with an authentication error', () => {
            // Given a workspace connected to COUNT whose last sync failed because the COUNT access was revoked
            mockSynchronizationError = 'Authentication failed';
            mockIsAuthenticationError = true;

            // When the connected integration's settings rows are built
            const descriptions = getSettingsMenuItemDescriptions(countPolicy);

            // Then the Workspace row is hidden like other connectors' rows, since the admin has to sign in to COUNT again first
            expect(descriptions).not.toContain('workspace.count.workspace');
        });
    });

    describe('Odoo connection', () => {
        beforeEach(() => {
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.ODOO;
        });

        it('should show the Import and Export rows but not the Advanced row', () => {
            // Given a workspace connected to Odoo, whose Advanced page comes in a later release

            // When the connected integration's settings rows are built
            const titles = getSettingsMenuItemTitles(policy);

            // Then Import and Export show, and Advanced stays hidden so admins never open a page that doesn't exist yet
            expect(titles).toContain('workspace.accounting.import');
            expect(titles).toContain('workspace.accounting.export');
            expect(titles).not.toContain('workspace.accounting.advanced');
        });

        it('should let the admin open the company picker when Odoo has more than one company', () => {
            // Given a workspace connected to an Odoo database with two companies
            const odooPolicy = createOdooPolicy([ODOO_COMPANY_ONE, ODOO_COMPANY_TWO]);

            // When the connected integration's settings rows are built
            const companyRow = getEntityRow(odooPolicy);

            // Then the row names the selected company and opens the picker, because the admin may need to switch companies
            expect(companyRow?.title).toBe(ODOO_COMPANY_ONE.name);
            expect(companyRow?.onPress).toBeDefined();
        });

        it('should only name the company when Odoo has exactly one', () => {
            // Given a workspace connected to an Odoo database with a single company, which the sync picks for the admin
            const odooPolicy = createOdooPolicy([ODOO_COMPANY_ONE]);

            // When the connected integration's settings rows are built
            const companyRow = getEntityRow(odooPolicy);

            // Then the row shows the company without a picker, since there is nothing else to choose
            expect(companyRow?.title).toBe(ODOO_COMPANY_ONE.name);
            expect(companyRow?.onPress).toBeUndefined();
        });
    });

    describe('Card reconciliation row', () => {
        beforeEach(() => {
            mockConnectedIntegration = CONST.POLICY.CONNECTIONS.NAME.NETSUITE;
            mockAccountingIntegrationData = {onCardReconciliationPagePress: jest.fn()};
        });

        it('should show when the feed the Card reconciliation page opens on is fully set up', () => {
            // Given a NetSuite workspace whose default reconciliation feed has a settlement account
            mockIsReconciliationFeedFullySetUp = true;

            // When the connected integration's settings rows are built
            const titles = getSettingsMenuItemTitles(netSuitePolicy);

            // Then the row shows, because the page it opens has a feed to configure
            expect(titles).toContain('workspace.accounting.cardReconciliation');
        });

        it('should hide when the Card reconciliation page has no feed it can configure', () => {
            // Given a NetSuite workspace with no reconciliation feed that is fully set up, such as one linked only to a Travel Billing program
            mockIsReconciliationFeedFullySetUp = false;

            // When the connected integration's settings rows are built
            const titles = getSettingsMenuItemTitles(netSuitePolicy);

            // Then the row is hidden, because the page would block itself and show as not found
            expect(titles).not.toContain('workspace.accounting.cardReconciliation');
        });
    });
});
