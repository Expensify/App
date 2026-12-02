import {act, renderHook} from '@testing-library/react-native';

import type * as PolicyCategory from '@libs/actions/Policy/Category';
import type * as PolicyRules from '@libs/actions/Policy/Rules';
import type * as PolicyTag from '@libs/actions/Policy/Tag';
import type * as PolicyVendor from '@libs/actions/Policy/Vendor';
import type * as PolicyConnections from '@libs/actions/PolicyConnections';
import {buildExpenseDefaultRule} from '@libs/ExpenseDefaultRuleUtils';

import useQuickbooksOnlineRulesImport from '@pages/workspace/rules/QuickbooksOnlineRules/useQuickbooksOnlineRulesImport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ImportedSpreadsheet, Policy, PolicyCategories, PolicyTagLists, PolicyVendors, Rule} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

/**
 * The review screen converts the uploaded file against the workspace, so it must never convert against data that may be partial, and must
 * never wait for good on a read that has failed.
 */

const POLICY_ID = 'quickbooks-online-rules-import-hook-policy';
const RULES_STATUS_KEY = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}${POLICY_ID}` as const;

/** How long the review waits for its reads before offering a retry */
const READ_TIMEOUT_MS = 30 * 1000;
const ADMIN_EMAIL = 'admin@example.com';

const mockGetRules = jest.fn<void, [string | undefined]>();
const mockOpenPolicyAccountingPage = jest.fn<void, [string]>();
const mockGetPolicyCategories = jest.fn<void, [string]>();

function isCallback(value: unknown): value is () => void {
    return typeof value === 'function';
}

jest.mock('@react-navigation/native', () => {
    // jest.requireActual returns `any` for the untyped React Navigation module
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');

    // Spreading the untyped requireActual result is intentional for this navigation mock
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {...actualNav, useFocusEffect: jest.fn()};
});

jest.mock('@libs/actions/Policy/Rules', () => ({
    ...jest.requireActual<typeof PolicyRules>('@libs/actions/Policy/Rules'),
    getPolicyRules: (policyID: string | undefined) => mockGetRules(policyID),
}));

jest.mock('@libs/actions/PolicyConnections', () => ({
    ...jest.requireActual<typeof PolicyConnections>('@libs/actions/PolicyConnections'),
    openPolicyAccountingPage: (policyID: string) => mockOpenPolicyAccountingPage(policyID),
}));

jest.mock('@libs/actions/Policy/Category', () => ({
    ...jest.requireActual<typeof PolicyCategory>('@libs/actions/Policy/Category'),
    getPolicyCategories: (policyID: string) => mockGetPolicyCategories(policyID),
    openPolicyCategoriesPage: jest.fn(),
}));

jest.mock('@libs/actions/Policy/Tag', () => ({
    ...jest.requireActual<typeof PolicyTag>('@libs/actions/Policy/Tag'),
    openPolicyTagsPage: jest.fn(),
}));

const mockOpenPolicyVendorsPage = jest.fn<void, [string]>();

jest.mock('@libs/actions/Policy/Vendor', () => ({
    ...jest.requireActual<typeof PolicyVendor>('@libs/actions/Policy/Vendor'),
    openPolicyVendorsPage: (policyID: string) => mockOpenPolicyVendorsPage(policyID),
}));

/** One rule that sets a category, stored the way the spreadsheet importer stores it: one array per column, header row first */
const SPREADSHEET = createMock<ImportedSpreadsheet>({
    data: [
        ['Rule Name', 'Uber'],
        ['Rule Conditions', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"UBER"}],"isAndRule":true}'],
        ['Rule Outputs', '{"ruleActions":[{"actionType":0,"value":"Travel"}]}'],
    ],
});

/** One rule that only sets a memo */
const MEMO_SPREADSHEET = createMock<ImportedSpreadsheet>({
    data: [
        ['Rule Name', 'Uber'],
        ['Rule Conditions', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"UBER"}],"isAndRule":true}'],
        ['Rule Outputs', '{"ruleActions":[{"actionType":1,"value":"Ride"}]}'],
    ],
});

/** One rule that only sets a class */
const CLASS_SPREADSHEET = createMock<ImportedSpreadsheet>({
    data: [
        ['Rule Name', 'Zoom'],
        ['Rule Conditions', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"ZOOM"}],"isAndRule":true}'],
        ['Rule Outputs', '{"ruleActions":[{"actionType":2,"value":"Consulting"}]}'],
    ],
});

/** A money-in rule, a split rule and a rule that only sets a product or service, which are skipped whatever the workspace holds */
const ALWAYS_SKIPPED_SPREADSHEET = createMock<ImportedSpreadsheet>({
    data: [
        ['Rule Name', 'Stripe', 'Office Depot', 'Adobe'],
        [
            'Rule Conditions',
            '{"ruleConditions":[{"ruleType":10,"value":"1"},{"ruleType":6,"value":"STRIPE"}],"isAndRule":true}',
            '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"OFFICE DEPOT"}],"isAndRule":true}',
            '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"ADOBE"}],"isAndRule":true}',
        ],
        [
            'Rule Outputs',
            '{"ruleActions":[{"actionType":0,"value":"Travel"}]}',
            '{"ruleActions":[{"actionType":6,"value":{"actionInfoList":[]}},{"actionType":0,"value":"Travel"}]}',
            '{"ruleActions":[{"actionType":16,"value":"Software"}]}',
        ],
    ],
});

const VENDOR_ID = 'quickbooks-online-vendor';

/** One rule that sets a vendor, for a workspace that matches vendors from QuickBooks Online */
const PAYEE_SPREADSHEET = createMock<ImportedSpreadsheet>({
    data: [
        ['Rule Name', 'Acme'],
        ['Rule Conditions', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"ACME"}],"isAndRule":true}'],
        ['Rule Outputs', '{"ruleActions":[{"actionType":5,"value":"Acme"}]}'],
    ],
});

function buildPolicy(hasQuickbooksOnlineData: boolean): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
        areCategoriesEnabled: true,
        areTagsEnabled: false,
        areConnectionsEnabled: true,
        connections: hasQuickbooksOnlineData ? createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {}, lastSync: {isConnected: true}}}) : undefined,
    });
}

/** Stores a workspace whose categories, rules and connection data have each been read in this session, as each test's starting point */
async function setUpLoadedWorkspace({hasQuickbooksOnlineData = true}: {hasQuickbooksOnlineData?: boolean} = {}) {
    await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: 1});
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy(hasQuickbooksOnlineData));
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, createMock<PolicyCategories>({Travel: {name: 'Travel', enabled: true}}));
    await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
    await Onyx.set(RULES_STATUS_KEY, CONST.RULES.FETCH_STATUS.LOADED);
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}`, true);
    await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, SPREADSHEET);
}

