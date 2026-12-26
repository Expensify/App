import {act, render} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {changeReportPolicy} from '@libs/actions/Report';
import type * as ReportActions from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';

import DynamicReportChangeWorkspacePage from '@pages/DynamicReportChangeWorkspacePage';
import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyCategories, PolicyTagLists, Report, Rule, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CURRENT_USER_ACCOUNT_ID = 920001;
const CURRENT_USER_EMAIL = 'submitter@test.com';
const SOURCE_POLICY_ID = 'sourcePolicy';
const DESTINATION_POLICY_ID = 'destinationPolicy';
const DESTINATION_POLICY_OWNER_ACCOUNT_ID = 920002;

/** A billing grace period that ended in the past, so a past-due owner is restricted */
const PAST_GRACE_PERIOD_END = 1700000000;

const STORED_RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}storedRule` as const;
const STORED_RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: DESTINATION_POLICY_ID,
    triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [CURRENT_USER_EMAIL]},
    actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]]),
};
const DESTINATION_POLICY_CATEGORIES: PolicyCategories = {Travel: {name: 'Travel', enabled: true}};
const DESTINATION_POLICY_TAG_LISTS: PolicyTagLists = {Department: {name: 'Department', required: false, orderWeight: 0, tags: {}}};

type MockSelectionListProps = {
    data: Array<{policyID?: string}>;
    onSelectRow: (option: {policyID?: string}) => void;
    confirmButtonOptions: {onConfirm: () => void | Promise<void>; isDisabled?: boolean};
};

let mockReportTransactions: Transaction[] = [];
let mockSelectionListProps: MockSelectionListProps | undefined;

jest.mock('@components/SelectionList', () => (props: MockSelectionListProps) => {
    mockSelectionListProps = props;
    return null;
});
jest.mock('@pages/ErrorPage/NotFoundPage', () => jest.fn(() => null));
jest.mock('@pages/inbox/report/withReportOrNotFound', () => () => (component: React.ComponentType) => component);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: (props: {didScreenTransitionEnd: boolean}) => React.ReactNode}) =>
            children({didScreenTransitionEnd: true}),
);
jest.mock(
    '@components/CollapsibleHeaderOnKeyboard',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/HeaderWithBackButton', () => () => null);
jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchQueryJSON: undefined, currentSearchKey: undefined}),
    useSearchResultsContext: () => ({currentSearchResults: undefined}),
}));
jest.mock('@hooks/useReportTransactions', () => () => mockReportTransactions);
jest.mock('@hooks/useBlockDistanceRequest', () => () => () => false);
jest.mock('@hooks/useDynamicBackPath', () => () => '');
jest.mock('@hooks/useInFlightRequests', () => ({useIsAppLoadPending: () => false}));
jest.mock('@hooks/useInitialSelection', () => (selection: string | undefined) => selection);
jest.mock('@libs/SearchRefreshUtils', () => jest.fn());
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn(), goBack: jest.fn()}));
jest.mock('@libs/actions/Report', () => ({
    ...jest.requireActual<typeof ReportActions>('@libs/actions/Report'),
    changeReportPolicy: jest.fn(),
    changeReportPolicyAndInviteSubmitter: jest.fn(),
}));

const mockNotFoundPage = jest.mocked(NotFoundPage);

function getSelectionListProps(): MockSelectionListProps {
    if (!mockSelectionListProps) {
        throw new Error('Expected the workspace list to render');
    }
    return mockSelectionListProps;
}

function buildPolicy(policyID: string, name: string): Policy {
    return {
        ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, name),
        id: policyID,
        name,
        ownerAccountID: DESTINATION_POLICY_OWNER_ACCOUNT_ID,
        role: CONST.POLICY.ROLE.USER,
        pendingAction: undefined,
        employeeList: {[CURRENT_USER_EMAIL]: {email: CURRENT_USER_EMAIL, role: CONST.POLICY.ROLE.USER}},
    };
}

const report = createMock<Report>({
    reportID: '920100',
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: SOURCE_POLICY_ID,
    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
    stateNum: CONST.REPORT.STATE_NUM.OPEN,
    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
});

function buildCommuterExcludedDistanceTransaction(): Transaction {
    const transaction = createRandomTransaction(1);
    return {
        ...transaction,
        reportID: report.reportID,
        iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE_MAP,
        comment: {
            type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT,
            customUnit: {
                name: CONST.CUSTOM_UNITS.NAME_DISTANCE,
                quantity: 10,
                commuterExclusion: 2,
                reimbursableDistance: 8,
                commuterExclusionMethod: CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
            },
        },
    };
}

function renderPage(pageReport: Report) {
    return render(
        <OnyxListItemProvider>
            <CurrentUserPersonalDetailsProvider>
                <DynamicReportChangeWorkspacePage
                    // @ts-expect-error Only the report is read by the unwrapped page.
                    route={{params: {reportID: pageReport.reportID}}}
                    navigation={createMock<React.ComponentProps<typeof DynamicReportChangeWorkspacePage>['navigation']>({isFocused: () => true})}
                    report={pageReport}
                />
            </CurrentUserPersonalDetailsProvider>
        </OnyxListItemProvider>,
    );
}

async function moveReportToDestinationWorkspace() {
    renderPage(report);
    await waitForBatchedUpdatesWithAct();
    act(() => getSelectionListProps().onSelectRow({policyID: DESTINATION_POLICY_ID}));
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await getSelectionListProps().confirmButtonOptions.onConfirm();
    });
}

describe('DynamicReportChangeWorkspacePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockSelectionListProps = undefined;
        mockReportTransactions = [buildCommuterExcludedDistanceTransaction()];
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${SOURCE_POLICY_ID}`, buildPolicy(SOURCE_POLICY_ID, 'Source workspace'));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${DESTINATION_POLICY_ID}`, buildPolicy(DESTINATION_POLICY_ID, 'Destination workspace'));
    });

    it('lists the workspaces for a report with a commuter-excluded distance expense', async () => {
        // Given an expense report holding a distance expense with a commuter exclusion

        // When the user opens Change workspace on it
        renderPage(report);
        await waitForBatchedUpdatesWithAct();

        // Then the page lists the workspaces instead of blocking the change, because the move applies the destination's exclusion
        expect(mockNotFoundPage).not.toHaveBeenCalled();
        expect(getSelectionListProps().data.some((item) => item.policyID === DESTINATION_POLICY_ID)).toBe(true);
    });

    it('moves a report with a commuter-excluded distance expense to the chosen workspace', async () => {
        // Given the Change workspace page of a report holding a commuter-excluded distance expense
        renderPage(report);
        await waitForBatchedUpdatesWithAct();

        // When the user picks another workspace and saves
        act(() => getSelectionListProps().onSelectRow({policyID: DESTINATION_POLICY_ID}));
        await waitForBatchedUpdatesWithAct();
        expect(getSelectionListProps().confirmButtonOptions.isDisabled).toBe(false);
        await act(async () => {
            await getSelectionListProps().confirmButtonOptions.onConfirm();
        });

        // Then the report moves to that workspace with its distance expense, so the server applies the destination's exclusion
        expect(changeReportPolicy).toHaveBeenCalledTimes(1);
        const changeParams = jest.mocked(changeReportPolicy).mock.calls.at(0)?.at(0);
        expect(changeParams?.policy?.id).toBe(DESTINATION_POLICY_ID);
        expect(changeParams?.reportTransactions).toEqual(mockReportTransactions);
    });

    it('moves the report with the stored rules, destination categories and tags, track intent and dismissed training modal', async () => {
        // Given a track-intent user who already dismissed the change-workspace training modal, with stored rules and a destination that has its own categories and tags
        await Onyx.multiSet({
            [STORED_RULE_KEY]: STORED_RULE,
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${DESTINATION_POLICY_ID}` as const]: DESTINATION_POLICY_CATEGORIES,
            [`${ONYXKEYS.COLLECTION.POLICY_TAGS}${DESTINATION_POLICY_ID}` as const]: DESTINATION_POLICY_TAG_LISTS,
            [ONYXKEYS.NVP_INTRO_SELECTED]: {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL},
            [ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING]: {[CONST.CHANGE_POLICY_TRAINING_MODAL]: {timestamp: '2024-01-01 00:00:00', dismissedMethod: 'click'}},
        });

        // When the user moves the report to the destination workspace
        await moveReportToDestinationWorkspace();

        // Then the stored rules, the destination's categories and tags, the track intent and the dismissed modal still reach changeReportPolicy, so the moved expenses are checked against the destination's categories and tags and the modal is not shown again
        expect(changeReportPolicy).toHaveBeenCalledWith(
            expect.objectContaining({
                rules: {[STORED_RULE_KEY]: STORED_RULE},
                policyCategories: DESTINATION_POLICY_CATEGORIES,
                policyTagList: DESTINATION_POLICY_TAG_LISTS,
                isTrackIntentUser: true,
                isChangePolicyTrainingModalDismissed: true,
            }),
        );
    });

    it('sends a past-due workspace owner to the restricted action page instead of moving the report', async () => {
        // Given the user owns the destination workspace, owes money, and their billing grace period has ended
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${DESTINATION_POLICY_ID}`, {ownerAccountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.multiSet({
            [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: PAST_GRACE_PERIOD_END,
            [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: 1500,
        });

        // When the user moves the report to that workspace
        await moveReportToDestinationWorkspace();

        // Then the stored grace period and amount owed still block the move: the user lands on the restricted action page and the report stays put
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(DESTINATION_POLICY_ID));
        expect(changeReportPolicy).not.toHaveBeenCalled();
    });

    it('sends a member of a past-due workspace to the restricted action page instead of moving the report', async () => {
        // Given the destination workspace's owner is past their billing grace period, which restricts every member of that workspace
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}${DESTINATION_POLICY_OWNER_ACCOUNT_ID}`, {value: PAST_GRACE_PERIOD_END});

        // When the user moves the report to that workspace
        await moveReportToDestinationWorkspace();

        // Then the stored owner grace period still blocks the move: the user lands on the restricted action page and the report stays put
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RESTRICTED_ACTION.getRoute(DESTINATION_POLICY_ID));
        expect(changeReportPolicy).not.toHaveBeenCalled();
    });

    it('shows Not Found for a report that is not a money request report', async () => {
        // Given a chat report, which has no workspace to change
        const chatReport = createMock<Report>({...report, type: CONST.REPORT.TYPE.CHAT});

        // When the user opens Change workspace on it
        renderPage(chatReport);
        await waitForBatchedUpdatesWithAct();

        // Then the page shows Not Found instead of the workspace list
        expect(mockNotFoundPage).toHaveBeenCalled();
        expect(mockSelectionListProps).toBeUndefined();
    });
});
