import {act, renderHook} from '@testing-library/react-native';

import useCreateEmptyReportConfirmation from '@hooks/useCreateEmptyReportConfirmation';
import useCreateReport from '@hooks/useCreateReport';
import useOnyx from '@hooks/useOnyx';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import type * as SubscriptionUtils from '@libs/SubscriptionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Policy, Rule} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// ── Mocks ──────────────────────────────────────────────────────────────────────

jest.mock('@hooks/useLocalize', () => () => ({
    translate: jest.fn((key: string) => key),
}));

jest.mock('@hooks/useOnyx', () => jest.fn());
const mockUseOnyx = jest.mocked(useOnyx);

// The hook reads policies through the snapshot-free useOnyx from react-native-onyx; serve them from the same mock.
jest.mock('react-native-onyx', () => ({
    __esModule: true,
    ...jest.requireActual<Record<string, unknown>>('react-native-onyx'),
    useOnyx: (...args: Parameters<typeof mockUseOnyx>) => mockUseOnyx(...args),
}));

const mockOpenCreateReportConfirmation = jest.fn();
jest.mock('@hooks/useCreateEmptyReportConfirmation', () =>
    jest.fn(() => ({
        openCreateReportConfirmation: mockOpenCreateReportConfirmation,
        CreateReportConfirmationModal: null,
    })),
);

jest.mock('@libs/PolicyUtils', () => {
    // `requireActual` inside the factory because jest hoists `jest.mock` above the top-level `CONST` import.
    const CONSTANTS = jest.requireActual<{default: typeof CONST}>('@src/CONST').default;
    return {
        isPaidGroupPolicy: jest.fn((policy: OnyxEntry<Policy>) => policy?.type === CONSTANTS.POLICY.TYPE.TEAM || policy?.type === CONSTANTS.POLICY.TYPE.CORPORATE),
        isGroupPolicy: jest.fn(
            (policy: OnyxEntry<Policy>) => policy?.type === CONSTANTS.POLICY.TYPE.TEAM || policy?.type === CONSTANTS.POLICY.TYPE.CORPORATE || policy?.type === CONSTANTS.POLICY.TYPE.SUBMIT,
        ),
        canCreateReportOnPolicy: jest.fn(
            (policy: OnyxEntry<Policy>) => policy?.type === CONSTANTS.POLICY.TYPE.TEAM || policy?.type === CONSTANTS.POLICY.TYPE.CORPORATE || policy?.type === CONSTANTS.POLICY.TYPE.SUBMIT,
        ),
    };
});

jest.mock('@libs/interceptAnonymousUser', () => jest.fn((cb: () => void) => cb()));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
}));

const reportIDCounter = {value: 100};
jest.mock('@libs/ReportUtils', () => ({
    generateReportID: jest.fn(() => String(++reportIDCounter.value)),
    hasEmptyReportsForPolicy: jest.requireActual<Record<string, unknown>>('@libs/ReportUtils').hasEmptyReportsForPolicy,
}));

const mockShouldRestrictUserBillableActions = jest.fn<boolean, Parameters<typeof SubscriptionUtils.shouldRestrictUserBillableActions>>(() => false);
jest.mock('@libs/SubscriptionUtils', () => ({
    shouldRestrictUserBillableActions: (...args: Parameters<typeof mockShouldRestrictUserBillableActions>) => mockShouldRestrictUserBillableActions(...args),
}));

const mockUsePreferredPolicy = jest.fn(() => ({
    isRestrictedToPreferredPolicy: false,
    preferredPolicyID: undefined as string | undefined,
    isRestrictedPolicyCreation: false,
}));
jest.mock('@hooks/usePreferredPolicy', () => () => mockUsePreferredPolicy());

// ── Helpers ────────────────────────────────────────────────────────────────────

const POLICY_ID = 'policy-123';
const SESSION = {accountID: 42, email: 'owner@test.com'};
const OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const AMOUNT_OWED = 1500;
const USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}42` as const;
const USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const EMPTY_REPORT_ID = 'empty-report-1';
const EMPTY_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}${EMPTY_REPORT_ID}` as const;