/** Stores a loaded workspace that matches vendors from QuickBooks Online, and a file whose rule sets a payee */
async function setUpVendorMatchingWorkspace() {
    await setUpLoadedWorkspace();
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD},
                data: {vendors: [{id: VENDOR_ID, name: 'Acme', currency: 'USD', email: ''}]},
            },
        }),
    });
    await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, PAYEE_SPREADSHEET);
}

async function renderImport() {
    const rendered = renderHook(() => useQuickbooksOnlineRulesImport(POLICY_ID));
    await waitForBatchedUpdatesWithAct();
    return rendered;
}

/** Renders the review with the timer it starts while it waits for its reads, so a test can run out the wait */
async function renderImportWithWaitTimer() {
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    try {
        const rendered = await renderImport();
        const waitCallback: unknown = setTimeoutSpy.mock.calls.find(([, delay]) => delay === READ_TIMEOUT_MS)?.at(0);
        if (!isCallback(waitCallback)) {
            throw new Error('The review never started waiting for its reads');
        }
        return {...rendered, runOutWait: () => act(() => waitCallback())};
    } finally {
        setTimeoutSpy.mockRestore();
    }
}

/** Fails a read the review is waiting on, as the read's optimistic data and then its failure data would, since only a read the review saw in flight can fail for it */
async function failRead(loadingStateCollectionKey: typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE | typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE) {
    await act(async () => {
        await Onyx.merge(`${loadingStateCollectionKey}${POLICY_ID}`, {isLoading: true});
    });
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await Onyx.merge(`${loadingStateCollectionKey}${POLICY_ID}`, {isLoading: false});
    });
    await waitForBatchedUpdatesWithAct();
}

