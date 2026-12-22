import {act, renderHook} from '@testing-library/react-native';

import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import {PersonalDetailsByLoginContext} from '@components/PersonalDetailsByLoginProvider';
import useCreateNavigationSuggestions from '@components/Search/SearchRouter/useCreateNavigationSuggestions';

import {startDistanceRequest, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {createNewReport, startNewChat} from '@libs/actions/Report';
import {navigateToCreateReportWorkspaceSelection} from '@libs/Navigation/helpers/getCreateReportRoute';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {openTravelDotLink} from '@libs/openTravelDotLink';
// eslint-disable-next-line no-restricted-imports -- These tests preserve the paid-only TravelDot booking checks while using the real accessibility and provisioning helpers.
import type * as PolicyUtils from '@libs/PolicyUtils';

import {clearLastSearchParams} from '@userActions/ReportNavigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Rule} from '@src/types/onyx';

import type {NavigationState} from '@react-navigation/native';
import type {ReactNode} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

type MockUseCreateReportParams = {
    onCreateReport: (policy: unknown, isTrackIntentUser: boolean, rules: unknown, shouldDismissEmptyReportsConfirmation?: boolean) => void;
    onNavigateToWorkspaceSelection: () => void;
    shouldHandleNavigationBack: boolean;
};

type MockOnyxOptions = {
    selector?: (value: unknown) => unknown;
};

const APPROVER_EMAIL = 'approver@test.com';

const mockCreateReport = jest.fn();
const mockBlockIfTravelUnavailable = jest.fn(() => false);
const mockUseCreateReport = jest.fn<typeof mockCreateReport, [MockUseCreateReportParams]>(() => mockCreateReport);
const mockUseOnyx = jest.fn<unknown[], [key: string, options?: MockOnyxOptions]>();
// Enabling preventSpotnanaTravel blocks travel, so keep it off by default and let the cases that need it opt in
const isBetaEnabledByDefault = (beta: string) => beta !== CONST.BETAS.PREVENT_SPOTNANA_TRAVEL;
const mockIsBetaEnabled = jest.fn(isBetaEnabledByDefault);
const mockCanSendInvoice = jest.fn<boolean, unknown[]>(() => false);
const mockShouldShowPolicy = jest.fn<boolean, unknown[]>(() => true);
const mockHasAcceptedTravelTerms = jest.fn(() => false);
const mockIsPaidGroupPolicy = jest.fn(() => false);
const mockIsOnSearchMoneyRequestReportPage = jest.fn(() => false);
const mockGetCurrencyDecimals = jest.fn();
let mockIsRestrictedPolicyCreation = false;
let mockOnyxValues = new Map<string, unknown>();
const mockIcon = () => null;

jest.mock('@hooks/useCreateReport', () => ({
    __esModule: true,
    default: (params: MockUseCreateReportParams) => mockUseCreateReport(params),
}));

jest.mock('@hooks/useDefaultWorkspaceTravelGuard', () => ({
    __esModule: true,
    default: () => mockBlockIfTravelUnavailable,
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, login: 'test@example.com'}),
}));

jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: mockGetCurrencyDecimals}),
}));

// Stable references across renders, like the real hooks.
const mockIcons = {
    Document: mockIcon,
    Location: mockIcon,
    ChatBubble: mockIcon,
    InvoiceGeneric: mockIcon,
    Suitcase: mockIcon,
    NewWorkspace: mockIcon,
};
const mockTranslations = new Map([
    ['homePage.gettingStartedSection.addFirstReceipt', 'Add your first receipt'],
    ['homePage.gettingStartedSection.createWorkspace', 'Create a workspace'],
    ['common.chat', 'Chat'],
    ['common.new', 'New'],
    ['iou.addExpense', 'Add expense'],
    ['iou.createAnExpense', 'Create an expense'],
    ['iou.createExpense', 'Create expense'],
    ['iou.trackDistance', 'Track distance'],
    ['onboarding.workspace.createWorkspace', 'Create workspace'],
    ['report.newReport.createReport', 'Create report'],
    ['sidebarScreen.fabNewChat', 'Start chat'],
    ['travel.bookTravel', 'Book travel'],
    ['workspace.invoices.sendInvoice', 'Send invoice'],
    ['workspace.new.newWorkspace', 'New workspace'],
]);
const mockLocalize = {translate: (key: string) => mockTranslations.get(key) ?? key};
const mockPermissions = {isBetaEnabled: mockIsBetaEnabled, isBetaEnabledOrUnknown: mockIsBetaEnabled};

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => mockIcons,
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => mockLocalize,
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: MockOnyxOptions) => mockUseOnyx(key, options),
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => mockPermissions,
}));