/** Stores an open expense report with no expenses on the default workspace, owned by the signed-in user */
async function storeEmptyReport() {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: SESSION,
        [EMPTY_REPORT_KEY]: {
            reportID: EMPTY_REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: POLICY_ID,
            ownerAccountID: SESSION.accountID,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        },
    });
}

function makePaidPolicy(id = POLICY_ID): Policy {
    return createMock<Policy>({
        id,
        name: 'Test Workspace',
        role: CONST.POLICY.ROLE.ADMIN,
        type: CONST.POLICY.TYPE.TEAM,
        owner: 'test@test.com',
        ownerAccountID: 1,
        outputCurrency: 'USD',
        employeeList: {},
    });
}

function makeSubmitPolicy(id = POLICY_ID): Policy {
    const policy = makePaidPolicy(id);
    return {...policy, type: CONST.POLICY.TYPE.SUBMIT};
}

/** Report-eligible workspaces the mocked policy collection selector resolves over; reset per test */
const eligiblePolicies = {value: [] as Array<OnyxEntry<Policy>>};

function setEligiblePolicies(policies: Array<OnyxEntry<Policy>>) {
    eligiblePolicies.value = policies;
}

function isCreateReportPolicyType(policy: OnyxEntry<Policy>) {
    return policy?.type === CONST.POLICY.TYPE.TEAM || policy?.type === CONST.POLICY.TYPE.CORPORATE || policy?.type === CONST.POLICY.TYPE.SUBMIT;
}

/** Mirrors getDefaultChatEnabledPolicySelection: prefer a group active policy, otherwise the only eligible workspace */
function getMockSelection(activePolicy: OnyxEntry<Policy>) {
    const policies = eligiblePolicies.value;
    let defaultPolicy: OnyxEntry<Policy>;
    if (isCreateReportPolicyType(activePolicy)) {
        defaultPolicy = activePolicy;
    } else if (policies.length === 1) {
        defaultPolicy = policies.at(0);
    }
    return {
        defaultChatEnabledPolicyID: defaultPolicy?.id,
        hasChatEnabledPolicies: policies.length > 0,
        hasMultipleChatEnabledPolicies: policies.length > 1,
    };
}

type SetupUseCreateReportOnyxParams = {
    activePolicy?: OnyxEntry<Policy>;
    /** Served under its own `policy_<id>` key, the way the hook reads the domain's preferred workspace */
    preferredPolicy?: OnyxEntry<Policy>;
};