describe('useQuickbooksOnlineRulesImport', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockGetRules.mockClear();
        mockOpenPolicyAccountingPage.mockClear();
        mockOpenPolicyVendorsPage.mockClear();
        mockGetPolicyCategories.mockClear();
        await Onyx.clear();
    });

    it('converts the file once every read it depends on is complete', async () => {
        // Given a workspace whose categories, rules and connection data have all been read
        await setUpLoadedWorkspace();

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the file is converted against that data
        expect(result.current.result?.rules).toHaveLength(1);
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it.each([
        {network: 'online', isOffline: false},
        {network: 'offline', isOffline: true},
    ])("shows the summary of a file with nothing to import without reading the workspace's rules, $network", async ({isOffline}) => {
        // Given a file whose rules are all skipped whatever the workspace holds, on a workspace whose rules weren't read in this session
        await setUpLoadedWorkspace();
        await Onyx.set(RULES_STATUS_KEY, null);
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, ALWAYS_SKIPPED_SPREADSHEET);
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: isOffline});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then it converts at once, since the workspace's rules are only needed to find duplicates of rules the file can import
        expect(mockGetRules).not.toHaveBeenCalled();
        expect(result.current.result?.rules).toHaveLength(0);
        expect(result.current.result?.skippedRuleCount).toBe(3);
    });

    it("doesn't convert offline against categories that were never read in full", async () => {
        // Given an offline workspace whose cached categories may only be the ones already on its expenses
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, null);
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then nothing is converted, since a partial list would count real categories as unknown and could discard the file
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it('reports a failed connection fetch when no QuickBooks Online data is cached, and retries it', async () => {
        // Given a workspace whose connection data was never cached
        await setUpLoadedWorkspace({hasQuickbooksOnlineData: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}`, false);

        // When the review screen's fetch of the connection data fails
        const {result} = await renderImport();
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
        await failRead(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE);

        // Then the failure is reported instead of a wait that never ends
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(true);

        // When the admin retries
        mockOpenPolicyAccountingPage.mockClear();
        act(() => result.current.retryUnfinishedReads());

        // Then the connection data is fetched again
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it('fetches the connection data itself when the saved flag skips the prefetch and no import settings are cached, without showing an earlier failure', async () => {
        // Given a workspace with no cached import settings, whose saved fetched flag a read without them set, as the HR page's read does,
        // and whose connection fetch failed earlier in the session on another screen
        await setUpLoadedWorkspace({hasQuickbooksOnlineData: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: false});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then it fetches the connection data and waits for it, rather than showing the earlier failure or reporting the workspace as not connected
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
        expect(result.current.hasFailedToLoad).toBe(false);
        expect(result.current.isQuickbooksOnlineUnavailable).toBe(false);

        // When that fetch lands with the import settings
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: true});
        });
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, buildPolicy(true));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the file is converted against them
        expect(result.current.result?.rules).toHaveLength(1);
    });

    it('waits for the connection fetch in flight instead of reporting the failure saved from an earlier session', async () => {
        // Given a workspace whose last connection fetch, in an earlier session, failed, and whose fetch in this session is on its way
        await setUpLoadedWorkspace({hasQuickbooksOnlineData: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}`, false);
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: true});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then it waits for that fetch, since the saved failure says nothing about the one still running
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(false);
        expect(result.current.isQuickbooksOnlineUnavailable).toBe(false);
    });

    it('converts against the cached QuickBooks Online data when refreshing it failed', async () => {
        // Given a workspace with cached connection data whose refresh in this session failed
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}`, false);
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: false});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the cached data is used, since it holds the import settings and vendors the conversion needs
        expect(result.current.result?.rules).toHaveLength(1);
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it("doesn't read the connection data for a member who can't read it", async () => {
        // Given a regular member of a workspace whose connection data was never fetched, whose read of it Auth would reject
        await setUpLoadedWorkspace({hasQuickbooksOnlineData: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}`, false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            role: CONST.POLICY.ROLE.USER,
            employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.USER}},
        });

        // When the review screen reads the uploaded file
        await renderImport();

        // Then nothing is sent, since Auth would reject a member's read, and the hook runs before the page's access check turns the member away
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();
    });

    it("doesn't read the QuickBooks Online vendor names again for a member who can't read the connection data", async () => {
        // Given a regular member of a workspace whose cached connection data has no vendor names, and a rule that sets a payee
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            role: CONST.POLICY.ROLE.USER,
            employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.USER}},
            connections: createMock<Connections>({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}},
            }),
        });
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, PAYEE_SPREADSHEET);

        // When the review screen reads the uploaded file
        await renderImport();

        // Then the connection data isn't read again for the vendor names, since Auth would reject a member's read
        expect(mockOpenPolicyAccountingPage).not.toHaveBeenCalled();
    });

    it("converts against cached import settings without waiting for a refresh of the connection data that's on its way", async () => {
        // Given a workspace with cached import settings, whose connection data another screen is refreshing
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: true});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the cached settings are used, as they are whenever the saved fetched flag skips the refresh, so a refresh that throws can't hold the review
        expect(result.current.result?.rules).toHaveLength(1);
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it('converts offline against the cached QuickBooks Online data when going offline cut off the connection fetch', async () => {
        // Given an offline workspace with cached connection data, whose fetch in this session was on its way when the connection dropped
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: true});
        await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the cached data is used, since a fetch cut off by the disconnect never settles
        expect(result.current.result?.rules).toHaveLength(1);
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it("converts a file that sets no category or tag without waiting for the workspace's categories and tags", async () => {
        // Given a workspace whose categories and tags reads both failed, and a file whose rule only sets a memo
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areTagsEnabled: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: false});
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${POLICY_ID}`, {isLoading: false});
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, MEMO_SPREADSHEET);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the file is converted, since none of its rules is resolved against the categories or tags, and neither is read again
        expect(result.current.result?.rules).toHaveLength(1);
        expect(result.current.hasFailedToLoad).toBe(false);
        expect(mockGetPolicyCategories).not.toHaveBeenCalled();
    });

    it('waits for the tags when a rule sets a class the workspace imports as tags', async () => {
        // Given a workspace that imports classes as tags, whose tags haven't been read in full, and a file whose rule sets a class
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            areTagsEnabled: true,
            connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {syncClasses: CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG}}}),
        });
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, CLASS_SPREADSHEET);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then nothing is converted yet, since the class might be a tag the cached list doesn't hold
        expect(result.current.result).toBeUndefined();

        // When the full tag read lands
        await act(async () => {
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`,
                createMock<PolicyTagLists>({Classes: {name: 'Classes', orderWeight: 0, tags: {Consulting: {name: 'Consulting', enabled: true}}}}),
            );
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the rule is converted with the class as its tag
        expect(result.current.result?.rules.at(0)?.tag).toBe('Consulting');
    });

    it('waits for the workspace vendor list when a rule sets a payee', async () => {
        // Given a workspace that matches vendors from QuickBooks Online, whose list of turned-off vendors hasn't loaded, and a rule that sets a payee
        await setUpVendorMatchingWorkspace();

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the vendor list is read, and nothing is converted yet, since the payee's vendor might be one an admin turned off
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledWith(POLICY_ID);
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(false);

        // When the vendor list lands
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${POLICY_ID}`, createMock<PolicyVendors>({[VENDOR_ID]: {externalID: VENDOR_ID, name: 'Acme', enabled: true}}));
        });
        await waitForBatchedUpdatesWithAct();

        // Then the rule is converted with the vendor
        expect(result.current.result?.rules.at(0)?.vendorID).toBe(VENDOR_ID);
    });

    it("doesn't read the vendor list again when it's cached", async () => {
        // Given a workspace that matches vendors from QuickBooks Online, whose vendor list is cached, and a rule that sets a payee
        await setUpVendorMatchingWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${POLICY_ID}`, createMock<PolicyVendors>({[VENDOR_ID]: {externalID: VENDOR_ID, name: 'Acme', enabled: true}}));

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the cached list is used, since nothing waits for a fresh one
        expect(mockOpenPolicyVendorsPage).not.toHaveBeenCalled();
        expect(result.current.result?.rules.at(0)?.vendorID).toBe(VENDOR_ID);
    });

    it("doesn't read the vendor list for a file that sets no payee", async () => {
        // Given a workspace that matches vendors from QuickBooks Online, whose vendor list hasn't loaded, and a file whose rule only sets a category
        await setUpVendorMatchingWorkspace();
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, SPREADSHEET);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the vendor list is neither read nor waited for, since nothing in the file is matched against it
        expect(mockOpenPolicyVendorsPage).not.toHaveBeenCalled();
        expect(result.current.result?.rules).toHaveLength(1);
    });

    it("converts a file that sets no payee against the cached import settings when they're cached without the QuickBooks Online vendors", async () => {
        // Given a workspace that matches vendors from QuickBooks Online, whose cached connection data has no vendor names and whose refresh failed,
        // and a file whose rule only sets a memo
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            connections: createMock<Connections>({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}},
            }),
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${POLICY_ID}`, false);
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: false});
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, MEMO_SPREADSHEET);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then the file is converted, since only a payee is matched against the vendor names
        expect(result.current.canMatchPayeesToVendors).toBe(true);
        expect(result.current.result?.rules).toHaveLength(1);
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it('reads the connection data again when it is cached without the QuickBooks Online vendors, and drops the payee when that read brings none', async () => {
        // Given a workspace that matches vendors from QuickBooks Online, whose cached connection data has no vendor names, and a rule that sets a payee
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            connections: createMock<Connections>({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}},
            }),
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${POLICY_ID}`, createMock<PolicyVendors>({[VENDOR_ID]: {externalID: VENDOR_ID, name: 'Acme', enabled: true}}));
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, PAYEE_SPREADSHEET);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then it waits for the connection data to be read again, since the cache may predate the vendors
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(false);

        // When that read succeeds and still has no vendor names
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the company has no vendors to match, so the payee is left out and counted instead of blocking the import
        expect(result.current.result?.rules).toHaveLength(0);
        expect(result.current.result?.skippedRuleCount).toBe(1);
    });

    it('reports a failed read of the QuickBooks Online vendor names when a rule sets a payee, and retries it', async () => {
        // Given a workspace whose cached connection data has no vendor names, and a rule that sets a payee
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            connections: createMock<Connections>({
                [CONST.POLICY.CONNECTIONS.NAME.QBO]: {config: {nonReimbursableExpensesExportDestination: CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}},
            }),
        });
        await Onyx.set(ONYXKEYS.IMPORTED_SPREADSHEET, PAYEE_SPREADSHEET);

        // When the review screen's read of the vendor names fails
        const {result} = await renderImport();
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
        await failRead(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE);

        // Then the failure is reported instead of the payee being dropped as unknown
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(true);

        // When the admin retries
        mockOpenPolicyAccountingPage.mockClear();
        act(() => result.current.retryUnfinishedReads());

        // Then the connection data, which holds the vendor names, is read again
        expect(mockOpenPolicyAccountingPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it('reports a failed vendor list read when a rule sets a payee, and retries it', async () => {
        // Given a workspace whose vendor list isn't cached, and a rule that sets a payee
        await setUpVendorMatchingWorkspace();

        // When the review screen's read of the vendor list fails
        const {result} = await renderImport();
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledWith(POLICY_ID);
        await failRead(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE);

        // Then the failure is reported instead of a wait that never ends
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(true);

        // When the admin retries
        mockOpenPolicyVendorsPage.mockClear();
        act(() => result.current.retryUnfinishedReads());

        // Then the vendor list is read again
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it('reports a workspace whose QuickBooks Online connection stopped working as unavailable', async () => {
        // Given a workspace whose QuickBooks Online connection is no longer connected
        await setUpLoadedWorkspace();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.QBO]: {lastSync: {isConnected: false}}}),
        });

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then nothing is converted and the import is unavailable, since its import settings can't be trusted
        expect(result.current.result).toBeUndefined();
        expect(result.current.isQuickbooksOnlineUnavailable).toBe(true);
    });

    it('sends again only the reads that failed when the admin retries before the wait runs out', async () => {
        // Given a file that sets a category and a payee, whose vendor list read failed while its categories read is still on its way
        await setUpVendorMatchingWorkspace();
        await Onyx.set(
            ONYXKEYS.IMPORTED_SPREADSHEET,
            createMock<ImportedSpreadsheet>({
                data: [
                    ['Rule Name', 'Acme'],
                    ['Rule Conditions', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"ACME"}],"isAndRule":true}'],
                    ['Rule Outputs', '{"ruleActions":[{"actionType":0,"value":"Travel"},{"actionType":5,"value":"Acme"}]}'],
                ],
            }),
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: true});
        const {result} = await renderImport();
        await failRead(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE);
        expect(result.current.hasFailedToLoad).toBe(true);

        // When the admin retries
        mockOpenPolicyVendorsPage.mockClear();
        mockGetPolicyCategories.mockClear();
        act(() => result.current.retryUnfinishedReads());

        // Then only the failed vendor list read is sent, since sending the categories read while it's on its way could fail after it succeeded
        expect(mockOpenPolicyVendorsPage).toHaveBeenCalledWith(POLICY_ID);
        expect(mockGetPolicyCategories).not.toHaveBeenCalled();
    });

    it('offers to send a read again when it is still loading after the wait', async () => {
        // Given a workspace whose categories read is still marked loading, as a read that threw leaves it
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: true});

        // When the review screen has waited for it long enough
        const {result, runOutWait} = await renderImportWithWaitTimer();
        expect(result.current.hasFailedToLoad).toBe(false);
        runOutWait();

        // Then it stops waiting and offers a retry, which sends the unfinished read again
        expect(result.current.hasFailedToLoad).toBe(true);
        act(() => result.current.retryUnfinishedReads());
        expect(mockGetPolicyCategories).toHaveBeenCalledWith(POLICY_ID);
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it('gives each wait its own time, so a later wait after a timeout starts without the error', async () => {
        // Given a review that timed out waiting for the categories read
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: true});
        const {result, runOutWait} = await renderImportWithWaitTimer();
        runOutWait();
        expect(result.current.hasFailedToLoad).toBe(true);

        // When the read lands, and the rules are later read again, as they are after a failed import
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.result?.rules).toHaveLength(1);
        await act(async () => {
            await Onyx.set(RULES_STATUS_KEY, CONST.RULES.FETCH_STATUS.LOADING);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the new wait shows the spinner, not the error left from the first one
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(false);
    });

    it("doesn't report the import as unavailable while the workspace itself is still loading", async () => {
        // Given a file and a workspace that hasn't loaded yet, as on a deep link
        await setUpLoadedWorkspace();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, null);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then it waits instead of showing Not Found, since the workspace may well be connected
        expect(result.current.result).toBeUndefined();
        expect(result.current.isQuickbooksOnlineUnavailable).toBe(false);
    });

    it("waits for the workspace's rules to be read again, so rules a lost import response saved count as already existing", async () => {
        // Given a workspace whose rules are being read again, as they are after an import whose response was lost
        await setUpLoadedWorkspace();
        await Onyx.set(RULES_STATUS_KEY, CONST.RULES.FETCH_STATUS.LOADING);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then nothing is converted yet, since the cached rules may lack the ones the server saved
        expect(result.current.result).toBeUndefined();

        // When the read lands with the rule the server saved
        const savedRule = buildExpenseDefaultRule({merchantToMatch: 'UBER', matchType: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, category: 'Travel'}, buildPolicy(true));
        await act(async () => {
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.RULE}1`,
                createMock<Rule>({...savedRule, scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID, priority: CONST.RULES.EXPENSE_DEFAULT.PRIORITY}),
            );
            await Onyx.set(RULES_STATUS_KEY, CONST.RULES.FETCH_STATUS.LOADED);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the file's rule is counted as already existing instead of being sent again
        expect(result.current.result?.rules).toHaveLength(0);
        expect(result.current.result?.duplicateRuleCount).toBe(1);
    });

    it("reports a failed rules fetch instead of treating the workspace's rules as missing, and retries it", async () => {
        // Given a workspace whose fetch of its existing rules failed
        await setUpLoadedWorkspace();
        await Onyx.set(RULES_STATUS_KEY, CONST.RULES.FETCH_STATUS.FAILED);

        // When the review screen reads the uploaded file
        const {result} = await renderImport();

        // Then nothing is converted, since every rule the workspace already has would be sent again as a new one
        expect(result.current.result).toBeUndefined();
        expect(result.current.hasFailedToLoad).toBe(true);

        // When the admin retries
        mockGetRules.mockClear();
        act(() => result.current.retryUnfinishedReads());
        await waitForBatchedUpdatesWithAct();

        // Then the rules are read again
        expect(mockGetRules).toHaveBeenCalledWith(POLICY_ID);
    });

    it('does not convert against another workspace\'s loaded rules', async () => {
        // Given a ready workspace except that only another workspace's rules have loaded
        await setUpLoadedWorkspace();
        await Onyx.set(RULES_STATUS_KEY, null);
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS}other-policy`, CONST.RULES.FETCH_STATUS.LOADED);

        // When its uploaded rules are reviewed
        const {result} = await renderImport();

        // Then conversion waits for this workspace's snapshot instead of treating all its rules as new
        expect(result.current.result).toBeUndefined();
        expect(mockGetRules).toHaveBeenCalledWith(POLICY_ID);
    });
});