jest.mock('@hooks/usePreferredPolicy', () => ({
    __esModule: true,
    default: () => ({isRestrictedPolicyCreation: mockIsRestrictedPolicyCreation}),
}));

jest.mock('@libs/actions/IOU/MoneyRequest', () => ({
    startDistanceRequest: jest.fn(),
    startMoneyRequest: jest.fn(),
}));

jest.mock('@libs/actions/Report', () => ({
    createNewReport: jest.fn(() => ({reportID: 'created-report'})),
    startNewChat: jest.fn(),
}));

jest.mock('@libs/getIconForAction', () => ({
    __esModule: true,
    default: () => mockIcon,
}));

jest.mock('@libs/interceptAnonymousUser', () => ({
    __esModule: true,
    default: (action: () => void) => action(),
}));

jest.mock('@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute', () => ({
    __esModule: true,
    default: () => 'workspace-confirmation',
}));

jest.mock('@libs/Navigation/helpers/getCreateReportRoute', () => ({
    __esModule: true,
    default: ({reportID}: {reportID: string}) => `report/${reportID}`,
    getReportsRootRoute: () => 'reports',
    navigateToCreateReportWorkspaceSelection: jest.fn(),
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        dismissModal: jest.fn(),
        isTopmostRouteModalScreen: jest.fn(() => false),
        navigate: jest.fn(),
        setNavigationActionToMicrotaskQueue: jest.fn((action: () => void) => action()),
    },
}));

jest.mock('@libs/openTravelDotLink', () => ({
    openTravelDotLink: jest.fn(),
}));

jest.mock('@libs/PolicyUtils', () => ({
    ...jest.requireActual<typeof PolicyUtils>('@libs/PolicyUtils'),
    canSendInvoice: (...args: unknown[]) => mockCanSendInvoice(...args),
    hasAcceptedTravelTerms: () => mockHasAcceptedTravelTerms(),
    isPaidGroupPolicy: () => mockIsPaidGroupPolicy(),
    shouldShowPolicy: (...args: unknown[]) => mockShouldShowPolicy(...args),
}));

jest.mock('@libs/ReportUtils', () => ({
    generateReportID: jest.fn(() => 'draft-report'),
}));

jest.mock('@navigation/helpers/isOnSearchMoneyRequestReportPage', () => ({
    __esModule: true,
    default: () => mockIsOnSearchMoneyRequestReportPage(),
}));

jest.mock('@userActions/ReportNavigation', () => ({
    clearLastSearchParams: jest.fn(),
}));

const submitPolicy = {id: 'submit-policy', type: CONST.POLICY.TYPE.SUBMIT};
const rootStateWithRHP: NavigationState = {
    key: 'root',
    index: 1,
    routeNames: ['Home', 'RHP'],
    routes: [
        {key: 'home', name: 'Home'},
        {key: 'rhp', name: 'RHP'},
    ],
    type: 'stack',
    stale: false,
};
const rootStateWithoutRHP: NavigationState = {...rootStateWithRHP, index: 0, routes: [{key: 'home', name: 'Home'}]};
const policies = {[`${ONYXKEYS.COLLECTION.POLICY}${submitPolicy.id}`]: submitPolicy};
const session = {accountID: 1, email: 'test@example.com'};

function setTravelPolicy() {
    const travelPolicy = {...submitPolicy, isTravelEnabled: true, isTravelProvisioned: true, role: CONST.POLICY.ROLE.ADMIN};
    mockOnyxValues.set(`${ONYXKEYS.COLLECTION.POLICY}${submitPolicy.id}`, travelPolicy);
    mockOnyxValues.set(ONYXKEYS.COLLECTION.POLICY, {[`${ONYXKEYS.COLLECTION.POLICY}${submitPolicy.id}`]: travelPolicy});
}

