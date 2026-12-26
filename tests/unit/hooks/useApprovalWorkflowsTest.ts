import {renderHook, waitFor} from '@testing-library/react-native';

import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import useApprovalWorkflows from '@hooks/useApprovalWorkflows';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import {buildPersonalDetails} from '../../utils/TestHelper';

jest.mock('@hooks/useCurrentUserPersonalDetails');
jest.mock('@hooks/useLocalize');
jest.mock('@hooks/usePermissions');

/** usePermissions reads betas from OnyxListItemProvider's React context, not straight from Onyx, so the beta flag
 * is mocked directly here rather than wrapping renderHook with that provider. */
function mockIsBetaEnabled(enabledBetas: string[]) {
    jest.mocked(usePermissions).mockReturnValue(createMock<ReturnType<typeof usePermissions>>({isBetaEnabled: (beta) => enabledBetas.includes(beta)}));
}

const POLICY_ID = '1';
const OTHER_POLICY_ID = '2';
const SUBMITTER_ACCOUNT_ID = 1;
const APPROVER_ACCOUNT_ID = 2;
const SUBMITTER_EMAIL = 'submitter@example.com';
const APPROVER_EMAIL = 'approver@example.com';
const CURRENT_USER_LOGIN = 'admin@example.com';
const OUTSIDE_APPROVER_ACCOUNT_ID = 3;
const OUTSIDE_APPROVER_EMAIL = 'outside.approver@example.com';

const personalDetails: PersonalDetailsList = {};
personalDetails[SUBMITTER_ACCOUNT_ID] = buildPersonalDetails(SUBMITTER_EMAIL, SUBMITTER_ACCOUNT_ID, 'Submitter');
personalDetails[APPROVER_ACCOUNT_ID] = buildPersonalDetails(APPROVER_EMAIL, APPROVER_ACCOUNT_ID, 'Approver');
personalDetails[OUTSIDE_APPROVER_ACCOUNT_ID] = buildPersonalDetails(OUTSIDE_APPROVER_EMAIL, OUTSIDE_APPROVER_ACCOUNT_ID, 'Outside Approver');

function indexMap<T>(...values: T[]): Record<string, T> {
    return Object.fromEntries(values.map((value, index) => [String(index), value]));
}

/** Writes the submit -> forward + approve rule pair `createForwardApproveRules` in WorkflowTest.ts builds by hand. */
async function seedForwardApproveRules(policyID: string, submitter: string, approver: string, keyPrefix: string) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${keyPrefix}1`, {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policyID,
        triggers: indexMap(CONST.RULES.TRIGGERS.REPORT_SUBMIT),
        filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [submitter]},
        actions: indexMap({name: CONST.RULES.ACTIONS.FORWARD_TO, approver}),
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}${keyPrefix}2`, {
        scope: CONST.RULES.SCOPE.POLICY,
        scopeID: policyID,
        triggers: indexMap(CONST.RULES.TRIGGERS.REPORT_APPROVE),
        filters: {
            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
            left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [submitter]},
            right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: approver},
        },
        actions: indexMap({name: CONST.RULES.ACTIONS.APPROVE_REPORT}),
    });
}

