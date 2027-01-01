/* eslint-disable hosted/naming-convention */

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import type {TranslationPaths} from '@src/languages/types';
import {getForwardsToFromRules} from '@src/libs/PolicyUtils';
import {isApprovalWorkflowRule} from '@src/libs/RuleUtils';
import {
    applyApprovalWorkflowRulesDiff,
    buildApprovalWorkflowRules,
    buildApprovalWorkflowRulesForSave,
    calculateApprovers,
    convertApprovalWorkflowRulesToWorkflows,
    convertApprovalWorkflowToPolicyEmployees,
    convertPolicyEmployeesToApprovalWorkflows,
    buildApproverChainFromRules,
    extractSubmitterEmails,
    getApproverChainKey,
    getApprovalForkDescription,
    getApprovalWorkflowLogins,
    getApproverTitles,
    getApproverPendingActionByMemberEmail,
    getDefaultWorkflowRules,
    getEligibleExistingBusinessBankAccounts,
    getOpenConnectedToPolicyBusinessBankAccounts,
    getApprovalWorkflowRulesOfflineFeedback,
    getApprovalWorkflowSource,
    getNonMemberApproverError,
    getEnforcedApprovalWorkflows,
    getEnforcedApprovalWorkflowsForMembers,
    getFirstApproverByMemberEmail,
    getFirstApproverLabel,
    getUnsafeLegacyMemberWorkflowFirstApprovers,
    getRulesSubmitterToFirstApprover,
    hasMultiLevelApprovalWorkflow,
    getRulesSubmitterToWorkflowKey,
    groupApprovalWorkflowRulesBySubmitter,
    hasApprovalWorkflowForks,
    hasApprovalWorkflowRules,
    hasApprovalWorkflowWithNonMemberApprover,
    includesEveryWorkspaceMember,
    isApprovalWorkflowLockedByIntegration,
    mergeWorkflowMembersWithAvailableMembers,
    reconcileApprovalWorkflowRulesForCreate,
    reconcileApprovalWorkflowRulesForEdit,
    reconcileApprovalWorkflowRulesForMembersChange,
    reconcileApprovalWorkflowRulesForRemove,
    sortApprovalWorkflowsByErrors,
    updateWorkflowDataOnApproverRemoval,
} from '@src/libs/WorkflowUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';
import type {Approver, Member} from '@src/types/onyx/ApprovalWorkflow';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {ApprovalWorkflowRule} from '@src/types/onyx/ApprovalWorkflowRules';
import type {BankAccountList} from '@src/types/onyx/BankAccount';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';
import type PolicyEmployee from '@src/types/onyx/PolicyEmployee';
import type Rule from '@src/types/onyx/Rule';
import type {RuleFilter, RuleFilterComparison} from '@src/types/onyx/RuleFilters';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import {buildPersonalDetails, convertToDisplayString, localeCompare, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const personalDetails: PersonalDetailsList = {};
const personalDetailsByEmail: PersonalDetailsList = {};

describe('getUnsafeLegacyMemberWorkflowFirstApprovers', () => {
    const memberEmail = 'member@example.com';
    const peerEmail = 'peer@example.com';
    const firstEmail = 'first@example.com';
    const intermediateEmail = 'intermediate@example.com';
    const finalEmail = 'final@example.com';

    function buildPolicy(): Policy {
        return createMock<Policy>({
            approver: finalEmail,
            employeeList: {
                [memberEmail]: {email: memberEmail, submitsTo: firstEmail},
                [peerEmail]: {email: peerEmail, submitsTo: firstEmail},
                [firstEmail]: {email: firstEmail, submitsTo: finalEmail, forwardsTo: intermediateEmail},
                [intermediateEmail]: {email: intermediateEmail, submitsTo: finalEmail, forwardsTo: finalEmail},
                [finalEmail]: {email: finalEmail, submitsTo: finalEmail},
            },
        });
    }

    it('protects a shared intermediate route but allows a terminal approver', () => {
        // Given two submitters share an onward chain
        const policy = buildPolicy();
        // When one member moves to a fresh workflow
        const unsafe = getUnsafeLegacyMemberWorkflowFirstApprovers(policy, memberEmail);
        // Then only approvers whose routing would truncate the peer are unsafe
        expect(unsafe).toEqual(new Set([firstEmail, intermediateEmail]));
        expect(unsafe.has(finalEmail)).toBe(false);
    });

    it.each([false, true])('allows onward routing needed only by the moved member (peerPendingDelete=%s)', (isPeerPendingDeletion) => {
        // Given the other member no longer needs the chain, or is being removed
        const policy = buildPolicy();
        policy.employeeList = {
            ...policy.employeeList,
            [peerEmail]: {
                email: peerEmail,
                submitsTo: isPeerPendingDeletion ? firstEmail : finalEmail,
                pendingAction: isPeerPendingDeletion ? CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE : undefined,
            },
        };
        // When dependencies outside the moved member are checked
        const unsafe = getUnsafeLegacyMemberWorkflowFirstApprovers(policy, memberEmail);
        // Then orphaned or moved-member-only routing can be replaced
        expect(unsafe.size).toBe(0);
    });

    it.each([undefined, ''])('includes members with implicit default routing (submitsTo=%s)', (submitsTo) => {
        // Given the peer inherits the default approver rather than an explicit submitsTo
        const policy = buildPolicy();
        policy.approver = firstEmail;
        policy.employeeList = {...policy.employeeList, [peerEmail]: {email: peerEmail, submitsTo}};
        // When the moved member is excluded
        const unsafe = getUnsafeLegacyMemberWorkflowFirstApprovers(policy, memberEmail);
        // Then the peer still protects the intermediate onward chain
        expect(unsafe.has(intermediateEmail)).toBe(true);
    });

    it.each([false, true])('honors Classic every-report forwarding and self termination (terminates=%s)', (terminatesAtSelf) => {
        // Given Classic uses an every-report limit with either an onward or self approver
        const policy = buildPolicy();
        policy.employeeList = {
            ...policy.employeeList,
            [intermediateEmail]: {
                email: intermediateEmail,
                submitsTo: CONST.POLICY.EMPLOYEE_NO_ONE,
                approvalLimit: CONST.POLICY.EVERY_REPORT_OVER_LIMIT_APPROVAL_LIMIT,
                overLimitForwardsTo: terminatesAtSelf ? intermediateEmail : finalEmail,
            },
        };
        // When a fresh chain would terminate at that intermediate approver
        const unsafe = getUnsafeLegacyMemberWorkflowFirstApprovers(policy, memberEmail);
        // Then only an effective onward route needs protection
        expect(unsafe.has(intermediateEmail)).toBe(!terminatesAtSelf);
    });

    it.each([false, true])('follows compatible amount branches only (compatible=%s)', (isCompatible) => {
        // Given the peer reaches the intermediate approver only above the first limit
        const policy = buildPolicy();
        policy.employeeList = {
            ...policy.employeeList,
            [firstEmail]: {email: firstEmail, submitsTo: finalEmail, approvalLimit: 10000, overLimitForwardsTo: intermediateEmail},
            [intermediateEmail]: {
                email: intermediateEmail,
                submitsTo: finalEmail,
                forwardsTo: isCompatible ? undefined : finalEmail,
                approvalLimit: 5000,
                overLimitForwardsTo: isCompatible ? finalEmail : intermediateEmail,
            },
        };
        // When reachability is evaluated at a constant report amount through the whole route
        const unsafe = getUnsafeLegacyMemberWorkflowFirstApprovers(policy, memberEmail);
        // Then an onward branch matters only if the peer can actually take it
        expect(unsafe.has(intermediateEmail)).toBe(isCompatible);
    });
});

describe('sortApprovalWorkflowsByErrors', () => {
    it.each([false, true])('pins Everyone first when its broken state is %s and preserves order within groups', (isDefaultBroken) => {
        // Given healthy and broken workflows interleaved, with the default workflow not already first
        const healthyFirst = buildWorkflow([1], [2]);
        const healthySecond = buildWorkflow([3], [4]);
        const brokenFirst = buildWorkflow([5], [6], {approvers: [buildApprover(6, {isNotWorkspaceMember: true})]});
        const brokenSecond = buildWorkflow([7], [8], {approvers: [buildApprover(8, {overLimitAmount: 50000, isNotWorkspaceMember: true})]});
        const everyone = buildWorkflow([], [9], {isDefault: true, approvers: [buildApprover(9, {isNotWorkspaceMember: isDefaultBroken})]});
        const workflows = [healthyFirst, brokenFirst, everyone, healthySecond, brokenSecond];

        // When the complete collection is sorted
        const sorted = sortApprovalWorkflowsByErrors(workflows);

        // Then Everyone stays first, both kinds of errors precede healthy workflows, and the source is not mutated
        expect(sorted).toEqual([everyone, brokenFirst, brokenSecond, healthyFirst, healthySecond]);
        expect(workflows).toEqual([healthyFirst, brokenFirst, everyone, healthySecond, brokenSecond]);
    });

    it('returns a repaired workflow to its original relative position among healthy workflows', () => {
        // Given a broken workflow initially following a healthy workflow
        const healthy = buildWorkflow([1], [2]);
        const broken = buildWorkflow([3], [4], {approvers: [buildApprover(4, {isNotWorkspaceMember: true})]});
        expect(sortApprovalWorkflowsByErrors([healthy, broken])).toEqual([broken, healthy]);

        // When the approver is repaired and the source collection is sorted again
        const repaired = {...broken, approvers: [buildApprover(4)]};

        // Then its healthy ordering is restored
        expect(sortApprovalWorkflowsByErrors([healthy, repaired])).toEqual([healthy, repaired]);
        expect(sortApprovalWorkflowsByErrors([])).toEqual([]);
    });
});

function buildPolicyEmployee(accountID: number, policyEmployee: Partial<PolicyEmployee> = {}): PolicyEmployee {
    return {
        email: `${accountID}@example.com`,
        pendingAction: 'add',
        ...policyEmployee,
    };
}

function buildMember(accountID: number): Member {
    return {
        email: `${accountID}@example.com`,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_7.png',
        displayName: `${accountID}@example.com User`,
    };
}

function buildApprover(accountID: number, approver: Partial<Approver> = {}): Approver {
    return {
        email: `${accountID}@example.com`,
        forwardsTo: undefined,
        avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_7.png',
        displayName: `${accountID}@example.com User`,
        isCircularReference: false,
        ...approver,
    };
}

function buildWorkflow(memberIDs: number[], approverIDs: number[], workflow: Partial<ApprovalWorkflow> = {}): ApprovalWorkflow {
    return {
        members: memberIDs.map(buildMember),
        approvers: approverIDs.map((id) => buildApprover(id)),
        isDefault: false,
        ...workflow,
    };
}

describe('WorkflowUtils', () => {
    beforeAll(() => {
        for (let accountID = 0; accountID < 10; accountID++) {
            const email = `${accountID}@example.com`;
            personalDetails[accountID] = buildPersonalDetails(email, accountID, email);
            personalDetailsByEmail[email] = personalDetails[accountID];
        }
    });

    describe('calculateApprovers', () => {
        it('Should give each over-limit approver a place of their own, for the reports over the limit that adds them', () => {
            // Given 1@example.com and then 4@example.com, where 1@example.com sends reports over 250.00 to 2@example.com, who
            // sends the ones over 500.00 to 3@example.com, and both send the rest on to 4@example.com
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 25000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', forwardsTo: '4@example.com'},
                '4@example.com': {email: '4@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then 2@example.com and 3@example.com come right after 1@example.com, as optional over-limit approvers for the reports
            // that reach them, and 4@example.com still gets every report
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: 25000},
                {email: '3@example.com', overLimitAmount: 50000},
                {email: '4@example.com', overLimitAmount: undefined},
            ]);
        });

        it('Should take the reports an over-limit approver approves to come back to the approver after them', () => {
            // Given 1@example.com and then 4@example.com, where 1@example.com sends reports over 500.00 to 2@example.com, who
            // forwards approved reports to nobody
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com'},
                '4@example.com': {email: '4@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then 2@example.com is an optional over-limit approver, and 4@example.com, the final approver of the reports within the
            // limit, stays the final approver of every report
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: 50000},
                {email: '4@example.com', overLimitAmount: undefined},
            ]);
        });

        it('Should keep the approvers of the reports within the limit when an over-limit approver is one of them', () => {
            // Given 1@example.com, 2@example.com and then 3@example.com, where reports over 100.00 go from 1@example.com straight
            // to 3@example.com
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com', approvalLimit: 10000, overLimitForwardsTo: '3@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then 3@example.com, already an approver of the reports within the limit, isn't added again, so the approvers are
            // those of the reports within the limit
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: undefined},
                {email: '3@example.com', overLimitAmount: undefined},
            ]);
        });

        it('Should not repeat an approver an over-limit approver sends reports back to', () => {
            // Given 1@example.com and then 4@example.com, where 1@example.com sends reports over 250.00 to 2@example.com, who sends
            // them back to 1@example.com
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 25000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '1@example.com'},
                '4@example.com': {email: '4@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then 2@example.com is an optional over-limit approver, taken to send the reports on to 4@example.com like the others
            expect(approvers.map(({email, overLimitAmount, isCircularReference}) => ({email, overLimitAmount, isCircularReference}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined, isCircularReference: false},
                {email: '2@example.com', overLimitAmount: 25000, isCircularReference: false},
                {email: '4@example.com', overLimitAmount: undefined, isCircularReference: false},
            ]);
        });

        it.each([
            ['no approval limit amount', 0],
            ['an approval limit of 1.00', 100],
        ])('Should take an over-limit approver with %s as the next approver of every report', (_description, approvalLimit) => {
            // Given 1@example.com forwards reports to 4@example.com, but sends the ones over a limit of at most 1.00 to
            // 2@example.com, who forwards them to 3@example.com
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com'},
                '4@example.com': {email: '4@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then every report goes on to 2@example.com and then 3@example.com, the final approver, as a limit that low is
            // over practically any report
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: undefined},
                {email: '3@example.com', overLimitAmount: undefined},
            ]);
        });

        it('Should take an approver who sends reports to themselves as their final approver', () => {
            // Given 1@example.com sends every report to 2@example.com with a 1.00 limit, and 2@example.com does the same to themselves
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', approvalLimit: 100, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', approvalLimit: 100, overLimitForwardsTo: '2@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then 2@example.com approves the reports, rather than being shown again
            expect(approvers.map(({email, isCircularReference}) => ({email, isCircularReference}))).toEqual([
                {email: '1@example.com', isCircularReference: false},
                {email: '2@example.com', isCircularReference: false},
            ]);
        });

        it('Should read an approver who forwards reports to "no one" as approving them', () => {
            // Given 1@example.com and then 4@example.com, where 1@example.com sends reports over 250.00 to 2@example.com, whose
            // forwardsTo and over-limit approver are the "no one" Expensify Classic stores for nobody
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 25000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: 'No One', approvalLimit: 50000, overLimitForwardsTo: 'no one'},
                '4@example.com': {email: '4@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then nobody called "no one" is added after 2@example.com
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: 25000},
                {email: '4@example.com', overLimitAmount: undefined},
            ]);
        });

        it('Should return no approvers for empty employees object', () => {
            const employees: PolicyEmployeeList = {};
            const firstEmail = '1@example.com';
            const approvers = calculateApprovers({employees, firstEmail, personalDetailsByEmail});

            expect(approvers).toEqual([]);
        });

        it('Should return just one approver if there is no forwardsTo', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                },
            };
            const firstEmail = '1@example.com';
            const approvers = calculateApprovers({employees, firstEmail, personalDetailsByEmail});

            expect(approvers).toEqual([buildApprover(1)]);
        });

        it('Should return just one approver if there is no forwardsTo', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                },
            };
            const firstEmail = '1@example.com';
            const approvers = calculateApprovers({employees, firstEmail, personalDetailsByEmail});

            expect(approvers).toEqual([buildApprover(1)]);
        });

        it('Should return a list of approvers when forwardsTo is defined', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '2@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: '3@example.com',
                },
                '3@example.com': {
                    email: '3@example.com',
                    forwardsTo: '4@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: undefined,
                },
                '5@example.com': {
                    email: '5@example.com',
                    forwardsTo: undefined,
                },
            };

            expect(calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail})).toEqual([
                buildApprover(1, {forwardsTo: '2@example.com'}),
                buildApprover(2, {forwardsTo: '3@example.com'}),
                buildApprover(3, {forwardsTo: '4@example.com'}),
                buildApprover(4),
            ]);
            expect(calculateApprovers({employees, firstEmail: '2@example.com', personalDetailsByEmail})).toEqual([
                buildApprover(2, {forwardsTo: '3@example.com'}),
                buildApprover(3, {forwardsTo: '4@example.com'}),
                buildApprover(4),
            ]);
            expect(calculateApprovers({employees, firstEmail: '3@example.com', personalDetailsByEmail})).toEqual([buildApprover(3, {forwardsTo: '4@example.com'}), buildApprover(4)]);
        });

        it('Should return a list of approvers with circular references', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '2@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: '3@example.com',
                },
                '3@example.com': {
                    email: '3@example.com',
                    forwardsTo: '4@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: '5@example.com',
                },
                '5@example.com': {
                    email: '5@example.com',
                    forwardsTo: '1@example.com',
                },
            };

            expect(calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail})).toEqual([
                buildApprover(1, {forwardsTo: '2@example.com'}),
                buildApprover(2, {forwardsTo: '3@example.com'}),
                buildApprover(3, {forwardsTo: '4@example.com'}),
                buildApprover(4, {forwardsTo: '5@example.com'}),
                buildApprover(5, {forwardsTo: '1@example.com'}),
                buildApprover(1, {forwardsTo: '2@example.com', isCircularReference: true}),
            ]);
            expect(calculateApprovers({employees, firstEmail: '2@example.com', personalDetailsByEmail})).toEqual([
                buildApprover(2, {forwardsTo: '3@example.com'}),
                buildApprover(3, {forwardsTo: '4@example.com'}),
                buildApprover(4, {forwardsTo: '5@example.com'}),
                buildApprover(5, {forwardsTo: '1@example.com'}),
                buildApprover(1, {forwardsTo: '2@example.com'}),
                buildApprover(2, {forwardsTo: '3@example.com', isCircularReference: true}),
            ]);
        });

        it('Should return a list of approvers with circular references', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '1@example.com',
                },
            };

            expect(calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail})).toEqual([
                buildApprover(1, {forwardsTo: '1@example.com'}),
                buildApprover(1, {forwardsTo: '1@example.com', isCircularReference: true}),
            ]);
        });

        it('Should surface a DELETE pendingAction from the employee onto the approver row so the workflow card renders with strikethrough', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '2@example.com',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                },
            };

            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            expect(approvers).toEqual([buildApprover(1, {forwardsTo: '2@example.com', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), buildApprover(2)]);
        });

        it('Should add an over-limit approver once, after the first approver who sends them reports', () => {
            // Given 1@example.com and then 2@example.com, where both send reports over their limits to 3@example.com, who forwards
            // approved reports to nobody
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                '2@example.com': {email: '2@example.com', approvalLimit: 100000, overLimitForwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then 3@example.com gets the reports over 500.00 right after 1@example.com, and 2@example.com is still the final approver
            expect(approvers).toEqual([buildApprover(1, {forwardsTo: '2@example.com'}), buildApprover(3, {overLimitAmount: 50000}), buildApprover(2)]);
        });

        it('Should ignore an approval limit with no one to send the reports over it to', () => {
            // Given an approver whose approval limit was cleared
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    approvalLimit: null,
                    overLimitForwardsTo: '',
                },
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then they get every report
            expect(approvers).toEqual([buildApprover(1)]);
        });

        it('Should keep an approver who left the workspace at the end of the chain, flagged, when the policy is passed', () => {
            // Given a chain 1 > 2 > 9 where 9 is no longer on the workspace
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '9@example.com'},
            };
            const policy = createMock<Policy>({id: '1', owner: '1@example.com', employeeList: employees});

            // When the chain is calculated with and without the policy
            const approversWithPolicy = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, policy, hasLoadedMembers: true});
            const approversWithoutPolicy = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then with the policy, 9 is kept and flagged so the admin can see 2 still forwards to them, and without it
            // the chain stops before 9 as callers that don't show flags expect
            expect(approversWithPolicy).toEqual([
                buildApprover(1, {forwardsTo: '2@example.com'}),
                buildApprover(2, {forwardsTo: '9@example.com'}),
                buildApprover(9, {isNotWorkspaceMember: true}),
            ]);
            expect(approversWithoutPolicy).toEqual([buildApprover(1, {forwardsTo: '2@example.com'}), buildApprover(2, {forwardsTo: '9@example.com'})]);
        });
    });

    describe('convertPolicyEmployeesToApprovalWorkflows', () => {
        const createMockPolicy = (employees: PolicyEmployeeList, defaultApprover: string) => ({
            id: 'test-policy',
            name: 'Test Policy',
            role: 'admin' as const,
            type: 'team' as const,
            owner: 'owner@example.com',
            outputCurrency: 'USD',
            employeeList: employees,
            approver: defaultApprover,
        });

        it('Should return an empty list if there are no employees', () => {
            const employees: PolicyEmployeeList = {};
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            expect(approvalWorkflows).toEqual([]);
        });

        it('Should show users that submit to a non-employee user under that approver, flagged as not a workspace member', () => {
            // Given a member who submits to someone no longer on the workspace
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    submitsTo: '2@example.com',
                },
            };
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            // When the workflows are built
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare, hasLoadedMembers: true});

            // Then the member shows in a workflow under that approver, flagged so the admin can see and fix it,
            // instead of being hidden from every workflow
            expect(approvalWorkflows).toEqual([
                buildWorkflow([], [1], {isDefault: true}),
                {members: [buildMember(1)], approvers: [buildApprover(2, {isNotWorkspaceMember: true})], isDefault: false, pendingAction: undefined},
            ]);
        });

        it('Should not flag a non-employee approver in HR advanced mode', () => {
            // Given an HR integration in advanced (manager) mode, whose final approver doesn't have to be a member
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    submitsTo: '2@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, '1@example.com'),
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                        config: {approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER, finalApprover: '3@example.com', integration: 'workday', groups: []},
                    },
                },
            });

            // When the workflows are built
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            // Then the non-member approver isn't flagged, since HR mode routes outside employeeList on purpose
            const approvers = approvalWorkflows.flatMap((workflow) => workflow.approvers);
            expect(approvers.some((approver) => approver.email === '2@example.com')).toBe(true);
            expect(approvers.some((approver) => approver.isNotWorkspaceMember)).toBe(false);
        });

        it('Should keep a non-employee Expensify team approver when Expensify team members are filtered out', () => {
            // Given a customer workspace where a member submits to an Expensify team email that is no longer a member
            const employees: PolicyEmployeeList = {
                'alice@example.com': {
                    email: 'alice@example.com',
                    submitsTo: 'guide@expensify.com',
                },
                'bob@example.com': {
                    email: 'bob@example.com',
                    submitsTo: 'bob@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'bob@example.com'),
                owner: 'bob@example.com',
            });

            // When the workflows are built for a non-Expensify user
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare, currentUserLogin: 'bob@example.com', hasLoadedMembers: true});

            // Then the broken workflow keeps its flagged approver instead of ending up with no approvers
            const brokenWorkflow = approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === 'alice@example.com'));
            expect(brokenWorkflow?.approvers).toHaveLength(1);
            expect(brokenWorkflow?.approvers.at(0)).toMatchObject({email: 'guide@expensify.com', isNotWorkspaceMember: true});
        });

        it('Should flag an approver later in the chain who is no longer a workspace member', () => {
            // Given a workflow 1 > 2 > 9 for member 3, where 9 was removed without 2's forwardsTo being updated
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '1@example.com', forwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '1@example.com', forwardsTo: '9@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '1@example.com'},
            };
            const policy = createMockPolicy(employees, '1@example.com');

            // When the workflows are built
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare, hasLoadedMembers: true});

            // Then 9 is shown flagged at the end of the chain, instead of the workflow looking like it ends at 2
            expect(approvalWorkflows.at(0)?.approvers).toEqual([
                buildApprover(1, {forwardsTo: '2@example.com'}),
                buildApprover(2, {forwardsTo: '9@example.com'}),
                buildApprover(9, {isNotWorkspaceMember: true}),
            ]);
        });

        it('Should not flag the owner as a non-member approver when their employee entry is missing', () => {
            // Given a member who submits to the owner, whose employeeList entry is missing
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: 'owner@example.com'},
            };
            const policy = createMockPolicy(employees, '1@example.com');

            // When the workflows are built
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            // Then the member is shown under the owner, who isn't flagged since the owner always belongs to the workspace
            const ownerWorkflow = approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === '1@example.com'));
            expect(ownerWorkflow?.approvers.map((approver) => approver.email)).toEqual(['owner@example.com']);
            expect(ownerWorkflow?.approvers.at(0)?.isNotWorkspaceMember).toBeUndefined();
        });

        it('Should transform all users into one default workflow', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
            };
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            expect(approvalWorkflows).toEqual([buildWorkflow([1, 2], [1], {isDefault: true})]);
        });

        it('Should transform all users into two workflows', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
                '3@example.com': {
                    email: '3@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                },
            };
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            expect(approvalWorkflows).toEqual([buildWorkflow([2, 3], [1], {isDefault: true}), buildWorkflow([1, 4], [4])]);
        });

        it('Should sort the workflows (first the default and then based on the first approver display name)', () => {
            const employees: PolicyEmployeeList = {
                '5@example.com': {
                    email: '5@example.com',
                    forwardsTo: undefined,
                    submitsTo: '3@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                },
                '3@example.com': {
                    email: '3@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                },
            };
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            expect(approvalWorkflows).toEqual([buildWorkflow([3, 2], [1], {isDefault: true}), buildWorkflow([5], [3]), buildWorkflow([4, 1], [4])]);
        });

        it('Should mark approvers that are used in multiple workflows', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '3@example.com',
                    submitsTo: '2@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: '3@example.com',
                    submitsTo: '1@example.com',
                },
                '3@example.com': {
                    email: '3@example.com',
                    forwardsTo: '4@example.com',
                    submitsTo: '1@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
            };
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            const defaultWorkflow = buildWorkflow([2, 3, 4], [1, 3, 4], {isDefault: true});
            let firstApprover = defaultWorkflow.approvers.at(0);
            let secondApprover = defaultWorkflow.approvers.at(1);
            if (firstApprover && secondApprover) {
                firstApprover.forwardsTo = '3@example.com';
                secondApprover.forwardsTo = '4@example.com';
            }
            const secondWorkflow = buildWorkflow([1], [2, 3, 4]);
            firstApprover = secondWorkflow.approvers.at(0);
            secondApprover = secondWorkflow.approvers.at(1);
            if (firstApprover && secondApprover) {
                firstApprover.forwardsTo = '3@example.com';
                secondApprover.forwardsTo = '4@example.com';
            }

            expect(approvalWorkflows).toEqual([defaultWorkflow, secondWorkflow]);
        });

        it('Should build multiple workflows with many approvers', () => {
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                },
                '3@example.com': {
                    email: '3@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: '5@example.com',
                    submitsTo: '1@example.com',
                },
                '5@example.com': {
                    email: '5@example.com',
                    forwardsTo: '6@example.com',
                    submitsTo: '1@example.com',
                },
                '6@example.com': {
                    email: '6@example.com',
                    forwardsTo: undefined,
                    submitsTo: '1@example.com',
                },
            };
            const defaultApprover = '1@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            const defaultWorkflow = buildWorkflow([1, 4, 5, 6], [1], {isDefault: true});
            const secondWorkflow = buildWorkflow([2, 3], [4, 5, 6]);
            const firstApprover = secondWorkflow.approvers.at(0);
            const secondApprover = secondWorkflow.approvers.at(1);

            if (firstApprover && secondApprover) {
                firstApprover.forwardsTo = '5@example.com';
                secondApprover.forwardsTo = '6@example.com';
            }
            expect(approvalWorkflows).toEqual([defaultWorkflow, secondWorkflow]);
        });

        it('Should include all workspace members in availableMembers', () => {
            // Simulates ADVANCED approval mode: Alex and Hannah submit to Carolyn (custom workflow),
            // others submit to Hannah (default). Previously availableMembers only had default workflow
            // members, excluding Alex and Hannah.
            const employees: PolicyEmployeeList = {
                'alex@htc.us': {
                    email: 'alex@htc.us',
                    submitsTo: 'carolyn@htc.us',
                },
                'hannahw@htc.us': {
                    email: 'hannahw@htc.us',
                    submitsTo: 'carolyn@htc.us',
                },
                'carolyn@htc.us': {
                    email: 'carolyn@htc.us',
                    submitsTo: 'carolyn@htc.us',
                },
                'gio@htc.us': {
                    email: 'gio@htc.us',
                    submitsTo: 'hannahw@htc.us',
                },
            };
            const policy = createMockPolicy(employees, 'hannahw@htc.us');
            (policy as Policy).approvalMode = CONST.POLICY.APPROVAL_MODE.ADVANCED;
            const personalDetailsForTest: PersonalDetailsList = {
                'alex@htc.us': {accountID: 1, login: 'alex@htc.us', displayName: 'Alex Walker'},
                'hannahw@htc.us': {accountID: 2, login: 'hannahw@htc.us', displayName: 'Hannah Walker'},
                'carolyn@htc.us': {accountID: 3, login: 'carolyn@htc.us', displayName: 'Carolyn Smith'},
                'gio@htc.us': {accountID: 4, login: 'gio@htc.us', displayName: 'Gio'},
            };

            const {availableMembers} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
            });

            const memberEmails = availableMembers.map((m) => m.email).sort();
            expect(memberEmails).toEqual(['alex@htc.us', 'carolyn@htc.us', 'gio@htc.us', 'hannahw@htc.us']);
        });

        it('Should include members with orphaned submitsTo in availableMembers', () => {
            // Given a member with submitsTo pointing to a non-member (not in employeeList)
            const employees: PolicyEmployeeList = {
                'alice@example.com': {
                    email: 'alice@example.com',
                    submitsTo: 'nonexistent@example.com',
                },
                'bob@example.com': {
                    email: 'bob@example.com',
                    submitsTo: 'bob@example.com',
                },
            };
            const policy = createMockPolicy(employees, 'bob@example.com');
            const personalDetailsForTest: PersonalDetailsList = {
                'alice@example.com': {accountID: 1, login: 'alice@example.com', displayName: 'Alice'},
                'bob@example.com': {accountID: 2, login: 'bob@example.com', displayName: 'Bob'},
            };

            // When the workflows are built
            const {approvalWorkflows, availableMembers} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
                hasLoadedMembers: true,
            });

            // Then the member shows in their own flagged workflow and is still selectable in availableMembers, so admins can fix the chain
            expect(approvalWorkflows).toHaveLength(2);
            expect(approvalWorkflows.at(0)?.members.map((member) => member.email)).toEqual(['bob@example.com']);
            expect(approvalWorkflows.at(1)?.members.map((member) => member.email)).toEqual(['alice@example.com']);
            expect(approvalWorkflows.at(1)?.approvers.at(0)).toMatchObject({email: 'nonexistent@example.com', isNotWorkspaceMember: true});
            const memberEmails = availableMembers.map((m) => m.email).sort();
            expect(memberEmails).toEqual(['alice@example.com', 'bob@example.com']);
        });

        it('Should not build a workflow from a member that is pending deletion', () => {
            // Offline removal of an approver leaves that member with a stale submitsTo pointing at whoever
            // replaced them. They must not create an extra approval workflow with no members.
            const employees: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: undefined,
                    submitsTo: '4@example.com',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
                '2@example.com': {
                    email: '2@example.com',
                    forwardsTo: undefined,
                    submitsTo: '2@example.com',
                },
                '4@example.com': {
                    email: '4@example.com',
                    forwardsTo: undefined,
                    submitsTo: '2@example.com',
                },
            };
            const defaultApprover = '2@example.com';
            const policy = createMockPolicy(employees, defaultApprover);

            const {approvalWorkflows, availableMembers, usedApproverEmails} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare});

            expect(approvalWorkflows).toEqual([buildWorkflow([2, 4], [2], {isDefault: true})]);
            expect(availableMembers.map((member) => member.email)).toEqual(['2@example.com', '4@example.com']);
            expect(usedApproverEmails).not.toContain('4@example.com');
        });

        it('Should filter out Expensify team members for non-Expensify customers', () => {
            const employees: PolicyEmployeeList = {
                'alice@example.com': {
                    email: 'alice@example.com',
                    submitsTo: 'alice@example.com',
                },
                'guide@expensify.com': {
                    email: 'guide@expensify.com',
                    submitsTo: 'alice@example.com',
                },
                'concierge@team.expensify.com': {
                    email: 'concierge@team.expensify.com',
                    submitsTo: 'alice@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'alice@example.com'),
                owner: 'alice@example.com',
            });
            const personalDetailsForTest: PersonalDetailsList = {
                'alice@example.com': {accountID: 1, login: 'alice@example.com', displayName: 'Alice'},
                'guide@expensify.com': {accountID: 2, login: 'guide@expensify.com', displayName: 'Guide'},
                'concierge@team.expensify.com': {accountID: 3, login: 'concierge@team.expensify.com', displayName: 'Concierge'},
            };

            const {approvalWorkflows, availableMembers} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
                currentUserLogin: 'alice@example.com',
            });

            const allEmails = availableMembers.map((m) => m.email);
            expect(allEmails).not.toContain('guide@expensify.com');
            expect(allEmails).not.toContain('concierge@team.expensify.com');
            expect(allEmails).toContain('alice@example.com');

            const workflowMemberEmails = approvalWorkflows.flatMap((w) => w.members.map((m) => m.email));
            expect(workflowMemberEmails).not.toContain('guide@expensify.com');
            expect(workflowMemberEmails).not.toContain('concierge@team.expensify.com');
        });

        it('Should not filter out Expensify team members when the policy owner is Expensify team', () => {
            const employees: PolicyEmployeeList = {
                'admin@expensify.com': {
                    email: 'admin@expensify.com',
                    submitsTo: 'admin@expensify.com',
                },
                'guide@expensify.com': {
                    email: 'guide@expensify.com',
                    submitsTo: 'admin@expensify.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'admin@expensify.com'),
                owner: 'admin@expensify.com',
            });
            const personalDetailsForTest: PersonalDetailsList = {
                'admin@expensify.com': {accountID: 1, login: 'admin@expensify.com', displayName: 'Admin'},
                'guide@expensify.com': {accountID: 2, login: 'guide@expensify.com', displayName: 'Guide'},
            };

            const {availableMembers} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
                currentUserLogin: 'admin@expensify.com',
            });

            const allEmails = availableMembers.map((m) => m.email);
            expect(allEmails).toContain('guide@expensify.com');
            expect(allEmails).toContain('admin@expensify.com');
        });

        it('Should not filter out Expensify team members when currentUserLogin is not provided', () => {
            const employees: PolicyEmployeeList = {
                'alice@example.com': {
                    email: 'alice@example.com',
                    submitsTo: 'alice@example.com',
                },
                'guide@expensify.com': {
                    email: 'guide@expensify.com',
                    submitsTo: 'alice@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'alice@example.com'),
                owner: 'alice@example.com',
            });
            const personalDetailsForTest: PersonalDetailsList = {
                'alice@example.com': {accountID: 1, login: 'alice@example.com', displayName: 'Alice'},
                'guide@expensify.com': {accountID: 2, login: 'guide@expensify.com', displayName: 'Guide'},
            };

            const {availableMembers} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
            });

            const allEmails = availableMembers.map((m) => m.email);
            expect(allEmails).toContain('guide@expensify.com');
        });

        it('Should redirect submitsTo through Expensify team members to the first non-Expensify approver', () => {
            const employees: PolicyEmployeeList = {
                'alice@example.com': {
                    email: 'alice@example.com',
                    submitsTo: 'guide@expensify.com',
                },
                'guide@expensify.com': {
                    email: 'guide@expensify.com',
                    forwardsTo: 'bob@example.com',
                    submitsTo: 'bob@example.com',
                },
                'bob@example.com': {
                    email: 'bob@example.com',
                    submitsTo: 'bob@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'bob@example.com'),
                owner: 'alice@example.com',
            });
            const personalDetailsForTest: PersonalDetailsList = {
                'alice@example.com': {accountID: 1, login: 'alice@example.com', displayName: 'Alice'},
                'guide@expensify.com': {accountID: 2, login: 'guide@expensify.com', displayName: 'Guide'},
                'bob@example.com': {accountID: 3, login: 'bob@example.com', displayName: 'Bob'},
            };

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
                currentUserLogin: 'alice@example.com',
            });

            // Alice should submit to Bob (skipping the Expensify guide)
            const aliceWorkflow = approvalWorkflows.find((w) => w.members.some((m) => m.email === 'alice@example.com'));
            expect(aliceWorkflow?.approvers.at(0)?.email).toBe('bob@example.com');
        });

        it('Should filter out Expensify team members from approver chains', () => {
            const employees: PolicyEmployeeList = {
                'alice@example.com': {
                    email: 'alice@example.com',
                    submitsTo: 'bob@example.com',
                },
                'bob@example.com': {
                    email: 'bob@example.com',
                    forwardsTo: 'guide@expensify.com',
                    submitsTo: 'bob@example.com',
                },
                'guide@expensify.com': {
                    email: 'guide@expensify.com',
                    forwardsTo: 'carol@example.com',
                    submitsTo: 'bob@example.com',
                },
                'carol@example.com': {
                    email: 'carol@example.com',
                    submitsTo: 'bob@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'bob@example.com'),
                owner: 'alice@example.com',
            });
            const personalDetailsForTest: PersonalDetailsList = {
                'alice@example.com': {accountID: 1, login: 'alice@example.com', displayName: 'Alice'},
                'bob@example.com': {accountID: 2, login: 'bob@example.com', displayName: 'Bob'},
                'guide@expensify.com': {accountID: 3, login: 'guide@expensify.com', displayName: 'Guide'},
                'carol@example.com': {accountID: 4, login: 'carol@example.com', displayName: 'Carol'},
            };

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
                currentUserLogin: 'alice@example.com',
            });

            const approverEmails = approvalWorkflows.flatMap((w) => w.approvers.map((a) => a.email));
            expect(approverEmails).not.toContain('guide@expensify.com');
        });

        it('Should use HR finalApprover as default approver for unassigned employees in advanced (manager) mode', () => {
            const employees: PolicyEmployeeList = {
                'unassigned@example.com': {
                    email: 'unassigned@example.com',
                    submitsTo: 'finalapprover@example.com',
                },
                'assigned@example.com': {
                    email: 'assigned@example.com',
                    submitsTo: 'manager@external.com',
                },
                'finalapprover@example.com': {
                    email: 'finalapprover@example.com',
                    submitsTo: 'finalapprover@example.com',
                },
            };
            const policy = createMock<Policy>({
                ...createMockPolicy(employees, 'owner@example.com'),
                owner: 'owner@example.com',
                approver: 'owner@example.com',
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                        config: {
                            approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER,
                            finalApprover: 'finalapprover@example.com',
                            integration: 'workday',
                            groups: [],
                        },
                    },
                },
            });
            const personalDetailsForTest: PersonalDetailsList = {
                'unassigned@example.com': {accountID: 1, login: 'unassigned@example.com', displayName: 'Unassigned'},
                'assigned@example.com': {accountID: 2, login: 'assigned@example.com', displayName: 'Assigned'},
                'finalapprover@example.com': {accountID: 3, login: 'finalapprover@example.com', displayName: 'Final Approver'},
                'manager@external.com': {accountID: 4, login: 'manager@external.com', displayName: 'Manager'},
            };

            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({
                policy,
                personalDetails: personalDetailsForTest,
                localeCompare,
            });

            // The default workflow should use HR finalApprover (not the policy owner)
            const defaultWorkflow = approvalWorkflows.find((w) => w.isDefault);
            expect(defaultWorkflow).toBeDefined();
            expect(defaultWorkflow?.approvers.at(0)?.email).toBe('finalapprover@example.com');

            // Unassigned employee submits to the finalApprover (HR default), so they end up in the default workflow
            const unassignedMember = defaultWorkflow?.members.find((m) => m.email === 'unassigned@example.com');
            expect(unassignedMember).toBeDefined();
        });
    });

    describe('mergeWorkflowMembersWithAvailableMembers', () => {
        it('Should deduplicate members when workflow members overlap with available members', () => {
            const workflowMembers = [buildMember(1)];
            const allAvailableMembers = [buildMember(1), buildMember(2), buildMember(3)];
            const result = mergeWorkflowMembersWithAvailableMembers(workflowMembers, allAvailableMembers);

            expect(result).toHaveLength(3);
            expect(result.map((m) => m.email)).toEqual(['1@example.com', '2@example.com', '3@example.com']);
        });

        it('Should not duplicate when editing self-approval workflow (user A submits to user A)', () => {
            const userA = buildMember(1);
            const workflowMembers = [userA];
            const allAvailableMembers = [userA];
            const result = mergeWorkflowMembersWithAvailableMembers(workflowMembers, allAvailableMembers);

            expect(result).toHaveLength(1);
            expect(result.at(0)?.email).toBe('1@example.com');
        });

        it('Should preserve workflow member order and append additional members', () => {
            const workflowMembers = [buildMember(2), buildMember(3)];
            const allAvailableMembers = [buildMember(1), buildMember(2), buildMember(3), buildMember(4)];
            const result = mergeWorkflowMembersWithAvailableMembers(workflowMembers, allAvailableMembers);

            expect(result.map((m) => m.email)).toEqual(['2@example.com', '3@example.com', '1@example.com', '4@example.com']);
        });

        it('Should return workflow members only when all available are already in workflow', () => {
            const workflowMembers = [buildMember(1), buildMember(2)];
            const allAvailableMembers = [buildMember(1), buildMember(2)];
            const result = mergeWorkflowMembersWithAvailableMembers(workflowMembers, allAvailableMembers);

            expect(result).toHaveLength(2);
            expect(result.map((m) => m.email)).toEqual(['1@example.com', '2@example.com']);
        });
    });

    describe('includesEveryWorkspaceMember', () => {
        it.each(['guide@team.expensify.com', 'staff@expensify.com'])('only ignores %s when staff filtering is enabled', (email) => {
            // Given one customer and one hidden staff member
            const employees = {'1@example.com': buildPolicyEmployee(1), [email]: {email}};

            // When checking a workflow containing every visible customer
            // Then the visibility flag controls whether staff must also be selected, with unchanged behavior by default
            expect(includesEveryWorkspaceMember(['1@example.com'], employees, true)).toBe(true);
            expect(includesEveryWorkspaceMember(['1@example.com'], employees, false)).toBe(false);
            expect(includesEveryWorkspaceMember(['1@example.com'], employees)).toBe(false);
        });

        it('does not promote an empty workflow when every employee is hidden or being deleted', () => {
            // Given no eligible visible employees
            const employees = {
                'guide@team.expensify.com': {email: 'guide@team.expensify.com'},
                '1@example.com': buildPolicyEmployee(1, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
            };

            // When checking an empty selection
            // Then the nonempty guard still prevents default promotion
            expect(includesEveryWorkspaceMember([], employees, true)).toBe(false);
            expect(includesEveryWorkspaceMember([], undefined, true)).toBe(false);
        });

        const employeeList: PolicyEmployeeList = {
            '1@example.com': buildPolicyEmployee(1),
            '2@example.com': buildPolicyEmployee(2),
            '3@example.com': buildPolicyEmployee(3, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
        };

        it('is true when every member is included, leaving out members being removed from the workspace', () => {
            // Given a workspace where member 3 is being removed
            // When checking a workflow with every other member
            // Then it has everyone, because member 3 won't be in any workflow once removed
            expect(includesEveryWorkspaceMember(['1@example.com', '2@example.com'], employeeList)).toBe(true);
        });

        it('is false while a workspace member is missing', () => {
            // Given a workspace with members 1 and 2
            // When checking a workflow with only member 1
            // Then it doesn't have everyone, because member 2 stays in their current workflow
            expect(includesEveryWorkspaceMember(['1@example.com'], employeeList)).toBe(false);
        });

        it('is false when the workspace has no members', () => {
            // Given a workspace whose member list hasn't loaded
            // When checking any workflow
            // Then it doesn't have everyone, so no workflow is made the default by mistake
            expect(includesEveryWorkspaceMember(['1@example.com'], {})).toBe(false);
        });

        it('skips a null employeeList entry instead of crashing', () => {
            // Given a workspace whose employeeList holds a null entry, which the type rules out but happens at runtime
            const employeeListWithNull: PolicyEmployeeList = {...employeeList};
            Reflect.set(employeeListWithNull, 'stale@example.com', null);

            // When checking a workflow with every member, as creating or saving a workflow does
            // Then the null entry is skipped rather than crashing, and the workflow still has everyone
            expect(includesEveryWorkspaceMember(['1@example.com', '2@example.com'], employeeListWithNull)).toBe(true);
        });
    });

    describe('convertApprovalWorkflowToPolicyEmployees', () => {
        it('Should return an updated employee list for a simple default workflow', () => {
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1)],
                isDefault: true,
            };

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList: {}, approvalWorkflow, type: 'create'});

            expect(convertedEmployees).toEqual({
                '1@example.com': buildPolicyEmployee(1, {forwardsTo: '', overLimitForwardsTo: '', submitsTo: '1@example.com', pendingFields: {submitsTo: 'add'}}),
                '2@example.com': buildPolicyEmployee(2, {submitsTo: '1@example.com', pendingFields: {submitsTo: 'add'}}),
            });
        });

        it('Should return an updated employee list for a complex workflow', () => {
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(4), buildMember(5), buildMember(6)],
                approvers: [buildApprover(1, {forwardsTo: '2@example.com'}), buildApprover(2, {forwardsTo: '2@example.com'}), buildApprover(3)],
                isDefault: false,
            };

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList: {}, approvalWorkflow, type: 'create'});

            expect(convertedEmployees).toEqual({
                '1@example.com': buildPolicyEmployee(1, {forwardsTo: '2@example.com', overLimitForwardsTo: '', pendingFields: {forwardsTo: 'add', overLimitForwardsTo: 'add'}}),
                '2@example.com': buildPolicyEmployee(2, {forwardsTo: '3@example.com', overLimitForwardsTo: '', pendingFields: {forwardsTo: 'add', overLimitForwardsTo: 'add'}}),
                '3@example.com': buildPolicyEmployee(3, {forwardsTo: '', overLimitForwardsTo: '', pendingFields: {forwardsTo: 'add', overLimitForwardsTo: 'add'}}),
                '4@example.com': buildPolicyEmployee(4, {submitsTo: '1@example.com', pendingFields: {submitsTo: 'add'}}),
                '5@example.com': buildPolicyEmployee(5, {submitsTo: '1@example.com', pendingFields: {submitsTo: 'add'}}),
                '6@example.com': buildPolicyEmployee(6, {submitsTo: '1@example.com', pendingFields: {submitsTo: 'add'}}),
            });
        });

        it('Should return an updated employee list for a complex workflow when removing', () => {
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(4), buildMember(5), buildMember(6)],
                approvers: [buildApprover(1, {forwardsTo: '2@example.com'}), buildApprover(2, {forwardsTo: '2@example.com'}), buildApprover(3)],
                isDefault: false,
            };

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList: {}, approvalWorkflow, type: 'remove'});

            expect(convertedEmployees).toEqual({
                '1@example.com': buildPolicyEmployee(1, {
                    forwardsTo: '',
                    approvalLimit: null,
                    overLimitForwardsTo: '',
                    pendingAction: 'update',
                    pendingFields: {forwardsTo: 'update', approvalLimit: 'update', overLimitForwardsTo: 'update'},
                }),
                '2@example.com': buildPolicyEmployee(2, {
                    forwardsTo: '',
                    approvalLimit: null,
                    overLimitForwardsTo: '',
                    pendingAction: 'update',
                    pendingFields: {forwardsTo: 'update', approvalLimit: 'update', overLimitForwardsTo: 'update'},
                }),
                '3@example.com': buildPolicyEmployee(3, {
                    forwardsTo: '',
                    approvalLimit: null,
                    overLimitForwardsTo: '',
                    pendingAction: 'update',
                    pendingFields: {forwardsTo: 'update', approvalLimit: 'update', overLimitForwardsTo: 'update'},
                }),
                '4@example.com': buildPolicyEmployee(4, {submitsTo: '', pendingAction: 'update', pendingFields: {submitsTo: 'update'}}),
                '5@example.com': buildPolicyEmployee(5, {submitsTo: '', pendingAction: 'update', pendingFields: {submitsTo: 'update'}}),
                '6@example.com': buildPolicyEmployee(6, {submitsTo: '', pendingAction: 'update', pendingFields: {submitsTo: 'update'}}),
            });
        });

        it('marks the approver change pending for members and approvers taken out of a workflow', () => {
            // Given a workflow losing a member and an approver, both of whom fall back to the default routing
            const approvalWorkflow: ApprovalWorkflow = {members: [buildMember(4)], approvers: [buildApprover(1)], isDefault: false};

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({
                previousEmployeeList: {'5@example.com': buildPolicyEmployee(5, {submitsTo: '1@example.com'}), '2@example.com': buildPolicyEmployee(2, {forwardsTo: '3@example.com'})},
                approvalWorkflow,
                type: 'update',
                membersToRemove: [buildMember(5)],
                approversToRemove: [buildApprover(2)],
                defaultApprover: '9@example.com',
            });

            // Then both carry a pending field, not just a pending action, since that is what the surfaces showing
            // their approver read to dim it while the change is in flight
            expect(convertedEmployees['5@example.com']?.pendingFields).toEqual({submitsTo: 'update'});
            expect(convertedEmployees['2@example.com']?.pendingFields).toEqual({forwardsTo: 'update'});
        });

        it('Should send an optional over-limit approver as the approval limit of the approver before them', () => {
            // Given a workflow where 3@example.com is an optional over-limit approver for the reports over 500.00
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(2)],
                approvers: [buildApprover(1), buildApprover(3, {overLimitAmount: 50000})],
                isDefault: false,
            };

            // When it is converted for creation
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList: {}, approvalWorkflow, type: 'create'});

            // Then 1@example.com sends the reports over 500.00 to 3@example.com, since each employee routes reports with an
            // approval limit of their own, and approves the rest
            expect(convertedEmployees).toEqual({
                '1@example.com': buildPolicyEmployee(1, {
                    forwardsTo: '',
                    approvalLimit: 50000,
                    overLimitForwardsTo: '3@example.com',
                    pendingFields: {forwardsTo: 'add', approvalLimit: 'add', overLimitForwardsTo: 'add'},
                }),
                '3@example.com': buildPolicyEmployee(3, {forwardsTo: '', overLimitForwardsTo: '', pendingFields: {forwardsTo: 'add', overLimitForwardsTo: 'add'}}),
                '2@example.com': buildPolicyEmployee(2, {submitsTo: '1@example.com', pendingFields: {submitsTo: 'add'}}),
            });
        });

        it('Should send an optional over-limit approver on to the approver after them', () => {
            // Given 1@example.com and then 2@example.com, where 3@example.com also approves the reports over 500.00 in between
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5)],
                approvers: [buildApprover(1), buildApprover(3, {overLimitAmount: 50000}), buildApprover(2)],
                isDefault: false,
            };

            // When it is converted for creation
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList: {}, approvalWorkflow, type: 'create'});

            // Then 1@example.com sends the reports within the limit to 2@example.com, and the rest to 3@example.com, who sends them
            // on to 2@example.com
            expect(convertedEmployees['1@example.com']).toMatchObject({forwardsTo: '2@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'});
            expect(convertedEmployees['3@example.com']).toMatchObject({forwardsTo: '2@example.com', overLimitForwardsTo: ''});
            expect(convertedEmployees['2@example.com']).toMatchObject({forwardsTo: '', overLimitForwardsTo: ''});
        });

        it('Should set approvalLimit to null when removing workflow (not undefined)', () => {
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '2@example.com',
                    approvalLimit: 50000,
                    overLimitForwardsTo: '3@example.com',
                },
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [],
                approvers: [buildApprover(1, {forwardsTo: '2@example.com'}), buildApprover(3, {overLimitAmount: 50000}), buildApprover(2)],
                isDefault: false,
            };

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'remove'});

            // approvalLimit should be null (not undefined) so it gets sent to the API and clears the field
            expect(convertedEmployees['1@example.com']?.approvalLimit).toBeNull();
            expect(convertedEmployees['1@example.com']?.overLimitForwardsTo).toBe('');
        });

        it('Should keep the settings of approvers other members still reach when removing a workflow', () => {
            // Given 5@example.com submits to 1@example.com, who sends the reports over 500.00 to 3@example.com and the rest to
            // 2@example.com, while 6@example.com submits straight to 3@example.com, who forwards to 4@example.com
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '9@example.com', forwardsTo: '2@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '9@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '9@example.com', forwardsTo: '4@example.com'},
                '4@example.com': {email: '4@example.com', submitsTo: '9@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                '6@example.com': {email: '6@example.com', submitsTo: '3@example.com'},
                '9@example.com': {email: '9@example.com', submitsTo: '9@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5)],
                approvers: [buildApprover(1), buildApprover(3, {overLimitAmount: 50000}), buildApprover(4), buildApprover(2)],
                isDefault: false,
            };

            // When 5@example.com's workflow is removed
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'remove', defaultApprover: '9@example.com'});

            // Then 1@example.com no longer forwards anything, while 3@example.com still forwards 6@example.com's reports to 4@example.com
            expect(convertedEmployees['1@example.com']).toMatchObject({forwardsTo: '', approvalLimit: null, overLimitForwardsTo: ''});
            expect(convertedEmployees['3@example.com']).toBeUndefined();
            expect(convertedEmployees['4@example.com']).toBeUndefined();
        });

        it("Should keep the settings of approvers the default approver's reports reach when removing a workflow", () => {
            // Given the default approver 9@example.com forwards to 2@example.com, who also approves 5@example.com's workflow
            // before forwarding to 3@example.com
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '9@example.com', forwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '9@example.com', forwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '9@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                '9@example.com': {email: '9@example.com', submitsTo: '9@example.com', forwardsTo: '2@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5)],
                approvers: [buildApprover(1), buildApprover(2), buildApprover(3)],
                isDefault: false,
            };

            // When 5@example.com's workflow is removed, sending them to the default workflow
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'remove', defaultApprover: '9@example.com'});

            // Then only 1@example.com stops forwarding, since the default workflow still goes through 2@example.com
            expect(convertedEmployees['1@example.com']).toMatchObject({forwardsTo: ''});
            expect(convertedEmployees['2@example.com']).toBeUndefined();
        });

        it("Should leave a nested over-limit approver's settings alone when a save only changes the members", () => {
            // Given 1@example.com sends reports over 500.00 to 2@example.com, who sends the ones over 500.00 to 3@example.com, and
            // 2@example.com also approves first for 6@example.com, whose reports within 500.00 go straight on to 4@example.com
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '4@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '4@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '4@example.com', forwardsTo: '4@example.com'},
                '4@example.com': {email: '4@example.com', submitsTo: '4@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                '6@example.com': {email: '6@example.com', submitsTo: '2@example.com'},
                '7@example.com': {email: '7@example.com', submitsTo: '4@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5), buildMember(7)],
                approvers: [buildApprover(1), buildApprover(2, {overLimitAmount: 50000}), buildApprover(3, {overLimitAmount: 50000}), buildApprover(4)],
                isDefault: false,
            };

            // When 1@example.com's workflow is saved with 7@example.com added to its members
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'update', defaultApprover: '4@example.com'});

            // Then only 7@example.com changes, since the approvers already route the workflow's reports, and 2@example.com keeps the
            // approval limit that 6@example.com's reports need
            expect(Object.keys(convertedEmployees)).toEqual(['7@example.com']);
            expect(convertedEmployees['7@example.com']?.submitsTo).toBe('1@example.com');
        });

        it('Should keep the approval limit of an approver who already sends the reports a new workflow brings them where it does', () => {
            // Given 1@example.com, the first approver of 5@example.com, sends reports over 500.00 to 2@example.com and the rest to
            // 3@example.com
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '3@example.com', forwardsTo: '3@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '3@example.com', forwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '3@example.com'},
                '4@example.com': {email: '4@example.com', submitsTo: '3@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                '6@example.com': {email: '6@example.com', submitsTo: '3@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(6)],
                approvers: [buildApprover(4), buildApprover(1, {overLimitAmount: 50000}), buildApprover(2, {overLimitAmount: 50000}), buildApprover(3)],
                isDefault: false,
            };

            // When a workflow is created for 6@example.com, where 1@example.com and 2@example.com only approve reports over 500.00
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'create', defaultApprover: '3@example.com'});

            // Then 4@example.com sends the reports over 500.00 to 1@example.com, while 1@example.com keeps sending 5@example.com's
            // reports within 500.00 straight to 3@example.com
            expect(convertedEmployees['4@example.com']).toMatchObject({forwardsTo: '3@example.com', approvalLimit: 50000, overLimitForwardsTo: '1@example.com'});
            expect(convertedEmployees['1@example.com']).toBeUndefined();
            expect(convertedEmployees['2@example.com']).toBeUndefined();
        });

        it('Should keep where an approver sends the reports a workflow never brings them when it changes where they send the rest', () => {
            // Given 2@example.com, the first approver of 6@example.com, forwards every report to 3@example.com
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '3@example.com', forwardsTo: '3@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '3@example.com', forwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '3@example.com'},
                '4@example.com': {email: '4@example.com', submitsTo: '3@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                '6@example.com': {email: '6@example.com', submitsTo: '2@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5)],
                approvers: [buildApprover(1), buildApprover(2, {overLimitAmount: 50000}), buildApprover(4), buildApprover(3)],
                isDefault: false,
            };

            // When 5@example.com's workflow has 2@example.com approve the reports over 500.00 and send them on to 4@example.com
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'update', defaultApprover: '3@example.com'});

            // Then 2@example.com sends only the reports over 500.00 to 4@example.com, since this workflow never brings them the
            // others, so 6@example.com's reports within 500.00 still go straight to 3@example.com
            expect(convertedEmployees['2@example.com']).toMatchObject({forwardsTo: '3@example.com', approvalLimit: 50000, overLimitForwardsTo: '4@example.com'});
            expect(convertedEmployees['1@example.com']).toMatchObject({forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'});
        });

        it('Should rewrite an over-limit approver of the default workflow that no other workflow reaches', () => {
            // Given the default workflow is the only one, and 1@example.com, the default approver, sends reports over 500.00 to
            // 2@example.com and the rest straight to 4@example.com
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '1@example.com', forwardsTo: '4@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '1@example.com'},
                '4@example.com': {email: '4@example.com', submitsTo: '1@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2), buildMember(3), buildMember(4), buildMember(5)],
                approvers: [buildApprover(1), buildApprover(2, {overLimitAmount: 50000}), buildApprover(3), buildApprover(4)],
                isDefault: true,
            };

            // When the default workflow adds 3@example.com after 2@example.com
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'update', defaultApprover: '1@example.com'});

            // Then 2@example.com sends every report to 3@example.com without an approval limit, since only the default workflow's
            // reports over 500.00 reach them
            expect(convertedEmployees['2@example.com']).toMatchObject({forwardsTo: '3@example.com', overLimitForwardsTo: ''});
            expect(convertedEmployees['2@example.com']?.approvalLimit).toBeUndefined();
        });

        it('Should rewrite an over-limit approver that only the members a save moves out of the workflow reached', () => {
            // Given 1@example.com, the first approver of 5@example.com and 6@example.com, sends reports over 500.00 to
            // 2@example.com and the rest straight to 4@example.com, the default approver
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '4@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', submitsTo: '4@example.com', forwardsTo: '4@example.com'},
                '3@example.com': {email: '3@example.com', submitsTo: '4@example.com'},
                '4@example.com': {email: '4@example.com', submitsTo: '4@example.com'},
                '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                '6@example.com': {email: '6@example.com', submitsTo: '1@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5)],
                approvers: [buildApprover(1), buildApprover(2, {overLimitAmount: 50000}), buildApprover(3), buildApprover(4)],
                isDefault: false,
            };

            // When the workflow moves 6@example.com out and adds 3@example.com after 2@example.com
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({
                previousEmployeeList,
                approvalWorkflow,
                type: 'update',
                membersToRemove: [buildMember(6)],
                defaultApprover: '4@example.com',
            });

            // Then 2@example.com sends every report to 3@example.com without an approval limit, since 6@example.com's reports go to
            // the default approver from now on
            expect(convertedEmployees['2@example.com']).toMatchObject({forwardsTo: '3@example.com', overLimitForwardsTo: ''});
            expect(convertedEmployees['2@example.com']?.approvalLimit).toBeUndefined();
        });

        it('Should include pendingFields for approvalLimit and overLimitForwardsTo when they change', () => {
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '',
                    approvalLimit: 50000,
                    overLimitForwardsTo: '3@example.com',
                },
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [],
                approvers: [buildApprover(1), buildApprover(4, {overLimitAmount: 100000})],
                isDefault: false,
            };

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'update'});

            // pendingFields should include the fields that changed (forwardsTo didn't change since it's '' -> '')
            expect(convertedEmployees['1@example.com']?.pendingFields).toEqual({
                approvalLimit: 'update',
                overLimitForwardsTo: 'update',
            });
            expect(convertedEmployees['1@example.com']?.approvalLimit).toBe(100000);
            expect(convertedEmployees['1@example.com']?.overLimitForwardsTo).toBe('4@example.com');
        });

        it('Should not include unchanged fields in pendingFields', () => {
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {
                    email: '1@example.com',
                    forwardsTo: '',
                    approvalLimit: 50000,
                    overLimitForwardsTo: '3@example.com',
                },
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [],
                approvers: [buildApprover(1), buildApprover(4, {overLimitAmount: 50000})],
                isDefault: false,
            };

            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'update'});

            // Only overLimitForwardsTo changed, so only that should be in pendingFields
            expect(convertedEmployees['1@example.com']?.pendingFields).toEqual({
                overLimitForwardsTo: 'update',
            });
        });

        it('Should not send an employee entry for an approver who is not a workspace member', () => {
            // Given a workflow whose approver is no longer on the workspace, as the Members pages pass it when another approver is removed
            const previousEmployeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', submitsTo: '9@example.com'},
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(1)],
                approvers: [buildApprover(9, {isNotWorkspaceMember: true})],
                isDefault: false,
            };

            // When it is converted for an update, and again with that approver being replaced
            const convertedEmployees = convertApprovalWorkflowToPolicyEmployees({previousEmployeeList, approvalWorkflow, type: 'update'});
            const replacedEmployees = convertApprovalWorkflowToPolicyEmployees({
                previousEmployeeList,
                approvalWorkflow: {...approvalWorkflow, approvers: [buildApprover(2)]},
                approversToRemove: approvalWorkflow.approvers,
                type: 'update',
            });

            // Then no entry is created for the non-member, which would otherwise add a fake employee
            expect(convertedEmployees).toEqual({});
            expect(replacedEmployees['9@example.com']).toBeUndefined();
            expect(replacedEmployees['1@example.com']?.submitsTo).toBe('2@example.com');
        });
    });

    describe('updateWorkflowDataOnApproverRemoval', () => {
        it('Should fall back to the owner email when the owner has no personal details', () => {
            // Given a workflow whose only approver is removed, while the owner's personal details aren't loaded
            const approvalWorkflow1 = buildWorkflow([], [3], {isDefault: true});
            const approvalWorkflow2 = buildWorkflow([1], [2]);

            // When the approver is removed
            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: '2@example.com',
                ownerEmail: 'owner@example.com',
            });

            // Then the owner still replaces the removed approver, so the members are reassigned instead of left on a non-member
            expect(result.at(1)?.approvers).toEqual([{...buildApprover(2), email: 'owner@example.com', avatar: '', displayName: 'owner@example.com'}]);
        });

        it('Should remove Workflow 2 if its approvers are removed and it has no approvers, with Workspace (default) having the approver as the Workspace Owner.', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1)],
                isDefault: true,
            };
            const approvalWorkflow2: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[2];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const updateWorkflowDataOnApproverRemovalResult = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(updateWorkflowDataOnApproverRemovalResult).toEqual([approvalWorkflow1, {...approvalWorkflow2, removeApprovalWorkflow: true}]);
        });
        it('Should replace the approvers in Workflow 2 with the Workspace Owner if it has no approvers and the approver in Workspace (default) is different from the Workspace Owner', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(3)],
                isDefault: true,
            };
            const approvalWorkflow2: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[2];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const updateWorkflowDataOnApproverRemovalResult = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(updateWorkflowDataOnApproverRemovalResult).toEqual([approvalWorkflow1, {...approvalWorkflow2, approvers: [buildApprover(1)]}]);
        });
        it('Should remove Workflow 2 if its approver is the Workspace Owner and the default Workspace approver is removed.', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(3)],
                isDefault: true,
            };
            const approvalWorkflow2: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[3];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const updateWorkflowDataOnApproverRemovalResult = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(updateWorkflowDataOnApproverRemovalResult).toEqual([
                {...approvalWorkflow1, approvers: [buildApprover(1)]},
                {...approvalWorkflow2, removeApprovalWorkflow: true},
            ]);
        });
        it('Should replace the latest approver of Workflow 2 with the Workspace Owner if the latest approver of Workflow 2 is removed', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1)],
                isDefault: true,
            };
            const approvalWorkflow2: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2), buildApprover(3), buildApprover(4)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[4];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const updateWorkflowDataOnApproverRemovalResult = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(updateWorkflowDataOnApproverRemovalResult).toEqual([approvalWorkflow1, {...approvalWorkflow2, approvers: [buildApprover(2), buildApprover(3), buildApprover(1)]}]);
        });
        it('Should remove the approvers that have submitsTo set to the removed approver, update the removed approver to the Workspace Owner, and ensure there was a previous approver before this one', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1)],
                isDefault: true,
            };
            const approvalWorkflow2: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2), buildApprover(3), buildApprover(4)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[3];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const updateWorkflowDataOnApproverRemovalResult = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(updateWorkflowDataOnApproverRemovalResult).toEqual([approvalWorkflow1, {...approvalWorkflow2, approvers: [buildApprover(2), buildApprover(1)]}]);
        });
        it('Should remove Workflow 2 if it has no approvers and the default Workspace approver is the approve', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1)],
                isDefault: true,
            };
            const approvalWorkflow2: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2), buildApprover(3), buildApprover(4)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[2];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const updateWorkflowDataOnApproverRemovalResult = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1, approvalWorkflow2],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(updateWorkflowDataOnApproverRemovalResult).toEqual([approvalWorkflow1, {...approvalWorkflow2, removeApprovalWorkflow: true}]);
        });

        // Tests for the isMultipleApprovers block in the default workflow (lines 404-457)
        it('Should keep the remaining chain when the first approver is removed from the default multi-approver workflow', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(3), buildApprover(4), buildApprover(5)],
                isDefault: true,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[3];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(result).toEqual([{...approvalWorkflow1, approvers: [buildApprover(4), buildApprover(5)]}]);
        });

        it('Should truncate the approver chain at the removed approver when the owner already appears before the removed approver in the default workflow', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(1), buildApprover(2), buildApprover(3)],
                isDefault: true,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[3];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(result).toEqual([{...approvalWorkflow1, approvers: [buildApprover(1), buildApprover(2)]}]);
        });

        it('Should append owner as a new approver when removed approver is in the middle and the owner is not already in the prior approvers in the default workflow', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2), buildApprover(3), buildApprover(4)],
                isDefault: true,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[3];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(result).toEqual([
                {
                    ...approvalWorkflow1,
                    approvers: [
                        buildApprover(2),
                        {
                            email: '1@example.com',
                            forwardsTo: undefined,
                            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_7.png',
                            displayName: '1@example.com User',
                            isCircularReference: buildApprover(3).isCircularReference,
                        },
                    ],
                },
            ]);
        });

        it('Should update forwardsTo pointing to removed approver to owner when appending owner in the default multi-approver workflow', () => {
            const approvalWorkflow1: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2, {forwardsTo: '3@example.com'}), buildApprover(3)],
                isDefault: true,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[3];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow1],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(result).toEqual([
                {
                    ...approvalWorkflow1,
                    approvers: [
                        buildApprover(2, {forwardsTo: '1@example.com'}),
                        {
                            email: '1@example.com',
                            forwardsTo: undefined,
                            avatar: 'https://d2k5nsl2zxldvw.cloudfront.net/images/avatars/avatar_7.png',
                            displayName: '1@example.com User',
                            isCircularReference: buildApprover(3).isCircularReference,
                        },
                    ],
                },
            ]);
        });

        it.each([
            ['the default workflow', true],
            ['another workflow', false],
        ])('Should drop a removed optional over-limit approver from %s and keep the other approvers', (_description, isDefault) => {
            // Given a workflow where 3@example.com is an optional over-limit approver for the reports over 1.00
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(5)],
                approvers: [buildApprover(2), buildApprover(3, {overLimitAmount: 100}), buildApprover(4)],
                isDefault,
            };
            const ownerDetails = personalDetails[1];

            // When 3@example.com is removed from the workspace
            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [approvalWorkflow],
                removedApproverEmail: '3@example.com',
                ownerEmail: '1@example.com',
                ownerDetails,
            });

            // Then the reports over the limit go through the other approvers, the way the ones within it already did
            expect(result).toEqual([{...approvalWorkflow, approvers: [buildApprover(2), buildApprover(4)]}]);
        });

        it('Should drop a workflow that has no approvers instead of passing it through', () => {
            // A workflow with no approvers can't be converted back to policy employees, so it must never be emitted
            const emptyDefaultWorkflow: ApprovalWorkflow = {
                members: [],
                approvers: [],
                isDefault: true,
            };
            const approvalWorkflow: ApprovalWorkflow = {
                members: [buildMember(1), buildMember(2)],
                approvers: [buildApprover(2)],
                isDefault: false,
            };

            const ownerDetails = personalDetails[1];
            const removedApprover = personalDetails[2];

            if (!removedApprover || !ownerDetails) {
                return;
            }

            const result = updateWorkflowDataOnApproverRemoval({
                approvalWorkflows: [emptyDefaultWorkflow, approvalWorkflow],
                removedApproverEmail: removedApprover.login ?? '',
                ownerEmail: ownerDetails.login ?? '',
                ownerDetails,
            });

            expect(result).toEqual([{...approvalWorkflow, approvers: [buildApprover(1)]}]);
        });
    });

    describe('hasApprovalWorkflowForks', () => {
        it.each([
            [
                'over-limit approvers who send reports back to the approver after the one who sent them',
                false,
                {
                    '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 25000, overLimitForwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                    '3@example.com': {email: '3@example.com', forwardsTo: '4@example.com'},
                    '4@example.com': {email: '4@example.com'},
                },
            ],
            [
                'an over-limit approver who approves the reports over the limit',
                true,
                {
                    '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com'},
                    '4@example.com': {email: '4@example.com'},
                },
            ],
            [
                'an over-limit approver who sends reports past the approver after the one who sent them',
                true,
                {
                    '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com', approvalLimit: 75000, overLimitForwardsTo: '3@example.com'},
                    '2@example.com': {email: '2@example.com', forwardsTo: '4@example.com'},
                    '3@example.com': {email: '3@example.com', forwardsTo: '4@example.com'},
                    '4@example.com': {email: '4@example.com'},
                },
            ],
            [
                'an approval limit of 1.00 meant for every report',
                false,
                {
                    '1@example.com': {email: '1@example.com', approvalLimit: 100, overLimitForwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', approvalLimit: 100, overLimitForwardsTo: '2@example.com'},
                },
            ],
        ])('Should say whether the employee settings fork some reports away from the workflow with %s', (_description, expectedHasForks, employees: PolicyEmployeeList) => {
            // Given the approvers read from the employee settings of a workflow
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // When they're checked for forks
            const hasForks = hasApprovalWorkflowForks({approvers});

            // Then only the employee settings that send some reports somewhere the approvers shown don't fork the workflow, since
            // saving it as rules would change where those reports go
            expect(hasForks).toBe(expectedHasForks);
        });

        it('Should keep a branch that never comes back to the workflow out of it, on the approver it leaves from', () => {
            // Given 1@example.com sends reports over 1,000.00 to 2@example.com, who sends the ones over 2,000.00 to 3@example.com,
            // and the workflow ends with 4@example.com. 3@example.com sends the reports up to 5,000.00 to 5@example.com and then
            // 6@example.com, and the ones over it to 7@example.com and then 8@example.com.
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 100000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '4@example.com', approvalLimit: 200000, overLimitForwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', forwardsTo: '5@example.com', approvalLimit: 500000, overLimitForwardsTo: '7@example.com'},
                '4@example.com': {email: '4@example.com'},
                '5@example.com': {email: '5@example.com', forwardsTo: '6@example.com'},
                '6@example.com': {email: '6@example.com'},
                '7@example.com': {email: '7@example.com', forwardsTo: '8@example.com'},
                '8@example.com': {email: '8@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // Then 2@example.com and 3@example.com get the reports over their limits on the way to 4@example.com, and where
            // 3@example.com sends those reports instead is their fork, by report total
            expect(approvers).toEqual([
                buildApprover(1, {forwardsTo: '4@example.com'}),
                buildApprover(2, {forwardsTo: '4@example.com', overLimitAmount: 100000}),
                buildApprover(3, {
                    forwardsTo: '5@example.com',
                    overLimitAmount: 200000,
                    forkBranches: [
                        {
                            upTo: 500000,
                            approvers: [
                                {email: '5@example.com', displayName: '5@example.com User'},
                                {email: '6@example.com', displayName: '6@example.com User'},
                            ],
                        },
                        {
                            over: 500000,
                            approvers: [
                                {email: '7@example.com', displayName: '7@example.com User'},
                                {email: '8@example.com', displayName: '8@example.com User'},
                            ],
                        },
                    ],
                }),
                buildApprover(4),
            ]);
        });

        it('Should not fork a workflow whose over-limit approvers send reports on to its final approver', () => {
            // Given 2@example.com sends reports over 250,000.00 to 3@example.com, who sends the ones over 500,000.00 to
            // 4@example.com, and every one of them sends the reports on to 5@example.com, the final approver
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '5@example.com', approvalLimit: 25000000, overLimitForwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', forwardsTo: '5@example.com', approvalLimit: 50000000, overLimitForwardsTo: '4@example.com'},
                '4@example.com': {email: '4@example.com', forwardsTo: '5@example.com'},
                '5@example.com': {email: '5@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // Then they're optional over-limit approvers with no fork, since rules send every report the same way
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: undefined},
                {email: '3@example.com', overLimitAmount: 25000000},
                {email: '4@example.com', overLimitAmount: 50000000},
                {email: '5@example.com', overLimitAmount: undefined},
            ]);
            expect(hasApprovalWorkflowForks({approvers})).toBe(false);
        });

        it.each([
            [
                'skips the approver after them',
                {
                    '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com', approvalLimit: 100000, overLimitForwardsTo: '3@example.com'},
                    '2@example.com': {email: '2@example.com', forwardsTo: '3@example.com'},
                    '3@example.com': {email: '3@example.com'},
                },
                '1@example.com',
                [{over: 100000, approvers: [{email: '3@example.com', displayName: '3@example.com User'}]}],
            ],
            [
                'goes back to an approver who already approved them',
                {
                    '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', forwardsTo: '3@example.com', approvalLimit: 5000, overLimitForwardsTo: '1@example.com'},
                    '3@example.com': {email: '3@example.com'},
                },
                '2@example.com',
                [{over: 5000, approvers: []}],
            ],
        ])('Should fork the workflow at an approver whose reports over their limit %s', (_description, employees: PolicyEmployeeList, forkApproverEmail, expectedForkBranches) => {
            // Given an approver who sends the reports over their limit somewhere the workflow doesn't go after them
            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // Then the workflow shows the approvers of the reports within the limit, and the fork is on that approver, with only
            // the reports over the limit, since the workflow already shows where the others go
            expect(approvers.map(({email}) => email)).toEqual(['1@example.com', '2@example.com', '3@example.com']);
            expect(approvers.find((approver) => approver.email === forkApproverEmail)?.forkBranches).toEqual(expectedForkBranches);
            expect(approvers.filter((approver) => !!approver.forkBranches)).toHaveLength(1);
        });

        it('Should keep an over-limit approver after a fork who sends reports back to the workflow', () => {
            // Given 2@example.com gets the reports over 2,000.00 and sends the ones up to 5,000.00 to 3@example.com, who approves
            // them, and the ones over it to 5@example.com, who sends them on to 4@example.com, the final approver
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 200000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '3@example.com', approvalLimit: 500000, overLimitForwardsTo: '5@example.com'},
                '3@example.com': {email: '3@example.com'},
                '4@example.com': {email: '4@example.com'},
                '5@example.com': {email: '5@example.com', forwardsTo: '4@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // Then 5@example.com stays in the workflow for the reports over 5,000.00, since rules can send those the same way, so
            // 2@example.com's fork only has 3@example.com's branch
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: 200000},
                {email: '5@example.com', overLimitAmount: 500000},
                {email: '4@example.com', overLimitAmount: undefined},
            ]);
            expect(approvers.at(1)?.forkBranches).toEqual([{upTo: 500000, approvers: [{email: '3@example.com', displayName: '3@example.com User'}]}]);
        });

        it('Should leave a route out of a fork when it only leaves the workflow at a later approver', () => {
            // Given 1@example.com sends reports over 1,000.00 straight to 3@example.com, skipping 2@example.com, and 3@example.com
            // sends the ones over 500.00 to 5@example.com, who approves them instead of sending them on to 4@example.com
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '2@example.com', approvalLimit: 100000, overLimitForwardsTo: '3@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '5@example.com'},
                '4@example.com': {email: '4@example.com'},
                '5@example.com': {email: '5@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // Then 1@example.com's fork only has the reports over 1,000.00, since the ones up to it go on to 2@example.com and only
            // leave the workflow at 5@example.com, whose fork has every report that reaches them
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: undefined},
                {email: '3@example.com', overLimitAmount: undefined},
                {email: '5@example.com', overLimitAmount: 50000},
                {email: '4@example.com', overLimitAmount: undefined},
            ]);
            expect(approvers.at(0)?.forkBranches).toEqual([
                {
                    over: 100000,
                    approvers: [
                        {email: '3@example.com', displayName: '3@example.com User'},
                        {email: '5@example.com', displayName: '5@example.com User'},
                    ],
                },
            ]);
            expect(approvers.at(3)?.forkBranches).toEqual([{approvers: []}]);
        });

        it('Should fork a detour that comes back to the workflow when bigger reports skip one of its approvers', () => {
            // Given 3@example.com gets the reports over 2,000.00 and sends the ones up to 5,000.00 to 6@example.com, who sends them
            // on to 5@example.com, the final approver, and the ones over it to 4@example.com, who sends them to 5@example.com too
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '5@example.com', approvalLimit: 100000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', forwardsTo: '5@example.com', approvalLimit: 200000, overLimitForwardsTo: '3@example.com'},
                '3@example.com': {email: '3@example.com', forwardsTo: '6@example.com', approvalLimit: 500000, overLimitForwardsTo: '4@example.com'},
                '4@example.com': {email: '4@example.com', forwardsTo: '5@example.com'},
                '5@example.com': {email: '5@example.com'},
                '6@example.com': {email: '6@example.com', forwardsTo: '5@example.com'},
            };

            // When the approvers are calculated
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail, shouldFindForks: true});

            // Then 6@example.com stays out of the workflow, since rules would send them every report over 2,000.00 and the ones over
            // 5,000.00 skip them, so the reports they get are 3@example.com's fork, while every report over 2,000.00 still gets to
            // 3@example.com and the ones over 5,000.00 to 4@example.com
            expect(approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual([
                {email: '1@example.com', overLimitAmount: undefined},
                {email: '2@example.com', overLimitAmount: 100000},
                {email: '3@example.com', overLimitAmount: 200000},
                {email: '4@example.com', overLimitAmount: 500000},
                {email: '5@example.com', overLimitAmount: undefined},
            ]);
            expect(approvers.filter((approver) => !!approver.forkBranches).map(({email}) => email)).toEqual(['3@example.com']);
            expect(approvers.at(2)?.forkBranches).toEqual([
                {
                    upTo: 500000,
                    approvers: [
                        {email: '6@example.com', displayName: '6@example.com User'},
                        {email: '5@example.com', displayName: '5@example.com User'},
                    ],
                },
            ]);
        });

        it('Should not fork a chain that is not for approval workflow rules', () => {
            // Given 1@example.com sends reports over 1,000.00 to 2@example.com, who approves them instead of sending them on to
            // 3@example.com
            const employees: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', forwardsTo: '3@example.com', approvalLimit: 100000, overLimitForwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com'},
                '3@example.com': {email: '3@example.com'},
            };

            // When the approvers are calculated for a workflow without the rules
            const approvers = calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail});

            // Then none of them has a fork, since saving that workflow writes the employee settings themselves
            expect(hasApprovalWorkflowForks({approvers})).toBe(false);
        });
    });

    describe('getApprovalForkDescription', () => {
        beforeEach(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });

        it('Should describe what the fork approver does in the workflow, then each branch from the lowest totals up', () => {
            // Given an optional over-limit approver who sends the reports up to 5,000.00 to Bob and then Carol, the ones up to
            // 10,000.00 to nobody, and the rest to someone whose name looks like HTML
            const forkApprover = buildApprover(1, {
                displayName: 'Alice',
                overLimitAmount: 200000,
                forkBranches: [
                    {
                        upTo: 500000,
                        approvers: [
                            {email: 'bob@example.com', displayName: 'Bob'},
                            {email: 'carol@example.com', displayName: 'Carol'},
                        ],
                    },
                    {over: 500000, upTo: 1000000, approvers: []},
                    {over: 1000000, approvers: [{email: 'dave@example.com', displayName: '<b>Dave</b>'}]},
                ],
            });

            // When the fork is described
            const lines = getApprovalForkDescription({
                forkApprover,
                currency: CONST.CURRENCY.USD,
                translate: translateLocal,
                formatPhoneNumber: (phoneNumber) => phoneNumber,
                convertToDisplayString,
            });

            // Then each approver of each branch gets a line with the totals it covers, the last one final approving the reports and
            // naming Alice when the reports come straight from her, and names are escaped, since the lines are rendered as HTML
            expect(lines).toEqual([
                '<strong>Alice</strong> approves reports over $2,000.00 in this workflow.',
                '<strong>Bob</strong> approves reports from <strong>Alice</strong> under $5,000.00.',
                '<strong>Carol</strong> final approves the reports under $5,000.00.',
                '<strong>Alice</strong> final approves the reports between $5,000.00 and $10,000.00.',
                '<strong>&lt;b&gt;Dave&lt;/b&gt;</strong> final approves the reports from <strong>Alice</strong> over $10,000.00.',
            ]);
        });

        it('Should describe a step once for the adjacent totals it covers, when the branches only split after it', () => {
            // Given an optional over-limit approver who final approves the reports up to 250,000.00 and sends the rest to James,
            // who sends the ones up to 500,000.00 to Susan and the rest to Simon, who sends them to Susan too
            const james = {email: 'james@example.com', displayName: 'James'};
            const susan = {email: 'susan@example.com', displayName: 'Susan'};
            const forkApprover = buildApprover(1, {
                displayName: 'Jason',
                overLimitAmount: 1000000,
                forkBranches: [
                    {upTo: 25000000, approvers: []},
                    {over: 25000000, upTo: 50000000, approvers: [james, susan]},
                    {over: 50000000, approvers: [james, {email: 'simon@example.com', displayName: 'Simon'}, susan]},
                ],
            });

            // When the fork is described
            const lines = getApprovalForkDescription({
                forkApprover,
                currency: CONST.CURRENCY.USD,
                translate: translateLocal,
                formatPhoneNumber: (phoneNumber) => phoneNumber,
                convertToDisplayString,
            });

            // Then James gets one line for every report over 250,000.00, since they all reach him, and so does Susan's final
            // approval, which comes after the steps leading to it
            expect(lines).toEqual([
                '<strong>Jason</strong> approves reports over $10,000.00 in this workflow.',
                '<strong>Jason</strong> final approves the reports under $250,000.00.',
                '<strong>James</strong> approves reports from <strong>Jason</strong> over $250,000.00.',
                '<strong>Simon</strong> approves reports from <strong>James</strong> over $500,000.00.',
                '<strong>Susan</strong> final approves the reports over $250,000.00.',
            ]);
        });

        it('Should describe a step separately for totals that are not adjacent', () => {
            // Given an approver who sends the reports up to 1,000.00 to Bob and then Dan, who final approves them, and the rest to
            // Carol, who final approves the ones up to 5,000.00 and sends the rest to Dan
            const carol = {email: 'carol@example.com', displayName: 'Carol'};
            const dan = {email: 'dan@example.com', displayName: 'Dan'};
            const forkApprover = buildApprover(1, {
                displayName: 'Alice',
                forkBranches: [
                    {upTo: 100000, approvers: [{email: 'bob@example.com', displayName: 'Bob'}, dan]},
                    {over: 100000, upTo: 500000, approvers: [carol]},
                    {over: 500000, approvers: [carol, dan]},
                ],
            });

            // When the fork is described
            const lines = getApprovalForkDescription({
                forkApprover,
                currency: CONST.CURRENCY.USD,
                translate: translateLocal,
                formatPhoneNumber: (phoneNumber) => phoneNumber,
                convertToDisplayString,
            });

            // Then Dan's final approval gets a line for each range, since the reports Carol final approves come between them
            expect(lines).toEqual([
                '<strong>Alice</strong> approves reports in this workflow.',
                '<strong>Bob</strong> approves reports from <strong>Alice</strong> under $1,000.00.',
                '<strong>Dan</strong> final approves the reports under $1,000.00.',
                '<strong>Carol</strong> final approves the reports from <strong>Alice</strong> between $1,000.00 and $5,000.00.',
                '<strong>Carol</strong> approves reports from <strong>Alice</strong> over $5,000.00.',
                '<strong>Dan</strong> final approves the reports over $5,000.00.',
            ]);
        });

        it('Should not mention totals when every report that reaches the fork approver takes the same branch', () => {
            // Given an approver every report goes through, who sends them all to Bob
            const forkApprover = buildApprover(1, {displayName: 'Alice', forkBranches: [{approvers: [{email: 'bob@example.com', displayName: 'Bob'}]}]});

            // When the fork is described
            const lines = getApprovalForkDescription({
                forkApprover,
                currency: CONST.CURRENCY.USD,
                translate: translateLocal,
                formatPhoneNumber: (phoneNumber) => phoneNumber,
                convertToDisplayString,
            });

            // Then the lines name no totals
            expect(lines).toEqual(['<strong>Alice</strong> approves reports in this workflow.', '<strong>Bob</strong> final approves the reports from <strong>Alice</strong>.']);
        });
    });

    describe('getApproverTitles', () => {
        beforeEach(() => {
            IntlStore.load(CONST.LOCALES.EN);
            return waitForBatchedUpdates();
        });

        const getTitle = (position: number, count: number, approver: Approver | undefined, isLast: boolean) => `Approver ${position + 1} of ${count}${isLast ? ' (last)' : ''}`;

        it.each([
            [
                'an optional over-limit approver after the amount they get the reports over, without counting them',
                [buildApprover(1), buildApprover(3, {overLimitAmount: 50000}), buildApprover(2)],
                ['Approver 1 of 2', 'If report is over $500.00', 'Approver 2 of 2 (last)'],
            ],
            [
                'the last approver without an amount as not the last one when an optional over-limit approver comes after them',
                [buildApprover(1), buildApprover(2, {overLimitAmount: 100000}), buildApprover(3), buildApprover(4, {overLimitAmount: 200000})],
                ['Approver 1 of 2', 'If report is over $1,000.00', 'Approver 2 of 2', 'If report is over $2,000.00'],
            ],
            [
                'consecutive optional over-limit approvers after their amounts',
                [buildApprover(1), buildApprover(2, {overLimitAmount: 10000}), buildApprover(3, {overLimitAmount: 50000})],
                ['Approver 1 of 1', 'If report is over $100.00', 'If report is over $500.00'],
            ],
        ])('Should name %s', (_description, approvers, expectedTitles) => {
            // Given a workflow's approvers, some of whom only get the reports over an amount
            // When they're named
            const titles = getApproverTitles({approvers, getTitle, currency: CONST.CURRENCY.USD, translate: translateLocal, convertToDisplayString});

            // Then those approvers are named after their amounts, and the others by their place among themselves and whether anyone approves after them
            expect(titles).toEqual(expectedTitles);
        });
    });

    describe('getOpenConnectedToPolicyBusinessBankAccounts', () => {
        const matchingBankAccountID = 12345;

        const policyWithACH = createMock<Policy>({
            ...createRandomPolicy(1),
            outputCurrency: 'USD',
            achAccount: {
                bankAccountID: matchingBankAccountID,
            },
        });

        const openBusinessBankAccount = {
            bankCurrency: 'USD',
            bankCountry: 'US',
            accountData: {
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                bankAccountID: matchingBankAccountID,
            },
        };

        it('should return empty array when bankAccountList is undefined', () => {
            const result = getOpenConnectedToPolicyBusinessBankAccounts(undefined, policyWithACH);

            expect(result).toEqual([]);
        });

        it('should return empty array when policy is undefined', () => {
            const bankAccountList: BankAccountList = {
                '1': openBusinessBankAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, undefined);

            expect(result).toEqual([]);
        });

        it('should return matching bank accounts that meet all criteria', () => {
            const bankAccountList: BankAccountList = {
                '1': openBusinessBankAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, policyWithACH);

            expect(result).toEqual([openBusinessBankAccount]);
        });

        it('should filter out accounts with non-matching currency', () => {
            const nonMatchingCurrencyAccount = {
                ...openBusinessBankAccount,
                bankCurrency: 'EUR',
            };
            const bankAccountList: BankAccountList = {
                '1': nonMatchingCurrencyAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, policyWithACH);

            expect(result).toEqual([]);
        });

        it('should filter out accounts that are not in OPEN state', () => {
            const pendingAccount = {
                ...openBusinessBankAccount,
                accountData: {
                    ...openBusinessBankAccount.accountData,
                    state: CONST.BANK_ACCOUNT.STATE.PENDING,
                },
            };
            const bankAccountList: BankAccountList = {
                '1': pendingAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, policyWithACH);

            expect(result).toEqual([]);
        });

        it('should filter out accounts that are not BUSINESS type', () => {
            const personalAccount = {
                ...openBusinessBankAccount,
                accountData: {
                    ...openBusinessBankAccount.accountData,
                    type: CONST.BANK_ACCOUNT.TYPE.PERSONAL,
                },
            };
            const bankAccountList: BankAccountList = {
                '1': personalAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, policyWithACH);

            expect(result).toEqual([]);
        });

        it('should filter out accounts not linked to policy ACH account', () => {
            const unlinkedAccount = {
                ...openBusinessBankAccount,
                accountData: {
                    ...openBusinessBankAccount.accountData,
                    bankAccountID: 99999,
                },
            };
            const bankAccountList: BankAccountList = {
                '1': unlinkedAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, policyWithACH);

            expect(result).toEqual([]);
        });

        it('should return multiple matching accounts', () => {
            const secondMatchingAccount = {
                ...openBusinessBankAccount,
                accountData: {
                    ...openBusinessBankAccount.accountData,
                    bankAccountID: matchingBankAccountID,
                    accountNumber: '9999',
                },
            };
            const bankAccountList: BankAccountList = {
                '1': openBusinessBankAccount,
                '2': secondMatchingAccount,
            };

            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, policyWithACH);

            expect(result).toEqual([openBusinessBankAccount, secondMatchingAccount]);
        });
    });

    describe('mismatched reimbursement currency beta', () => {
        const bankAccountID = 777;
        const eurCorpayAccount = {
            methodID: bankAccountID,
            bankCurrency: 'EUR',
            bankCountry: 'DE',
            accountData: {
                state: CONST.BANK_ACCOUNT.STATE.OPEN,
                type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                bankAccountID,
                additionalData: {globalReimbursementProvider: CONST.GLOBAL_REIMBURSEMENT_PROVIDER.CORPAY},
            },
        };
        const bankAccountList: BankAccountList = {'1': eurCorpayAccount};
        const nokPolicy = createMock<Policy>({...createRandomPolicy(1), outputCurrency: 'NOK', achAccount: {bankAccountID}});

        it('getEligibleExistingBusinessBankAccounts includes an EUR Corpay account for a NOK policy when the beta is on', () => {
            // Given an open EUR Corpay account and a NOK policy
            // When the beta is on
            const result = getEligibleExistingBusinessBankAccounts(bankAccountList, 'NOK', true, undefined, true);

            // Then the account is eligible
            expect(result).toEqual([eurCorpayAccount]);
        });

        it('getOpenConnectedToPolicyBusinessBankAccounts includes the linked EUR Corpay account for a NOK policy when the beta is on', () => {
            // Given a NOK policy linked to an open EUR Corpay account
            // When the beta is on
            const result = getOpenConnectedToPolicyBusinessBankAccounts(bankAccountList, nokPolicy, true);

            // Then the account is returned
            expect(result).toEqual([eurCorpayAccount]);
        });
    });

    describe('rule-based approval workflows', () => {
        const submitTriggers = {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT};
        const approveTriggers = {'1': CONST.RULES.TRIGGERS.REPORT_APPROVE};
        const forwardActions = (approver: string) => ({'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver}});
        const approveActions = {'1': {name: CONST.RULES.ACTIONS.APPROVE_REPORT}};
        const buildFromFilter = (emails: string[]) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: emails});
        const buildToFilter = (email: string) => ({operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: email});
        const and = (left: RuleFilter | RuleFilterComparison, right: RuleFilter | RuleFilterComparison): RuleFilter => ({
            operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
            left,
            right,
        });
        const keyRules = (rules: ApprovalWorkflowRule[]): Record<string, ApprovalWorkflowRule> => Object.fromEntries(rules.map((rule, index) => [`rule${index}`, rule]));
        describe('buildApprovalWorkflowRules', () => {
            it('Should return an empty list when there are no members', () => {
                expect(buildApprovalWorkflowRules(buildWorkflow([], [1]))).toEqual([]);
            });

            it('Should return an empty list when there are no approvers', () => {
                expect(buildApprovalWorkflowRules(buildWorkflow([2], []))).toEqual([]);
            });

            it('Should build a submit rule and a terminal approve rule for a one-approver workflow', () => {
                expect(buildApprovalWorkflowRules(buildWorkflow([2], [1]))).toEqual([
                    {triggers: submitTriggers, filters: buildFromFilter(['2@example.com']), actions: forwardActions('1@example.com')},
                    {triggers: approveTriggers, filters: and(buildFromFilter(['2@example.com']), buildToFilter('1@example.com')), actions: approveActions},
                ]);
            });

            it('Should chain approvers with `to` gates and approve at the end', () => {
                expect(buildApprovalWorkflowRules(buildWorkflow([3], [1, 2]))).toEqual([
                    {triggers: submitTriggers, filters: buildFromFilter(['3@example.com']), actions: forwardActions('1@example.com')},
                    {triggers: approveTriggers, filters: and(buildFromFilter(['3@example.com']), buildToFilter('1@example.com')), actions: forwardActions('2@example.com')},
                    {triggers: approveTriggers, filters: and(buildFromFilter(['3@example.com']), buildToFilter('2@example.com')), actions: approveActions},
                ]);
            });

            it('Should split an approver into within/over limit rules when it has a limit split', () => {
                // Given a single approver whose reports over 500.00 also need 3@example.com
                const workflow: ApprovalWorkflow = {
                    members: [buildMember(2)],
                    approvers: [buildApprover(1), buildApprover(3, {overLimitAmount: 50000})],
                    isDefault: false,
                };
                const withinLimit = {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
                    right: 50000,
                };
                const overLimit = {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
                    right: 50000,
                };
                const from = buildFromFilter(['2@example.com']);

                // When the workflow is turned into rules
                const rules = buildApprovalWorkflowRules(workflow);

                // Then every report reaches the approver. Once they approve it, a report within the limit is finalized,
                // and one over it goes on to the over-limit approver, who finalizes it since there is no later step
                expect(rules).toEqual([
                    {
                        triggers: submitTriggers,
                        filters: from,
                        actions: forwardActions('1@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), withinLimit),
                        actions: approveActions,
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), overLimit),
                        actions: forwardActions('3@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(from, buildToFilter('3@example.com')),
                        actions: approveActions,
                    },
                ]);
            });

            it('Should send an over-limit report on to the next approver once the over-limit approver approves it', () => {
                // Given 1 -> 2, where reports over 100.00 also need 3@example.com right after 1@example.com
                const workflow: ApprovalWorkflow = {
                    members: [buildMember(5)],
                    approvers: [buildApprover(1), buildApprover(3, {overLimitAmount: 10000}), buildApprover(2)],
                    isDefault: false,
                };
                const from = buildFromFilter(['5@example.com']);
                const overLimit = {operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right: 10000};

                // When the workflow is turned into rules
                const rules = buildApprovalWorkflowRules(workflow);

                // Then 3@example.com sends the reports they get over the limit on to 2@example.com, the step after
                // 1@example.com
                expect(rules).toEqual([
                    {triggers: submitTriggers, filters: from, actions: forwardActions('1@example.com')},
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                            left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT,
                            right: 10000,
                        }),
                        actions: forwardActions('2@example.com'),
                    },
                    {triggers: approveTriggers, filters: and(and(from, buildToFilter('1@example.com')), overLimit), actions: forwardActions('3@example.com')},
                    {triggers: approveTriggers, filters: and(from, buildToFilter('3@example.com')), actions: forwardActions('2@example.com')},
                    {triggers: approveTriggers, filters: and(from, buildToFilter('2@example.com')), actions: approveActions},
                ]);
            });

            it('Should only split where a shared over-limit approver sends reports next on the amount', () => {
                // Given 1 -> 2 -> 3, where 1@example.com sends reports over 500.00 and 2@example.com sends reports over
                // 100.00 to 9@example.com
                const workflow: ApprovalWorkflow = {
                    members: [buildMember(5)],
                    approvers: [buildApprover(1), buildApprover(9, {overLimitAmount: 50000}), buildApprover(2), buildApprover(9, {overLimitAmount: 10000}), buildApprover(3)],
                    isDefault: false,
                };
                const from = buildFromFilter(['5@example.com']);
                const amount = (operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, right: number) => ({operator, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right});

                // When the workflow is turned into rules
                const rules = buildApprovalWorkflowRules(workflow);

                // Then 9@example.com has a rule for each approver that sends them reports, told apart by the amount. A report
                // over 500.00 already went to them after 1@example.com, so 2@example.com only sends them the ones up to 500.00
                expect(rules).toEqual([
                    {triggers: submitTriggers, filters: from, actions: forwardActions('1@example.com')},
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 50000)),
                        actions: forwardActions('2@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 50000)),
                        actions: forwardActions('9@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('9@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 50000)),
                        actions: forwardActions('2@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('2@example.com')), {
                            operator: CONST.SEARCH.SYNTAX_OPERATORS.OR,
                            left: amount(CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 10000),
                            right: amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 50000),
                        }),
                        actions: forwardActions('3@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(
                            and(from, buildToFilter('2@example.com')),
                            and(amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 10000), amount(CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 50000)),
                        ),
                        actions: forwardActions('9@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(
                            and(from, buildToFilter('9@example.com')),
                            and(amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 10000), amount(CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 50000)),
                        ),
                        actions: forwardActions('3@example.com'),
                    },
                    {triggers: approveTriggers, filters: and(from, buildToFilter('3@example.com')), actions: approveActions},
                ]);
            });

            describe('routing a report through the rules', () => {
                const policy: Policy = {...createRandomPolicy(1), id: 'routingPolicyID'};

                /**
                 * The approvers a report from `submitterEmail` goes through, taking the first matching rule at every step
                 * the way the backend does. The backend cuts a looping chain short, so a repeated approver throws instead
                 * of passing as a shorter chain.
                 */
                const routeReport = (workflow: ApprovalWorkflow, submitterEmail: string, reportTotal: number): string[] => {
                    const rulesCollection: OnyxCollection<Rule> = Object.fromEntries(
                        buildApprovalWorkflowRules(workflow).map((rule, index) => [`${ONYXKEYS.COLLECTION.RULE}${index}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: policy.id}]),
                    );
                    const approverEmails: string[] = [];
                    let nextApproverEmail = getForwardsToFromRules(policy, {submitterEmail, reportTotal}, rulesCollection)?.forwardsTo;
                    while (nextApproverEmail) {
                        if (approverEmails.includes(nextApproverEmail)) {
                            throw new Error(`Approval loop at ${nextApproverEmail}`);
                        }
                        approverEmails.push(nextApproverEmail);
                        nextApproverEmail = getForwardsToFromRules(policy, {submitterEmail, currentApproverEmail: nextApproverEmail, reportTotal}, rulesCollection)?.forwardsTo;
                    }
                    return approverEmails;
                };

                // 1 -> 2 -> 3, where reports over 500.00 also need 4@example.com right after 2@example.com
                const limitedSecondApproverWorkflow: ApprovalWorkflow = {
                    members: [buildMember(5)],
                    approvers: [buildApprover(1), buildApprover(2), buildApprover(4, {overLimitAmount: 50000}), buildApprover(3)],
                    isDefault: false,
                };
                const limitedOnlyApproverWorkflow: ApprovalWorkflow = {
                    members: [buildMember(5)],
                    approvers: [buildApprover(1), buildApprover(4, {overLimitAmount: 50000})],
                    isDefault: false,
                };

                it.each([
                    ['under the limit', limitedSecondApproverWorkflow, -49999, ['1@example.com', '2@example.com', '3@example.com']],
                    ['exactly at the limit', limitedSecondApproverWorkflow, -50000, ['1@example.com', '2@example.com', '3@example.com']],
                    ['over the limit', limitedSecondApproverWorkflow, -50001, ['1@example.com', '2@example.com', '4@example.com', '3@example.com']],
                    ['at the limit of an only approver', limitedOnlyApproverWorkflow, -50000, ['1@example.com']],
                    ['over the limit of an only approver', limitedOnlyApproverWorkflow, -50001, ['1@example.com', '4@example.com']],
                ])('Should keep the limited approver and only add the over-limit approver after them for a report %s', (_description, workflow, reportTotal, expectedApproverEmails) => {
                    // Given a workflow where an approver has an approval limit
                    // When a report goes through its rules
                    const approverEmails = routeReport(workflow, '5@example.com', reportTotal);

                    // Then the limited approver always approves it, and a report strictly over their limit also goes to the
                    // over-limit approver right after them, before carrying on to the next approver
                    expect(approverEmails).toEqual(expectedApproverEmails);
                });

                const buildSharedOverLimitApproverWorkflow = (firstLimit: number, secondLimit: number): ApprovalWorkflow => ({
                    members: [buildMember(5)],
                    approvers: [buildApprover(1), buildApprover(9, {overLimitAmount: firstLimit}), buildApprover(2), buildApprover(9, {overLimitAmount: secondLimit}), buildApprover(3)],
                    isDefault: false,
                });

                it.each([
                    ['under both limits', 10000, 50000, -5000, ['1@example.com', '2@example.com', '3@example.com']],
                    ['over the lower first limit only', 10000, 50000, -20000, ['1@example.com', '9@example.com', '2@example.com', '3@example.com']],
                    ['over both limits', 10000, 50000, -60000, ['1@example.com', '9@example.com', '2@example.com', '3@example.com']],
                    ['over the lower second limit only', 50000, 10000, -20000, ['1@example.com', '2@example.com', '9@example.com', '3@example.com']],
                    ['over both limits when the second one is lower', 50000, 10000, -60000, ['1@example.com', '9@example.com', '2@example.com', '3@example.com']],
                ])('Should add an over-limit approver shared by two approvers only once for a report %s', (_description, firstLimit, secondLimit, reportTotal, expectedApproverEmails) => {
                    // Given 1 -> 2 -> 3, where 1@example.com and 2@example.com both send reports over their limits to 9@example.com
                    // When a report goes through its rules
                    const approverEmails = routeReport(buildSharedOverLimitApproverWorkflow(firstLimit, secondLimit), '5@example.com', reportTotal);

                    // Then 9@example.com approves it once, right after the first approver whose limit it is over, and it then
                    // carries on down the workflow
                    expect(approverEmails).toEqual(expectedApproverEmails);
                });

                // A workflow from before approval workflow rules: 1@example.com sends reports over 250.00 to 2@example.com, who
                // sends the ones over 500.00 to 3@example.com, and both send the rest on to 4@example.com
                const nestedOverLimitEmployees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 25000, overLimitForwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                    '3@example.com': {email: '3@example.com', forwardsTo: '4@example.com'},
                    '4@example.com': {email: '4@example.com'},
                };

                it.each([
                    ['up to the first limit', -25000, ['1@example.com', '4@example.com']],
                    ['over the first limit only', -50000, ['1@example.com', '2@example.com', '4@example.com']],
                    ['over both limits', -50001, ['1@example.com', '2@example.com', '3@example.com', '4@example.com']],
                ])('Should route a report %s through the over-limit approvers of an over-limit approver', (_description, reportTotal, expectedApproverEmails) => {
                    // Given the workflow built from the employees
                    const workflow: ApprovalWorkflow = {
                        members: [buildMember(5)],
                        approvers: calculateApprovers({employees: nestedOverLimitEmployees, firstEmail: '1@example.com', personalDetailsByEmail}),
                        isDefault: false,
                    };

                    // When a report goes through its rules
                    const approverEmails = routeReport(workflow, '5@example.com', reportTotal);

                    // Then it goes through the same approvers as it did with the employee settings
                    expect(approverEmails).toEqual(expectedApproverEmails);
                });

                it.each([
                    ['up to the limit', -50000, ['1@example.com', '4@example.com']],
                    ['over the limit', -50001, ['1@example.com', '2@example.com', '4@example.com']],
                ])('Should route a report %s back to the final approver when the over-limit approver approved it before', (_description, reportTotal, expectedApproverEmails) => {
                    // Given 1@example.com and then 4@example.com, where 1@example.com sends reports over 500.00 to 2@example.com, who forwards approved reports
                    // to nobody
                    const employees: PolicyEmployeeList = {
                        '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '2@example.com'},
                        '2@example.com': {email: '2@example.com'},
                        '4@example.com': {email: '4@example.com'},
                    };
                    const workflow: ApprovalWorkflow = {
                        members: [buildMember(5)],
                        approvers: calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail}),
                        isDefault: false,
                    };

                    // When a report goes through its rules
                    const approverEmails = routeReport(workflow, '5@example.com', reportTotal);

                    // Then 2@example.com gets a report over the limit, and 4@example.com stays the final approver of every report
                    expect(approverEmails).toEqual(expectedApproverEmails);
                });
            });

            it('Should split an over-limit approver on their own limit', () => {
                // Given 1@example.com and then 4@example.com, where 1@example.com sends reports over 250.00 to 2@example.com, who sends the ones over 500.00 to
                // 3@example.com
                const workflow: ApprovalWorkflow = {
                    members: [buildMember(5)],
                    approvers: [buildApprover(1), buildApprover(2, {overLimitAmount: 25000}), buildApprover(3, {overLimitAmount: 50000}), buildApprover(4)],
                    isDefault: false,
                };
                const from = buildFromFilter(['5@example.com']);
                const amount = (operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, right: number) => ({operator, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, right});

                // When the workflow is turned into rules
                const rules = buildApprovalWorkflowRules(workflow);

                // Then each approver with a limit has a single split on it, so reading the rules back finds the same limits
                expect(rules).toEqual([
                    {triggers: submitTriggers, filters: from, actions: forwardActions('1@example.com')},
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 25000)),
                        actions: forwardActions('4@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('1@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 25000)),
                        actions: forwardActions('2@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('2@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, 50000)),
                        actions: forwardActions('4@example.com'),
                    },
                    {
                        triggers: approveTriggers,
                        filters: and(and(from, buildToFilter('2@example.com')), amount(CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, 50000)),
                        actions: forwardActions('3@example.com'),
                    },
                    {triggers: approveTriggers, filters: and(from, buildToFilter('3@example.com')), actions: forwardActions('4@example.com')},
                    {triggers: approveTriggers, filters: and(from, buildToFilter('4@example.com')), actions: approveActions},
                ]);
            });
        });

        describe('when the rules declare more than one default workflow', () => {
            // Approver 1 is the default approver. Approver 2's workflow also carries the default marker, as rules saved
            // before the backend refused a second default can.
            const defaultApproverRules = buildApprovalWorkflowRules(buildWorkflow([10, 11], [1], {isDefault: true}));
            const otherApproverRules = buildApprovalWorkflowRules(buildWorkflow([20, 21], [2], {isDefault: true}));
            const existingRules = {
                ...keyRules(defaultApproverRules),
                ...Object.fromEntries(otherApproverRules.map((rule, index) => [`otherApproverRule${index}`, rule])),
            };

            it('Should pick the default workflow that starts at the default approver', () => {
                // Given the two default-marked workflows above, with approver 1 as the default approver
                // When the default workflow's rules are read
                const defaultWorkflowRules = getDefaultWorkflowRules(existingRules, '1@example.com');

                // Then only approver 1's workflow comes back, the one the Workflows page shows as the default
                expect(Object.keys(defaultWorkflowRules)).toEqual(['rule0', 'rule1']);
            });

            it('Should pick the first default workflow when none starts at the default approver', () => {
                // Given the two default-marked workflows above, and a default approver neither starts at
                // When the default workflow's rules are read
                const defaultWorkflowRules = getDefaultWorkflowRules(existingRules, '3@example.com');

                // Then the first one comes back, so there is still a single default workflow
                expect(Object.keys(defaultWorkflowRules)).toEqual(['rule0', 'rule1']);
            });

            it('Should pick only one default workflow when two start at the default approver', () => {
                // Given two default-marked workflows that both start at the default approver but end with different
                // approvers, the way rules saved before the backend refused a second default can
                const firstWorkflowRules = buildApprovalWorkflowRules(buildWorkflow([10], [1, 3], {isDefault: true}));
                const secondWorkflowRules = buildApprovalWorkflowRules(buildWorkflow([20], [1, 4], {isDefault: true}));
                const rules = {
                    ...Object.fromEntries(firstWorkflowRules.map((rule, index) => [`first${index}`, rule])),
                    ...Object.fromEntries(secondWorkflowRules.map((rule, index) => [`second${index}`, rule])),
                };

                // When the default workflow's rules are read
                const defaultWorkflowRules = getDefaultWorkflowRules(rules, '1@example.com');

                // Then only the first workflow's rules come back, so members join a single chain
                expect(Object.keys(defaultWorkflowRules).sort()).toEqual(
                    Object.keys(rules)
                        .filter((ruleID) => ruleID.startsWith('first'))
                        .sort(),
                );
            });

            it('Should keep the steps the default workflow shares with another default-marked workflow', () => {
                // Given two default-marked workflows, approvers 1, 3 and 4 for member 10 and approvers 2, 3 and 4 for member 20, whose shared
                // steps at approvers 3 and 4 are saved as one rule each, listing both members
                const sharedApprovers = ['3@example.com', '4@example.com'];
                const isSharedStep = (rule: ApprovalWorkflowRule) => sharedApprovers.some((approver) => JSON.stringify(rule.filters).includes(`"${approver}"`));
                const firstWorkflowRules = buildApprovalWorkflowRules(buildWorkflow([10], [1, 3, 4], {isDefault: true})).filter((rule) => !isSharedStep(rule));
                const secondWorkflowRules = buildApprovalWorkflowRules(buildWorkflow([20], [2, 3, 4], {isDefault: true})).filter((rule) => !isSharedStep(rule));
                const sharedStepRules = buildApprovalWorkflowRules(buildWorkflow([10, 20], [1, 3, 4], {isDefault: true})).filter(isSharedStep);
                const rules = {
                    ...Object.fromEntries(firstWorkflowRules.map((rule, index) => [`first${index}`, rule])),
                    ...Object.fromEntries(secondWorkflowRules.map((rule, index) => [`second${index}`, rule])),
                    ...Object.fromEntries(sharedStepRules.map((rule, index) => [`shared${index}`, rule])),
                };

                // When the default workflow's rules are read, with approver 1 as the default approver
                const defaultWorkflowRules = getDefaultWorkflowRules(rules, '1@example.com');

                // Then approver 1's workflow comes back with its shared steps, so members returned to it still reach approver 4
                expect(Object.keys(defaultWorkflowRules).sort()).toEqual(['first0', 'first1', 'shared0', 'shared1']);
            });

            it('Should follow a single chain when two default-marked chains share their submit rule', () => {
                // Given two default-marked chains that both start at approver 1, approvers 1 and 3 for members 10 and 11 and approvers 1 and 4 for
                // member 20, whose submit rules were saved as one rule listing all three members
                const [sharedSubmitRule] = buildApprovalWorkflowRules(buildWorkflow([10, 11, 20], [1, 3], {isDefault: true}));
                const largerChainRules = buildApprovalWorkflowRules(buildWorkflow([10, 11], [1, 3], {isDefault: true})).slice(1);
                const smallerChainRules = buildApprovalWorkflowRules(buildWorkflow([20], [1, 4], {isDefault: true})).slice(1);
                const rules = {
                    sharedSubmit: sharedSubmitRule,
                    ...Object.fromEntries(smallerChainRules.map((rule, index) => [`smaller${index}`, rule])),
                    ...Object.fromEntries(largerChainRules.map((rule, index) => [`larger${index}`, rule])),
                };

                // When the default workflow's rules are read, with approver 1 as the default approver
                const defaultWorkflowRules = getDefaultWorkflowRules(rules, '1@example.com');

                // Then the shared submit rule comes back with the chain routing most of its members, so a workflow routed like
                // it still counts as the default one, and members returned to it go through every approver of that chain
                expect(Object.keys(defaultWorkflowRules).sort()).toEqual(['larger0', 'larger1', 'sharedSubmit']);
            });

            it('Should not treat a workflow routed like the other default-marked workflow as the default one', () => {
                // Given the two default-marked workflows above, with approver 1 as the default approver
                // When an ordinary workflow approved by approver 2 is saved
                const rules = buildApprovalWorkflowRulesForSave(buildWorkflow([30], [2]), {existingRules, employees: {}, defaultApprover: '1@example.com'});

                // Then it is saved as its own workflow rather than folded into approver 2's default-marked rules
                expect(rules).toEqual(buildApprovalWorkflowRules(buildWorkflow([30], [2])));
                expect(rules.some((rule) => !!rule.isDefaultApprovalWorkflow)).toBe(false);
            });

            it('Should still treat a workflow routed like the default approver workflow as the default one', () => {
                // Given the two default-marked workflows above, with approver 1 as the default approver
                // When a workflow approved by approver 1 is saved
                const rules = buildApprovalWorkflowRulesForSave(buildWorkflow([30], [1]), {existingRules, employees: {}, defaultApprover: '1@example.com'});

                // Then it is the default workflow, so its members fold into the default rules
                expect(rules).toEqual(buildApprovalWorkflowRules(buildWorkflow([30], [1], {isDefault: true})));
            });
        });

        describe('getApprovalWorkflowRulesOfflineFeedback', () => {
            /** The rules of a workflow as stored in Onyx, with the offline state given for each of them */
            const storeRules = (rules: ApprovalWorkflowRule[], offlineState: Pick<Rule, 'pendingAction' | 'errors'>, keyPrefix: string): OnyxCollection<Rule> =>
                Object.fromEntries(
                    rules.map((rule, index) => [`${ONYXKEYS.COLLECTION.RULE}${keyPrefix}${index}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: '1', ...offlineState}]),
                );

            it('Should show a workflow as updated while one of its members rules is pending deletion', () => {
                // Given the rules of 10@example.com's workflow are being deleted, and those of another workflow are being added
                const rules = {
                    ...storeRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])), {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}, 'a'),
                    ...storeRules(buildApprovalWorkflowRules(buildWorkflow([20], [2])), {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}, 'b'),
                };

                // When the offline state of 10@example.com's workflow is read
                const feedback = getApprovalWorkflowRulesOfflineFeedback([buildMember(10)], rules);

                // Then it's pending an update rather than a deletion, since its members stay, and the other workflow's rules don't count
                expect(feedback).toEqual({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE, errors: undefined});
            });

            it('Should show the error of a failed save on the workflow its rules route', () => {
                // Given a save of 10@example.com's rules failed and they were restored with an error
                const error = {'1': 'An unexpected error occurred'};
                const rules = storeRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])), {pendingAction: undefined, errors: error}, 'a');

                // When the offline state of the workflow is read
                const feedback = getApprovalWorkflowRulesOfflineFeedback([buildMember(10)], rules);

                // Then the workflow shows the error, and no pending state, since the rules it has are the server's
                expect(feedback).toEqual({pendingAction: undefined, errors: error});
            });

            it('Should keep distinct rule errors and prefer the later rule for a shared error key', () => {
                // Given two failed rules for the same member have one shared error key and one distinct key each
                const rules = {
                    ...storeRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])), {errors: {'1': 'First shared error', '2': 'First distinct error'}}, 'a'),
                    ...storeRules(buildApprovalWorkflowRules(buildWorkflow([10], [2])), {errors: {'1': 'Later shared error', '3': 'Later distinct error'}}, 'b'),
                };

                // When the offline state of 10@example.com's workflow is read
                const feedback = getApprovalWorkflowRulesOfflineFeedback([buildMember(10)], rules);

                // Then the later message replaces the earlier message for the shared key, and both distinct messages remain
                expect(feedback.errors).toStrictEqual({'1': 'Later shared error', '2': 'First distinct error', '3': 'Later distinct error'});
            });
        });

        describe('applyApprovalWorkflowRulesDiff', () => {
            const [ruleA] = buildApprovalWorkflowRules(buildWorkflow([2], [1]));
            const [ruleB] = buildApprovalWorkflowRules(buildWorkflow([3], [4]));

            it('Should upsert non-null entries and delete null entries', () => {
                expect(applyApprovalWorkflowRulesDiff({a: ruleA}, {a: null, b: ruleB})).toEqual({b: ruleB});
            });

            it('Should not mutate the input map', () => {
                const existingRules = {a: ruleA};
                applyApprovalWorkflowRulesDiff(existingRules, {a: null});
                expect(existingRules).toEqual({a: ruleA});
            });
        });

        describe('buildApprovalWorkflowRulesForSave', () => {
            it('Should save the default workflow as rules when its employee settings fork some reports away from it', () => {
                // Given 1@example.com, the default approver, sends reports over 1,000.00 to 2@example.com, who approves them instead of
                // sending them on to 3@example.com, and 4@example.com submits to 1@example.com
                const employees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', forwardsTo: '3@example.com', approvalLimit: 100000, overLimitForwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com'},
                    '3@example.com': {email: '3@example.com'},
                    '4@example.com': {email: '4@example.com', submitsTo: '1@example.com'},
                };
                const approvalWorkflow: ApprovalWorkflow = {
                    members: [{email: '4@example.com', displayName: '4@example.com'}],
                    approvers: calculateApprovers({employees, firstEmail: '1@example.com', personalDetailsByEmail: {}, shouldFindForks: true}),
                    isDefault: true,
                };

                // When the workflow is saved as it's shown, which is how its forks are removed
                const rules = buildApprovalWorkflowRulesForSave(approvalWorkflow, {existingRules: {}, employees, defaultApprover: '1@example.com'});

                // Then its rules are written, since leaving its members on the employee settings would keep the fork
                expect(rules).not.toHaveLength(0);
                expect(rules).toEqual(buildApprovalWorkflowRules(approvalWorkflow));
            });
        });

        describe('reconcileApprovalWorkflowRulesForCreate', () => {
            it('Should create fresh rules when nothing matches', () => {
                const newRules = buildApprovalWorkflowRules(buildWorkflow([10], [1]));
                const diff = reconcileApprovalWorkflowRulesForCreate(newRules, ['10@example.com'], {existingRules: {}});

                expect(Object.values(diff)).toEqual(newRules);
            });

            it('Should merge members into structurally identical existing rules', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([20], [1])));
                const newRules = buildApprovalWorkflowRules(buildWorkflow([10], [1]));
                const diff = reconcileApprovalWorkflowRulesForCreate(newRules, ['10@example.com'], {existingRules});

                // Both rules structurally match, so members are folded into the existing rules (no new IDs).
                expect(Object.keys(diff)).toEqual(Object.keys(existingRules));
                expect(Object.values(diff)).toEqual(buildApprovalWorkflowRules(buildWorkflow([20, 10], [1])));
            });

            it('Should merge into a server-hydrated rule (reordered keys)', () => {
                // A rule hydrated from the server lists its object keys in a different order than a freshly-built
                // one. The structural match must ignore key order so the new submitter folds into the existing rule
                // instead of minting a fresh pair.
                const existingRules: Record<string, ApprovalWorkflowRule> = {
                    r1: {
                        actions: forwardActions('1@example.com'),
                        filters: buildFromFilter(['20@example.com']),
                        triggers: submitTriggers,
                    },
                    r2: {
                        actions: approveActions,
                        filters: and(buildFromFilter(['20@example.com']), buildToFilter('1@example.com')),
                        triggers: approveTriggers,
                    },
                };
                const newRules = buildApprovalWorkflowRules(buildWorkflow([10], [1]));
                const diff = reconcileApprovalWorkflowRulesForCreate(newRules, ['10@example.com'], {existingRules});

                // Folds into the two existing rules (r1/r2) instead of creating fresh IDs, and appends the submitter.
                expect(Object.keys(diff).sort()).toEqual(['r1', 'r2']);
                expect(diff.r1 ? extractSubmitterEmails(diff.r1) : []).toEqual(['20@example.com', '10@example.com']);
            });
        });

        describe('reconcileApprovalWorkflowRulesForEdit', () => {
            it('Should drop the old rules and create the new chain when the approver changes', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])));
                const newRules = buildApprovalWorkflowRules(buildWorkflow([10], [2]));
                const diff = reconcileApprovalWorkflowRulesForEdit(newRules, ['10@example.com'], {existingRules});

                for (const ruleID of Object.keys(existingRules)) {
                    expect(diff[ruleID]).toBeNull();
                }
                const createdRules = Object.entries(diff)
                    .filter(([ruleID]) => !(ruleID in existingRules))
                    .map(([, rule]) => rule);
                expect(createdRules).toEqual(newRules);
            });

            it('Should leave a structurally identical rule untouched', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])));
                const newRules = buildApprovalWorkflowRules(buildWorkflow([10], [1]));
                const diff = reconcileApprovalWorkflowRulesForEdit(newRules, ['10@example.com'], {existingRules});

                expect(diff).toEqual({});
            });

            it('Should add the missing members to a structurally identical rule that lists only some of them', () => {
                // Given the rules of a workflow approved by 1 that list only member 20, such as a step of another chain that lists
                // submitters carried along with the default workflow
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([20], [1])));

                // When members 10 and 20 are saved with that same chain
                const newRules = buildApprovalWorkflowRules(buildWorkflow([10, 20], [1]));
                const diff = reconcileApprovalWorkflowRulesForEdit(newRules, ['10@example.com', '20@example.com'], {existingRules});

                // Then the existing rules stand in for the new ones and list both members, rather than leaving member 10 without them
                expect(diff).toEqual(keyRules(buildApprovalWorkflowRules(buildWorkflow([20, 10], [1]))));
            });
        });

        describe('reconcileApprovalWorkflowRulesForRemove', () => {
            it('Should remove rules that only contain the workflow members', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])));
                const diff = reconcileApprovalWorkflowRulesForRemove(['10@example.com'], {existingRules});

                expect(diff).toEqual(Object.fromEntries(Object.keys(existingRules).map((ruleID) => [ruleID, null])));
            });

            it('Should strip only the workflow members from shared rules', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10, 20], [1])));
                const diff = reconcileApprovalWorkflowRulesForRemove(['10@example.com'], {existingRules});

                expect(diff).toEqual(keyRules(buildApprovalWorkflowRules(buildWorkflow([20], [1]))));
            });

            it('Should ignore rules that do not contain the members', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([30], [1])));

                expect(reconcileApprovalWorkflowRulesForRemove(['10@example.com'], {existingRules})).toEqual({});
            });
        });

        describe('reconcileApprovalWorkflowRulesForMembersChange', () => {
            it('Should add new members and drop removed ones from matching rules', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10, 20], [1])));
                const diff = reconcileApprovalWorkflowRulesForMembersChange(['10@example.com', '20@example.com'], ['20@example.com', '30@example.com'], {existingRules});

                expect(diff).toEqual(keyRules(buildApprovalWorkflowRules(buildWorkflow([20, 30], [1]))));
            });

            it('Should skip rules with no net change to the submitter list', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])));

                expect(reconcileApprovalWorkflowRulesForMembersChange(['10@example.com'], ['10@example.com'], {existingRules})).toEqual({});
            });

            it('Should remove rules when all of their members are dropped', () => {
                const existingRules = keyRules(buildApprovalWorkflowRules(buildWorkflow([10], [1])));
                const diff = reconcileApprovalWorkflowRulesForMembersChange(['10@example.com'], [], {existingRules});

                expect(diff).toEqual(Object.fromEntries(Object.keys(existingRules).map((ruleID) => [ruleID, null])));
            });
        });

        describe('getRulesSubmitterToFirstApprover', () => {
            it('Should map each submitter to the first approver in their chain', () => {
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1, 2])));

                expect(getRulesSubmitterToFirstApprover(rules)).toEqual({'5@example.com': '1@example.com'});
            });
        });

        describe('getRulesSubmitterToFirstApprover, excluding the default workflow', () => {
            it('Should drop submitters routed to the default approver', () => {
                // The default workflow is rule-backed once it has been edited, and its members must not read as
                // "already in a workflow" when they are picked for a brand new one.
                const rules = keyRules([...buildApprovalWorkflowRules(buildWorkflow([5], [1])), ...buildApprovalWorkflowRules(buildWorkflow([6], [2]))]);

                expect(getRulesSubmitterToFirstApprover(rules, {}, '1@example.com')).toEqual({'6@example.com': '2@example.com'});
            });

            it('Should drop submitters whose multi-approver chain starts at the default approver', () => {
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1, 2])));

                expect(getRulesSubmitterToFirstApprover(rules, {}, '1@example.com')).toEqual({});
            });

            it('Should keep every submitter when none route to the default approver', () => {
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1])));

                expect(getRulesSubmitterToFirstApprover(rules, {}, 'owner@example.com')).toEqual({'5@example.com': '1@example.com'});
            });

            it('Should prefer what the rules declare over the first approver when they declare a default', () => {
                // 5 is in the rule-backed default workflow. 6 is in a custom workflow starting at the same approver.
                // Matching on the first approver alone would wrongly drop 6 along with 5.
                const rules = keyRules([...buildApprovalWorkflowRules(buildWorkflow([5], [1], {isDefault: true})), ...buildApprovalWorkflowRules(buildWorkflow([6], [1, 2]))]);

                expect(getRulesSubmitterToFirstApprover(rules, {}, '1@example.com')).toEqual({'6@example.com': '1@example.com'});
            });

            it('Should still list the members of a second default-marked workflow', () => {
                // Given two default-marked workflows, member 5's starting at the default approver and member 6's at approver 2,
                // as rules saved before the backend refused a second default can declare
                const rules = keyRules([
                    ...buildApprovalWorkflowRules(buildWorkflow([5], [1], {isDefault: true})),
                    ...buildApprovalWorkflowRules(buildWorkflow([6], [2], {isDefault: true})),
                ]);

                // When the members already in a workflow are listed, with approver 1 as the default approver
                const submitterToFirstApprover = getRulesSubmitterToFirstApprover(rules, {}, '1@example.com');

                // Then member 6 is listed, since only member 5's workflow is the default one, so moving 6 still warns the admin
                expect(submitterToFirstApprover).toEqual({'6@example.com': '2@example.com'});
            });
        });

        describe('getRulesSubmitterToWorkflowKey', () => {
            // Submitters 2 and 3 share the full chain 1 -> 8, while 4 shares only the first approver (1) but
            // then diverges to 9. The workflow key must group 2 and 3 together and set 4 apart, so callers can
            // tell a real cross-workflow move from a same-first-approver re-add.
            const rules: Record<string, ApprovalWorkflowRule> = {
                sub2: {triggers: submitTriggers, filters: buildFromFilter(['2@example.com']), actions: forwardActions('1@example.com')},
                app2at1: {triggers: approveTriggers, filters: and(buildFromFilter(['2@example.com']), buildToFilter('1@example.com')), actions: forwardActions('8@example.com')},
                app2at8: {triggers: approveTriggers, filters: and(buildFromFilter(['2@example.com']), buildToFilter('8@example.com')), actions: approveActions},
                sub3: {triggers: submitTriggers, filters: buildFromFilter(['3@example.com']), actions: forwardActions('1@example.com')},
                app3at1: {triggers: approveTriggers, filters: and(buildFromFilter(['3@example.com']), buildToFilter('1@example.com')), actions: forwardActions('8@example.com')},
                app3at8: {triggers: approveTriggers, filters: and(buildFromFilter(['3@example.com']), buildToFilter('8@example.com')), actions: approveActions},
                sub4: {triggers: submitTriggers, filters: buildFromFilter(['4@example.com']), actions: forwardActions('1@example.com')},
                app4at1: {triggers: approveTriggers, filters: and(buildFromFilter(['4@example.com']), buildToFilter('1@example.com')), actions: forwardActions('9@example.com')},
                app4at9: {triggers: approveTriggers, filters: and(buildFromFilter(['4@example.com']), buildToFilter('9@example.com')), actions: approveActions},
            };

            it('Should give submitters with identical chains the same key', () => {
                const keys = getRulesSubmitterToWorkflowKey(rules);

                expect(keys['2@example.com']).toBe(keys['3@example.com']);
            });

            it('Should give submitters that share a first approver but diverge later different keys', () => {
                const keys = getRulesSubmitterToWorkflowKey(rules);

                // All three route to approver 1 first, so first-approver alone cannot distinguish them.
                expect(getRulesSubmitterToFirstApprover(rules)).toEqual({
                    '2@example.com': '1@example.com',
                    '3@example.com': '1@example.com',
                    '4@example.com': '1@example.com',
                });
                expect(keys['4@example.com']).not.toBe(keys['2@example.com']);
            });
        });

        // Submitters 5 and 7 share a workflow, 6 has their own, and all three go through approver 1. 1 also submits to 2
        // in a workflow of their own, and those rules must not leak into anyone else's chain.
        const sharedApproverRules = keyRules([
            ...buildApprovalWorkflowRules(buildWorkflow([5, 7], [1, 3])),
            ...buildApprovalWorkflowRules(buildWorkflow([6], [1])),
            ...buildApprovalWorkflowRules(buildWorkflow([1], [2])),
        ]);

        describe('groupApprovalWorkflowRulesBySubmitter', () => {
            it('Should put a rule listing several submitters in each of their groups', () => {
                // Given rules where one workflow lists both 5 and 7
                // When the rules are grouped by submitter
                const rulesBySubmitter = groupApprovalWorkflowRulesBySubmitter(sharedApproverRules);

                // Then 5 and 7 get the same rule IDs but neither chain needs to scan the other member
                expect([...rulesBySubmitter.keys()].sort()).toEqual(['1@example.com', '5@example.com', '6@example.com', '7@example.com']);
                const firstGroup = rulesBySubmitter.get('5@example.com') ?? {};
                const secondGroup = rulesBySubmitter.get('7@example.com') ?? {};
                expect(Object.keys(firstGroup)).toEqual(Object.keys(secondGroup));
                expect(Object.keys(firstGroup).length).toBeGreaterThan(0);
                for (const ruleID of Object.keys(firstGroup)) {
                    expect(extractSubmitterEmails(firstGroup[ruleID])).toEqual(['5@example.com']);
                    expect(extractSubmitterEmails(secondGroup[ruleID])).toEqual(['7@example.com']);
                }
            });

            it('Should build the same chain from grouped rules as from all rules', () => {
                // Given rules for several submitters where a shared approver has submit rules of their own
                const rulesBySubmitter = groupApprovalWorkflowRulesBySubmitter(sharedApproverRules);

                // When each submitter's chain is built from just their group and from every rule
                const chains = [...rulesBySubmitter].map(([submitter, submitterRules]) => {
                    const params = {submitter, employees: {}, personalDetailsByEmail: {}};
                    return {grouped: buildApproverChainFromRules({...params, rules: submitterRules}), all: buildApproverChainFromRules({...params, rules: sharedApproverRules})};
                });

                // Then both give the same chain, so grouping is safe for the chain builders
                for (const {grouped, all} of chains) {
                    expect(grouped).toEqual(all);
                }
            });
        });

        describe('buildApproverChainFromRules', () => {
            it("Should not route a submitter through a shared approver's own workflow", () => {
                // Given approver 1 submits to 2
                // When the chains of submitters routed through 1 are built
                const getChainEmails = (submitter: string) =>
                    buildApproverChainFromRules({submitter, rules: sharedApproverRules, employees: {}, personalDetailsByEmail: {}}).map(({email}) => email);

                // Then they follow their own rules after 1 and never reach 2
                expect(getChainEmails('5@example.com')).toEqual(['1@example.com', '3@example.com']);
                expect(getChainEmails('7@example.com')).toEqual(['1@example.com', '3@example.com']);
                expect(getChainEmails('6@example.com')).toEqual(['1@example.com']);
                expect(getChainEmails('1@example.com')).toEqual(['2@example.com']);
            });
        });

        describe('convertApprovalWorkflowRulesToWorkflows', () => {
            const createPolicy = (employees: PolicyEmployeeList, defaultApprover: string): Policy => ({
                ...createRandomPolicy(1),
                owner: 'owner@example.com',
                employeeList: employees,
                approver: defaultApprover,
            });

            it('Should not fork the default workflow while it has no members', () => {
                // Given the default approver, 1@example.com, sends reports over 1,000.00 to 3@example.com, skipping 2@example.com, and
                // every member submits to 4@example.com, so nobody is in the default workflow
                const employees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', submitsTo: '4@example.com', forwardsTo: '2@example.com', approvalLimit: 100000, overLimitForwardsTo: '3@example.com'},
                    '2@example.com': {email: '2@example.com', submitsTo: '4@example.com', forwardsTo: '3@example.com'},
                    '3@example.com': {email: '3@example.com', submitsTo: '4@example.com'},
                    '4@example.com': {email: '4@example.com', submitsTo: '4@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                // When the workflows are built from rules
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules: {}});

                // Then the default workflow starts at the default approver without forks, since removing them saves it as rules,
                // which can't route reports for a workflow without members
                const defaultWorkflow = approvalWorkflows.find((workflow) => workflow.isDefault);
                expect(defaultWorkflow?.members).toEqual([]);
                expect(defaultWorkflow?.approvers.at(0)?.email).toBe('1@example.com');
                expect(hasApprovalWorkflowForks(defaultWorkflow ?? {approvers: []})).toBe(false);
            });

            it('Should show a member who submits to a non-member under that approver, flagged', () => {
                // Given a member no rule covers, whose submitsTo points at someone no longer on the workspace
                const employees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', submitsTo: '1@example.com'},
                    '5@example.com': {email: '5@example.com', submitsTo: '9@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                // When the workflows are built from rules
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules: {}, hasLoadedMembers: true});

                // Then the member is shown under the non-member approver, flagged, instead of being hidden
                const brokenWorkflow = approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === '5@example.com'));
                expect(brokenWorkflow?.isDefault).toBe(false);
                expect(brokenWorkflow?.approvers).toHaveLength(1);
                expect(brokenWorkflow?.approvers.at(0)).toMatchObject({email: '9@example.com', isNotWorkspaceMember: true});
                expect(approvalWorkflows.find((workflow) => workflow.isDefault)?.approvers.at(0)?.isNotWorkspaceMember).toBeUndefined();
            });

            it('Should mark only the workflows that rules route as rule-based', () => {
                // Given 5@example.com is routed to 2@example.com by a rule, while 6@example.com only has a `submitsTo` to 3@example.com
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [2])));
                const employees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', submitsTo: '1@example.com'},
                    '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                    '6@example.com': {email: '6@example.com', submitsTo: '3@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                // When the workflows are built from rules
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then only the first member's workflow is rule-based, so a workspace that doesn't route by `employeeList` can drop the other
                const findWorkflowOf = (email: string) => approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === email));
                expect(findWorkflowOf('5@example.com')?.isRuleBased).toBe(true);
                expect(findWorkflowOf('6@example.com')?.isRuleBased).toBe(false);
            });

            it('Should preserve a shared rule and keep each member on their own approval chain', () => {
                // Given two members share an approver who also submits reports through a separate workflow
                const rules = structuredClone(sharedApproverRules);
                const employees: PolicyEmployeeList = {
                    '5@example.com': {email: '5@example.com'},
                    '6@example.com': {email: '6@example.com'},
                    '7@example.com': {email: '7@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                // When the Members page resolves all three chains from the same rules
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then the shared chain keeps its second approver and the original rules remain available for edits
                for (const email of Object.keys(employees)) {
                    const workflow = approvalWorkflows.find(({members}) => members.some((member) => member.email === email));
                    expect(workflow?.approvers.map((approver) => approver.email)).toEqual(email === '6@example.com' ? ['1@example.com'] : ['1@example.com', '3@example.com']);
                }
                expect(rules).toEqual(sharedApproverRules);
            });

            it('Should reconstruct a multi-approver chain from rules', () => {
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1, 2])));
                const employees: PolicyEmployeeList = {'5@example.com': {email: '5@example.com', submitsTo: '1@example.com'}};
                const policy = createPolicy(employees, '1@example.com');

                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                expect(approvalWorkflows).toHaveLength(1);
                const workflow = approvalWorkflows.at(0);
                expect(workflow?.isDefault).toBe(true);
                expect(workflow?.members.map((member) => member.email)).toEqual(['5@example.com']);
                expect(workflow?.approvers.map((approver) => approver.email)).toEqual(['1@example.com', '2@example.com']);
                expect(workflow?.approvers.at(0)?.forwardsTo).toBe('2@example.com');
                expect(workflow?.approvers.at(1)?.forwardsTo).toBeUndefined();
            });

            it('Should read the over-limit approvers of an over-limit approver back from the rules saved for them', () => {
                // Given the rules saved for a workflow from before approval workflow rules, where 1@example.com sends reports over
                // 250.00 to 2@example.com, who sends the ones over 500.00 to 3@example.com
                const employees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', forwardsTo: '4@example.com', approvalLimit: 25000, overLimitForwardsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', forwardsTo: '4@example.com', approvalLimit: 50000, overLimitForwardsTo: '3@example.com'},
                    '3@example.com': {email: '3@example.com', forwardsTo: '4@example.com'},
                    '4@example.com': {email: '4@example.com'},
                    '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');
                const legacyWorkflow = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare}).approvalWorkflows.find((workflow) =>
                    workflow.members.some((member) => member.email === '5@example.com'),
                );
                const rules = keyRules(buildApprovalWorkflowRules({members: [buildMember(5)], approvers: legacyWorkflow?.approvers ?? [], isDefault: false}));

                // When the workflows are built from those rules
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then the workflow has the same approvers as it did from the employee settings
                const ruleBasedWorkflow = approvalWorkflows.find((workflow) => workflow.members.some((member) => member.email === '5@example.com'));
                expect(getApproverChainKey(ruleBasedWorkflow?.approvers ?? [])).toBe(getApproverChainKey(legacyWorkflow?.approvers ?? []));
                expect(ruleBasedWorkflow?.approvers.map((approver) => approver.email)).toEqual(['1@example.com', '2@example.com', '3@example.com', '4@example.com']);
            });

            it.each([
                [
                    'an over-limit approver sends the reports under their own limit to a different final approver',
                    {
                        '1@example.com': {email: '1@example.com', forwardsTo: '5@example.com', approvalLimit: 1000000, overLimitForwardsTo: '2@example.com'},
                        '2@example.com': {email: '2@example.com', forwardsTo: '5@example.com', approvalLimit: 25000000, overLimitForwardsTo: '3@example.com'},
                        '3@example.com': {email: '3@example.com', forwardsTo: '6@example.com', approvalLimit: 50000000, overLimitForwardsTo: '4@example.com'},
                        '4@example.com': {email: '4@example.com', forwardsTo: '5@example.com'},
                        '5@example.com': {email: '5@example.com'},
                        '6@example.com': {email: '6@example.com'},
                        '9@example.com': {email: '9@example.com', submitsTo: '1@example.com'},
                    },
                    [
                        {amount: 500000, route: ['1@example.com', '5@example.com']},
                        {amount: 2000000, route: ['1@example.com', '2@example.com', '5@example.com']},
                        {amount: 30000000, route: ['1@example.com', '2@example.com', '3@example.com', '5@example.com']},
                        {amount: 60000000, route: ['1@example.com', '2@example.com', '3@example.com', '4@example.com', '5@example.com']},
                    ],
                ],
                [
                    'two over-limit approvers final approve the reports they get',
                    {
                        '1@example.com': {email: '1@example.com', forwardsTo: '3@example.com', approvalLimit: 1000000, overLimitForwardsTo: '2@example.com'},
                        '2@example.com': {email: '2@example.com'},
                        '3@example.com': {email: '3@example.com', forwardsTo: '5@example.com', approvalLimit: 500000, overLimitForwardsTo: '4@example.com'},
                        '4@example.com': {email: '4@example.com'},
                        '5@example.com': {email: '5@example.com'},
                        '9@example.com': {email: '9@example.com', submitsTo: '1@example.com'},
                    },
                    [
                        {amount: 100000, route: ['1@example.com', '3@example.com', '5@example.com']},
                        {amount: 700000, route: ['1@example.com', '3@example.com', '4@example.com', '5@example.com']},
                        {amount: 2000000, route: ['1@example.com', '2@example.com', '3@example.com', '4@example.com', '5@example.com']},
                    ],
                ],
            ])(
                'Should route every report along the workflow it showed once its forks are removed, when %s',
                (_description, employees: PolicyEmployeeList, expectedRoutes: Array<{amount: number; route: string[]}>) => {
                    // Given a workflow whose employee settings send some reports away from it, so it shows forks
                    const policy = createPolicy(employees, '5@example.com');
                    const findMemberWorkflow = (workflows: ApprovalWorkflow[]) => workflows.find((workflow) => workflow.members.some((member) => member.email === '9@example.com'));
                    const forkedWorkflow = findMemberWorkflow(convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules: {}}).approvalWorkflows);
                    expect(hasApprovalWorkflowForks(forkedWorkflow ?? {approvers: []})).toBe(true);

                    // When its forks are removed, which saves it as rules exactly as it's shown, and the workflows are read back
                    const savedRules = buildApprovalWorkflowRulesForSave(forkedWorkflow ?? {members: [], approvers: [], isDefault: false}, {
                        existingRules: {},
                        employees,
                        defaultApprover: '5@example.com',
                    });
                    const squashedWorkflow = findMemberWorkflow(
                        convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules: keyRules(savedRules)}).approvalWorkflows,
                    );

                    // Then the workflow has the approvers it showed, with no forks left, and each report goes through the approvers
                    // the workflow showed for its total instead of the routes the forks took
                    const squashedApprovers = squashedWorkflow?.approvers ?? [];
                    expect(squashedApprovers.map(({email, overLimitAmount}) => ({email, overLimitAmount}))).toEqual(
                        forkedWorkflow?.approvers.map(({email, overLimitAmount}) => ({email, overLimitAmount})),
                    );
                    expect(hasApprovalWorkflowForks({approvers: squashedApprovers})).toBe(false);
                    for (const {amount, route: expectedRoute} of expectedRoutes) {
                        const route = squashedApprovers.filter(({overLimitAmount}) => overLimitAmount === undefined || amount > overLimitAmount).map(({email}) => email);
                        expect(route).toEqual(expectedRoute);
                    }
                },
            );

            it.each([
                ['an optional over-limit approver as the only other approver', [buildApprover(1), buildApprover(3, {overLimitAmount: 50000})]],
                ['an optional over-limit approver between two approvers', [buildApprover(1), buildApprover(3, {overLimitAmount: 10000}), buildApprover(4)]],
                ['optional over-limit approvers in a row', [buildApprover(1), buildApprover(2, {overLimitAmount: 10000}), buildApprover(3, {overLimitAmount: 50000}), buildApprover(4)]],
                [
                    'an optional over-limit approver at two steps, for a higher amount at the earlier one',
                    [buildApprover(1), buildApprover(9, {overLimitAmount: 50000}), buildApprover(2), buildApprover(9, {overLimitAmount: 10000}), buildApprover(3)],
                ],
            ])('Should read back %s from the rules saved for them', (_description, approvers) => {
                // Given the rules saved for a workflow
                const workflow: ApprovalWorkflow = {members: [buildMember(5)], approvers, isDefault: false};
                const rules = keyRules(buildApprovalWorkflowRules(workflow));
                const policy = createPolicy({'5@example.com': {email: '5@example.com', submitsTo: '1@example.com'}}, 'owner@example.com');

                // When the workflows are read back from those rules
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then every approver gets the same reports again, and the workflow turns back into the same rules
                const readWorkflow = approvalWorkflows.find((approvalWorkflow) => approvalWorkflow.members.some((member) => member.email === '5@example.com'));
                expect(getApproverChainKey(readWorkflow?.approvers ?? [])).toBe(getApproverChainKey(approvers));
                expect(readWorkflow).toBeDefined();
                if (readWorkflow) {
                    expect(buildApprovalWorkflowRules(readWorkflow)).toEqual(Object.values(rules));
                }
            });

            it('Should keep a custom workflow that starts at the default approver separate from the default one', () => {
                // Both chains start at approver 1 (the policy's default approver) and diverge after it. Only the
                // chain whose rules declare it is the default. The other must render as its own workflow.
                const rules = keyRules([...buildApprovalWorkflowRules(buildWorkflow([5], [1], {isDefault: true})), ...buildApprovalWorkflowRules(buildWorkflow([6], [1, 2]))]);
                const employees: PolicyEmployeeList = {
                    '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                    '6@example.com': {email: '6@example.com', submitsTo: '1@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                expect(approvalWorkflows).toHaveLength(2);
                expect(approvalWorkflows.filter((workflow) => workflow.isDefault)).toHaveLength(1);

                const defaultWorkflow = approvalWorkflows.find((workflow) => workflow.isDefault);
                expect(defaultWorkflow?.members.map((member) => member.email)).toEqual(['5@example.com']);
                expect(defaultWorkflow?.approvers.map((approver) => approver.email)).toEqual(['1@example.com']);

                const customWorkflow = approvalWorkflows.find((workflow) => !workflow.isDefault);
                expect(customWorkflow?.members.map((member) => member.email)).toEqual(['6@example.com']);
                expect(customWorkflow?.approvers.map((approver) => approver.email)).toEqual(['1@example.com', '2@example.com']);
            });

            it('Should not treat an unmarked rule-based chain as the default just because it starts at the default approver', () => {
                // The default workflow still lives in `employeeList`, and 6 has a rule-based chain that starts at
                // the same approver but adds an optional over-limit approver. Only the employeeList chain is the default.
                const rules = keyRules(buildApprovalWorkflowRules({members: [buildMember(6)], approvers: [buildApprover(1), buildApprover(2, {overLimitAmount: 100})], isDefault: false}));
                const employees: PolicyEmployeeList = {
                    '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                    '6@example.com': {email: '6@example.com', submitsTo: '1@example.com'},
                    '1@example.com': {email: '1@example.com', submitsTo: '1@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                expect(approvalWorkflows.filter((workflow) => workflow.isDefault)).toHaveLength(1);

                const customWorkflow = approvalWorkflows.find((workflow) => !workflow.isDefault);
                expect(customWorkflow?.members.map((member) => member.email)).toEqual(['6@example.com']);
                expect(customWorkflow?.approvers.at(1)).toMatchObject({email: '2@example.com', overLimitAmount: 100});

                // The default workflow keeps the members that route through `employeeList`, not the custom one.
                const defaultWorkflow = approvalWorkflows.find((workflow) => workflow.isDefault);
                expect(defaultWorkflow?.members.map((member) => member.email)).not.toContain('6@example.com');
            });

            it('Should fall back to the default approver when no rule declares itself the default workflow', () => {
                // Policies whose default workflow has never been saved through the rules backend have no such rule.
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1])));
                const employees: PolicyEmployeeList = {'5@example.com': {email: '5@example.com', submitsTo: '1@example.com'}};
                const policy = createPolicy(employees, '1@example.com');

                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                expect(approvalWorkflows).toHaveLength(1);
                expect(approvalWorkflows.at(0)?.isDefault).toBe(true);
            });

            it('Should round-trip a workflow through rules and back', () => {
                // Built as the default workflow so its rules declare themselves default, which the rebuilt rules
                // must reproduce for the round-trip to be lossless.
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1, 2], {isDefault: true})));
                const employees: PolicyEmployeeList = {'5@example.com': {email: '5@example.com', submitsTo: '1@example.com'}};
                const policy = createPolicy(employees, '1@example.com');

                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Rebuilding rules from the reconstructed workflow should reproduce the original rule set.
                const workflow = approvalWorkflows.at(0);
                expect(workflow).toBeDefined();
                if (workflow) {
                    expect(buildApprovalWorkflowRules(workflow)).toEqual(Object.values(rules));
                }
            });

            it('Should group submitters with the same approver chain into one workflow even when stored as separate rule pairs', () => {
                // Two workflows that both route to approver 1, but stored under distinct ruleIDs (e.g. created
                // before the other one's rules were cached). They must still render as a single workflow card.
                const rules: Record<string, ApprovalWorkflowRule> = {
                    subAB: {triggers: submitTriggers, filters: buildFromFilter(['2@example.com', '3@example.com']), actions: forwardActions('1@example.com')},
                    appAB: {triggers: approveTriggers, filters: and(buildFromFilter(['2@example.com', '3@example.com']), buildToFilter('1@example.com')), actions: approveActions},
                    subD: {triggers: submitTriggers, filters: buildFromFilter(['4@example.com']), actions: forwardActions('1@example.com')},
                    appD: {triggers: approveTriggers, filters: and(buildFromFilter(['4@example.com']), buildToFilter('1@example.com')), actions: approveActions},
                };
                const employees: PolicyEmployeeList = {
                    '1@example.com': {email: '1@example.com', submitsTo: '9@example.com'},
                    '2@example.com': {email: '2@example.com', submitsTo: '1@example.com'},
                    '3@example.com': {email: '3@example.com', submitsTo: '1@example.com'},
                    '4@example.com': {email: '4@example.com', submitsTo: '1@example.com'},
                    '9@example.com': {email: '9@example.com', submitsTo: '9@example.com'},
                };
                const policy = createPolicy(employees, '9@example.com');

                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                const workflowsToApprover1 = approvalWorkflows.filter((workflow) => workflow.approvers.at(0)?.email === '1@example.com');
                expect(workflowsToApprover1).toHaveLength(1);
                expect(
                    workflowsToApprover1
                        .at(0)
                        ?.members.map((member) => member.email)
                        .sort(),
                ).toEqual(['2@example.com', '3@example.com', '4@example.com']);
            });

            it('Should not build a workflow from a member that is pending deletion', () => {
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1])));
                const employees: PolicyEmployeeList = {
                    '4@example.com': {email: '4@example.com', submitsTo: '1@example.com', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
                    '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                const {approvalWorkflows, availableMembers} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                expect(approvalWorkflows).toHaveLength(1);
                expect(approvalWorkflows.at(0)?.members.map((member) => member.email)).toEqual(['5@example.com']);
                expect(availableMembers.map((member) => member.email)).toEqual(['5@example.com']);
            });

            it('Should keep members that employeeList routes down another chain out of the rule-based default workflow', () => {
                // Given a default workflow whose rules route 5 to approver 1, while employeeList still names approver 2, who
                // forwards to 3, as the default approver. No rule covers 2 or 6, so employeeList routes them to 2, then 3.
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1], {isDefault: true})));
                const employees: PolicyEmployeeList = {
                    '5@example.com': {email: '5@example.com', submitsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', submitsTo: '2@example.com', forwardsTo: '3@example.com'},
                    '6@example.com': {email: '6@example.com', submitsTo: '2@example.com'},
                };
                const policy = createPolicy(employees, '2@example.com');

                // When the rules are turned into the workflows the Workflows page shows
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then only the rule-based chain is the default workflow. Deleting a workflow writes its members into the
                // default workflow's chain, so a second default would let that write the employeeList chain as another default.
                const defaultWorkflows = approvalWorkflows.filter((workflow) => workflow.isDefault);
                expect(defaultWorkflows).toHaveLength(1);
                expect(defaultWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual(['1@example.com']);
                expect(defaultWorkflows.at(0)?.members.map((member) => member.email)).toEqual(['5@example.com']);

                const employeeListWorkflow = approvalWorkflows.find((workflow) => !workflow.isDefault);
                expect(employeeListWorkflow?.approvers.map((approver) => approver.email)).toEqual(['2@example.com', '3@example.com']);
                expect(employeeListWorkflow?.members.map((member) => member.email)).toEqual(['2@example.com', '6@example.com']);
            });

            it('Should show members that employeeList routes down the default chain in the rule-based default workflow', () => {
                // Given a default workflow whose rules route 5 to approver 1, and 1 and 6, whom no rule covers, submitting to
                // that same approver through employeeList. Their reports take the same route.
                const rules = keyRules(buildApprovalWorkflowRules(buildWorkflow([5], [1], {isDefault: true})));
                const employees: PolicyEmployeeList = {
                    '5@example.com': {email: '5@example.com', submitsTo: '1@example.com'},
                    '6@example.com': {email: '6@example.com', submitsTo: '1@example.com'},
                    '1@example.com': {email: '1@example.com', submitsTo: '1@example.com'},
                };
                const policy = createPolicy(employees, '1@example.com');

                // When the rules are turned into the workflows the Workflows page shows
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then 1 and 6 are listed in the default workflow rather than in a second default workflow with the same approver
                expect(approvalWorkflows).toHaveLength(1);
                expect(approvalWorkflows.at(0)?.isDefault).toBe(true);
                expect(approvalWorkflows.at(0)?.members.map((member) => member.email)).toEqual(['5@example.com', '6@example.com', '1@example.com']);
            });

            it('Should keep a single default workflow when the rules declare two', () => {
                // Given rules that declare two different default chains, the way a policy looks once a second set of default
                // rules was written next to the first. The policy's default approver is 2.
                const rules = keyRules([
                    ...buildApprovalWorkflowRules(buildWorkflow([5], [1], {isDefault: true})),
                    ...buildApprovalWorkflowRules(buildWorkflow([6], [2, 3], {isDefault: true})),
                ]);
                const employees: PolicyEmployeeList = {
                    '5@example.com': {email: '5@example.com', submitsTo: '2@example.com'},
                    '6@example.com': {email: '6@example.com', submitsTo: '2@example.com'},
                };
                const policy = createPolicy(employees, '2@example.com');

                // When the rules are turned into the workflows the Workflows page shows
                const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails, localeCompare, rules});

                // Then the chain starting at the default approver stays the default, and the other one is shown as a workflow
                // of its own, so deleting it sends its members to the default workflow
                const defaultWorkflows = approvalWorkflows.filter((workflow) => workflow.isDefault);
                expect(defaultWorkflows).toHaveLength(1);
                expect(defaultWorkflows.at(0)?.approvers.map((approver) => approver.email)).toEqual(['2@example.com', '3@example.com']);
                expect(approvalWorkflows.find((workflow) => !workflow.isDefault)?.members.map((member) => member.email)).toEqual(['5@example.com']);
            });
        });
    });

    describe('hasApprovalWorkflowRules', () => {
        const approvalWorkflowRule = (scopeID: string, extra: Partial<Omit<Rule, 'actions' | 'filters' | 'triggers'>> = {}): Rule => ({
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID,
            triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
            filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'a@example.com'},
            actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'b@example.com'}},
            ...extra,
        });

        it('only counts the rules that route reports', () => {
            // Given a policy whose only rule is an expense default, which shares the rules collection with approval workflows
            const expenseDefaultRule: Rule = {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: 'policy1',
                triggers: {'1': CONST.RULES.TRIGGERS.CREATE_TRANSACTION},
                filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'Starbucks'},
                actions: {'1': {name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, value: 'Coffee'}},
            };

            // When the policy has only that rule, and then also a rule that forwards its reports
            const hasRulesWithExpenseDefaultOnly = hasApprovalWorkflowRules({rules_1: expenseDefaultRule}, 'policy1');
            const hasRulesWithForwardingRule = hasApprovalWorkflowRules({rules_1: expenseDefaultRule, rules_2: approvalWorkflowRule('policy1')}, 'policy1');

            // Then only the forwarding rule makes approval workflow rules route its reports
            expect(hasRulesWithExpenseDefaultOnly).toBe(false);
            expect(hasRulesWithForwardingRule).toBe(true);
        });

        it("only counts the policy's own rules that are not pending deletion", () => {
            // Given an approval workflow rule of another policy, and one of this policy that is being deleted offline
            const otherPolicyRule = approvalWorkflowRule('policy2');
            const pendingDeleteRule = approvalWorkflowRule('policy1', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

            // When the deletion is still pending, and once it is undone
            const hasRulesWhileDeleting = hasApprovalWorkflowRules({rules_1: otherPolicyRule, rules_2: pendingDeleteRule}, 'policy1');
            const hasRulesOnceUndone = hasApprovalWorkflowRules({rules_1: otherPolicyRule, rules_2: {...pendingDeleteRule, pendingAction: null}}, 'policy1');

            // Then the other policy's rule never counts, and this policy's rule stops counting while it is being deleted, since it won't route once that goes through
            expect(hasRulesWhileDeleting).toBe(false);
            expect(hasRulesOnceUndone).toBe(true);
        });
    });

    describe('isApprovalWorkflowRule', () => {
        // `Rule` types triggers as one kind or the other, so a rule mixing them can only arrive from the
        // server. Building the collection untyped and asserting once is the only way to model that payload.
        const ruleWithTriggers = (...triggers: string[]) => {
            const rule = {
                scope: CONST.RULES.SCOPE.POLICY,
                scopeID: 'policy1',
                triggers: Object.fromEntries(triggers.map((trigger, index) => [String(index + 1), trigger])),
                filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'a@example.com'},
                actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'b@example.com'}},
            };

            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
            return rule as unknown as Rule;
        };

        it('is true for a rule that only fires on report events', () => {
            expect(isApprovalWorkflowRule(ruleWithTriggers(CONST.RULES.TRIGGERS.REPORT_SUBMIT))).toBe(true);
            expect(isApprovalWorkflowRule(ruleWithTriggers(CONST.RULES.TRIGGERS.REPORT_SUBMIT, CONST.RULES.TRIGGERS.REPORT_APPROVE))).toBe(true);
        });

        it('is false for an expense default rule', () => {
            expect(isApprovalWorkflowRule(ruleWithTriggers(CONST.RULES.TRIGGERS.CREATE_TRANSACTION))).toBe(false);
        });

        it('is false for a rule that also fires on transaction creation, so disabling approvals cannot delete it', () => {
            const mixed = ruleWithTriggers(CONST.RULES.TRIGGERS.REPORT_SUBMIT, CONST.RULES.TRIGGERS.CREATE_TRANSACTION);

            expect(isApprovalWorkflowRule(mixed)).toBe(false);
        });

        it('is false for a rule with no triggers at all', () => {
            expect(isApprovalWorkflowRule(ruleWithTriggers())).toBe(false);
        });
    });

    describe('getEnforcedApprovalWorkflows', () => {
        // One default workflow and one that only an advanced mode would run, which is the shape a downgrade leaves behind.
        const defaultWorkflow = buildWorkflow([1], [2], {isDefault: true});
        const inertWorkflow = buildWorkflow([3], [4]);
        const workflows = [defaultWorkflow, inertWorkflow];

        function buildPolicyWithHRAdvancedMode(): Policy {
            return createMock<Policy>({
                connections: {[CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {config: {integration: 'workday', approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER, groups: []}}},
            });
        }

        it('enforces every rule-based workflow while the multiple approvers beta is on, whatever the approval mode is', () => {
            // Given a workspace on an approval mode that runs a single workflow, with a second workflow that rules route
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});
            const ruleBasedWorkflows = [defaultWorkflow, buildWorkflow([3], [4], {isRuleBased: true})];

            // When the beta is enabled
            // Then rules route reports under any mode, so the mode doesn't narrow the workflows down
            expect(getEnforcedApprovalWorkflows(ruleBasedWorkflows, policy, true)).toEqual(ruleBasedWorkflows);
        });

        it.each([CONST.POLICY.APPROVAL_MODE.BASIC, CONST.POLICY.APPROVAL_MODE.OPTIONAL])(
            'enforces only the default workflow in %s mode while the beta is on, when no rule routes the other one',
            (approvalMode) => {
                // Given a workspace on an approval mode that runs a single workflow, with a second workflow that only
                // `employeeList` describes, as a downgrade or an HR provider switched to basic approval leaves behind
                const policy = createMock<Policy>({approvalMode});

                // When the beta is enabled
                // Then that workflow is dropped, because without a rule the workspace sends its members' reports to the default approver
                expect(getEnforcedApprovalWorkflows(workflows, policy, true)).toEqual([defaultWorkflow]);
            },
        );

        it('keeps the workflow of the members no rule covers while the beta is on, when it starts at the default approver', () => {
            // Given a basic workspace whose default workflow is routed by rules through two approvers, and a member no rule
            // covers who submits to the default approver, which the converter keeps apart from the rule-based default workflow
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: '2@example.com'});
            const ruleBasedDefaultWorkflow = buildWorkflow([1], [2, 4], {isDefault: true, isRuleBased: true});
            const fallbackWorkflow = buildWorkflow([3], [2], {isRuleBased: false});
            const fallbackWorkflows = [ruleBasedDefaultWorkflow, fallbackWorkflow, inertWorkflow];

            // When the beta is enabled
            // Then the fallback workflow stays, because that member's reports stop at the default approver rather than follow
            // the rule-based chain, while the workflow that starts at another approver is still dropped
            expect(getEnforcedApprovalWorkflows(fallbackWorkflows, policy, true)).toEqual([ruleBasedDefaultWorkflow, fallbackWorkflow]);
        });

        it.each([true, false])('ends a workflow no rule routes at its first approver in basic mode (beta on: %s)', (shouldUseRules) => {
            // Given a basic workspace whose default approver still forwards to their previous approver on `employeeList`, as an
            // HR provider leaves it when a manager who used to forward reports becomes the final approver
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: '2@example.com'});
            const forwardingDefaultWorkflow: ApprovalWorkflow = {
                members: [buildMember(1)],
                approvers: [buildApprover(2, {forwardsTo: '4@example.com'}), buildApprover(4)],
                isDefault: true,
            };

            // When the workflows are narrowed to the enforced ones
            const result = getEnforcedApprovalWorkflows([forwardingDefaultWorkflow], policy, shouldUseRules);

            // Then the previous approver is gone, because a basic workspace approves a report at the default approver
            // without following `forwardsTo`
            expect(result).toEqual([buildWorkflow([1], [2], {isDefault: true})]);
        });

        it('keeps every approver of a rule-based workflow in basic mode', () => {
            // Given a basic workspace whose default workflow is routed by rules through two approvers
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: '2@example.com'});
            const ruleBasedDefaultWorkflow = buildWorkflow([1], [2, 4], {isDefault: true, isRuleBased: true});

            // When the workflows are narrowed to the enforced ones with the beta enabled
            // Then the chain is untouched, because rules forward a report whatever the approval mode
            expect(getEnforcedApprovalWorkflows([ruleBasedDefaultWorkflow], policy, true)).toEqual([ruleBasedDefaultWorkflow]);
        });

        it('keeps every approver of a workflow no rule routes in advanced mode', () => {
            // Given an advanced workspace whose default approver forwards to a second approver on `employeeList`
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED, approver: '2@example.com'});
            const multiLevelWorkflows = [buildWorkflow([1], [2, 4], {isDefault: true})];

            // When the workflows are narrowed to the enforced ones
            // Then the second approver stays, because an advanced workspace follows `forwardsTo`
            expect(getEnforcedApprovalWorkflows(multiLevelWorkflows, policy, false)).toEqual(multiLevelWorkflows);
        });

        it('enforces every workflow in advanced mode while the beta is on, even when no rule routes them', () => {
            // Given a workspace on an approval mode that routes by `employeeList`, with a workflow no rule covers
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED});

            // When the beta is enabled
            // Then the workflow stays, since the workspace still routes its members by `employeeList`
            expect(getEnforcedApprovalWorkflows(workflows, policy, true)).toEqual(workflows);
        });

        it.each([CONST.POLICY.APPROVAL_MODE.ADVANCED, CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL])('enforces every workflow in %s mode', (approvalMode) => {
            // Given a workspace on an approval mode that runs more than one workflow
            const policy = createMock<Policy>({approvalMode});

            // When the workflows are narrowed to the enforced ones
            // Then all of them are still in force
            expect(getEnforcedApprovalWorkflows(workflows, policy, false)).toEqual(workflows);
        });

        it('enforces every workflow when an HR provider is in advanced mode', () => {
            // Given a workspace whose workflows come from an HR provider in manager mode
            // When the workflows are narrowed to the enforced ones
            // Then the provider runs them all, so none is dropped
            expect(getEnforcedApprovalWorkflows(workflows, buildPolicyWithHRAdvancedMode(), false)).toEqual(workflows);
        });

        it.each([CONST.POLICY.APPROVAL_MODE.BASIC, CONST.POLICY.APPROVAL_MODE.OPTIONAL])('enforces only the default workflow in %s mode', (approvalMode) => {
            // Given a workspace on an approval mode that runs a single workflow
            const policy = createMock<Policy>({approvalMode});

            // When the workflows are narrowed to the enforced ones
            // Then the workflow a downgrade left behind is dropped, since the workspace no longer runs it
            expect(getEnforcedApprovalWorkflows(workflows, policy, false)).toEqual([defaultWorkflow]);
        });

        it('enforces only the default workflow when the policy has not loaded', () => {
            // Given no policy at all, so there is no approval mode to read
            // When the workflows are narrowed to the enforced ones
            // Then the conservative single-workflow reading applies rather than every workflow
            expect(getEnforcedApprovalWorkflows(workflows, undefined, false)).toEqual([defaultWorkflow]);
        });
    });

    describe('getEnforcedApprovalWorkflowsForMembers', () => {
        const defaultWorkflow = buildWorkflow([1], [2], {isDefault: true});
        const inertWorkflow = buildWorkflow([3], [4]);
        const workflows = [defaultWorkflow, inertWorkflow];

        it('moves the members of a dropped workflow onto the default one', () => {
            // Given a workspace on a mode that runs only the default workflow, with a member left on another one
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});

            // When the workflows are read from a member's side
            const result = getEnforcedApprovalWorkflowsForMembers(workflows, policy, false);

            // Then that member submits to the default approver like everyone else, rather than to no one
            expect(result).toEqual([{...defaultWorkflow, members: [...defaultWorkflow.members, ...inertWorkflow.members]}]);
        });

        it('moves only the members of the workflows no rule routes while the multiple approvers beta is on', () => {
            // Given a workspace on a mode that runs only the default workflow, with one workflow that rules route and one they don't
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});
            const ruleBasedWorkflow = buildWorkflow([5], [6], {isRuleBased: true});

            // When the workflows are read from a member's side with the beta enabled
            const result = getEnforcedApprovalWorkflowsForMembers([defaultWorkflow, ruleBasedWorkflow, inertWorkflow], policy, true);

            // Then the rule-based workflow keeps its members, and only the member no rule covers joins the default workflow
            expect(result).toEqual([{...defaultWorkflow, members: [...defaultWorkflow.members, ...inertWorkflow.members]}, ruleBasedWorkflow]);
        });

        it('leaves a member no rule covers on their own workflow when it starts at the default approver', () => {
            // Given a basic workspace whose default workflow is routed by rules through two approvers, and a member no rule
            // covers who submits to the default approver
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: '2@example.com'});
            const ruleBasedDefaultWorkflow = buildWorkflow([1], [2, 4], {isDefault: true, isRuleBased: true});
            const fallbackWorkflow = buildWorkflow([3], [2], {isRuleBased: false});

            // When the workflows are read from a member's side with the beta enabled
            const result = getEnforcedApprovalWorkflowsForMembers([ruleBasedDefaultWorkflow, fallbackWorkflow], policy, true);

            // Then that member isn't moved onto the rule-based default workflow, whose second approver never sees their reports
            expect(result).toEqual([ruleBasedDefaultWorkflow, fallbackWorkflow]);
        });

        it('moves the members of a dropped workflow onto the workflow no rule routes that starts at the default approver', () => {
            // Given a basic workspace whose default workflow is routed by rules through two approvers, a member no rule covers
            // who submits to the default approver, and another one left on a workflow that starts elsewhere
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: '2@example.com'});
            const ruleBasedDefaultWorkflow = buildWorkflow([1], [2, 4], {isDefault: true, isRuleBased: true});
            const fallbackWorkflow = buildWorkflow([5], [2], {isRuleBased: false});

            // When the workflows are read from a member's side with the beta enabled
            const result = getEnforcedApprovalWorkflowsForMembers([ruleBasedDefaultWorkflow, fallbackWorkflow, inertWorkflow], policy, true);

            // Then the member of the dropped workflow joins the other member no rule covers, rather than the rule-based
            // default workflow, whose second approver never sees their reports
            expect(result).toEqual([ruleBasedDefaultWorkflow, {...fallbackWorkflow, members: [...fallbackWorkflow.members, ...inertWorkflow.members]}]);
        });

        it('shows the default approver for the members of a dropped workflow when the default workflow rules send others elsewhere', () => {
            // Given a basic workspace whose default approver is 2@example.com, while the rules of its default workflow send
            // the reports of the one member they list to 6@example.com, and a member no rule covers left on a dropped workflow
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC, approver: '2@example.com'});
            const ruleBasedDefaultWorkflow = buildWorkflow([1], [6], {isDefault: true, isRuleBased: true});

            // When the workflows are read from a member's side with the beta enabled
            const result = getEnforcedApprovalWorkflowsForMembers([ruleBasedDefaultWorkflow, inertWorkflow], policy, true);

            // Then that member is shown under the default approver, where a basic workspace sends the reports no rule covers,
            // rather than under the approver the rules give someone else
            expect(result).toEqual([
                ruleBasedDefaultWorkflow,
                {members: inertWorkflow.members, approvers: [{email: '2@example.com', displayName: '2@example.com', isCircularReference: false}], isDefault: false},
            ]);
        });

        it('leaves the workflows alone when every one of them is enforced', () => {
            // Given a workspace on a mode that runs every workflow
            const policy = createMock<Policy>({approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED});

            // When the workflows are read from a member's side
            // Then nobody is reassigned, because no workflow was dropped
            expect(getEnforcedApprovalWorkflowsForMembers(workflows, policy, false)).toEqual(workflows);
        });
    });

    describe('getFirstApproverLabel', () => {
        // Mirrors the provider, which reads the ordinals from the translations. Only the first is needed, since the
        // label always names the first approver.
        const ordinalTranslations: Record<number, TranslationPaths> = {1: 'workflowsPage.frequencies.ordinals.1'};
        const toLocaleOrdinalWithWords = (number: number) => translateLocal(ordinalTranslations[number]);

        it('numbers the approver when the workflow has more than one', () => {
            // Given a workflow whose expenses pass through several approvers
            // When the first one is labelled
            // Then the label says which of them it is, so the rest are implied
            expect(getFirstApproverLabel(true, translateLocal, toLocaleOrdinalWithWords)).toBe(
                `${translateLocal('workflowsPage.frequencies.ordinals.1')} ${translateLocal('workflowsPage.approver').toLowerCase()}`,
            );
        });

        it('leaves the approver unnumbered when there is only one', () => {
            // Given a workflow with a single approver
            // When that approver is labelled
            // Then the label is the plain one, since there is no second approver to distinguish it from
            expect(getFirstApproverLabel(false, translateLocal, toLocaleOrdinalWithWords)).toBe(translateLocal('workflowsPage.approver'));
        });
    });

    describe('getFirstApproverByMemberEmail', () => {
        it('maps every member of a workflow to that workflow first approver', () => {
            const workflows = [buildWorkflow([1, 2], [3, 4]), buildWorkflow([5], [6])];

            expect(getFirstApproverByMemberEmail(workflows)).toEqual({
                '1@example.com': buildApprover(3),
                '2@example.com': buildApprover(3),
                '5@example.com': buildApprover(6),
            });
        });

        it('maps a member who is their own first approver, such as the workspace owner, to themselves', () => {
            const workflows = [buildWorkflow([1, 2], [1])];

            expect(getFirstApproverByMemberEmail(workflows)).toEqual({'1@example.com': buildApprover(1), '2@example.com': buildApprover(1)});
        });

        it('leaves out workflows that have no approvers', () => {
            expect(getFirstApproverByMemberEmail([buildWorkflow([1], [])])).toEqual({});
        });
    });

    describe('getApproverPendingActionByMemberEmail', () => {
        const approvalRuleFor = (submitter: string, extra: Partial<Omit<Rule, 'actions' | 'filters' | 'triggers'>> = {}): Rule => ({
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: 'policy1',
            triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
            filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: submitter},
            actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'b@example.com'}},
            ...extra,
        });

        const policyWithEmployees = (employeeList: Policy['employeeList'], extra: Partial<Policy> = {}) => createMock<Policy>({...createRandomPolicy(1), employeeList, ...extra});

        it('reads the employee list, which is where a save lands while the multiple approvers beta is off', () => {
            // Given an employee whose approver change is still in flight, the beta being off so no rules are passed.
            const policy = policyWithEmployees({
                'a@example.com': {email: 'a@example.com', pendingFields: {submitsTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
                'b@example.com': {email: 'b@example.com'},
            });

            expect(getApproverPendingActionByMemberEmail(policy, [], undefined)).toEqual({'a@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        });

        it('marks every submitter when a change further up their chain is in flight', () => {
            // Given a workflow where the first approver's own forwardsTo is pending, which is where a change to the
            // second approver lands. The submitters' submitsTo is untouched, but their row's label still follows the
            // depth of the chain, so it has a change coming.
            const policy = policyWithEmployees({
                '1@example.com': {email: '1@example.com'},
                '2@example.com': {email: '2@example.com', pendingFields: {forwardsTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            });

            expect(getApproverPendingActionByMemberEmail(policy, [buildWorkflow([1], [2])], undefined)).toEqual({'1@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        });

        it('marks every submitter when a change deeper in their chain is in flight', () => {
            // Given a chain of three approvers whose third approver was swapped for someone else. That lands on the
            // second approver's forwardsTo, leaving the first approver's own record untouched.
            const policy = policyWithEmployees({
                '1@example.com': {email: '1@example.com'},
                '2@example.com': {email: '2@example.com'},
                '3@example.com': {email: '3@example.com', pendingFields: {forwardsTo: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            });

            expect(getApproverPendingActionByMemberEmail(policy, [buildWorkflow([1], [2, 3, 4])], undefined)).toEqual({'1@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        });

        it('reads the rules, which is where a save lands while the beta is on and the employee list is untouched', () => {
            // Given a policy whose employees carry no pending approver change, because the save went to the rules.
            const policy = policyWithEmployees({'a@example.com': {email: 'a@example.com'}});
            const rules = {rules_1: approvalRuleFor('a@example.com', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE})};

            expect(getApproverPendingActionByMemberEmail(policy, [], rules)).toEqual({'a@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        });

        it('marks every member while approvals are being turned on or off', () => {
            // Given a policy whose approval mode is mid-change. That rewrites who everyone submits to, but it marks
            // the policy rather than the employees, so nothing else here would show the change as in flight.
            const policy = policyWithEmployees(
                {'a@example.com': {email: 'a@example.com'}, 'b@example.com': {email: 'b@example.com'}},
                {pendingFields: {approvalMode: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            );

            expect(getApproverPendingActionByMemberEmail(policy, [], undefined)).toEqual({
                'a@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                'b@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            });
        });

        it('reports a deleted workflow as an update, since its members fall back to the default approver', () => {
            // Given the rule for a workflow being deleted. The members keep an approver, so reporting the deletion
            // would strike their new approver's name out as though it were going away.
            const policy = policyWithEmployees({'a@example.com': {email: 'a@example.com'}});
            const rules = {rules_1: approvalRuleFor('a@example.com', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE})};

            expect(getApproverPendingActionByMemberEmail(policy, [], rules)).toEqual({'a@example.com': CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE});
        });

        it('leaves out members whose approver is settled', () => {
            const policy = policyWithEmployees({'a@example.com': {email: 'a@example.com'}});

            expect(getApproverPendingActionByMemberEmail(policy, [], {rules_1: approvalRuleFor('a@example.com')})).toEqual({});
        });
    });

    describe('hasMultiLevelApprovalWorkflow', () => {
        it('is false when every workflow has at most one approver', () => {
            expect(hasMultiLevelApprovalWorkflow([buildWorkflow([1], [2]), buildWorkflow([3], [4])])).toBe(false);
        });

        it('is true as soon as one workflow has two or more approvers', () => {
            expect(hasMultiLevelApprovalWorkflow([buildWorkflow([1], [2]), buildWorkflow([3], [4, 5])])).toBe(true);
        });

        it('is false for an empty list', () => {
            expect(hasMultiLevelApprovalWorkflow([])).toBe(false);
        });
    });

    describe('hasApprovalWorkflowWithNonMemberApprover', () => {
        const ownerEmail = 'owner@example.com';
        const removedEmail = '9@example.com';
        const buildPolicy = (policy: Partial<Policy> = {}) =>
            createMock<Policy>({
                id: '1',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: removedEmail},
                },
                ...policy,
            });
        const keyRules = (rules: ApprovalWorkflowRule[]): Record<string, ApprovalWorkflowRule> => Object.fromEntries(rules.map((rule, index) => [`rule${index}`, rule]));

        it.each([false, true])('defers errors until members load when the multiple approvers beta is %s', (isMultipleApproversBetaEnabled) => {
            // Given an unopened workspace has only the current user's entry, even though its approver is a valid member
            const partialPolicy = buildPolicy({
                approver: removedEmail,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
                employeeList: {[ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: removedEmail}},
            });
            const params = {currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled, rules: {}};
            const convert = isMultipleApproversBetaEnabled ? convertApprovalWorkflowRulesToWorkflows : convertPolicyEmployeesToApprovalWorkflows;

            // When indicators and workflow cards are built before the member request finishes
            const {approvalWorkflows} = convert({policy: partialPolicy, personalDetails, localeCompare, ...params, hasLoadedMembers: false});

            // Then neither indicators nor cards mistake unknown membership for a removed approver
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: partialPolicy, ...params, hasLoadedMembers: false})).toBe(false);
            expect(approvalWorkflows.some((workflow) => workflow.approvers.some((approver) => approver.isNotWorkspaceMember))).toBe(false);

            // When the full member list arrives and the approver is on it
            const loadedPolicy = {
                ...partialPolicy,
                employeeList: {...partialPolicy.employeeList, [removedEmail]: {email: removedEmail, role: CONST.POLICY.ROLE.USER, submitsTo: removedEmail}},
            };

            // Then a valid approver still produces no error, and a genuinely missing one is flagged
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: loadedPolicy, ...params, hasLoadedMembers: true})).toBe(false);
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: partialPolicy, ...params, hasLoadedMembers: true})).toBe(true);
        });

        it('flags a workspace where a member submits to someone no longer on it', () => {
            // Given an advanced workspace where member 1's approver was removed without reassigning them
            const policy = buildPolicy();

            // When the owner checks whether a workflow needs fixing
            // Then it does, since the Workflows page shows that workflow flagged
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(true);
        });

        it('flags an approver later in the chain who is no longer on the workspace', () => {
            // Given everyone submits to the owner, who forwards to someone no longer on the workspace
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail, forwardsTo: removedEmail},
                    '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });

            // When the owner checks whether a workflow needs fixing
            // Then it does, matching the flagged approver shown at the end of the chain
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(true);
        });

        it('flags a non-member that only a later approver forwards to', () => {
            // Given everyone submits to the owner, who forwards to member 1, and only member 1 forwards to someone no
            // longer on the workspace, so the non-member is reachable through a forwardsTo alone
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail, forwardsTo: '1@example.com'},
                    '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail, forwardsTo: removedEmail},
                    '2@example.com': {email: '2@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });

            // When the owner checks whether a workflow needs fixing
            // Then it does, since the quick check over every submitsTo and forwardsTo still finds the non-member
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(true);
        });

        it('flags a non-member that reports over an approval limit forward to', () => {
            // Given every submitsTo and forwardsTo points at a member, but reports over the owner's approval limit go
            // to someone no longer on the workspace
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail, approvalLimit: 1000, overLimitForwardsTo: removedEmail},
                    '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });

            // When the owner checks whether a workflow needs fixing
            // Then it does, since reports over the limit still route to the non-member
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(true);

            // And the workflow flags that optional over-limit approver so the page shows the error on them
            const {approvalWorkflows} = convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails, localeCompare, hasLoadedMembers: true});
            expect(approvalWorkflows.at(0)?.approvers.at(1)).toMatchObject({email: removedEmail, isNotWorkspaceMember: true, overLimitAmount: 1000});
        });

        it('does not flag a workspace where every route points at a member', () => {
            // Given the owner isn't on employeeList but is still the default approver, and every submitsTo and
            // forwardsTo points at someone on the workspace. The same workspace with one forwardsTo pointing at a
            // removed approver is the control, so the result isn't coming from the permission checks.
            const employeeList: PolicyEmployeeList = {
                '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail, forwardsTo: '2@example.com'},
                '2@example.com': {email: '2@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: '1@example.com'},
            };
            const policy = buildPolicy({employeeList});
            const brokenPolicy = buildPolicy({employeeList: {...employeeList, '2@example.com': {...employeeList['2@example.com'], forwardsTo: removedEmail}}});

            // When an admin checks whether a workflow needs fixing
            // Then only the control is flagged, since the owner always counts as a member and no other route points
            // at a non-member
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: '1@example.com', isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(false);
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: brokenPolicy, currentUserLogin: '1@example.com', isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(
                true,
            );
        });

        it('does not flag an Expensify team member that a customer admin does not see', () => {
            // Given a guide who submits to someone no longer on a customer's workspace
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    'guide@team.expensify.com': {email: 'guide@team.expensify.com', role: CONST.POLICY.ROLE.ADMIN, submitsTo: removedEmail},
                },
            });

            // When the customer owner and an Expensify agent check whether a workflow needs fixing
            // Then only the agent, who sees the guide's workflow, is told to fix it
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(false);
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: 'agent@expensify.com', isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(true);
        });

        it('only flags the workflows the approval mode enforces', () => {
            // Given a basic workspace where a member still submits to someone no longer on it, and another where the
            // default approver itself is no longer on it
            const basicPolicy = buildPolicy({approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC});
            const basicPolicyWithRemovedDefaultApprover = buildPolicy({
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                approver: removedEmail,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                },
            });

            // When the owner checks whether a workflow needs fixing
            // Then only the removed default approver is flagged, since basic mode runs only the default workflow
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: basicPolicy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(false);
            expect(
                hasApprovalWorkflowWithNonMemberApprover({
                    policy: basicPolicyWithRemovedDefaultApprover,
                    currentUserLogin: ownerEmail,
                    isMultipleApproversBetaEnabled: false,
                    hasLoadedMembers: true,
                }),
            ).toBe(true);
        });

        it('routes from the rules under the multiple approvers beta', () => {
            // Given member 1 has a stale submitsTo but a rule routing them to the owner, and member 2 has a rule chain
            // whose second approver is no longer on the workspace
            const coveredPolicy = buildPolicy();
            const coveredRules = keyRules(buildApprovalWorkflowRules({members: [buildMember(1)], approvers: [buildApprover(1, {email: ownerEmail})], isDefault: false}));
            const brokenChainPolicy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    '2@example.com': {email: '2@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
            const brokenChainRules = keyRules(
                buildApprovalWorkflowRules({members: [buildMember(2)], approvers: [buildApprover(1, {email: ownerEmail}), buildApprover(9)], isDefault: false}),
            );

            // When the owner checks whether a workflow needs fixing
            // Then the rules decide: the covered member isn't flagged, and the non-member in the chain is
            expect(
                hasApprovalWorkflowWithNonMemberApprover({
                    policy: coveredPolicy,
                    currentUserLogin: ownerEmail,
                    rules: coveredRules,
                    isMultipleApproversBetaEnabled: true,
                    hasLoadedMembers: true,
                }),
            ).toBe(false);
            expect(
                hasApprovalWorkflowWithNonMemberApprover({
                    policy: brokenChainPolicy,
                    currentUserLogin: ownerEmail,
                    rules: brokenChainRules,
                    isMultipleApproversBetaEnabled: true,
                    hasLoadedMembers: true,
                }),
            ).toBe(true);
        });

        it('flags a rule that sends reports over the limit to a non-member under the multiple approvers beta', () => {
            // Given member 2 is routed by a rule to the owner, whose reports over the limit go to someone no longer on
            // the workspace
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    '2@example.com': {email: '2@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
            const rules = keyRules(
                buildApprovalWorkflowRules({
                    members: [buildMember(2)],
                    approvers: [buildApprover(1, {email: ownerEmail}), buildApprover(9, {email: removedEmail, overLimitAmount: 1000})],
                    isDefault: false,
                }),
            );

            // When the owner checks whether a workflow needs fixing
            // Then it does, since reports over the limit still route to the non-member
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, rules, isMultipleApproversBetaEnabled: true, hasLoadedMembers: true})).toBe(true);
        });

        it('does not flag a workspace the user cannot fix', () => {
            // Given the same broken workflow, seen by a member without write access to approvals, with approvals off,
            // and with the workflows owned by a connected recruiting integration
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: removedEmail},
                    '2@example.com': {email: '2@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: ownerEmail},
                },
            });
            const approvalsOffPolicy = buildPolicy({approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
            const lockedPolicy = buildPolicy({
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {
                        config: {
                            integration: 'greenhouse',
                            approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC,
                            approverField: CONST.MERGE.ATS_APPROVER_FIELD.RECRUITER,
                            finalApprover: null,
                            filters: null,
                        },
                    },
                },
            });

            // When each checks whether a workflow needs fixing
            // Then none is flagged, since the Workflows page gives none of them an Edit button to fix it
            expect(
                hasApprovalWorkflowWithNonMemberApprover({
                    policy: {...policy, role: CONST.POLICY.ROLE.USER},
                    currentUserLogin: '2@example.com',
                    isMultipleApproversBetaEnabled: false,
                    hasLoadedMembers: true,
                }),
            ).toBe(false);
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: approvalsOffPolicy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(
                false,
            );
            expect(hasApprovalWorkflowWithNonMemberApprover({policy: lockedPolicy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(false);
        });

        it('flags a NetSuite workspace only while approval workflow rules route its reports', () => {
            // Given a workspace with a member who still submits to someone no longer on it, where NetSuite imports the
            // employees and sets their approvers
            const policy = buildPolicy({
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail},
                    '1@example.com': {email: '1@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: removedEmail},
                },
                connections: createMock<Policy>({
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {options: {config: {syncOptions: {syncPeople: true, syncApprovalWorkflow: true, setFinalApprover: false}}}},
                    },
                }).connections,
            });

            // When the owner checks whether a workflow needs fixing
            // Then it's flagged only when rules route the reports, since NetSuite owns the workflows otherwise and the
            // Workflows page gives them no Edit button
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, isMultipleApproversBetaEnabled: false, hasLoadedMembers: true})).toBe(false);
            expect(
                hasApprovalWorkflowWithNonMemberApprover({
                    policy,
                    currentUserLogin: ownerEmail,
                    hasPolicyApprovalWorkflowRules: true,
                    isMultipleApproversBetaEnabled: false,
                    hasLoadedMembers: true,
                }),
            ).toBe(true);
        });

        it.each([false, true])('skips a null employeeList entry instead of crashing when the multiple approvers beta is %s', (isMultipleApproversBetaEnabled) => {
            // Given a workspace whose employeeList holds a null entry, which the type rules out but happens at runtime,
            // next to member 1 who still submits to someone no longer on the workspace
            // The type rules out a null entry, so set it without a cast. It goes in first so every pass over employeeList reaches it before member 1
            const employeeList: PolicyEmployeeList = {};
            Reflect.set(employeeList, 'stale@example.com', null);
            employeeList[ownerEmail] = {email: ownerEmail, role: CONST.POLICY.ROLE.ADMIN, submitsTo: ownerEmail};
            employeeList['1@example.com'] = {email: '1@example.com', role: CONST.POLICY.ROLE.USER, submitsTo: removedEmail};
            const policy = buildPolicy({employeeList});

            // When the owner checks whether a workflow needs fixing, as the Workspaces tab does on every page
            // Then the null entry is skipped rather than crashing the tab bar, and member 1's workflow is still flagged
            expect(hasApprovalWorkflowWithNonMemberApprover({policy, currentUserLogin: ownerEmail, rules: {}, isMultipleApproversBetaEnabled, hasLoadedMembers: true})).toBe(true);
        });
    });

    describe('getApprovalWorkflowLogins', () => {
        const ownerEmail = 'owner@example.com';
        const getShownLogins = ({approvalWorkflows, availableMembers}: ReturnType<typeof convertPolicyEmployeesToApprovalWorkflows>) => [
            ...availableMembers.map((member) => member.email),
            ...approvalWorkflows.flatMap((workflow) => [...workflow.members, ...workflow.approvers].map((person) => person.email)),
            ...approvalWorkflows.flatMap((workflow) =>
                workflow.approvers.flatMap((approver) => approver.forkBranches ?? []).flatMap((branch) => branch.approvers.map((approver) => approver.email)),
            ),
        ];

        it('should include every login the employeeList workflows show', () => {
            // Given approvers reached through submitsTo, forwardsTo, an over-limit forward, a removed approver and an HR final approver
            const policy = createMock<Policy>({
                id: '1',
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, submitsTo: ownerEmail},
                    '1@example.com': {email: '1@example.com', submitsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', submitsTo: ownerEmail, forwardsTo: '3@example.com', approvalLimit: 10000, overLimitForwardsTo: '4@example.com'},
                    '3@example.com': {email: '3@example.com', submitsTo: ownerEmail},
                    '4@example.com': {email: '4@example.com', submitsTo: ownerEmail},
                    '5@example.com': {email: '5@example.com', submitsTo: '9@example.com'},
                },
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                        config: {approvalMode: CONST.MERGE.APPROVAL_MODE.MANAGER, finalApprover: '8@example.com', integration: 'workday', groups: []},
                    },
                },
            });

            // When the logins are collected without building the workflows
            const logins = getApprovalWorkflowLogins(policy, {});

            // Then each person the workflows show is among them, so none of them loses their name
            const shownLogins = getShownLogins(convertPolicyEmployeesToApprovalWorkflows({policy, personalDetails: {}, localeCompare, currentUserLogin: ownerEmail}));
            expect(shownLogins).toEqual(expect.arrayContaining(['8@example.com', '9@example.com']));
            expect(logins).toEqual(expect.arrayContaining(shownLogins));
        });

        it('should include an approver that only a rule forwards to', () => {
            // Given a rule that routes member 1 to someone who isn't on employeeList
            const policy = createMock<Policy>({
                id: '1',
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, submitsTo: ownerEmail},
                    '1@example.com': {email: '1@example.com', submitsTo: ownerEmail},
                },
            });
            const rules: Record<string, ApprovalWorkflowRule> = {
                rule0: {
                    triggers: {'1': CONST.RULES.TRIGGERS.REPORT_SUBMIT},
                    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: ['1@example.com']},
                    actions: {'1': {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: '7@example.com'}},
                },
            };

            // When the logins are collected without building the workflows
            const logins = getApprovalWorkflowLogins(policy, rules);

            // Then the rule's approver is among them along with everyone else the rule-based workflows show
            const shownLogins = getShownLogins(convertApprovalWorkflowRulesToWorkflows({policy, personalDetails: {}, localeCompare, currentUserLogin: ownerEmail, rules}));
            expect(shownLogins).toContain('7@example.com');
            expect(logins).toEqual(expect.arrayContaining(shownLogins));
        });
        it('should include a removed approver that only a fork branch shows', () => {
            // Given rule-based workflows where member 1 has no rules, so employeeList routes them. Their approver sends reports
            // over 1,000.00 to 3@example.com, who sends them to someone no longer on the workspace instead of on to 4@example.com
            const policy = createMock<Policy>({
                id: '1',
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: ownerEmail,
                approver: ownerEmail,
                approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                employeeList: {
                    [ownerEmail]: {email: ownerEmail, submitsTo: ownerEmail},
                    '1@example.com': {email: '1@example.com', submitsTo: '2@example.com'},
                    '2@example.com': {email: '2@example.com', submitsTo: ownerEmail, forwardsTo: '4@example.com', approvalLimit: 100000, overLimitForwardsTo: '3@example.com'},
                    '3@example.com': {email: '3@example.com', submitsTo: ownerEmail, forwardsTo: '9@example.com'},
                    '4@example.com': {email: '4@example.com', submitsTo: ownerEmail},
                },
            });
            const {approvalWorkflows} = convertApprovalWorkflowRulesToWorkflows({policy, personalDetails: {}, localeCompare, currentUserLogin: ownerEmail, rules: {}});
            const topLevelLogins = approvalWorkflows.flatMap((workflow) => workflow.approvers.map((approver) => approver.email));
            const forkBranchLogins = approvalWorkflows.flatMap((workflow) =>
                workflow.approvers.flatMap((approver) => approver.forkBranches ?? []).flatMap((branch) => branch.approvers.map((approver) => approver.email)),
            );
            expect(topLevelLogins).not.toContain('9@example.com');
            expect(forkBranchLogins).toContain('9@example.com');

            // When the logins are collected without building the workflows
            const logins = getApprovalWorkflowLogins(policy, {});

            // Then the fork branch's approver is among them, so the fork description shows their name instead of their email
            expect(logins).toContain('9@example.com');
        });
    });

    describe('getNonMemberApproverError', () => {
        it('only offers deleting the workflow when it is not the default one', () => {
            // Given a flagged approver on a custom workflow and on the default workflow
            // When the error copy is picked
            // Then the default workflow, which can't be deleted, only asks for a new approver
            const removedApprover = buildApprover(9, {isNotWorkspaceMember: true});
            expect(getNonMemberApproverError(removedApprover, false)).toBe('workflowsPage.approverNotWorkspaceMember');
            expect(getNonMemberApproverError(removedApprover, true)).toBe('workflowsPage.defaultWorkflowApproverNotWorkspaceMember');
        });

        it('returns no error when every route points at a member', () => {
            // Given an approver with no flags
            // When the error copy is picked
            // Then there is nothing to fix
            expect(getNonMemberApproverError(buildApprover(1), false)).toBeUndefined();
        });
    });

    describe('approval workflows owned by a connected integration', () => {
        const POLICY_ID = 'ats-policy';

        function buildPolicyWithConnectedATS(approvalMode: ValueOf<typeof CONST.MERGE.APPROVAL_MODE> | null): Policy {
            return createMock<Policy>({
                id: POLICY_ID,
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {
                        config: {
                            integration: 'greenhouse',
                            approvalMode,
                            approverField: CONST.MERGE.ATS_APPROVER_FIELD.RECRUITER,
                            finalApprover: 'recruiter@example.com',
                            filters: null,
                        },
                    },
                },
            });
        }

        describe('isApprovalWorkflowLockedByIntegration', () => {
            it.each([CONST.MERGE.APPROVAL_MODE.BASIC, CONST.MERGE.APPROVAL_MODE.ADVANCED])('locks the workflows when the ATS is in %s mode', (approvalMode) => {
                expect(isApprovalWorkflowLockedByIntegration(buildPolicyWithConnectedATS(approvalMode), false)).toBe(true);
            });

            it('leaves the workflows editable when the ATS is in custom mode', () => {
                expect(isApprovalWorkflowLockedByIntegration(buildPolicyWithConnectedATS(CONST.MERGE.APPROVAL_MODE.CUSTOM), false)).toBe(false);
            });

            it('leaves the workflows editable when the ATS has no approval mode set yet', () => {
                expect(isApprovalWorkflowLockedByIntegration(buildPolicyWithConnectedATS(null), false)).toBe(false);
            });

            // Disconnecting the ATS drops the lock; the workflow it produced stays in place for the admin to edit.
            it('leaves the workflows editable once the ATS is disconnected', () => {
                expect(isApprovalWorkflowLockedByIntegration(createMock<Policy>({id: POLICY_ID, connections: {}}), false)).toBe(false);
            });

            it('locks the workflows when an ATS in basic mode is connected alongside an HR provider in custom mode', () => {
                const policy = createMock<Policy>({
                    id: POLICY_ID,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {config: {integration: 'workday', approvalMode: CONST.MERGE.APPROVAL_MODE.CUSTOM, groups: []}},
                        [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {config: {integration: 'greenhouse', approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, filters: null}},
                    },
                });

                expect(isApprovalWorkflowLockedByIntegration(policy, false)).toBe(true);
            });
        });

        describe('getApprovalWorkflowSource', () => {
            it.each([CONST.MERGE.APPROVAL_MODE.BASIC, CONST.MERGE.APPROVAL_MODE.ADVANCED])(
                'names the connected ATS provider and links to the recruiting settings in %s mode',
                (approvalMode) => {
                    expect(getApprovalWorkflowSource(buildPolicyWithConnectedATS(approvalMode), POLICY_ID, false)).toEqual({
                        providerName: 'Greenhouse',
                        settingsRoute: ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.RECRUITING),
                    });
                },
            );

            it('has no source in custom mode, because the admin owns the workflow', () => {
                expect(getApprovalWorkflowSource(buildPolicyWithConnectedATS(CONST.MERGE.APPROVAL_MODE.CUSTOM), POLICY_ID, false)).toBeUndefined();
            });

            it('has no source when nothing is connected', () => {
                expect(getApprovalWorkflowSource(createMock<Policy>({id: POLICY_ID, connections: {}}), POLICY_ID, false)).toBeUndefined();
            });

            it('prefers a connected HR provider over the ATS', () => {
                const policy = createMock<Policy>({
                    id: POLICY_ID,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {config: {integration: 'workday', approvalMode: CONST.MERGE.APPROVAL_MODE.CUSTOM, groups: []}},
                        [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: {config: {integration: 'greenhouse', approvalMode: CONST.MERGE.APPROVAL_MODE.BASIC, filters: null}},
                    },
                });

                expect(getApprovalWorkflowSource(policy, POLICY_ID, false)).toEqual({
                    providerName: 'Workday',
                    settingsRoute: ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.PEOPLE),
                });
            });
        });

        describe('NetSuite', () => {
            function buildPolicyWithNetSuite(syncPeople: boolean, syncApprovalWorkflow: boolean, setFinalApprover: boolean): Policy {
                return createMock<Policy>({
                    id: POLICY_ID,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {options: {config: {syncOptions: {syncPeople, syncApprovalWorkflow, setFinalApprover}}}},
                    },
                });
            }

            it.each([
                [true, false],
                [false, true],
                [true, true],
            ])('locks the workflows when NetSuite imports employees and sets approvers (syncApprovalWorkflow: %s, setFinalApprover: %s)', (syncApprovalWorkflow, setFinalApprover) => {
                // Given a NetSuite connection that imports employees in an approval mode that sets approvers
                const policy = buildPolicyWithNetSuite(true, syncApprovalWorkflow, setFinalApprover);

                // When we check who owns the approval workflow
                // Then NetSuite does, the same way an HR integration that sets approvers does
                expect(isApprovalWorkflowLockedByIntegration(policy, false)).toBe(true);
                expect(getApprovalWorkflowSource(policy, POLICY_ID, false)).toEqual({
                    providerName: 'NetSuite',
                    settingsRoute: ROUTES.POLICY_ACCOUNTING_NETSUITE_ADVANCED.getRoute(POLICY_ID),
                });
            });

            it('names NetSuite when an HR provider in custom mode leaves the approvers to it', () => {
                // Given Workday in custom mode alongside a NetSuite connection that imports employees and sets approvers
                const policy = createMock<Policy>({
                    id: POLICY_ID,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {config: {integration: 'workday', approvalMode: CONST.MERGE.APPROVAL_MODE.CUSTOM, groups: []}},
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {options: {config: {syncOptions: {syncPeople: true, syncApprovalWorkflow: true, setFinalApprover: false}}}},
                    },
                });

                // When we check where the approval workflow comes from
                // Then it's NetSuite, since it's what locks the workflows and where admins change who approves
                expect(getApprovalWorkflowSource(policy, POLICY_ID, false)).toEqual({
                    providerName: 'NetSuite',
                    settingsRoute: ROUTES.POLICY_ACCOUNTING_NETSUITE_ADVANCED.getRoute(POLICY_ID),
                });
            });

            it('names the HR provider when its approval mode sets the approvers alongside NetSuite', () => {
                // Given Gusto in a mode that sets approvers alongside a NetSuite connection that sets them too
                const policy = createMock<Policy>({
                    id: POLICY_ID,
                    connections: {
                        [CONST.POLICY.CONNECTIONS.NAME.GUSTO]: {config: {approvalMode: CONST.GUSTO.APPROVAL_MODE.BASIC}},
                        [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {options: {config: {syncOptions: {syncPeople: true, syncApprovalWorkflow: true, setFinalApprover: false}}}},
                    },
                });

                // When we check where the approval workflow comes from
                // Then it's Gusto, since its approval mode is what NewDot shows as the source of the approvers
                expect(getApprovalWorkflowSource(policy, POLICY_ID, false)?.settingsRoute).toBe(
                    ROUTES.WORKSPACE_CONNECTIONS.getRoute(POLICY_ID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.PEOPLE),
                );
            });

            it('leaves the workflows editable when approval workflow rules route the reports', () => {
                // Given a NetSuite connection that imports employees and sets approvers, on a workspace that still has
                // approval workflow rules
                const policy = buildPolicyWithNetSuite(true, true, true);

                // When we check who owns the approval workflow
                // Then the admin does, since NetSuite syncs leave their approvers out while the rules route the reports
                expect(isApprovalWorkflowLockedByIntegration(policy, true)).toBe(false);
                expect(getApprovalWorkflowSource(policy, POLICY_ID, true)).toBeUndefined();
            });

            it('leaves the workflows editable when NetSuite is set to Configure manually', () => {
                // Given a NetSuite connection that imports employees without setting their approvers
                const policy = buildPolicyWithNetSuite(true, false, false);

                // When we check who owns the approval workflow
                // Then the admin does
                expect(isApprovalWorkflowLockedByIntegration(policy, false)).toBe(false);
                expect(getApprovalWorkflowSource(policy, POLICY_ID, false)).toBeUndefined();
            });

            it('leaves the workflows editable when NetSuite does not import employees', () => {
                // Given a NetSuite connection whose approval mode would set approvers, but which imports no employees
                const policy = buildPolicyWithNetSuite(false, true, true);

                // When we check who owns the approval workflow
                // Then the admin does, since NetSuite only sets approvers for the employees it imports
                expect(isApprovalWorkflowLockedByIntegration(policy, false)).toBe(false);
                expect(getApprovalWorkflowSource(policy, POLICY_ID, false)).toBeUndefined();
            });
        });
    });
});