function setupUseOnyx() {
    mockOnyxValues = new Map<string, unknown>([
        [ONYXKEYS.COLLECTION.POLICY, policies],
        [ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {}],
        [ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE, CONST.IOU.REQUEST_TYPE.DISTANCE_MAP],
        [ONYXKEYS.ACCOUNT, {primaryLogin: session.email}],
        [ONYXKEYS.SESSION, session],
        [ONYXKEYS.BETAS, []],
        [ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {}],
        [ONYXKEYS.NVP_ACTIVE_POLICY_ID, submitPolicy.id],
        [`${ONYXKEYS.COLLECTION.POLICY}${submitPolicy.id}`, submitPolicy],
        [ONYXKEYS.NVP_TRAVEL_SETTINGS, undefined],
        [ONYXKEYS.IS_LOADING_APP, false],
    ]);

    // Like Onyx, reuse the selected value while the stored value is unchanged.
    const selectedValues = new Map<MockOnyxOptions['selector'], Map<string, {value: unknown; selected: unknown}>>();
    mockUseOnyx.mockImplementation((key, options) => {
        const value = mockOnyxValues.get(key);
        const selector = options?.selector;
        if (!selector) {
            return [value, {status: 'loaded'}];
        }

        const selectedByKey = selectedValues.get(selector) ?? new Map<string, {value: unknown; selected: unknown}>();
        selectedValues.set(selector, selectedByKey);
        const previous = selectedByKey.get(key);
        if (previous && previous.value === value) {
            return [previous.selected, {status: 'loaded'}];
        }

        const selected = selector(value);
        selectedByKey.set(key, {value, selected});
        return [selected, {status: 'loaded'}];
    });
}

/** Runs a Create suggestion and waits for it, because the action runs only after an open RHP has closed */
async function runCreateAction(suggestions: ReturnType<typeof useCreateNavigationSuggestions>, keyForList: string) {
    await act(async () => {
        await Promise.resolve(suggestions.find((item) => item.keyForList === keyForList)?.action?.());
    });
}