describe('useApprovalWorkflows', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(useLocalize).mockReturnValue(createMock<ReturnType<typeof useLocalize>>({localeCompare: (a: string, b: string) => a.localeCompare(b)}));
        jest.mocked(useCurrentUserPersonalDetails).mockReturnValue(createMock<ReturnType<typeof useCurrentUserPersonalDetails>>({login: CURRENT_USER_LOGIN}));
        mockIsBetaEnabled([]);
        // The hook reads the personal details itself, so they are seeded rather than passed in.
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
    });

    afterEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it('derives workflows from employeeList when the beta is off', async () => {
        const policy = {
            ...createRandomPolicy(1),
            approver: APPROVER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: APPROVER_EMAIL},
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL},
            },
        };

        const {result} = renderHook(() => useApprovalWorkflows(policy));

        await waitFor(() => {
            expect(result.current.approvalWorkflows).toHaveLength(1);
            expect(result.current.approvalWorkflows.at(0)?.members.map((member) => member.email)).toEqual([SUBMITTER_EMAIL]);
            expect(result.current.approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([APPROVER_EMAIL]);
        });
    });

    it('derives workflows from rules when MULTIPLE_APPROVERS is enabled', async () => {
        mockIsBetaEnabled([CONST.BETAS.MULTIPLE_APPROVERS]);
        await seedForwardApproveRules(POLICY_ID, SUBMITTER_EMAIL, APPROVER_EMAIL, 'rule');

        // employeeList has no submitsTo entry at all: if the hook fell back to the employeeList path (beta not
        // actually read), this workflow would come back empty instead of built from the rules. `approver` matches
        // the rule's approver, so this is the policy's one and only (default) workflow, and no separate empty
        // placeholder workflow gets prepended for a "default" no one is actually on.
        const policy = {
            ...createRandomPolicy(1),
            id: POLICY_ID,
            approver: APPROVER_EMAIL,
            employeeList: {[SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL}, [APPROVER_EMAIL]: {email: APPROVER_EMAIL}},
        };

        const {result} = renderHook(() => useApprovalWorkflows(policy));

        await waitFor(() => {
            expect(result.current.approvalWorkflows).toHaveLength(1);
            expect(result.current.approvalWorkflows.at(0)?.members.map((member) => member.email)).toEqual([SUBMITTER_EMAIL]);
            expect(result.current.approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([APPROVER_EMAIL]);
        });
    });

    it('enforces a single workflow under MULTIPLE_APPROVERS after an HR provider is switched to basic approval', async () => {
        // Given a workspace with TriNet in basic approval whose final approver is not the owner. The synced member submits to
        // the final approver, the owner still submits to themselves from before the switch, and no rule routes either of them
        mockIsBetaEnabled([CONST.BETAS.MULTIPLE_APPROVERS]);
        const policy = createMock<Policy>({
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            id: POLICY_ID,
            owner: CURRENT_USER_LOGIN,
            approver: CURRENT_USER_LOGIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.ZENEFITS]: {config: {approvalMode: CONST.ZENEFITS.APPROVAL_MODE.BASIC, finalApprover: APPROVER_EMAIL}}},
            employeeList: {
                [CURRENT_USER_LOGIN]: {email: CURRENT_USER_LOGIN, submitsTo: CURRENT_USER_LOGIN},
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: APPROVER_EMAIL},
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, submitsTo: APPROVER_EMAIL},
            },
        });

        // When the hook builds the workflows
        const {result} = renderHook(() => useApprovalWorkflows(policy), {wrapper: PersonalDetailsByLoginProvider});

        // Then the owner's own chain is still built, but only the default workflow to the final approver is in force,
        // because a basic workspace sends every report no rule covers to the default approver
        await waitFor(() => {
            expect(result.current.approvalWorkflows).toHaveLength(2);
            expect(result.current.filteredApprovalWorkflows).toHaveLength(1);
            expect(result.current.filteredApprovalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([APPROVER_EMAIL]);
        });

        // And the owner is shown on that workflow from the members' side, rather than on no workflow
        expect(result.current.enforcedApprovalWorkflows).toHaveLength(1);
        expect(result.current.enforcedApprovalWorkflows.at(0)?.members.map((member) => member.email)).toContain(CURRENT_USER_LOGIN);
    });

    it.each([false, true])('ends the default workflow at the final approver of an HR provider in basic approval (beta on: %s)', async (isBetaEnabled) => {
        // Given a workspace with TriNet in basic approval whose final approver still forwards to the owner on `employeeList`,
        // from when they were a manager who sent the reports they approved on
        mockIsBetaEnabled(isBetaEnabled ? [CONST.BETAS.MULTIPLE_APPROVERS] : []);
        const policy = createMock<Policy>({
            ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
            id: POLICY_ID,
            owner: CURRENT_USER_LOGIN,
            approver: CURRENT_USER_LOGIN,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
            connections: {[CONST.POLICY.CONNECTIONS.NAME.ZENEFITS]: {config: {approvalMode: CONST.ZENEFITS.APPROVAL_MODE.BASIC, finalApprover: APPROVER_EMAIL}}},
            employeeList: {
                [CURRENT_USER_LOGIN]: {email: CURRENT_USER_LOGIN, submitsTo: APPROVER_EMAIL},
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: APPROVER_EMAIL},
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, submitsTo: APPROVER_EMAIL, forwardsTo: CURRENT_USER_LOGIN},
            },
        });

        // When the hook builds the workflows
        const {result} = renderHook(() => useApprovalWorkflows(policy), {wrapper: PersonalDetailsByLoginProvider});

        // Then the chain `employeeList` describes still has both approvers, but the workflow in force ends at the final
        // approver, because a basic workspace doesn't follow `forwardsTo`
        await waitFor(() => {
            expect(result.current.approvalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([APPROVER_EMAIL, CURRENT_USER_LOGIN]);
            expect(result.current.filteredApprovalWorkflows).toHaveLength(1);
            expect(result.current.filteredApprovalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([APPROVER_EMAIL]);
        });
        expect(result.current.enforcedApprovalWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual([APPROVER_EMAIL]);
    });

    it('derives workflows from rules under MULTIPLE_APPROVERS while a policy without rules has an over-limit approver', async () => {
        // Given the beta is on, and an advanced policy without rules whose approver sends reports over their limit to the admin,
        // who approves them, just as the approver does for every other report
        mockIsBetaEnabled([CONST.BETAS.MULTIPLE_APPROVERS]);
        const policy = {
            ...createRandomPolicy(1),
            id: POLICY_ID,
            type: CONST.POLICY.TYPE.CORPORATE,
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: APPROVER_EMAIL,
            employeeList: {
                [SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL, submitsTo: APPROVER_EMAIL},
                [APPROVER_EMAIL]: {email: APPROVER_EMAIL, approvalLimit: 10000, overLimitForwardsTo: CURRENT_USER_LOGIN},
            },
        };

        // When the workflows are derived
        const {result} = renderHook(() => useApprovalWorkflows(policy));
        await waitFor(() => {
            expect(result.current.approvalWorkflows).toHaveLength(1);
        });

        // Then they're read and saved as rules, with the admin in their own place for the reports over the limit, since rules
        // send those reports the same way and the workflow has no fork
        expect(result.current.shouldUseApprovalWorkflowRules).toBe(true);
        expect(result.current.approvalWorkflows.at(0)?.approvers.map(({email, overLimitAmount, forkBranches}) => ({email, overLimitAmount, forkBranches}))).toEqual([
            {email: APPROVER_EMAIL, overLimitAmount: undefined, forkBranches: undefined},
            {email: CURRENT_USER_LOGIN, overLimitAmount: 10000, forkBranches: undefined},
        ]);
    });

    it('ignores rules belonging to another policy', async () => {
        mockIsBetaEnabled([CONST.BETAS.MULTIPLE_APPROVERS]);
        await seedForwardApproveRules(OTHER_POLICY_ID, SUBMITTER_EMAIL, APPROVER_EMAIL, 'otherPolicyRule');

        const policy = {...createRandomPolicy(1), id: POLICY_ID, employeeList: {[SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL}}};

        const {result} = renderHook(() => useApprovalWorkflows(policy));

        await waitFor(() => {
            expect(result.current.approvalWorkflows).toHaveLength(0);
        });
    });

    it('should show the display name of a rule approver who is not on the employee list', async () => {
        // Given a rule that routes the submitter's reports to someone outside employeeList, who still has personal details
        mockIsBetaEnabled([CONST.BETAS.MULTIPLE_APPROVERS]);
        await seedForwardApproveRules(POLICY_ID, SUBMITTER_EMAIL, OUTSIDE_APPROVER_EMAIL, 'rule');
        const policy = {...createRandomPolicy(1), id: POLICY_ID, approver: OUTSIDE_APPROVER_EMAIL, employeeList: {[SUBMITTER_EMAIL]: {email: SUBMITTER_EMAIL}}};

        // When the hook builds the workflows from only the personal details it subscribes to
        const {result} = renderHook(() => useApprovalWorkflows(policy), {wrapper: PersonalDetailsByLoginProvider});

        // Then both the member and the outside approver get their names, so the subscription covers every login the workflows show
        await waitFor(() => {
            expect(result.current.approvalWorkflows.at(0)?.members.map((member) => member.displayName)).toEqual(['Submitter User']);
            expect(result.current.approvalWorkflows.at(0)?.approvers.map((approver) => approver.displayName)).toEqual(['Outside Approver User']);
        });
    });
});