async function setupUseCreateReportOnyx({activePolicy, preferredPolicy}: SetupUseCreateReportOnyxParams = {}) {
    if (activePolicy) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${activePolicy.id}`, activePolicy);
    }
    mockUseOnyx.mockImplementation((key) => {
        if (key === ONYXKEYS.NVP_ACTIVE_POLICY_ID) {
            return [activePolicy?.id, {status: 'loaded'}];
        }
        if (preferredPolicy && key === `${ONYXKEYS.COLLECTION.POLICY}${preferredPolicy.id}`) {
            return [preferredPolicy, {status: 'loaded'}];
        }
        if (key === ONYXKEYS.COLLECTION.POLICY) {
            return [getMockSelection(activePolicy), {status: 'loaded'}];
        }
        const eligiblePolicy = eligiblePolicies.value.find((policy) => !!policy && key === `${ONYXKEYS.COLLECTION.POLICY}${policy.id}`);
        if (eligiblePolicy) {
            return [eligiblePolicy, {status: 'loaded'}];
        }
        return [undefined, {status: 'loaded'}];
    });
}

function setPreferredPolicyRestriction(preferredPolicyID: string | undefined) {
    mockUsePreferredPolicy.mockReturnValue({
        isRestrictedToPreferredPolicy: true,
        preferredPolicyID,
        isRestrictedPolicyCreation: false,
    });
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('useCreateReport', () => {
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        reportIDCounter.value = 100;
        setEligiblePolicies([]);
        mockShouldRestrictUserBillableActions.mockReturnValue(false);
        mockUsePreferredPolicy.mockReturnValue({
            isRestrictedToPreferredPolicy: false,
            preferredPolicyID: undefined,
            isRestrictedPolicyCreation: false,
        });
        await setupUseCreateReportOnyx();
    });

    describe('domain preferred workspace restriction', () => {
        const personalPolicy: OnyxEntry<Policy> = {
            ...makePaidPolicy('personal-1'),
            type: CONST.POLICY.TYPE.PERSONAL,
        };
        const preferredPolicy = makePaidPolicy('preferred-1');
        // What the backend sends for a preferred workspace the user is not a member of: no type, no role.
        const preferredPolicyStub = createMock<Policy>({
            id: 'preferred-1',
            name: 'Preferred',
        });

        it.each([
            ['creates on the preferred workspace instead of the active one', makePaidPolicy('p1'), preferredPolicy, false, 'create'],
            ['creates on the preferred workspace when the active one is personal and multiple workspaces exist', personalPolicy, preferredPolicy, false, 'create'],
            ['shows the billing restriction page instead of the selector when the preferred workspace is billing-restricted', makePaidPolicy('p1'), preferredPolicy, true, 'restricted'],
            ['falls back to the normal rules when the preferred workspace is only a membership-less stub', personalPolicy, preferredPolicyStub, false, 'selector'],
            ['falls back to the normal rules when the preferred workspace is not in Onyx at all', personalPolicy, undefined, false, 'selector'],
        ])('%s', async (_description, activePolicy, restrictedPolicy, isBillingRestricted, expected) => {
            // Given a domain lock on `preferred-1` and the active workspace / preferred workspace data in Onyx
            await setupUseCreateReportOnyx({
                activePolicy,
                preferredPolicy: restrictedPolicy,
            });
            setPreferredPolicyRestriction('preferred-1');
            mockShouldRestrictUserBillableActions.mockReturnValue(isBillingRestricted);
            const onCreateReport = jest.fn();
            // The caller's eligible list never contains the preferred workspace, so the hook must resolve it by key on its own
            const policies = [makePaidPolicy('p1'), makePaidPolicy('p2')];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When the user presses "Create report"
            await act(async () => {
                await result.current();
            });

            // Then an eligible preferred workspace wins without a selector, and anything else falls back to the normal rules
            const selectorRoute = DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute();
            if (expected === 'create') {
                expect(onCreateReport).toHaveBeenCalledWith(expect.objectContaining({id: 'preferred-1'}), expect.anything(), expect.anything(), false);
                expect(Navigation.navigate).not.toHaveBeenCalled();
            } else if (expected === 'restricted') {
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute('preferred-1'));
                expect(Navigation.navigate).not.toHaveBeenCalledWith(selectorRoute);
                expect(onCreateReport).not.toHaveBeenCalled();
            } else {
                expect(Navigation.navigate).toHaveBeenCalledWith(selectorRoute);
                expect(onCreateReport).not.toHaveBeenCalled();
            }
        });
    });

    describe('upgrade path (no policies)', () => {
        it('navigates to upgrade path when user has no group policies', async () => {
            // Given a user with no workspace they can create a report on
            const onCreateReport = jest.fn();

            setEligiblePolicies([]);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then they are sent to the upgrade flow for reports, since there is nowhere to create the report yet
            expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            const navigateArg = jest.mocked(Navigation.navigate).mock.calls.at(0)?.at(0);
            expect(navigateArg).toEqual(expect.stringContaining('upgrade'));
            expect(navigateArg).toEqual(expect.stringContaining(CONST.UPGRADE_PATHS.REPORTS));
            expect(onCreateReport).not.toHaveBeenCalled();
        });
    });

    describe('workspace selection', () => {
        it('navigates to workspace selector when default policy ID is not available', async () => {
            // Given an eligible workspace exists but no default workspace ID can be resolved
            const onCreateReport = jest.fn();
            const policies = [undefined];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the selector opens so the user picks a workspace instead of the hook guessing
            expect(Navigation.navigate).toHaveBeenCalledWith(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute());
            expect(onCreateReport).not.toHaveBeenCalled();
        });

        it('navigates to workspace selector when restricted with multiple workspaces', async () => {
            // Given a non-personal default that is billing-restricted and another workspace to choose, so only the
            // billing safety net (not the personal-default rule) can open the selector
            await setupUseCreateReportOnyx({activePolicy: makePaidPolicy('p1')});
            mockShouldRestrictUserBillableActions.mockReturnValue(true);
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy('p1'), makePaidPolicy('p2')];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the selector opens so the user isn't dead-ended on the restricted-action page
            expect(Navigation.navigate).toHaveBeenCalledWith(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute());
        });

        it('navigates to workspace selector when default is personal and there are 2+ non-personal workspaces', async () => {
            // Given a personal default and two non-personal workspaces; per spec the selector shows iff both hold
            const personalPolicy: OnyxEntry<Policy> = {
                ...makePaidPolicy('personal-1'),
                type: CONST.POLICY.TYPE.PERSONAL,
            };
            await setupUseCreateReportOnyx({activePolicy: personalPolicy});
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy('p1'), makePaidPolicy('p2')];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the selector opens because there is no meaningful default to create on
            expect(Navigation.navigate).toHaveBeenCalledWith(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute());
            expect(onCreateReport).not.toHaveBeenCalled();
        });

        it('does NOT show selector when default is non-personal, even with multiple non-personal workspaces', async () => {
            // Given a non-personal default among three non-personal workspaces
            await setupUseCreateReportOnyx({activePolicy: makePaidPolicy('p1')});
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy('p1'), makePaidPolicy('p2'), makePaidPolicy('p3')];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then per spec the report goes straight to the default, with no selector
            expect(Navigation.navigate).not.toHaveBeenCalledWith(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute());
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
        });

        it('does NOT show selector when default is a Submit workspace, even with 2+ Submit workspaces', async () => {
            // Given a Submit default among two Submit workspaces; Submit is a valid non-personal default (regression)
            await setupUseCreateReportOnyx({activePolicy: makeSubmitPolicy('p1')});
            const onCreateReport = jest.fn();
            const policies = [makeSubmitPolicy('p1'), makeSubmitPolicy('p2')];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the report goes straight to the Submit default instead of opening the selector
            expect(Navigation.navigate).not.toHaveBeenCalledWith(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute());
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
        });

        it('does NOT show selector when default is personal but only 1 non-personal workspace exists', async () => {
            // Given a personal default and a single non-personal workspace
            const personalPolicy: OnyxEntry<Policy> = {
                ...makePaidPolicy('personal-1'),
                type: CONST.POLICY.TYPE.PERSONAL,
            };
            await setupUseCreateReportOnyx({activePolicy: personalPolicy});
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy('p1')];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then per spec the report goes to the only candidate, with nothing to choose between
            expect(Navigation.navigate).not.toHaveBeenCalledWith(DYNAMIC_ROUTES.NEW_REPORT_WORKSPACE_SELECTION.getRoute());
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
        });
    });

    describe('direct report creation', () => {
        it('passes the stored session and billing data to the anonymous-user guard and the billing check', async () => {
            // Given a stored session and billing data with non-default values and a single workspace to create the report on
            const policy = makePaidPolicy();
            setEligiblePolicies([policy]);
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: SESSION,
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: OWNER_BILLING_GRACE_PERIOD_END,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
                [USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END,
            });
            const {result} = renderHook(() => useCreateReport({onCreateReport: jest.fn()}));

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the anonymous-user guard gets the stored session and the billing check gets the stored billing data
            expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), SESSION);
            expect(mockShouldRestrictUserBillableActions).toHaveBeenCalledWith(
                policy,
                OWNER_BILLING_GRACE_PERIOD_END,
                {[USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END},
                AMOUNT_OWED,
                expect.anything(),
            );
        });

        it('waits for menuHidden before acting and keeps the values stored when it was pressed', async () => {
            // Given stored session and billing data, and a menu that has not closed yet
            const policy = makePaidPolicy();
            const onCreateReport = jest.fn();
            setEligiblePolicies([policy]);
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: SESSION,
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: OWNER_BILLING_GRACE_PERIOD_END,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED,
                [USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END,
            });
            const {result} = renderHook(() => useCreateReport({onCreateReport}));
            const {promise: menuHidden, resolve: hideMenu} = Promise.withResolvers<void>();

            // When they press "Create report", and the stored data changes while the menu is still closing
            let creation: Promise<void> = Promise.resolve();
            await act(async () => {
                creation = result.current(menuHidden);
                await waitForBatchedUpdates();
            });
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {accountID: 43, email: 'other@test.com'},
                    [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: OWNER_BILLING_GRACE_PERIOD_END + 1,
                    [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: AMOUNT_OWED + 1,
                });
            });

            // Then nothing acts until the menu has closed, because the report would open under the closing menu otherwise
            expect(interceptAnonymousUser).not.toHaveBeenCalled();
            expect(onCreateReport).not.toHaveBeenCalled();

            // When the menu has closed
            await act(async () => {
                hideMenu();
                await creation;
            });

            // Then the action runs once with the values stored at the press, not the ones stored later
            expect(interceptAnonymousUser).toHaveBeenCalledTimes(1);
            expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), SESSION);
            expect(mockShouldRestrictUserBillableActions).toHaveBeenCalledWith(
                policy,
                OWNER_BILLING_GRACE_PERIOD_END,
                {[USER_BILLING_GRACE_PERIOD_END_KEY]: USER_BILLING_GRACE_PERIOD_END},
                AMOUNT_OWED,
                expect.anything(),
            );
            expect(onCreateReport).toHaveBeenCalledTimes(1);
        });

        it('calls onCreateReport directly when workspace is valid and no confirmation needed', async () => {
            // Given a single unrestricted workspace with no empty report to warn about
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy()];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the report is created right away without any navigation
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('opens empty report confirmation when policy has empty reports', async () => {
            // Given the workspace already has an empty report the user should be warned about
            await storeEmptyReport();
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy()];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the confirmation opens first, so the user doesn't pile up empty reports by accident
            expect(mockOpenCreateReportConfirmation).toHaveBeenCalledTimes(1);
            expect(onCreateReport).not.toHaveBeenCalled();
        });

        it('creates the report directly when the existing report already has an expense', async () => {
            // Given the workspace's only open report holds an expense, so it is not empty
            await storeEmptyReport();
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`, {transactionID: 'txn-1', reportID: EMPTY_REPORT_ID});
            const onCreateReport = jest.fn();
            setEligiblePolicies([makePaidPolicy()]);
            const {result} = renderHook(() => useCreateReport({onCreateReport}));

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the report is created without the empty-report confirmation
            expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
        });

        it('creates the report directly when the existing report has an expense that has not loaded yet', async () => {
            // Given the workspace's open report has an expense that hasn't loaded yet, only the report itself has
            await storeEmptyReport();
            await Onyx.merge(EMPTY_REPORT_KEY, {transactionCount: 1, total: -1000});
            const onCreateReport = jest.fn();
            setEligiblePolicies([makePaidPolicy()]);
            const {result} = renderHook(() => useCreateReport({onCreateReport}));

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then its count shows the expense, so the new report is created without the empty report warning
            expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
        });

        it('opens empty report confirmation when both expenses of the report were deleted offline', async () => {
            // Given the workspace's open report had its two expenses deleted offline, one at a time, so the report itself was kept.
            // Deleting doesn't update transactionCount, so it still says 2
            await storeEmptyReport();
            await Onyx.merge(EMPTY_REPORT_KEY, {transactionCount: 2});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`, {transactionID: 'txn-1', reportID: EMPTY_REPORT_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-2`, {transactionID: 'txn-2', reportID: EMPTY_REPORT_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            const onCreateReport = jest.fn();
            setEligiblePolicies([makePaidPolicy()]);
            const {result} = renderHook(() => useCreateReport({onCreateReport}));

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then we go by the loaded expenses, not the outdated count, so the empty report warning opens
            expect(mockOpenCreateReportConfirmation).toHaveBeenCalledTimes(1);
            expect(onCreateReport).not.toHaveBeenCalled();
        });

        it('creates the report directly when the only loaded expenses are being deleted but the report has more', async () => {
            // Given the workspace's open report has three expenses, and only the two being deleted are loaded
            await storeEmptyReport();
            await Onyx.merge(EMPTY_REPORT_KEY, {transactionCount: 3});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-1`, {transactionID: 'txn-1', reportID: EMPTY_REPORT_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}txn-2`, {transactionID: 'txn-2', reportID: EMPTY_REPORT_ID, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            const onCreateReport = jest.fn();
            setEligiblePolicies([makePaidPolicy()]);
            const {result} = renderHook(() => useCreateReport({onCreateReport}));

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then an expense that hasn't loaded may still be on the report, so no warning opens and the report is created
            expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
        });
    });

    describe('restricted action', () => {
        it('navigates to restricted action when single workspace is billing-restricted', async () => {
            // Given the user's only workspace is billing-restricted, so there is no alternative to offer
            mockShouldRestrictUserBillableActions.mockReturnValue(true);
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy()];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the billing restriction page opens for that workspace
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(POLICY_ID));
            expect(onCreateReport).not.toHaveBeenCalled();
        });
    });

    describe('decision flow priority', () => {
        it('upgrade path takes priority over workspace selection when no policies exist', async () => {
            // Given no eligible workspaces, which would also leave no default workspace
            const onCreateReport = jest.fn();

            setEligiblePolicies([]);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the upgrade flow wins over the selector, since an empty selector would be a dead end
            const navigateArg = jest.mocked(Navigation.navigate).mock.calls.at(0)?.at(0);
            expect(navigateArg).toEqual(expect.stringContaining('upgrade'));
        });
    });

    describe('policies loaded with valid workspace', () => {
        it('does not navigate to upgrade path when user has a workspace', async () => {
            // Given the user has one eligible workspace
            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy()];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the report is created directly and the upgrade flow is never opened
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
            const calls = jest.mocked(Navigation.navigate).mock.calls;
            const navigatedToUpgrade = calls.some((call) => {
                const firstArg = call.at(0);
                return typeof firstArg === 'string' && firstArg.includes('upgrade');
            });
            expect(navigatedToUpgrade).toBe(false);
        });
    });

    describe('empty report confirmation dismissed', () => {
        it('calls onCreateReport directly when confirmation was previously dismissed', async () => {
            // Given the workspace has an empty report, but the user previously chose not to see the empty-report confirmation again
            await storeEmptyReport();
            await Onyx.set(ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED, true);

            const onCreateReport = jest.fn();
            const policies = [makePaidPolicy()];

            setEligiblePolicies(policies);
            const {result} = renderHook(() =>
                useCreateReport({
                    onCreateReport,
                }),
            );

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the report is created without asking again
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), expect.anything(), expect.anything(), false);
            expect(mockOpenCreateReportConfirmation).not.toHaveBeenCalled();
        });
    });

    describe('report creation data', () => {
        const RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}rule-1` as const;
        const storedRule = createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: 'p1'});
        const storedRules: OnyxCollection<Rule> = {[RULE_KEY]: storedRule};

        async function storeCreateReportData() {
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL});
            await Onyx.set(RULE_KEY, storedRule);
        }

        it('passes the stored onboarding choice and rules when it creates the report directly', async () => {
            // Given a track-intent user with a rule stored, and a workspace without an empty report
            await storeCreateReportData();
            const onCreateReport = jest.fn();
            setEligiblePolicies([makePaidPolicy()]);
            const {result} = renderHook(() => useCreateReport({onCreateReport}));

            // When they press "Create report"
            await act(async () => {
                await result.current();
            });

            // Then the hook reads both at the press and hands them to the caller, which no longer subscribes to them
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), true, storedRules, false);
        });

        it('passes the onboarding choice and rules stored at Confirm, not the ones stored at the first press', async () => {
            // Given a manage-team user with no rules, whose workspace already has an empty report
            await storeEmptyReport();
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM});
            const onCreateReport = jest.fn();
            setEligiblePolicies([makePaidPolicy()]);
            const {result} = renderHook(() => useCreateReport({onCreateReport}));

            // When they press "Create report", so the empty report warning opens
            await act(async () => {
                await result.current();
            });
            expect(mockOpenCreateReportConfirmation).toHaveBeenCalledTimes(1);

            // And the onboarding choice and rules change while the warning is open
            await storeCreateReportData();

            // And they tap Create report in the warning and ask not to see it again
            await act(async () => {
                await jest.mocked(useCreateEmptyReportConfirmation).mock.lastCall?.[0].onConfirm(true);
            });

            // Then the report is created with the values stored at Confirm, since Confirm can come long after the first press
            expect(onCreateReport).toHaveBeenCalledWith(expect.anything(), true, storedRules, true);
        });
    });
});