describe('useCreateNavigationSuggestions', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setupUseOnyx();
        mockCanSendInvoice.mockReturnValue(false);
        mockShouldShowPolicy.mockReturnValue(true);
        mockHasAcceptedTravelTerms.mockReturnValue(false);
        mockIsPaidGroupPolicy.mockReturnValue(false);
        mockIsBetaEnabled.mockImplementation(isBetaEnabledByDefault);
        mockIsOnSearchMoneyRequestReportPage.mockReturnValue(false);
        mockIsRestrictedPolicyCreation = false;
        jest.mocked(Navigation.isTopmostRouteModalScreen).mockReturnValue(false);
    });

    it('renders only available Create actions', () => {
        // Given a user who can't send invoices or book travel and already has a workspace
        // When the Search router builds its Create suggestions
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        // Then the unavailable actions are left out and the remaining ones keep their order
        expect(mockUseCreateReport).toHaveBeenCalledWith(expect.objectContaining({shouldHandleNavigationBack: false}));
        expect(result.current.map((item) => item.keyForList)).toEqual(['create_expense', 'create_report', 'create_trackDistance', 'create_chat']);
    });

    it('returns the same items when re-rendered with unchanged inputs', () => {
        // Given the Create suggestions built once
        const {result, rerender} = renderHook(() => useCreateNavigationSuggestions());
        const firstItems = result.current;

        // When the Search Router re-renders without any of the hook's inputs changing
        rerender(undefined);

        // Then the same array is returned, so the navigation suggestions built from it are not rebuilt
        expect(result.current).toBe(firstItems);
    });

    it('builds no Create items and skips the policy scans when they are not needed', () => {
        // Given the Search Router has a query that can't match any navigation suggestion
        // When it asks for the Create suggestions without building them
        const {result} = renderHook(() => useCreateNavigationSuggestions(false));

        // Then no items are returned and the policies are not scanned
        expect(result.current).toEqual([]);
        expect(mockCanSendInvoice).not.toHaveBeenCalled();
        expect(mockShouldShowPolicy).not.toHaveBeenCalled();
    });

    it('uses localized aliases for Create action matching', () => {
        mockCanSendInvoice.mockReturnValue(true);
        mockShouldShowPolicy.mockReturnValue(false);
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        expect(result.current.find((item) => item.keyForList === 'create_expense')?.matchTerms).toEqual(['Create expense', 'Add expense', 'Create an expense', 'Add your first receipt']);
        expect(result.current.find((item) => item.keyForList === 'create_chat')).toMatchObject({
            text: 'Start chat',
            matchTerms: ['Start chat', 'New Chat'],
        });
        expect(result.current.find((item) => item.keyForList === 'create_workspace')?.matchTerms).toEqual(['New workspace', 'Create workspace', 'Create a workspace']);
    });

    it('dismisses an existing RHP before running the Create report action', async () => {
        // Given an RHP open under the Search router
        jest.mocked(Navigation.isTopmostRouteModalScreen).mockReturnValue(true);
        const getRootState = jest.spyOn(navigationRef, 'getRootState').mockReturnValue(rootStateWithRHP);
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        // When the user picks Create report
        let pendingAction: Promise<void> | undefined;
        act(() => {
            pendingAction = Promise.resolve(result.current.find((item) => item.keyForList === 'create_report')?.action?.());
        });

        // Then the report waits for the RHP to close, so its flow isn't stacked on the RHP
        expect(mockCreateReport).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);

        // When the RHP has closed
        getRootState.mockReturnValue(rootStateWithoutRHP);
        const afterTransition = jest.mocked(Navigation.dismissModal).mock.calls.at(0)?.at(0)?.afterTransition;
        await act(async () => {
            afterTransition?.();
            await pendingAction;
        });

        // Then the report is created
        expect(mockCreateReport).toHaveBeenCalledTimes(1);
        getRootState.mockRestore();
    });

    it('does not create a report without a default policy', () => {
        // Given the Search router has handed its create callback to useCreateReport
        renderHook(() => useCreateNavigationSuggestions());
        const onCreateReport = mockUseCreateReport.mock.calls.at(0)?.at(0)?.onCreateReport;

        // When the hook resolves no workspace and calls back with undefined
        act(() => onCreateReport?.(undefined, false, undefined));

        // Then no report is created and nothing navigates, rather than creating a report with no workspace
        expect(createNewReport).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it.each([
        ['policy creation is restricted', true, false],
        ['the app is loading', false, true],
    ])('hides New workspace when %s', (_condition, isRestrictedPolicyCreation, isLoading) => {
        mockIsRestrictedPolicyCreation = isRestrictedPolicyCreation;
        mockOnyxValues.set(ONYXKEYS.IS_LOADING_APP, isLoading);
        mockShouldShowPolicy.mockReturnValue(false);

        const {result} = renderHook(() => useCreateNavigationSuggestions());

        expect(result.current.some((item) => item.keyForList === 'create_workspace')).toBe(false);
    });

    it('controls invoice and workspace visibility independently', () => {
        mockCanSendInvoice.mockReturnValue(true);
        mockShouldShowPolicy.mockReturnValue(true);

        const {result} = renderHook(() => useCreateNavigationSuggestions());

        expect(result.current.some((item) => item.keyForList === 'create_invoice')).toBe(true);
        expect(result.current.some((item) => item.keyForList === 'create_workspace')).toBe(false);
    });

    it('shows Book travel when another accessible workspace has Travel enabled and provisioned', () => {
        // Given a default workspace without Travel and another workspace that can offer booking
        const otherTravelPolicy = {id: 'other-travel-policy', type: CONST.POLICY.TYPE.TEAM, isTravelEnabled: true, isTravelProvisioned: true, role: CONST.POLICY.ROLE.ADMIN};
        mockOnyxValues.set(ONYXKEYS.COLLECTION.POLICY, {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}${otherTravelPolicy.id}`]: otherTravelPolicy,
        });

        // When Search builds the available actions
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        // Then it offers the same Book travel entry as the + menu
        expect(result.current.some((item) => item.keyForList === 'create_travel')).toBe(true);
    });

    it.each([
        ['disabled', {isTravelEnabled: false, isTravelProvisioned: true, role: CONST.POLICY.ROLE.ADMIN}],
        ['unprovisioned', {isTravelEnabled: true, role: CONST.POLICY.ROLE.ADMIN}],
        ['inaccessible', {isTravelEnabled: true, isTravelProvisioned: true}],
    ])('hides Book travel when the other workspace is %s', (_condition, travelFields) => {
        // Given no eligible workspace, even though another workspace has some Travel configuration
        mockOnyxValues.set(ONYXKEYS.COLLECTION.POLICY, {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}other`]: {id: 'other', type: CONST.POLICY.TYPE.TEAM, ...travelFields},
        });

        // When Search builds the available actions
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        // Then incomplete or inaccessible workspaces do not expose Book travel
        expect(result.current.some((item) => item.keyForList === 'create_travel')).toBe(false);
    });

    it('shows Book travel when Travel is enabled on the active workspace', () => {
        setTravelPolicy();

        const {result} = renderHook(() => useCreateNavigationSuggestions());

        expect(result.current.find((item) => item.keyForList === 'create_travel')).toMatchObject({text: 'Book travel', singleIcon: mockIcon, matchTerms: ['Book travel']});
    });

    it('opens TravelDot when the active workspace is ready for travel', async () => {
        setTravelPolicy();
        mockIsPaidGroupPolicy.mockReturnValue(true);
        mockHasAcceptedTravelTerms.mockReturnValue(true);
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        await runCreateAction(result.current, 'create_travel');

        expect(openTravelDotLink).toHaveBeenCalledWith(submitPolicy.id);
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.TRAVEL_MY_TRIPS.getRoute(submitPolicy.id));
    });

    it('uses the session email when the primary login is unavailable', async () => {
        setTravelPolicy();
        mockOnyxValues.set(ONYXKEYS.ACCOUNT, {primaryLogin: undefined});
        mockIsPaidGroupPolicy.mockReturnValue(true);
        mockHasAcceptedTravelTerms.mockReturnValue(true);
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        await runCreateAction(result.current, 'create_travel');

        expect(openTravelDotLink).toHaveBeenCalledWith(submitPolicy.id);
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.TRAVEL_MY_TRIPS.getRoute(submitPolicy.id));
    });

    it.each([
        ['Travel is blocked', true, session.email, session.email, true, true],
        ['the primary login is an SMS login', false, '+15555550123', session.email, true, true],
        ['the active workspace is not paid', false, session.email, session.email, false, true],
        ['Travel terms are not accepted', false, session.email, session.email, true, false],
        ['there is no primary contact method', false, '', '', true, true],
    ])('opens the Travel page when %s', async (_condition, isBlocked, primaryLogin, sessionEmail, isPaid, hasAcceptedTerms) => {
        setTravelPolicy();
        mockOnyxValues.set(ONYXKEYS.ACCOUNT, {primaryLogin});
        mockOnyxValues.set(ONYXKEYS.SESSION, {...session, email: sessionEmail});
        mockIsBetaEnabled.mockImplementation((beta: string) => (beta === CONST.BETAS.PREVENT_SPOTNANA_TRAVEL ? isBlocked : true));
        mockIsPaidGroupPolicy.mockReturnValue(isPaid);
        mockHasAcceptedTravelTerms.mockReturnValue(hasAcceptedTerms);
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        await runCreateAction(result.current, 'create_travel');

        expect(openTravelDotLink).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.TRAVEL_MY_TRIPS.getRoute(submitPolicy.id));
    });

    it('exposes permission-gated actions', async () => {
        // Given a user who can send invoices and has no workspace of their own yet
        mockCanSendInvoice.mockReturnValue(true);
        mockShouldShowPolicy.mockReturnValue(false);

        // When the Search router builds its Create suggestions and the invoice and workspace actions are run
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        // Then both gated actions are listed alongside the always-available ones and start their own flows
        expect(result.current.map((item) => item.keyForList)).toEqual(['create_expense', 'create_report', 'create_trackDistance', 'create_chat', 'create_invoice', 'create_workspace']);

        await runCreateAction(result.current, 'create_invoice');
        await runCreateAction(result.current, 'create_workspace');

        expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.INVOICE, 'draft-report', expect.anything(), undefined, undefined, undefined, true);
        expect(Navigation.navigate).toHaveBeenCalledWith('workspace-confirmation');
    });

    it('reuses the generated report ID and saved distance type for Create actions', async () => {
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        await runCreateAction(result.current, 'create_expense');
        await runCreateAction(result.current, 'create_trackDistance');
        await runCreateAction(result.current, 'create_chat');

        expect(startMoneyRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, 'draft-report', expect.anything(), undefined, undefined, undefined, true);
        expect(startDistanceRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, 'draft-report', expect.anything(), CONST.IOU.REQUEST_TYPE.DISTANCE_MAP, undefined, undefined, true);
        expect(startNewChat).toHaveBeenCalledTimes(1);
    });

    it('starts a distance request without a type when no saved type exists', async () => {
        mockOnyxValues.set(ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE, undefined);
        const {result} = renderHook(() => useCreateNavigationSuggestions());

        await runCreateAction(result.current, 'create_trackDistance');

        expect(startDistanceRequest).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, 'draft-report', expect.anything(), undefined, undefined, undefined, true);
    });

    it('creates a report and navigates through the Reports root', () => {
        // Given the Search router has handed its create callback to useCreateReport, with one approver's personal details available by login
        const personalDetailsByLogins: PersonalDetailsByLogin = {[APPROVER_EMAIL]: {accountID: 2, login: APPROVER_EMAIL}};
        const wrapper = ({children}: {children: ReactNode}) =>
            React.createElement(PersonalDetailsByLoginContext.Provider, {value: {subscribe: () => () => {}, getSnapshot: () => personalDetailsByLogins}}, children);
        renderHook(() => useCreateNavigationSuggestions(), {wrapper});
        const onCreateReport = mockUseCreateReport.mock.calls.at(0)?.at(0)?.onCreateReport;

        // When the hook resolves a workspace and calls back with it
        const rules = {[`${ONYXKEYS.COLLECTION.RULE}rule-1`]: createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: submitPolicy.id})};
        act(() => onCreateReport?.(submitPolicy, true, rules, true));

        // Then the report is created on that workspace with the personal details from the context, and the Reports root is pushed first so back returns to the list
        expect(createNewReport).toHaveBeenCalledWith(
            expect.objectContaining({
                hasViolations: false,
                isASAPSubmitBetaEnabled: true,
                policy: submitPolicy,
                isTrackIntentUser: true,
                getCurrencyDecimals: mockGetCurrencyDecimals,
                rules,
                personalDetailsByLogins,
                shouldDismissEmptyReportsConfirmation: true,
            }),
        );
        expect(clearLastSearchParams).not.toHaveBeenCalled();
        expect(Navigation.navigate).toHaveBeenNthCalledWith(1, 'reports', {forceReplace: false});
        expect(Navigation.navigate).toHaveBeenNthCalledWith(2, 'report/created-report', {forceReplace: false});
    });

    it('reads the underlying search report route when Create report actions run', () => {
        // Given the router rendered without checking the route, and the user is now on a Search report page
        renderHook(() => useCreateNavigationSuggestions());
        expect(mockIsOnSearchMoneyRequestReportPage).not.toHaveBeenCalled();
        mockIsOnSearchMoneyRequestReportPage.mockReturnValue(true);

        // When the create and workspace-selector callbacks run
        const createReportParams = mockUseCreateReport.mock.calls.at(0)?.at(0);
        act(() => createReportParams?.onCreateReport(submitPolicy, false, undefined));
        act(() => createReportParams?.onNavigateToWorkspaceSelection());

        // Then the route is read at action time, so both replace the Search report page instead of stacking on it
        expect(clearLastSearchParams).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenNthCalledWith(1, 'reports', {forceReplace: true});
        expect(Navigation.navigate).toHaveBeenNthCalledWith(2, 'report/created-report', {forceReplace: true});
        expect(navigateToCreateReportWorkspaceSelection).toHaveBeenCalledWith({forceReplace: true});
    });
});
