import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {BankAccountList} from '@src/types/onyx';
import type {ApprovalWorkflowOnyx, Approver, ApproverForkBranch, Member} from '@src/types/onyx/ApprovalWorkflow';
import type ApprovalWorkflow from '@src/types/onyx/ApprovalWorkflow';
import type {ApprovalWorkflowActions, ApprovalWorkflowRule, ApprovalWorkflowTriggers} from '@src/types/onyx/ApprovalWorkflowRules';
import type {ImportedSpreadsheetApprover} from '@src/types/onyx/ImportedSpreadsheetMemberData';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {PersonalDetailsList} from '@src/types/onyx/PersonalDetails';
import type PersonalDetails from '@src/types/onyx/PersonalDetails';
import type Policy from '@src/types/onyx/Policy';
import type PolicyEmployee from '@src/types/onyx/PolicyEmployee';
import type {PolicyEmployeeList} from '@src/types/onyx/PolicyEmployee';
import type Rule from '@src/types/onyx/Rule';
import type {RuleFilter, RuleFilterComparison, RuleFilterNode} from '@src/types/onyx/RuleFilters';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';

import type {ApprovalWorkflowRulesDiff} from './RuleUtils';

import {canUseMismatchedCurrencyBankAccount, isBankAccountPartiallySetup} from './BankAccountUtils';
import {getConnectedHRProvider, getHRAdvancedModeFinalApprover, getHRFinalApprover, isAnyHRConnected, isHRAdvancedMode, isAnyHRReadOnlyWorkflowMode} from './merge/HRUtils';
import {getConnectedATSProvider, isAnyRecruitingReadOnlyWorkflowMode} from './merge/RecruitingUtils';
import {doesNetSuiteSetApprovers} from './NetSuiteUtils';
import {rand64} from './NumberUtils';
import {
    canMemberWrite,
    evaluateApprovalWorkflowRule,
    getDefaultApprover,
    isExpensifyTeam,
    isNonMemberApprover,
    isSubmitPolicy,
    shouldFilterExpensifyTeam,
    shouldHideDynamicExternalWorkflowPeople,
} from './PolicyUtils';
import {fromIndexMap, getApprovalWorkflowRulesForPolicy, isApprovalWorkflowRule, isRuleFilterComparison, toIndexMap} from './RuleUtils';

const INITIAL_APPROVAL_WORKFLOW: ApprovalWorkflowOnyx = {
    members: [],
    approvers: [],
    availableMembers: [],
    usedApproverEmails: [],
    isDefault: false,
    action: CONST.APPROVAL_WORKFLOW.ACTION.CREATE,
    originalApprovers: [],
};

/** The integration a policy's approval workflow comes from, when it comes from one instead of being built here. */
type ApprovalWorkflowSource = {
    /** Provider to name as the workflow's source (e.g. `'Workday'`, `'Greenhouse'`). */
    providerName: string;

    /** The Connections tab that lists that connection, where the routing is actually configured. */
    settingsRoute: Route;
};

/**
 * Upgrade page to send a workspace to when it can't create approval workflows on its current plan.
 * Submit workspaces get the Submit-specific intro and return to Workflows; other non-Control workspaces return to `controlPlanBackTo` after upgrading.
 */
function getApprovalsUpgradeRoute(policy: OnyxEntry<Policy>, controlPlanBackTo: string): Route {
    if (isSubmitPolicy(policy)) {
        return ROUTES.WORKSPACE_UPGRADE.getRoute(policy?.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmit.alias, ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy?.id));
    }

    return ROUTES.WORKSPACE_UPGRADE.getRoute(policy?.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.alias, controlPlanBackTo);
}

/**
 * Returns whether NetSuite routes the policy's reports. A sync that finds approval workflow rules leaves its approvers
 * out, so the rules keep routing the reports even when NetSuite is set to set the approvers.
 */
function doesNetSuiteOwnApprovalWorkflow(policy: OnyxEntry<Policy>, hasPolicyApprovalWorkflowRules: boolean): boolean {
    return doesNetSuiteSetApprovers(policy) && !hasPolicyApprovalWorkflowRules;
}

function getApprovalWorkflowSource(policy: OnyxEntry<Policy>, policyID: string | undefined, hasPolicyApprovalWorkflowRules: boolean): ApprovalWorkflowSource | undefined {
    // An HR provider in custom mode leaves the approvers to the workspace, so NetSuite setting them is what locks the
    // workflows then, and admins need to change NetSuite's settings to edit them
    if (isAnyHRConnected(policy) && (isAnyHRReadOnlyWorkflowMode(policy) || !doesNetSuiteOwnApprovalWorkflow(policy, hasPolicyApprovalWorkflowRules))) {
        return {
            providerName: getConnectedHRProvider(policy)?.displayName ?? '',
            settingsRoute: ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.PEOPLE),
        };
    }
    if (isAnyRecruitingReadOnlyWorkflowMode(policy)) {
        return {
            providerName: getConnectedATSProvider(policy)?.displayName ?? '',
            settingsRoute: ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.RECRUITING),
        };
    }
    if (doesNetSuiteOwnApprovalWorkflow(policy, hasPolicyApprovalWorkflowRules)) {
        return {
            providerName: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
            settingsRoute: ROUTES.POLICY_ACCOUNTING_NETSUITE_ADVANCED.getRoute(policyID),
        };
    }
    return undefined;
}

function isApprovalWorkflowLockedByIntegration(policy: OnyxEntry<Policy>, hasPolicyApprovalWorkflowRules: boolean): boolean {
    return isAnyHRReadOnlyWorkflowMode(policy) || isAnyRecruitingReadOnlyWorkflowMode(policy) || doesNetSuiteOwnApprovalWorkflow(policy, hasPolicyApprovalWorkflowRules);
}

type GetApproversParams = {
    /**
     * List of employees in the policy
     */
    employees: PolicyEmployeeList;

    /**
     * Personal details of the employees where the key is the email
     */
    personalDetailsByEmail: PersonalDetailsList;

    /**
     * Email of the first approver
     */
    firstEmail: string;

    /**
     * Policy the chain belongs to. When passed, an approver who is no longer on the workspace is kept at the end of
     * the chain, flagged, instead of the chain silently stopping before them.
     */
    policy?: OnyxEntry<Policy>;

    /** Whether the policy's full member list has loaded, so an approver missing from it really left */
    hasLoadedMembers?: boolean;

    /**
     * Whether the chain is for approval workflow rules, which can't follow every route employee settings send reports
     * down, so those routes fork from it, see `Approver.forkBranches`. Without the rules, the employee settings are what
     * the workflow saves, so it has no forks.
     */
    shouldFindForks?: boolean;
};

/** Whether the approver only gets the reports over an amount, which makes them an optional over-limit approver */
function isOptionalOverLimitApprover(approver: Approver | undefined): boolean {
    return approver?.overLimitAmount !== undefined;
}

/**
 * Whether a step of a workflow being edited has no approver yet. A step can hold a condition before it has an approver, and an
 * agent still being created has an account ID before it has an email.
 */
function isEmptyApprovalStep(approver: Approver | undefined): boolean {
    return !approver?.email && !approver?.accountID;
}

/** A step with no approver yet. It only needs a placeholder approver when it has a condition to keep. */
function buildEmptyApprovalStep(overLimitAmount: number | undefined): Approver | undefined {
    return overLimitAmount === undefined ? undefined : {email: '', displayName: '', overLimitAmount};
}

/** Every report goes to the first approver, so only the steps after it can get just the reports over an amount */
function canApprovalStepHaveCondition(stepIndex: number): boolean {
    return stepIndex > 0;
}

/** Whether a step only gets the reports over an amount */
function hasApprovalStepConditions(approvers: Array<Approver | undefined>): boolean {
    return approvers.some(isOptionalOverLimitApprover);
}

type GetSuggestedWorkflowNameParams = {
    approvers: Array<Approver | undefined>;
    isDefault: boolean;

    /** Currency of the report total conditions */
    currency: string;

    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    formatPhoneNumber: (phoneNumber: string) => string;
};

/** The name suggested for a workflow the admin hasn't named, empty while there is nothing to tell it apart by. */
function getSuggestedWorkflowName({approvers, isDefault, currency, translate, convertToDisplayString, formatPhoneNumber}: GetSuggestedWorkflowNameParams): string {
    if (isDefault) {
        return translate('common.default');
    }

    const overLimitAmount = approvers.find((approver) => approver?.overLimitAmount !== undefined)?.overLimitAmount;
    if (overLimitAmount !== undefined) {
        return translate('workflowsApprovalPanel.suggestedNameReportsOver', {amount: convertToDisplayString(overLimitAmount, currency)});
    }

    const firstApprover = approvers.at(0);
    if (!firstApprover || isEmptyApprovalStep(firstApprover)) {
        return '';
    }
    const approver = Str.isSMSLogin(firstApprover.displayName) ? formatPhoneNumber(firstApprover.displayName) : firstApprover.displayName;

    // Names and emails can be long enough for the suggestion not to be a valid name
    return Array.from(translate('workflowsApprovalPanel.suggestedNameApproves', {approver})).slice(0, CONST.TITLE_CHARACTER_LIMIT).join('').trim();
}

/** Whether a workflow name, without the spaces around it, is longer than workflow names can be. Counts characters the way the backend does. */
function isWorkflowNameTooLong(name: string): boolean {
    return Array.from(name.trim()).length > CONST.TITLE_CHARACTER_LIMIT;
}

/** Whether approval workflow rules send a report for `amount` to the approver, which skips an optional over-limit approver the report isn't over */
function doesApproverGetReport(approver: Approver, amount: number): boolean {
    return approver.overLimitAmount === undefined || amount > approver.overLimitAmount;
}

/**
 * Whether an optional over-limit approver's amount is lower than the one of the optional over-limit approver right before them.
 * Without approval workflow rules, an approver sends reports on to a single over-limit approver, over a single amount, so
 * optional over-limit approvers in a row only work with amounts that go up. Rules keep to it too, so a workflow saves the same
 * way either way.
 */
function isOverLimitAmountBelowPreviousApprover(overLimitAmount: number | undefined, previousOverLimitAmount: number | undefined): boolean {
    return overLimitAmount !== undefined && previousOverLimitAmount !== undefined && overLimitAmount < previousOverLimitAmount;
}

/** The approvers of a workflow imported from a spreadsheet, which lists each one in their own place, over-limit approvers included */
function getApproversFromImportedApprovers(importedApprovers: ImportedSpreadsheetApprover[]): Approver[] {
    return importedApprovers.map(({email, overLimitAmount}) => ({email, displayName: email, ...(overLimitAmount !== undefined && {overLimitAmount})}));
}

/** Whether the email names someone, rather than the "no one" Expensify Classic can store for nobody */
function isApproverEmail(email: string | undefined): email is string {
    return !!email && email.toLowerCase() !== CONST.POLICY.EMPLOYEE_NO_ONE;
}

/**
 * Whether the employee sends every report to their over-limit approver. Expensify Classic admins set an approval limit of
 * $1.00 or less for that, since it's over almost any report total, so it's read as `forwardsTo` pointing at them.
 */
function sendsEveryReportOverLimit(employee: PolicyEmployee | undefined): boolean {
    return (
        employee?.approvalLimit !== undefined &&
        employee.approvalLimit !== null &&
        employee.approvalLimit <= CONST.POLICY.EVERY_REPORT_OVER_LIMIT_APPROVAL_LIMIT &&
        isApproverEmail(employee.overLimitForwardsTo)
    );
}

/** The employee's approval limit, when it sends the reports over it to someone */
function getEmployeeApprovalLimit(employee: PolicyEmployee | undefined): number | undefined {
    return !!employee?.approvalLimit && !sendsEveryReportOverLimit(employee) && isApproverEmail(employee.overLimitForwardsTo) ? employee.approvalLimit : undefined;
}

/**
 * Where an employee sends a report for `amount` once they approve it, the way the backend routes reports without approval
 * workflow rules: to their over-limit approver when it's over their approval limit, and to `forwardsTo` otherwise.
 */
function getEmployeeNextApproverEmail(employee: PolicyEmployee | undefined, amount: number): string | undefined {
    const approvalLimit = getEmployeeApprovalLimit(employee);
    const isOverLimit = sendsEveryReportOverLimit(employee) || (approvalLimit !== undefined && amount > approvalLimit);
    const nextEmail = isOverLimit ? employee?.overLimitForwardsTo : employee?.forwardsTo;

    // Expensify Classic ends a report's approvals at an employee whose over-limit approver is themselves
    const isOverLimitToThemselves = isOverLimit && nextEmail === employee?.email;
    return isApproverEmail(nextEmail) && !isOverLimitToThemselves ? nextEmail : undefined;
}

/**
 * The approvers that reports from members outside `excludedMemberEmails` can reach without approval workflow rules. Members
 * without an approver of their own submit to the default approver, so everyone the default approver's reports reach counts too.
 */
function getApproverEmailsReachedByOtherMembers(employees: PolicyEmployeeList, excludedMemberEmails: Set<string>, defaultApprover: string | undefined): Set<string> {
    const reachedEmails = new Set<string>();
    const emailsToVisit = isApproverEmail(defaultApprover) ? [defaultApprover] : [];
    for (const employee of Object.values(employees)) {
        if (!employee.email || excludedMemberEmails.has(employee.email) || !isApproverEmail(employee.submitsTo)) {
            continue;
        }
        emailsToVisit.push(employee.submitsTo);
    }

    for (let email = emailsToVisit.pop(); email !== undefined; email = emailsToVisit.pop()) {
        if (reachedEmails.has(email)) {
            continue;
        }
        reachedEmails.add(email);

        // A report within the approver's limit and one over it can go to different approvers
        for (const amount of [0, Number.MAX_SAFE_INTEGER]) {
            const nextEmail = getEmployeeNextApproverEmail(employees[email], amount);
            if (nextEmail) {
                emailsToVisit.push(nextEmail);
            }
        }
    }
    return reachedEmails;
}

/** A fresh one-approver legacy chain must not end routing that another member still needs. */
function getUnsafeLegacyMemberWorkflowFirstApprovers(policy: OnyxEntry<Policy>, movedMemberEmail: string): Set<string> {
    const employees = policy?.employeeList ?? {};
    const defaultApprover = getDefaultApprover(policy);
    const startingApprovers = new Set<string>();
    for (const employee of Object.values(employees)) {
        if (!employee?.email || employee.email === movedMemberEmail || employee.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        const firstApprover = employee.submitsTo || defaultApprover;
        if (isApproverEmail(firstApprover)) {
            startingApprovers.add(firstApprover);
        }
    }

    const {amounts} = getApprovalLimitAmounts(Object.values(employees).map((employee) => getEmployeeApprovalLimit(employee)));
    const unsafeApprovers = new Set<string>();
    for (const amount of amounts) {
        for (const firstApprover of startingApprovers) {
            const visited = new Set<string>();
            let email: string | undefined = firstApprover;
            while (email && !visited.has(email)) {
                visited.add(email);
                const nextEmail = getEmployeeNextApproverEmail(employees[email], amount);
                if (!nextEmail || visited.has(nextEmail)) {
                    break;
                }
                unsafeApprovers.add(email);
                email = nextEmail;
            }
        }
    }
    return unsafeApprovers;
}

/** Opening-chain edits must preserve every route that other members still use on the legacy backend. */
function hasUnsafeLegacyMemberWorkflowChanges(workflow: ApprovalWorkflowOnyx, policy: OnyxEntry<Policy>): boolean {
    const context = workflow.memberWorkflow;
    if (!context || !policy) {
        return false;
    }
    if (context.isConfirmed) {
        return !context.destination && getUnsafeLegacyMemberWorkflowFirstApprovers(policy, context.member.email).has(workflow.approvers.at(0)?.email ?? '');
    }
    const approvers = workflow.approvers.filter((approver): approver is Approver => !!approver);
    if (!approvers.length || approvers.length !== workflow.approvers.length) {
        return false;
    }
    const employees = policy.employeeList ?? {};
    const defaultApprover = getDefaultApprover(policy);
    const sharedApprovers = getApproverEmailsReachedByOtherMembers(employees, new Set([context.member.email]), defaultApprover);
    const updatedEmployees = convertApprovalWorkflowToPolicyEmployees({
        approvalWorkflow: {...workflow, approvers},
        previousEmployeeList: employees,
        type: CONST.APPROVAL_WORKFLOW.TYPE.CREATE,
        defaultApprover,
    });
    return Object.entries(updatedEmployees).some(([email, update]) => {
        if (!sharedApprovers.has(email)) {
            return false;
        }
        const previous = employees[email];
        const next = {...previous, ...update};
        const {amounts} = getApprovalLimitAmounts([getEmployeeApprovalLimit(previous), getEmployeeApprovalLimit(next)]);
        return amounts.some((amount) => getEmployeeNextApproverEmail(previous, amount) !== getEmployeeNextApproverEmail(next, amount));
    });
}

/** Compare only the persisted name, chain and membership data, not display metadata or ordering of member pills. */
function hasMemberApprovalWorkflowChanges(workflow: ApprovalWorkflowOnyx): boolean {
    const context = workflow.memberWorkflow;
    if (!context) {
        return false;
    }
    const originalApprovers = context.isConfirmed ? context.destination?.approvers : workflow.originalApprovers;
    const hasApproverChanges =
        !!originalApprovers &&
        (workflow.approvers.length !== originalApprovers.length ||
            workflow.approvers.some((approver, index) => {
                const original = originalApprovers.at(index);
                return !approver || !original || approver.email !== original.email || approver.overLimitAmount !== original.overLimitAmount;
            }));
    if (!context.isConfirmed) {
        const originalFirstApprover = workflow.originalApprovers.at(0)?.email;
        return !!originalFirstApprover && workflow.approvers.at(0)?.email === originalFirstApprover && hasApproverChanges;
    }
    const destination = context.destination;
    if (!destination) {
        return true;
    }
    const memberEmails = new Set(workflow.members.map((member) => member.email));
    const destinationEmails = new Set(destination.members.map((member) => member.email));
    return (
        !!workflow.isDefault !== !!destination.isDefault ||
        (workflow.name ?? '') !== (destination.name ?? '') ||
        memberEmails.size !== destinationEmails.size ||
        [...memberEmails].some((email) => !destinationEmails.has(email)) ||
        hasApproverChanges
    );
}

/** Report totals, in cents. A missing bound means there's no limit on that side. */
type AmountRange = {
    /** Exclusive */
    over?: number;

    /** Inclusive */
    upTo?: number;
};

/**
 * The amount ranges the routes at `routeIndexes` cover. Each route covers the amounts over the approval limit before its
 * index and up to the one at it.
 *
 * @param canExtendOver - whether a range can also cover the amounts of the route at an index, which makes it simpler when
 * those amounts don't matter
 */
function getAmountRanges(routeIndexes: number[], approvalLimits: number[], canExtendOver: (routeIndex: number) => boolean): AmountRange[] {
    const ranges: AmountRange[] = [];
    let rangeStart: number | undefined;
    let hasCoveredRoute = false;

    // Going one past the last route closes the range still open at the end
    for (let routeIndex = 0; routeIndex <= approvalLimits.length + 1; routeIndex++) {
        const isCovered = routeIndexes.includes(routeIndex);
        if (routeIndex <= approvalLimits.length && (isCovered || canExtendOver(routeIndex))) {
            rangeStart ??= routeIndex;
            hasCoveredRoute ||= isCovered;
            continue;
        }

        if (rangeStart !== undefined && hasCoveredRoute) {
            const rangeEnd = routeIndex - 1;
            ranges.push({
                ...(rangeStart > 0 ? {over: approvalLimits.at(rangeStart - 1)} : {}),
                ...(rangeEnd < approvalLimits.length ? {upTo: approvalLimits.at(rangeEnd)} : {}),
            });
        }
        rangeStart = undefined;
        hasCoveredRoute = false;
    }
    return ranges;
}

/** An approver a report goes through */
type RouteApprover = {
    email: string;

    /** Whether the report already went through them, which ends its route */
    isCircularReference: boolean;
};

type BuildApproversFromRoutesParams = {
    firstEmail: string | undefined;

    /** Amounts a report's total is compared to, beyond the approval limits `getApprovalLimit` finds */
    approvalLimits?: number[];

    /** Where a report for `amount` goes once the approver approves it, or undefined when they approve it */
    getNextApproverEmail: (email: string, amount: number) => string | undefined;

    /** The approver's own approval limit, when where they send a report depends on it */
    getApprovalLimit: (email: string) => number | undefined;

    /** Whether a report can go to the approver, rather than its approvals ending before them */
    canRouteTo: (email: string) => boolean;

    buildApprover: (email: string) => Approver;

    /**
     * Whether employee settings route the reports, rather than approval workflow rules. Employee settings can send some of
     * the reports that reach an approver down a branch that never comes back to the workflow, see `Approver.forkBranches`.
     */
    isRoutedByEmployeeSettings?: boolean;
};

type AddEmployeeRouteApproversParams = {
    /** The workflow's approvers so far, which the route's approvers are added to */
    approvers: Approver[];

    route: RouteApprover[];

    /** Approval limit the route's reports are over */
    overLimitAmount: number | undefined;

    /** The routes of the reports over the higher approval limits */
    higherRoutes: RouteApprover[][];

    buildApprover: (email: string) => Approver;

    /** Approvers whose employee settings send some of the reports that reach them where the workflow doesn't */
    forkApprovers: Set<Approver>;
};

/** The index of the approver a report goes to after the one at `previousIndex`: the first after them who hasn't approved it yet */
function getNextApproverIndex(approvers: Approver[], previousIndex: number, approvedEmails: Set<string>): number {
    return approvers.findIndex((approver, index) => index > previousIndex && !approver.isCircularReference && !approvedEmails.has(approver.email));
}

/** Whether the reports on the route get to the approver */
function doesRouteGoThrough(route: RouteApprover[], email: string): boolean {
    return route.some((routeApprover) => routeApprover.email === email);
}

/**
 * Add to the workflow's approvers the ones employee settings send a route's reports over an approval limit to. The
 * approvers new to the workflow that the route goes through before coming back to it are optional over-limit approvers,
 * as long as every bigger report that gets that far goes through them too. A route that never comes back, skips some of
 * the workflow's approvers, or goes through approvers bigger reports skip, forks from it. Its approvers are left out,
 * apart from the ones before the first approver bigger reports skip, or only the first of those when the route doesn't
 * come back, and the fork goes on whoever sends the reports away.
 */
function addEmployeeRouteApprovers({approvers, route, overLimitAmount, higherRoutes, buildApprover, forkApprovers}: AddEmployeeRouteApproversParams) {
    const approvedEmails = new Set(route.slice(0, 1).map(({email}) => email));
    let previousIndex = 0;
    let position = 1;
    while (position <= route.length) {
        const previousApprover = approvers.at(previousIndex);
        if (!previousApprover) {
            return;
        }

        // Every optional over-limit approver the workflow has so far is for a lower limit than this route's, so they all get the report
        const nextIndex = getNextApproverIndex(approvers, previousIndex, approvedEmails);
        const nextEmail = nextIndex === -1 ? undefined : approvers.at(nextIndex)?.email;
        const routeApprover = route.at(position);

        // The report's approvals end here, where its route ends or would go back to someone who already approved it, so
        // any approver the workflow has next never gets it
        if (!routeApprover || routeApprover.isCircularReference) {
            if (nextEmail) {
                forkApprovers.add(previousApprover);
            }
            return;
        }

        if (routeApprover.email === nextEmail) {
            approvedEmails.add(routeApprover.email);
            previousIndex = nextIndex;
            position++;
            continue;
        }

        // The report comes back to the workflow when it goes to approvers new to the workflow first, and then to the approver
        // the workflow has next, or to no one when the workflow has no one next either
        const detour: RouteApprover[] = [];
        for (const detourApprover of route.slice(position)) {
            if (detourApprover.isCircularReference || approvers.some((approver) => approver.email === detourApprover.email)) {
                break;
            }
            detour.push(detourApprover);
        }
        // The report skips the approver the workflow has next for one it already has, so it forks here
        if (detour.length === 0) {
            forkApprovers.add(previousApprover);
            return;
        }

        // Approval workflow rules give an optional over-limit approver every report over their limit, so the detour's approvers
        // only join the workflow up to the first one that some bigger report reaching the approver before the detour skips
        const biggerRoutes = higherRoutes.filter((higherRoute) => doesRouteGoThrough(higherRoute, previousApprover.email));
        const unsharedPosition = detour.findIndex((detourApprover) => !biggerRoutes.every((biggerRoute) => doesRouteGoThrough(biggerRoute, detourApprover.email)));
        const sharedDetour = unsharedPosition === -1 ? detour : detour.slice(0, unsharedPosition);

        const returnApprover = route.at(position + detour.length);
        const returnEmail = returnApprover?.isCircularReference ? undefined : returnApprover?.email;
        if (returnEmail === nextEmail) {
            const sharedApprovers = sharedDetour.map(({email}) => ({...buildApprover(email), isCircularReference: false, overLimitAmount}));
            approvers.splice(previousIndex + 1, 0, ...sharedApprovers);

            // A detour that comes back after an approver some bigger reports skip forks away from the last approver they share
            if (sharedApprovers.length < detour.length) {
                forkApprovers.add(sharedApprovers.at(-1) ?? previousApprover);
                return;
            }
            for (const {email} of detour) {
                approvedEmails.add(email);
            }
            previousIndex += detour.length;
            position += detour.length;
            continue;
        }

        // The over-limit approver new to the workflow still gets the reports over the limit, so the fork goes on them, unless
        // bigger reports skip them, or the reports already fork away at the approver who sends them there
        const firstDetourEmail = sharedDetour.at(0)?.email;
        if (firstDetourEmail && !forkApprovers.has(previousApprover)) {
            const forkApprover = {...buildApprover(firstDetourEmail), isCircularReference: false, overLimitAmount};
            approvers.splice(previousIndex + 1, 0, forkApprover);
            forkApprovers.add(forkApprover);
            return;
        }
        forkApprovers.add(previousApprover);
        return;
    }
}

type GetForkBranchesParams = {
    /** Where the fork's approver is among the workflow's approvers */
    forkIndex: number;

    approvers: Approver[];

    routes: RouteApprover[][];

    /** The report total each route is for */
    routeAmounts: number[];

    approvalLimits: number[];

    buildApprover: (email: string) => Approver;
};

/**
 * Where employee settings send the reports that leave the workflow right after a fork's approver, by report total, lowest
 * totals first. A report that goes on to the approver the workflow has next isn't part of the fork: the workflow shows where
 * it goes, and if it leaves the workflow later, that's the fork of the approver it leaves from. No report in the totals of a
 * route that doesn't reach the approver gets to them, so a branch can also cover those totals where that makes its range
 * simpler.
 */
function getForkBranches({forkIndex, approvers, routes, routeAmounts, approvalLimits, buildApprover}: GetForkBranchesParams): ApproverForkBranch[] {
    const forkEmail = approvers.at(forkIndex)?.email;
    const emailsAfterForkByRoute = routes.map((route) => {
        const forkPosition = route.findIndex(({email, isCircularReference}) => email === forkEmail && !isCircularReference);
        if (forkPosition === -1) {
            return undefined;
        }
        const circularPosition = route.findIndex(({isCircularReference}) => isCircularReference);
        return route.slice(forkPosition + 1, circularPosition === -1 ? undefined : circularPosition).map(({email}) => email);
    });

    // Who approval workflow rules send a report for `amount` to after the fork's approver. A flagged circular reference
    // doesn't get it, since the report's approvals end before them.
    const getNextWorkflowEmail = (amount: number) =>
        approvers.find((approver, index) => index > forkIndex && !approver.isCircularReference && doesApproverGetReport(approver, amount))?.email;

    const routeIndexesByEmailsAfterFork = new Map<string, {emails: string[]; routeIndexes: number[]}>();
    for (const [routeIndex, emails] of emailsAfterForkByRoute.entries()) {
        if (!emails || emails.at(0) === getNextWorkflowEmail(routeAmounts.at(routeIndex) ?? 0)) {
            continue;
        }
        const key = JSON.stringify(emails);
        const branch = routeIndexesByEmailsAfterFork.get(key) ?? {emails, routeIndexes: []};
        branch.routeIndexes.push(routeIndex);
        routeIndexesByEmailsAfterFork.set(key, branch);
    }

    return [...routeIndexesByEmailsAfterFork.values()]
        .flatMap(({emails, routeIndexes}) => {
            const branchApprovers = emails.map((email) => {
                const {displayName} = buildApprover(email);
                return {email, displayName};
            });
            return getAmountRanges(routeIndexes, approvalLimits, (routeIndex) => !emailsAfterForkByRoute.at(routeIndex)).map((range) => ({...range, approvers: branchApprovers}));
        })
        .sort((a, b) => (a.over ?? Number.NEGATIVE_INFINITY) - (b.over ?? Number.NEGATIVE_INFINITY));
}

/**
 * Build a workflow's approvers from the routes reports take through it. Only the approval limits change where a report goes,
 * so a report up to the lowest one, one between each pair, and one over the highest cover every route. The route of the
 * reports within every limit gives the approvers everyone gets. An approver a report over a limit goes through on top of
 * them is an optional over-limit approver for that limit, right after the approver who sends them the report. Where a
 * report over a limit leaves the route of the reports within it, approval workflow rules are taken to bring it back, so
 * approvers it skips still get every report. Employee settings can send it away for good instead, which forks the workflow,
 * see `addEmployeeRouteApprovers`.
 */
function buildApproversFromRoutes({
    firstEmail,
    approvalLimits = [],
    getNextApproverEmail,
    getApprovalLimit,
    canRouteTo,
    buildApprover,
    isRoutedByEmployeeSettings = false,
}: BuildApproversFromRoutesParams): Approver[] {
    const limits = new Set(approvalLimits);
    const getRoute = (amount: number): RouteApprover[] => {
        const route: RouteApprover[] = [];
        let email = firstEmail;
        while (email && canRouteTo(email)) {
            // A report never goes to the same approver twice, so its approvals end there. The approver is kept, flagged, for the
            // admin to fix.
            const isCircularReference = route.map((routeApprover) => routeApprover.email).includes(email);
            route.push({email, isCircularReference});
            if (isCircularReference) {
                break;
            }

            const approvalLimit = getApprovalLimit(email);
            if (approvalLimit !== undefined) {
                limits.add(approvalLimit);
            }
            email = getNextApproverEmail(email, amount);
        }
        return route;
    };

    // An approval limit only shows up once a report reaches its approver, so the routes are walked again until they find no new one
    let sortedLimits: number[] = [];
    let routeAmounts: number[] = [];
    let routes: RouteApprover[][] = [];
    let limitCount: number;
    do {
        limitCount = limits.size;
        sortedLimits = [...limits].sort((a, b) => a - b);
        routeAmounts = [...sortedLimits, (sortedLimits.at(-1) ?? 0) + 1];
        routes = routeAmounts.map(getRoute);
    } while (limits.size > limitCount);

    const [routeWithinLimits = [], ...routesOverLimits] = routes;
    const approvers: Approver[] = routeWithinLimits.map(({email, isCircularReference}) => ({...buildApprover(email), isCircularReference}));
    if (isRoutedByEmployeeSettings) {
        const forkApprovers = new Set<Approver>();
        for (const [routeIndex, route] of routesOverLimits.entries()) {
            addEmployeeRouteApprovers({approvers, route, overLimitAmount: sortedLimits.at(routeIndex), higherRoutes: routesOverLimits.slice(routeIndex + 1), buildApprover, forkApprovers});
        }
        return approvers.map((approver, index) =>
            forkApprovers.has(approver)
                ? {...approver, forkBranches: getForkBranches({forkIndex: index, approvers, routes, routeAmounts, approvalLimits: sortedLimits, buildApprover})}
                : approver,
        );
    }

    for (const [routeIndex, route] of routesOverLimits.entries()) {
        // The same approver can approve at different steps for different amounts, so each step of the route is looked for
        // after the approver before it rather than anywhere in the workflow
        let previousIndex = 0;
        const approvedEmails = new Set(route.slice(0, 1).map(({email}) => email));
        for (const [position, {email, isCircularReference}] of route.entries()) {
            if (position === 0) {
                continue;
            }
            if (isCircularReference) {
                break;
            }

            // A report skips the optional over-limit approvers it isn't over, and any approver who already approved it
            let index = previousIndex + 1;
            while (index < approvers.length && approvers.at(index)?.email !== email) {
                const approver = approvers.at(index);
                if (!isOptionalOverLimitApprover(approver) && !approvedEmails.has(approver?.email ?? '')) {
                    break;
                }
                index++;
            }

            // A route that skips an approver the workflow has, and never comes back to them, forks from the workflow, which only
            // shows the route within every limit, so it goes on from the approver it skips to
            const skippedEmail = approvers.at(index)?.email;
            const laterIndex = skippedEmail === email ? -1 : approvers.findIndex((approver, approverIndex) => approverIndex > index && approver.email === email);
            const isForkSkippingApprover = laterIndex !== -1 && !route.slice(position + 1).some((routeApprover) => routeApprover.email === skippedEmail);
            if (isForkSkippingApprover) {
                index = laterIndex;
            } else if (skippedEmail !== email) {
                // Optional over-limit approvers for higher limits go after the ones already after the same approver
                index = previousIndex + 1;
                while (isOptionalOverLimitApprover(approvers.at(index))) {
                    index++;
                }
                approvers.splice(index, 0, {...buildApprover(email), isCircularReference: false, overLimitAmount: sortedLimits.at(routeIndex)});
            }
            previousIndex = index;
            approvedEmails.add(email);
        }
    }
    return approvers;
}

/** Get the list of approvers for a given email */
function calculateApprovers({employees, firstEmail, personalDetailsByEmail, policy, hasLoadedMembers = false, shouldFindForks = false}: GetApproversParams): Approver[] {
    // Reports still route to an approver who left the workspace, so show them flagged for the admin to replace
    const isFlaggedNonMember = (email: string) => !employees[email] && !!policy && isNonMemberApprover(policy, email, hasLoadedMembers);

    return buildApproversFromRoutes({
        firstEmail,
        getNextApproverEmail: (email, amount) => getEmployeeNextApproverEmail(employees[email], amount),
        getApprovalLimit: (email) => getEmployeeApprovalLimit(employees[email]),
        canRouteTo: (email) => !!employees[email] || isFlaggedNonMember(email),
        buildApprover: (email) => {
            const employee = employees[email];
            return {
                email,
                forwardsTo: sendsEveryReportOverLimit(employee) ? employee?.overLimitForwardsTo : employee?.forwardsTo,
                avatar: personalDetailsByEmail[email]?.avatar,
                displayName: personalDetailsByEmail[email]?.displayName ?? email,
                ...(isFlaggedNonMember(email) ? {isNotWorkspaceMember: true} : {pendingAction: employee?.pendingAction, errors: employee?.errors}),
            };
        },
        isRoutedByEmployeeSettings: shouldFindForks,
    });
}

/**
 * Whether employee settings send some of the workflow's reports where it doesn't, see `Approver.forkBranches`. Saving the
 * workflow as approval workflow rules would send every report along it instead, so only removing its forks does that.
 */
function hasApprovalWorkflowForks(approvalWorkflow: Pick<ApprovalWorkflow, 'approvers'> | undefined): boolean {
    return !!approvalWorkflow?.approvers.some((approver) => !!approver.forkBranches);
}

/** Build a Member from a policy employee using personal details for avatar/displayName */
function buildMemberFromEmployee(employee: PolicyEmployee, personalDetailsByEmail: PersonalDetailsList, email: string): Member {
    return {
        email,
        avatar: personalDetailsByEmail[email]?.avatar,
        displayName: personalDetailsByEmail[email]?.displayName ?? email,
        pendingFields: employee.pendingFields,
    };
}

type PolicyConversionParams = {
    /** Policy data containing employees and approver information */
    policy: OnyxEntry<Policy>;

    /** Personal details of the employees */
    personalDetails: PersonalDetailsList;

    /** Email of the first approver in current edited workflow */
    firstApprover?: string;

    /** Locale comparison function */
    localeCompare: LocaleContextProps['localeCompare'];

    /** Current user's login email, used to determine if Expensify team members should be shown */
    currentUserLogin?: string;

    /** The policy's approval-workflow rules keyed by ruleID */
    rules?: Record<string, ApprovalWorkflowRule>;

    /** Whether the policy's full member list has loaded, so approvers missing from it can be flagged */
    hasLoadedMembers?: boolean;
};

type PolicyConversionResult = {
    /** List of approval workflows */
    approvalWorkflows: ApprovalWorkflow[];

    /** List of available members that can be selected in the workflow */
    availableMembers: Member[];

    /** Emails that are used as approvers in currently configured workflows */
    usedApproverEmails: string[];
};

/**
 * Find the first non-Expensify team member in the approval chain.
 * Used to skip internal Expensify approvers when displaying workflows to customers.
 * Returns undefined if no non-Expensify approver is found in the chain.
 */
function findFirstNonExpensifyApprover(employees: PolicyEmployeeList, startEmail: string): string | undefined {
    let email: string | undefined = startEmail;
    const visited = new Set<string>();

    while (email && !visited.has(email)) {
        if (!isExpensifyTeam(email)) {
            return email;
        }
        visited.add(email);
        email = getEmployeeNextApproverEmail(employees[email], 0);
    }

    return undefined;
}

/** Convert a list of policy employees to a list of approval workflows */
function convertPolicyEmployeesToApprovalWorkflows({
    policy,
    personalDetails,
    firstApprover,
    localeCompare,
    currentUserLogin,
    hasLoadedMembers,
}: PolicyConversionParams): PolicyConversionResult {
    const employees = policy?.employeeList ?? {};
    const defaultApprover = getHRFinalApprover(policy) ?? getDefaultApprover(policy);
    const approvalWorkflows: Record<string, ApprovalWorkflow> = {};
    const shouldFilterOutExpensifyTeam = shouldFilterExpensifyTeam(policy?.owner, currentUserLogin);

    // Keep track of used approver emails to display hints in the UI
    const usedApproverEmails = new Set<string>();
    const personalDetailsByEmail: PersonalDetailsList = {};
    for (const [key, value] of Object.entries(personalDetails)) {
        personalDetailsByEmail[value?.login ?? key] = value;
    }
    const availableMembers: Member[] = [];
    const hrAdvancedModeFinalApproverEmail = getHRAdvancedModeFinalApprover(policy);

    for (const employee of Object.values(employees)) {
        // The type doesn't allow it, but `employeeList` can hold a null entry at runtime, so skip it rather than crash
        if (!employee) {
            continue;
        }

        const {email, submitsTo, pendingAction} = employee;
        if (!email) {
            continue;
        }

        // Filter out Expensify team members from appearing as workflow members
        if (shouldFilterOutExpensifyTeam && isExpensifyTeam(email)) {
            continue;
        }

        // A member that is pending deletion keeps a stale submitsTo until the backend confirms the removal.
        // Skip them entirely so they can't create a workflow they will never be a member of, or mark their
        // stale approver as used. See https://github.com/Expensify/App/issues/99357
        if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        const member = buildMemberFromEmployee(employee, personalDetailsByEmail, email);
        availableMembers.push(member);

        // A member who submits to someone no longer on the workspace is still shown under that approver, flagged,
        // so the admin can see the broken workflow and fix it instead of it being hidden.
        if (!submitsTo) {
            continue;
        }

        // If submitsTo is an Expensify team member, find the first non-Expensify approver in the chain
        const effectiveSubmitsTo = shouldFilterOutExpensifyTeam && employees[submitsTo] ? (findFirstNonExpensifyApprover(employees, submitsTo) ?? submitsTo) : submitsTo;

        if (!approvalWorkflows[effectiveSubmitsTo]) {
            let approvers = calculateApprovers({employees, firstEmail: effectiveSubmitsTo, personalDetailsByEmail, policy, hasLoadedMembers});
            // The first approver isn't on employeeList but isn't flagged either, e.g. the owner or an HR advanced mode
            // manager, so still show them as the approver
            if (approvers.length === 0) {
                approvers = [
                    {
                        email: effectiveSubmitsTo,
                        forwardsTo: undefined,
                        avatar: personalDetailsByEmail[effectiveSubmitsTo]?.avatar,
                        displayName: personalDetailsByEmail[effectiveSubmitsTo]?.displayName ?? effectiveSubmitsTo,
                        isCircularReference: false,
                    },
                ];
            }
            if (shouldFilterOutExpensifyTeam) {
                // Keep a non-member approver even when it is an Expensify team email, so the workflow never ends up
                // without approvers and the admin can still see and fix it.
                approvers = approvers.filter((approver) => !!approver.isNotWorkspaceMember || !isExpensifyTeam(approver.email));
            }
            if (hrAdvancedModeFinalApproverEmail) {
                const lastApprover = approvers.at(-1);
                if (lastApprover && lastApprover.email !== hrAdvancedModeFinalApproverEmail) {
                    approvers.push({
                        email: hrAdvancedModeFinalApproverEmail,
                        forwardsTo: undefined,
                        avatar: personalDetailsByEmail[hrAdvancedModeFinalApproverEmail]?.avatar,
                        displayName: personalDetailsByEmail[hrAdvancedModeFinalApproverEmail]?.displayName ?? hrAdvancedModeFinalApproverEmail,
                        isCircularReference: false,
                    });
                    usedApproverEmails.add(hrAdvancedModeFinalApproverEmail);
                }
            }
            if (effectiveSubmitsTo !== firstApprover) {
                for (const approver of approvers) {
                    usedApproverEmails.add(approver.email);
                }
            }

            approvalWorkflows[effectiveSubmitsTo] = {
                members: [],
                approvers,
                isDefault: defaultApprover === effectiveSubmitsTo,
                pendingAction,
            };
        }

        approvalWorkflows[effectiveSubmitsTo].members.push(member);
        if (pendingAction) {
            approvalWorkflows[effectiveSubmitsTo].pendingAction = pendingAction;
        }
    }

    // Sort the workflows by the first approver's name (default workflow has priority)
    const sortedApprovalWorkflows = Object.values(approvalWorkflows).sort((a, b) => {
        if (a.isDefault) {
            return -1;
        }

        if (b.isDefault) {
            return 1;
        }

        return localeCompare(a.approvers.at(0)?.displayName ?? '', b.approvers.at(0)?.displayName ?? '');
    });

    // Add a default workflow if one doesn't exist (no employees submit to the default approver)
    const firstWorkflow = sortedApprovalWorkflows.at(0);
    if (firstWorkflow && !firstWorkflow.isDefault) {
        sortedApprovalWorkflows.unshift({
            members: [],
            approvers: calculateApprovers({employees, firstEmail: defaultApprover, personalDetailsByEmail, policy, hasLoadedMembers}),
            isDefault: true,
        });
    }

    // availableMembers built in loop above: all employees with email, excluding pending delete.
    // Includes members with orphaned submitsTo/forwardsTo so admins can fix chains from Expenses From picker.
    // See https://github.com/Expensify/Expensify/issues/598876
    availableMembers.sort((a, b) => localeCompare(a.displayName ?? a.email, b.displayName ?? b.email));

    return {approvalWorkflows: sortedApprovalWorkflows, usedApproverEmails: [...usedApproverEmails], availableMembers};
}

/**
 * The workflows a workspace actually enforces. Approval workflow rules route every workflow whatever the approval mode.
 * On `employeeList` only the advanced approval modes run more than one workflow, so under every other mode the default
 * workflow is the only one in force and the rest are inert. They can still be derived from `employeeList`, because
 * downgrading a workspace leaves each member's `submitsTo` in place.
 */
function getEnforcedApprovalWorkflows(approvalWorkflows: ApprovalWorkflow[], policy: OnyxEntry<Policy>, shouldUseRules: boolean): ApprovalWorkflow[] {
    if (shouldUseRules || policy?.approvalMode === CONST.POLICY.APPROVAL_MODE.ADVANCED || policy?.approvalMode === CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL || isHRAdvancedMode(policy)) {
        return approvalWorkflows;
    }

    return approvalWorkflows.filter((workflow) => workflow.isDefault);
}

/**
 * The enforced workflows seen from a member's side. A member left on an inert workflow by a downgrade submits to the
 * default approver like everyone else, so they move onto the default workflow rather than ending up on no workflow.
 */
function getEnforcedApprovalWorkflowsForMembers(approvalWorkflows: ApprovalWorkflow[], policy: OnyxEntry<Policy>, shouldUseRules: boolean): ApprovalWorkflow[] {
    const enforcedApprovalWorkflows = getEnforcedApprovalWorkflows(approvalWorkflows, policy, shouldUseRules);
    if (enforcedApprovalWorkflows.length === approvalWorkflows.length) {
        return enforcedApprovalWorkflows;
    }

    const membersOfInertWorkflows = approvalWorkflows.filter((workflow) => !workflow.isDefault).flatMap((workflow) => workflow.members);

    return enforcedApprovalWorkflows.map((workflow) => (workflow.isDefault ? {...workflow, members: [...workflow.members, ...membersOfInertWorkflows]} : workflow));
}

/**
 * Map every workflow member's email to the first approver of the workflow they belong to.
 * A member who approves their own expenses maps to themselves, matching what the Workflows tab shows.
 */
function getFirstApproverByMemberEmail(approvalWorkflows: ApprovalWorkflow[]): Record<string, Approver> {
    const firstApproverByMemberEmail: Record<string, Approver> = {};

    for (const workflow of approvalWorkflows) {
        const firstApprover = workflow.approvers.at(0);

        if (!firstApprover?.email) {
            continue;
        }

        for (const member of workflow.members) {
            if (!member.email) {
                continue;
            }

            firstApproverByMemberEmail[member.email] = firstApprover;
        }
    }

    return firstApproverByMemberEmail;
}

/** Whether any approval workflow in the workspace has more than one approver */
function hasMultiLevelApprovalWorkflow(approvalWorkflows: ApprovalWorkflow[]): boolean {
    return approvalWorkflows.some((workflow) => workflow.approvers.length > 1);
}

/** Label for a member's first approver: "1st approver" when their workflow has more than one level, "Approver" otherwise. */
function getFirstApproverLabel(isMultiLevelWorkflow: boolean, translate: LocaleContextProps['translate'], toLocaleOrdinalWithWords: LocaleContextProps['toLocaleOrdinalWithWords']): string {
    return isMultiLevelWorkflow ? `${toLocaleOrdinalWithWords(1)} ${translate('workflowsPage.approver').toLowerCase()}` : translate('workflowsPage.approver');
}

type ConvertApprovalWorkflowToPolicyEmployeesParams = {
    /**
     * Approval workflow to convert
     */
    approvalWorkflow: ApprovalWorkflow;

    /**
     * The previous employee list before the approval workflow was created
     */
    previousEmployeeList: PolicyEmployeeList;

    /**
     * Members to remove from the approval workflow
     */
    membersToRemove?: Member[];

    /**
     * Approvers to remove from the approval workflow
     */
    approversToRemove?: Approver[];

    /**
     * Mode to use when converting the approval workflow
     */
    type: ValueOf<typeof CONST.APPROVAL_WORKFLOW.TYPE>;

    /**
     * The email of the default approver
     */
    defaultApprover?: string;
};

type UpdateWorkflowDataOnApproverRemovalParams = {
    /**
     * An array of approval workflows that need to be updated.
     */
    approvalWorkflows: ApprovalWorkflow[];
    /**
     * The email of the approver being removed
     */
    removedApproverEmail: string;
    /**
     * The email of the workspace owner
     */
    ownerEmail: string;
    /**
     * Personal details of the workspace owner, used for the owner's avatar and display name when they replace the removed approver
     */
    ownerDetails?: PersonalDetails | null;
};

type UpdateWorkflowDataOnApproverRemovalResult = Array<
    ApprovalWorkflow & {
        /**
         * @property {boolean} [removeApprovalWorkflow] - A flag that determines if the approval workflow should be removed.
         *   - `true`: Indicates the approval workflow needs to be removed.
         *   - `false` or `undefined`: No removal is required; the workflow will be updated instead.
         */
        removeApprovalWorkflow?: boolean;
    }
>;

/**
 * This function converts an approval workflow into a list of policy employees.
 * An optimized list is created that contains only the updated employees to maintain minimal data changes.
 */
function convertApprovalWorkflowToPolicyEmployees({
    approvalWorkflow,
    previousEmployeeList,
    membersToRemove,
    approversToRemove,
    type,
    defaultApprover,
}: ConvertApprovalWorkflowToPolicyEmployeesParams): PolicyEmployeeList {
    const updatedEmployeeList: PolicyEmployeeList = {};
    const firstApprover = approvalWorkflow.approvers.at(0);

    if (!firstApprover) {
        throw new Error('Approval workflow must have at least one approver');
    }

    const pendingAction = type === CONST.APPROVAL_WORKFLOW.TYPE.CREATE ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

    const isRemoving = type === CONST.APPROVAL_WORKFLOW.TYPE.REMOVE;
    const nextHopsByApprover = isRemoving ? [] : getApproversNextHops(approvalWorkflow.approvers);
    const approvalLimits = isRemoving ? [] : getApprovalWorkflowRoutes(approvalWorkflow.approvers).approvalLimits;

    // An approver's employee settings route the reports of every workflow they're in. Removing this workflow leaves alone the
    // settings of approvers that other members' reports still reach, and saving it keeps the routes those reports take. Members
    // this save moves out of the workflow submit to the default approver from now on, and members without an approver of their
    // own submit to this workflow when it's the default one, so neither counts as another member.
    const memberEmails = new Set([...approvalWorkflow.members, ...(membersToRemove ?? [])].map(({email}) => email));
    const approverEmailsReachedByOthers = getApproverEmailsReachedByOtherMembers(previousEmployeeList, memberEmails, approvalWorkflow.isDefault ? undefined : defaultApprover);
    for (const [index, approver] of approvalWorkflow.approvers.entries()) {
        const isReachedByOthers = approverEmailsReachedByOthers.has(approver.email);

        // A non-member approver has no employee entry to update, and sending one would add a fake employee
        if (approver.isNotWorkspaceMember || (isRemoving && isReachedByOthers)) {
            continue;
        }

        // When a single approval limit can't route this workflow's reports and also keep the routes other members' reports take
        // through the approver, the approver's settings follow this workflow alone, so those other reports take its routes too
        const previousEmployee = previousEmployeeList[approver.email];
        const keptRouting = isReachedByOthers ? getEmployeeRoutingKeepingOtherWorkflows(approvalWorkflow.approvers, approvalLimits, approver.email, previousEmployee) : undefined;
        const {forwardsTo, approvalLimit, overLimitForwardsTo} = isRemoving
            ? {forwardsTo: '', approvalLimit: null, overLimitForwardsTo: ''}
            : (keptRouting ?? getEmployeeRoutingFromNextHops(nextHopsByApprover.at(index), approvalWorkflow.approvers.at(index + 1)?.email));

        // For every approver, we check if the forwardsTo, approvalLimit, or overLimitForwardsTo fields have changed.
        const forwardsToChanged = previousEmployee?.forwardsTo !== forwardsTo;
        const approvalLimitChanged = previousEmployee?.approvalLimit !== approvalLimit;
        const overLimitForwardsToChanged = previousEmployee?.overLimitForwardsTo !== overLimitForwardsTo;

        if (!forwardsToChanged && !approvalLimitChanged && !overLimitForwardsToChanged) {
            continue;
        }

        const previousPendingAction = previousEmployee?.pendingAction;
        updatedEmployeeList[approver.email] = {
            email: approver.email,
            forwardsTo,
            ...(approvalLimitChanged ? {approvalLimit} : {}),
            ...(overLimitForwardsToChanged ? {overLimitForwardsTo} : {}),
            pendingAction: previousPendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ? previousPendingAction : pendingAction,
            pendingFields: {
                ...(forwardsToChanged ? {forwardsTo: pendingAction} : {}),
                ...(approvalLimitChanged ? {approvalLimit: pendingAction} : {}),
                ...(overLimitForwardsToChanged ? {overLimitForwardsTo: pendingAction} : {}),
            },
        };
    }

    for (const {email} of approvalWorkflow.members) {
        const submitsTo = type === CONST.APPROVAL_WORKFLOW.TYPE.REMOVE ? '' : (firstApprover.email ?? '');

        // For every member, we check if the submitsTo field has changed.
        // If it has, we update the employee list with the new submitsTo value.
        if (previousEmployeeList[email]?.submitsTo === submitsTo) {
            continue;
        }

        updatedEmployeeList[email] = {
            ...(updatedEmployeeList[email] ? updatedEmployeeList[email] : {email}),
            submitsTo,
            pendingAction,
            pendingFields: {
                submitsTo: pendingAction,
            },
        };
    }

    // For each member to remove, we update the employee list with submitsTo set to ''
    // which will set the submitsTo field to the default approver email on backend.
    if (membersToRemove) {
        for (const {email} of membersToRemove) {
            const existing = updatedEmployeeList[email];
            updatedEmployeeList[email] = {
                ...(existing ?? {email}),
                submitsTo: defaultApprover,
                pendingAction,
                pendingFields: {...existing?.pendingFields, submitsTo: pendingAction},
            };
        }
    }

    // For each approver to remove, we update the employee list with forwardsTo set to ''
    // which will reset the forwardsTo on the backend.
    if (approversToRemove) {
        for (const {email, isNotWorkspaceMember} of approversToRemove) {
            if (isNotWorkspaceMember) {
                continue;
            }

            const existing = updatedEmployeeList[email];
            updatedEmployeeList[email] = {
                ...(existing ?? {email}),
                forwardsTo: '',
                pendingAction,
                pendingFields: {...existing?.pendingFields, forwardsTo: pendingAction},
            };
        }
    }

    return updatedEmployeeList;
}

function updateWorkflowDataOnApproverRemoval({
    approvalWorkflows,
    removedApproverEmail,
    ownerEmail,
    ownerDetails,
}: UpdateWorkflowDataOnApproverRemovalParams): UpdateWorkflowDataOnApproverRemovalResult {
    const defaultWorkflow = approvalWorkflows.find((workflow) => workflow.isDefault);
    const ownerAvatar = ownerDetails?.avatar ?? '';
    const ownerDisplayName = ownerDetails?.displayName ?? ownerEmail;

    return approvalWorkflows.flatMap((workflow) => {
        // Drop any workflow that has no approvers. There is nothing to update on it, and passing it to
        // `convertApprovalWorkflowToPolicyEmployees` (which every caller does) would throw.
        if (workflow.approvers.length === 0) {
            return [];
        }

        // Reports over an amount only went to a removed optional over-limit approver on top of the other approvers, so they go
        // without them
        const approvers = workflow.approvers.filter((approver) => approver.email !== removedApproverEmail || !isOptionalOverLimitApprover(approver));
        const updatedWorkflow = approvers.length < workflow.approvers.length ? {...workflow, approvers} : workflow;

        const [currentApprover] = approvers;
        const isSingleApprover = approvers.length === 1;
        const isMultipleApprovers = approvers.length > 1;
        const isApproverToRemove = currentApprover?.email === removedApproverEmail;
        const defaultHasOwner = defaultWorkflow?.approvers.some((approver) => approver.email === ownerEmail);

        if (workflow.isDefault) {
            // Handle default workflow
            if (isSingleApprover && isApproverToRemove && currentApprover?.email !== ownerEmail) {
                return {
                    ...workflow,
                    approvers: [
                        {
                            ...currentApprover,
                            avatar: ownerAvatar,
                            displayName: ownerDisplayName,
                            email: ownerEmail,
                        },
                    ],
                };
            }

            if (isMultipleApprovers && approvers.some((item) => item.email === removedApproverEmail)) {
                const removedApproverIndex = approvers.findIndex((item) => item.email === removedApproverEmail);

                const updateApprovers = approvers.slice(0, removedApproverIndex);
                const updateApproversHasOwner = updateApprovers.some((approver) => approver.email === ownerEmail);

                // If the removed approver is the first in the list, keep the remaining chain
                if (removedApproverIndex === 0) {
                    return {
                        ...workflow,
                        approvers: approvers.slice(1),
                    };
                }

                // If the owner is already in the approvers list, return the workflow with the updated approvers
                if (updateApproversHasOwner) {
                    return {
                        ...workflow,
                        approvers: updateApprovers,
                    };
                }

                // Update forwardsTo if necessary and prepare the new approver object
                const updatedApprovers = updateApprovers.map((item) => (item.forwardsTo === removedApproverEmail ? {...item, forwardsTo: ownerEmail} : item));

                const newApprover = {
                    email: ownerEmail,
                    forwardsTo: undefined,
                    avatar: ownerAvatar,
                    displayName: ownerDisplayName,
                    isCircularReference: approvers.at(removedApproverIndex)?.isCircularReference,
                };

                return {
                    ...workflow,
                    approvers: [...updatedApprovers, newApprover],
                };
            }

            return updatedWorkflow;
        }

        if (isSingleApprover) {
            // Remove workflows with a single approver when owner is the approver
            if (currentApprover?.email === ownerEmail) {
                return {
                    ...updatedWorkflow,
                    removeApprovalWorkflow: true,
                };
            }

            // Handle case where the approver is to be removed
            if (isApproverToRemove) {
                // Remove workflow if the default workflow includes the owner or approver is to be replaced
                if (defaultHasOwner) {
                    return {
                        ...updatedWorkflow,
                        removeApprovalWorkflow: true,
                    };
                }

                // Replace the approver with owner details
                return {
                    ...workflow,
                    approvers: [
                        {
                            ...currentApprover,
                            avatar: ownerAvatar,
                            displayName: ownerDisplayName,
                            email: ownerEmail,
                        },
                    ],
                };
            }
        }

        if (isMultipleApprovers && approvers.some((item) => item.email === removedApproverEmail)) {
            const removedApproverIndex = approvers.findIndex((item) => item.email === removedApproverEmail);

            // If the removed approver is the first in the list, return an empty array
            if (removedApproverIndex === 0) {
                return {
                    ...workflow,
                    removeApprovalWorkflow: true,
                };
            }

            const updateApprovers = approvers.slice(0, removedApproverIndex);
            const updateApproversHasOwner = updateApprovers.some((approver) => approver.email === ownerEmail);

            // If the owner is already in the approvers list, return the workflow with the updated approvers
            if (updateApproversHasOwner) {
                return {
                    ...workflow,
                    approvers: updateApprovers,
                };
            }

            // Update forwardsTo if necessary and prepare the new approver object
            const updatedApprovers = updateApprovers.map((item) => (item.forwardsTo === removedApproverEmail ? {...item, forwardsTo: ownerEmail} : item));

            const newApprover = {
                email: ownerEmail,
                forwardsTo: undefined,
                avatar: ownerAvatar,
                displayName: ownerDisplayName,
                isCircularReference: approvers.at(removedApproverIndex)?.isCircularReference,
            };

            return {
                ...workflow,
                approvers: [...updatedApprovers, newApprover],
            };
        }

        return updatedWorkflow;
    });
}

/**
 * Get eligible business bank accounts for the workspace reimbursement workflow
 */
function getEligibleExistingBusinessBankAccounts(
    bankAccountList: BankAccountList | undefined,
    policyCurrency: string | undefined,
    shouldIncludePartiallySetup?: boolean,
    excludeBankAccountID?: number,
    isMismatchedReimbursementCurrencyBetaEnabled = false,
) {
    if (!bankAccountList || policyCurrency === undefined) {
        return [];
    }

    return Object.values(bankAccountList).filter((account) => {
        return (
            (account.bankCurrency === policyCurrency || canUseMismatchedCurrencyBankAccount(account, isMismatchedReimbursementCurrencyBetaEnabled)) &&
            (account.accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN || (shouldIncludePartiallySetup && isBankAccountPartiallySetup(account.accountData?.state))) &&
            account.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
            account.methodID !== excludeBankAccountID
        );
    });
}

/** The indexes of the approvers a report for `amount` goes through */
function getApprovalWorkflowRoute(approvers: Approver[], amount: number): number[] {
    const route: number[] = [];
    const approvedEmails = new Set<string>();
    for (const [index, approver] of approvers.entries()) {
        const getsReport = doesApproverGetReport(approver, amount);

        // A report skips an approver who already approved it
        if (getsReport && !approvedEmails.has(approver.email)) {
            route.push(index);
            approvedEmails.add(approver.email);
        }
    }
    return route;
}

/** Where a report on `route` goes once the approver at `position` approves it: the next approver's email, or an empty string when nobody approves after them */
function getRouteNextApproverEmail(approvers: Approver[], route: number[], position: number): string {
    const nextApproverIndex = route.at(position + 1);
    return nextApproverIndex === undefined ? '' : (approvers.at(nextApproverIndex)?.email ?? '');
}

/**
 * The approval limits, lowest first, and a report total up to each of them and one over the highest. Only the limits change
 * where a report goes, so those totals cover every route.
 */
function getApprovalLimitAmounts(limits: Array<number | undefined>): {approvalLimits: number[]; amounts: number[]} {
    const approvalLimits = [...new Set(limits.filter((limit): limit is number => limit !== undefined))].sort((a, b) => a - b);
    return {approvalLimits, amounts: [...approvalLimits, (approvalLimits.at(-1) ?? 0) + 1]};
}

/**
 * The routes reports take through a workflow's approvers, as the indexes of the approvers they go through. Only the amounts
 * optional over-limit approvers get the reports over change where a report goes, so a report up to the lowest one, one between
 * each pair, and one over the highest cover every route.
 */
function getApprovalWorkflowRoutes(approvers: Approver[]): {approvalLimits: number[]; routes: number[][]} {
    const {approvalLimits, amounts} = getApprovalLimitAmounts(approvers.map(({overLimitAmount}) => overLimitAmount));
    const routes = amounts.map((amount) => getApprovalWorkflowRoute(approvers, amount));
    return {approvalLimits, routes};
}

/** Where an approver sends the reports with totals in `amountRanges`: the next approver's email, or an empty string when they approve them */
type ApproverNextHop = {
    nextEmail: string;
    amountRanges: AmountRange[];
};

/**
 * Where each of a workflow's approvers sends the reports they approve, by index, lowest totals first, or undefined for an approver
 * no report reaches. An approver reports reach in a single place never gets the reports of the routes that skip them, so their
 * ranges also cover those, which keeps them to a single split on an approval limit. The ranges of an approver reports reach in
 * several places tell those places apart.
 */
function getApproversNextHops(approvers: Approver[]): Array<ApproverNextHop[] | undefined> {
    const {approvalLimits, routes} = getApprovalWorkflowRoutes(approvers);
    const routeIndexesByNextEmailByApprover = approvers.map(() => new Map<string, number[]>());
    for (const [routeIndex, route] of routes.entries()) {
        for (const [position, approverIndex] of route.entries()) {
            const nextEmail = getRouteNextApproverEmail(approvers, route, position);
            const routeIndexesByNextEmail = routeIndexesByNextEmailByApprover.at(approverIndex);
            routeIndexesByNextEmail?.set(nextEmail, [...(routeIndexesByNextEmail.get(nextEmail) ?? []), routeIndex]);
        }
    }

    return routeIndexesByNextEmailByApprover.map((routeIndexesByNextEmail, approverIndex) => {
        if (routeIndexesByNextEmail.size === 0) {
            return undefined;
        }

        const email = approvers.at(approverIndex)?.email;
        const isReachedOnce = approvers.every((approver, otherIndex) => otherIndex === approverIndex || approver.email !== email || !routeIndexesByNextEmailByApprover.at(otherIndex)?.size);
        const reachedRouteIndexes = new Set([...routeIndexesByNextEmail.values()].flat());
        return [...routeIndexesByNextEmail.entries()].map(([nextEmail, routeIndexes]) => ({
            nextEmail,
            amountRanges: getAmountRanges(routeIndexes, approvalLimits, (routeIndex) => isReachedOnce && !reachedRouteIndexes.has(routeIndex)),
        }));
    });
}

/** The employee fields that decide where an employee sends the reports they approve */
type EmployeeRouting = Pick<PolicyEmployee, 'forwardsTo' | 'approvalLimit' | 'overLimitForwardsTo'>;

/**
 * The settings that send the reports an approver approves on to the approvers after them, from the next hops
 * `getApproversNextHops` finds. An employee sends the reports they approve to `forwardsTo`, or to `overLimitForwardsTo` once
 * they're over their approval limit.
 */
function getEmployeeRoutingFromNextHops(nextHops: ApproverNextHop[] | undefined, nextApproverEmail: string | undefined): EmployeeRouting {
    const [withinLimitHop, overLimitHop, ...otherHops] = nextHops ?? [];
    const withinLimitRange = withinLimitHop?.amountRanges.length === 1 ? withinLimitHop.amountRanges.at(0) : undefined;
    const overLimitRange = overLimitHop?.amountRanges.length === 1 ? overLimitHop.amountRanges.at(0) : undefined;
    const splitLimit = withinLimitRange?.over === undefined ? withinLimitRange?.upTo : undefined;

    // The employee fields can only say where the reports up to one limit go, and where the ones over it go
    const isSplitOnLimit = otherHops.length === 0 && !!overLimitHop?.nextEmail && splitLimit !== undefined && overLimitRange?.over === splitLimit && overLimitRange.upTo === undefined;
    return {
        forwardsTo: withinLimitHop?.nextEmail ?? nextApproverEmail ?? '',
        approvalLimit: isSplitOnLimit ? splitLimit : undefined,
        overLimitForwardsTo: isSplitOnLimit ? (overLimitHop?.nextEmail ?? '') : '',
    };
}

/**
 * Where a report for `amount` goes once `email` approves it in a workflow: the next approver's email, an empty string when
 * nobody approves after them, or undefined when the report never reaches them there
 */
function getWorkflowNextApproverEmail(approvers: Approver[], email: string, amount: number): string | undefined {
    const route = getApprovalWorkflowRoute(approvers, amount);
    const position = route.findIndex((approverIndex) => approvers.at(approverIndex)?.email === email);
    return position === -1 ? undefined : getRouteNextApproverEmail(approvers, route, position);
}

/**
 * The settings that send a workflow's reports on from an approver the way the workflow does, while every report total that never
 * reaches the approver in the workflow keeps going where their current settings send it. An employee's settings route the
 * reports of every workflow they're in, so a save only changes them where this workflow needs it. Returns the current settings
 * when they already route the workflow's reports, and undefined when a single approval limit can't do both.
 */
function getEmployeeRoutingKeepingOtherWorkflows(approvers: Approver[], approvalLimits: number[], email: string, employee: PolicyEmployee | undefined): EmployeeRouting | undefined {
    // The employee's own approval limit also changes where their reports go, so it splits the totals along with the workflow's
    const {approvalLimits: limits, amounts} = getApprovalLimitAmounts([...approvalLimits, getEmployeeApprovalLimit(employee)]);
    const currentNextEmails = amounts.map((amount) => getEmployeeNextApproverEmail(employee, amount) ?? '');
    const nextEmails = amounts.map((amount, index) => getWorkflowNextApproverEmail(approvers, email, amount) ?? currentNextEmails.at(index) ?? '');
    if (nextEmails.every((nextEmail, index) => nextEmail === currentNextEmails.at(index))) {
        return {forwardsTo: employee?.forwardsTo, approvalLimit: employee?.approvalLimit, overLimitForwardsTo: employee?.overLimitForwardsTo};
    }

    // This fits the routes into the employee fields total by total instead of reusing `getEmployeeRoutingFromNextHops`, whose
    // ranges only cover this workflow's routes, and it gives up rather than fall back so the caller can use that function instead
    const [splitIndex, ...otherSplitIndexes] = nextEmails.flatMap((nextEmail, index) => (index > 0 && nextEmail !== nextEmails.at(index - 1) ? [index] : []));
    if (splitIndex === undefined) {
        return {forwardsTo: nextEmails.at(0) ?? '', approvalLimit: undefined, overLimitForwardsTo: ''};
    }

    // The employee fields can only send the reports over one approval limit on to someone other than where the rest go
    const overLimitForwardsTo = nextEmails.at(splitIndex);
    if (otherSplitIndexes.length > 0 || !overLimitForwardsTo) {
        return undefined;
    }
    return {forwardsTo: nextEmails.at(0) ?? '', approvalLimit: limits.at(splitIndex - 1), overLimitForwardsTo};
}

type GetApproverTitlesParams = {
    approvers: Array<Approver | undefined>;

    /** Names an approver who isn't an optional over-limit approver, from their position among those approvers, how many there are, and whether anyone approves after them */
    getTitle: (position: number, count: number, approver: Approver | undefined, isLast: boolean) => string;

    currency: string;
    translate: LocaleContextProps['translate'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

/** The title of each of a workflow's approvers. An optional over-limit approver's names the amount they get the reports over. */
function getApproverTitles({approvers, getTitle, currency, translate, convertToDisplayString}: GetApproverTitlesParams): string[] {
    const count = approvers.filter((approver) => !isOptionalOverLimitApprover(approver)).length;
    let position = 0;
    return approvers.map((approver, index) => {
        if (approver?.overLimitAmount !== undefined) {
            return translate('workflowsPage.ifReportIsOver', {amount: convertToDisplayString(approver.overLimitAmount, currency)});
        }

        const title = getTitle(position, count, approver, index === approvers.length - 1);
        position++;
        return title;
    });
}

type GetApprovalForkDescriptionParams = {
    /** Approver whose employee settings fork some of the workflow's reports away from it */
    forkApprover: Approver;

    currency: string;
    translate: LocaleContextProps['translate'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

/** A step the reports take after a fork's approver, for the report totals in its range */
type ApprovalForkStep = {
    approver: Pick<Approver, 'email' | 'displayName'>;

    /**
     * Who sends the approver the reports. A final approval names them only when the reports come straight from the fork's
     * approver. Otherwise the steps leading to it come first in the description and show who passes the reports on.
     */
    sender: Pick<Approver, 'email' | 'displayName'> | undefined;

    isFinalApproval: boolean;

    range: AmountRange;

    /** Where the step comes in the description */
    position: number;
};

/**
 * The lines describing a fork, as HTML: what its approver does in the workflow, then the steps the reports take after
 * them, from the lowest report totals up, each final approval after the steps leading to it: who approves the reports
 * after whom, and who final approves them.
 */
function getApprovalForkDescription({forkApprover, currency, translate, formatPhoneNumber, convertToDisplayString}: GetApprovalForkDescriptionParams): string[] {
    // Display names are rendered as HTML, so they're escaped. A member who never set a name shows their login.
    const getName = ({displayName}: Pick<Approver, 'displayName'>) => Str.htmlEncode(Str.isSMSLogin(displayName) ? formatPhoneNumber(displayName) : displayName);
    const formatAmount = (amount: number) => convertToDisplayString(amount, currency);
    const getRange = ({over, upTo}: AmountRange) => {
        if (over !== undefined && upTo !== undefined) {
            return translate('workflowsApprovalForkPage.betweenAmounts', {lowerAmount: formatAmount(over), upperAmount: formatAmount(upTo)});
        }
        if (upTo !== undefined) {
            return translate('workflowsApprovalForkPage.underAmount', {amount: formatAmount(upTo)});
        }
        return over === undefined ? undefined : translate('workflowsApprovalForkPage.overAmount', {amount: formatAmount(over)});
    };

    const lines = [
        forkApprover.overLimitAmount === undefined
            ? translate('workflowsApprovalForkPage.approvesReportsInWorkflow', {approver: getName(forkApprover)})
            : translate('workflowsApprovalForkPage.approvesReportsOverAmountInWorkflow', {approver: getName(forkApprover), amount: formatAmount(forkApprover.overLimitAmount)}),
    ];
    const branchSteps = (forkApprover.forkBranches ?? []).flatMap(({over, upTo, approvers}) => {
        const range = {over, upTo};
        return [
            ...approvers.slice(0, -1).map((approver, index) => ({approver, sender: index === 0 ? forkApprover : (approvers.at(index - 1) ?? forkApprover), isFinalApproval: false, range})),
            {approver: approvers.at(-1) ?? forkApprover, sender: approvers.length === 1 ? forkApprover : undefined, isFinalApproval: true, range},
        ];
    });

    // Branches can share steps and only split after them, so a step the reports take in adjacent ranges of totals is
    // described once, for all of them. It comes where it first comes up, or, for a final approval, where it last does, so
    // it follows the steps leading to it.
    const steps: ApprovalForkStep[] = [];
    const lastStepByKey = new Map<string, ApprovalForkStep>();
    for (const [position, {approver, sender, isFinalApproval, range}] of branchSteps.entries()) {
        const key = JSON.stringify([approver.email, sender?.email, isFinalApproval]);
        const lastStep = lastStepByKey.get(key);

        // The ranges come lowest first, so a range is adjacent to the step's last one unless there's a gap between them
        if (lastStep && (lastStep.range.upTo === undefined || range.over === undefined || range.over <= lastStep.range.upTo)) {
            lastStep.range = {over: lastStep.range.over, upTo: lastStep.range.upTo === undefined || range.upTo === undefined ? undefined : Math.max(lastStep.range.upTo, range.upTo)};
            lastStep.position = isFinalApproval ? position : lastStep.position;
            continue;
        }
        const step = {approver, sender, isFinalApproval, range, position};
        steps.push(step);
        lastStepByKey.set(key, step);
    }

    for (const {approver, sender, isFinalApproval, range} of steps.sort((a, b) => a.position - b.position)) {
        const name = getName(approver);
        const rangeText = getRange(range);
        if (!sender) {
            lines.push(translate('workflowsApprovalForkPage.finalApprovesReports', {approver: name, range: rangeText}));
        } else if (isFinalApproval) {
            lines.push(translate('workflowsApprovalForkPage.finalApprovesReportsFrom', {approver: name, sender: getName(sender), range: rangeText}));
        } else {
            lines.push(translate('workflowsApprovalForkPage.approvesReportsFrom', {approver: name, sender: getName(sender), range: rangeText}));
        }
    }
    return lines;
}

/**
 * Returns business bank accounts that are:
 * - It has the same currency as the policy (`bankCurrency === policy.outputCurrency`),
 *   or it is an OPEN non-US Corpay account when the mismatched reimbursement currency beta is on,
 * - Its state is `OPEN`
 * - Its type is `BUSINESS`,
 * - It's linked to the policy's ACH account.
 *
 * @param bankAccountList - list of bank accounts
 * @param policy - given policy
 * @param isMismatchedReimbursementCurrencyBetaEnabled - when true, the currency can differ from the policy currency for an OPEN non-US Corpay account
 */
function getOpenConnectedToPolicyBusinessBankAccounts(
    bankAccountList: BankAccountList | undefined,
    policy: OnyxEntry<Policy> | undefined,
    isMismatchedReimbursementCurrencyBetaEnabled = false,
) {
    if (!bankAccountList || policy === undefined) {
        return [];
    }

    // This filter does not check `isCompanyPaidFXEnabled` (unlike `getBusinessBankAccountOptions`).
    // A follow-up PR turns on company-paid FX when the account is linked to the workspace.
    return Object.values(bankAccountList).filter((account) => {
        return (
            (account.bankCurrency === policy?.outputCurrency || canUseMismatchedCurrencyBankAccount(account, isMismatchedReimbursementCurrencyBetaEnabled)) &&
            account.accountData?.state === CONST.BANK_ACCOUNT.STATE.OPEN &&
            account.accountData?.type === CONST.BANK_ACCOUNT.TYPE.BUSINESS &&
            account?.accountData?.bankAccountID === policy?.achAccount?.bankAccountID
        );
    });
}

/**
 * Combine workflow members with available members, deduplicating by email.
 */
function mergeWorkflowMembersWithAvailableMembers(workflowMembers: Member[], allAvailableMembers: Member[]): Member[] {
    const memberEmails = new Set(workflowMembers.map((m) => m.email));
    const additionalMembers = allAvailableMembers.filter((m) => !memberEmails.has(m.email));
    return [...workflowMembers, ...additionalMembers];
}

/** Returns live workflow candidates, excluding deleted members and optionally staff hidden from the workspace. */
function getEligibleApprovalWorkflowEmployees(employeeList: PolicyEmployeeList | undefined, shouldFilterOutExpensifyTeam = false): PolicyEmployee[] {
    return Object.values(employeeList ?? {}).filter((employee) => isEmployeeShownInApprovalWorkflows(employee, shouldFilterOutExpensifyTeam));
}

/**
 * True when `memberEmails` includes every visible workspace member. A workflow with these members leaves every other
 * workflow empty, so it is the only workflow left and has to be the default one.
 */
function includesEveryWorkspaceMember(memberEmails: Array<string | null | undefined>, employeeList: PolicyEmployeeList | undefined, shouldFilterOutExpensifyTeam = false): boolean {
    const memberEmailSet = new Set(memberEmails);
    const workspaceMembers = getEligibleApprovalWorkflowEmployees(employeeList, shouldFilterOutExpensifyTeam);
    return workspaceMembers.length > 0 && workspaceMembers.every((employee) => memberEmailSet.has(employee.email));
}

function buildComparison(left: RuleFilterComparison['left'], operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, right: RuleFilterComparison['right']): RuleFilterComparison {
    return {operator, left, right};
}

function buildAnd(left: RuleFilter['left'], right: RuleFilter['right']): RuleFilter {
    return {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left, right};
}

function buildOr(left: RuleFilter['left'], right: RuleFilter['right']): RuleFilter {
    return {operator: CONST.SEARCH.SYNTAX_OPERATORS.OR, left, right};
}

function buildSubmitterFilter(memberEmails: string[]): RuleFilterComparison {
    return buildComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, [...memberEmails]);
}

function buildToComparison(email: string): RuleFilterComparison {
    return buildComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, email);
}

function buildSubmitTriggers(): ApprovalWorkflowTriggers {
    return toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]);
}

function buildApproveTriggers(): ApprovalWorkflowTriggers {
    return toIndexMap([CONST.RULES.TRIGGERS.REPORT_APPROVE]);
}

function buildForwardActions(approver: string): ApprovalWorkflowActions {
    return toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver}]);
}

function buildApproveActions(): ApprovalWorkflowActions {
    return toIndexMap([{name: CONST.RULES.ACTIONS.APPROVE_REPORT}]);
}

function getWorkflowMemberEmails(members: Member[]): string[] {
    return members.map((member) => member.email).filter((email): email is string => !!email);
}

/**
 * Build the AST rule chain for a single `ApprovalWorkflow`: a `ReportSubmit` rule forwarding members'
 * reports to the first approver, plus `ReportApprove` rules for every approver describing the next hop
 * (forward to the next approver or approve), split on the amount where the approvers' amounts route reports apart.
 */
function buildApprovalWorkflowRules(approvalWorkflow: ApprovalWorkflow): ApprovalWorkflowRule[] {
    const memberEmails = getWorkflowMemberEmails(approvalWorkflow.members);
    const approvers = approvalWorkflow.approvers;

    if (memberEmails.length === 0 || approvers.length === 0) {
        return [];
    }

    const firstApproverEmail = approvers.at(0)?.email;
    if (!firstApproverEmail) {
        return [];
    }

    const fromComparison = buildSubmitterFilter(memberEmails);
    const rules: ApprovalWorkflowRule[] = [
        {
            triggers: buildSubmitTriggers(),
            filters: fromComparison,
            actions: buildForwardActions(firstApproverEmail),
            ...(approvalWorkflow.name ? {approvalWorkflowName: approvalWorkflow.name} : {}),
        },
    ];
    for (const [approverIndex, nextHops] of getApproversNextHops(approvers).entries()) {
        const email = approvers.at(approverIndex)?.email;
        if (!email || !nextHops) {
            continue;
        }

        const source = buildAnd(fromComparison, buildToComparison(email));
        for (const {nextEmail, amountRanges} of nextHops) {
            const rangeFilters = amountRanges.flatMap(({over, upTo}): RuleFilterNode[] => {
                const overComparison = over === undefined ? undefined : buildComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN, over);
                const upToComparison = upTo === undefined ? undefined : buildComparison(CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT, CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO, upTo);
                if (overComparison && upToComparison) {
                    return [buildAnd(overComparison, upToComparison)];
                }
                const comparison = overComparison ?? upToComparison;
                return comparison ? [comparison] : [];
            });

            // A range without bounds covers every report, so the rule doesn't need to look at the amount
            const amountFilter = rangeFilters.length < amountRanges.length ? undefined : rangeFilters.reduce((left, right) => buildOr(left, right));
            rules.push({
                triggers: buildApproveTriggers(),
                filters: amountFilter ? buildAnd(source, amountFilter) : source,
                actions: nextEmail ? buildForwardActions(nextEmail) : buildApproveActions(),
            });
        }
    }

    // An approver listed more than once would emit the same rule more than once.
    const seen = new Set<string>();
    const dedupedRules = rules.filter((rule) => {
        const serializedRule = JSON.stringify(sortObjectKeysDeep(rule));
        if (seen.has(serializedRule)) {
            return false;
        }
        seen.add(serializedRule);
        return true;
    });

    if (!approvalWorkflow.isDefault) {
        return dedupedRules;
    }
    return dedupedRules.map((rule) => ({...rule, isDefaultApprovalWorkflow: true}));
}

/** True when a comparison node targets the `from` field with an equality operator. */
function isSubmitterFilter(node: RuleFilterNode): boolean {
    return isRuleFilterComparison(node) && node.operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO && node.left === CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM;
}

/** Return the first comparison leaf in the filter tree whose `left` field matches. */
function getFilter(node: RuleFilterNode | undefined, leftKey: string): RuleFilterComparison | undefined {
    if (!node) {
        return undefined;
    }
    if (isRuleFilterComparison(node)) {
        return node.left === leftKey ? node : undefined;
    }
    return getFilter(node.left, leftKey) ?? getFilter(node.right, leftKey);
}

/** Rebuild a filter tree, replacing every comparison leaf with the result of `mapLeaf`. */
function mapFilters(node: RuleFilterNode, mapLeaf: (leaf: RuleFilterComparison) => RuleFilterComparison): RuleFilterNode {
    if (isRuleFilterComparison(node)) {
        return mapLeaf(node);
    }
    return {...node, left: mapFilters(node.left, mapLeaf), right: mapFilters(node.right, mapLeaf)};
}

/** The emails a rule's `from` filter lists. */
function extractSubmitterEmails(rule: ApprovalWorkflowRule): string[] {
    const submitterFilter = getFilter(rule.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM);
    if (!submitterFilter || !isSubmitterFilter(submitterFilter)) {
        return [];
    }

    const emails = Array.isArray(submitterFilter.right) ? submitterFilter.right : [submitterFilter.right];
    return Array.from(new Set(emails.filter((email): email is string => typeof email === 'string')));
}

/**
 * Rewrite a value so that `JSON.stringify` gives the same string for two structures that mean the same thing.
 *
 * Only key order needs fixing: a rule that came back from the server can list the same keys in a different
 * order than one we just built, and those two would otherwise produce different strings and never match.
 */
function sortObjectKeysDeep(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(sortObjectKeysDeep);
    }
    if (value !== null && typeof value === 'object') {
        // Byte-order sort (not locale-aware): this builds a comparison key, not user-facing text.
        const sortedEntries = Object.entries(value).sort(([a], [b]) => {
            if (a === b) {
                return 0;
            }
            return a < b ? -1 : 1;
        });
        return Object.fromEntries(sortedEntries.map(([key, val]) => [key, sortObjectKeysDeep(val)]));
    }
    return value;
}

/**
 * Describe the shape of a rule: what it matches on and what it does, with every `from` leaf's `right` (the
 * submitter list) stripped and object keys sorted. Two rules with the same shape differ only in their submitters,
 * which is what we look for when deciding whether to merge two workflows into a shared rule.
 */
function getRuleShape(rule: ApprovalWorkflowRule): string {
    const stripFromValues = (node: RuleFilterNode | undefined): unknown => {
        if (!node) {
            return node;
        }
        if (isRuleFilterComparison(node)) {
            if (isSubmitterFilter(node)) {
                return {operator: node.operator, left: node.left};
            }
            return {operator: node.operator, left: node.left, right: node.right};
        }
        return {operator: node.operator, left: stripFromValues(node.left), right: stripFromValues(node.right)};
    };

    return JSON.stringify(
        sortObjectKeysDeep({
            triggers: rule.triggers,
            filters: stripFromValues(rule.filters),
            actions: rule.actions,
            isDefaultApprovalWorkflow: !!rule.isDefaultApprovalWorkflow,
            approvalWorkflowName: rule.approvalWorkflowName ?? '',
        }),
    );
}

/** Replace the `right` value on every `from` leaf with `newEmails`. */
function replaceSubmitterEmails(rule: ApprovalWorkflowRule, newEmails: string[]): ApprovalWorkflowRule {
    return {...rule, filters: mapFilters(rule.filters, (leaf) => (isSubmitterFilter(leaf) ? {...leaf, right: [...newEmails]} : leaf))};
}

/** Merge `emailsToAdd` into `existingEmails`, preserving the order of `existingEmails` and dropping duplicates. */
function mergeEmails(existingEmails: string[], emailsToAdd: string[]): string[] {
    return [...new Set([...existingEmails, ...emailsToAdd])];
}

/** Remove everything in `emailsToRemove` from `existingEmails`, preserving the order of `existingEmails`. */
function removeEmails(existingEmails: string[], emailsToRemove: string[]): string[] {
    const removalSet = new Set(emailsToRemove);
    return existingEmails.filter((email) => !removalSet.has(email));
}

/** Fold `memberEmails` into a rule's `from` list (union), returning the updated rule. */
function addMembersToRule(rule: ApprovalWorkflowRule, memberEmails: string[]): ApprovalWorkflowRule {
    return replaceSubmitterEmails(rule, mergeEmails(extractSubmitterEmails(rule), memberEmails));
}

/** Rewrite a rule's `from` list, or drop the rule entirely (`null`) when no submitters remain. */
function rewriteOrRemoveRule(rule: ApprovalWorkflowRule, remainingEmails: string[]): ApprovalWorkflowRule | null {
    return remainingEmails.length === 0 ? null : replaceSubmitterEmails(rule, remainingEmails);
}

type ReconcileContext = {
    /** The policy's existing approval-workflow rules (`ruleID -> rule body`), defaulting to `{}`. */
    existingRules: Record<string, ApprovalWorkflowRule>;
};

type BuildApprovalWorkflowRulesForSaveContext = {
    /** The policy's existing approval-workflow rules (`ruleID -> rule body`). */
    existingRules: Record<string, ApprovalWorkflowRule>;

    /** The policy's employees, used to read the default chain when it isn't rule-backed yet. */
    employees: PolicyEmployeeList;

    /** The policy's default approver. */
    defaultApprover: string;
};

/**
 * Build the rules for a workflow that is being saved.
 *
 * A workflow routing exactly the way the default workflow does *is* the default workflow, so rather than
 * standing up a duplicate of it we hand back the default-workflow shape and let the reconcilers fold the
 * members into the existing default rules. When the default workflow has no rules at all, that means writing
 * nothing: the members already reach the default approver through `employeeList`.
 *
 * A name sets a workflow apart, so a named workflow stays on its own rules even when it routes like the default one.
 */
function buildApprovalWorkflowRulesForSave(
    approvalWorkflow: ApprovalWorkflow,
    {existingRules, employees, defaultApprover}: BuildApprovalWorkflowRulesForSaveContext,
): ApprovalWorkflowRule[] {
    if (!approvalWorkflow.isDefault && approvalWorkflow.name) {
        return buildApprovalWorkflowRules(approvalWorkflow);
    }

    const hasRuleBasedDefault = hasRuleBasedDefaultWorkflow(existingRules);
    const existingDefaultRules = Object.values(getDefaultWorkflowRules(existingRules, defaultApprover));

    // Members joining the default workflow, and saves that don't know its name, keep the name it has
    const defaultWorkflowName = approvalWorkflow.name ?? getWorkflowName(existingDefaultRules);
    const rulesAsDefault = buildApprovalWorkflowRules({...approvalWorkflow, isDefault: true, name: defaultWorkflowName});

    // Compare against the default workflow's own rules, or - before it has any - against the shapes the
    // `employeeList` chain would produce. A rule's shape ignores its `from` list, so the members these are built
    // against don't affect the comparison.
    const employeeListDefaultApprovers = hasRuleBasedDefault ? [] : calculateApprovers({employees, firstEmail: defaultApprover, personalDetailsByEmail: {}, shouldFindForks: true});
    const defaultWorkflowRules = hasRuleBasedDefault
        ? existingDefaultRules
        : buildApprovalWorkflowRules({members: approvalWorkflow.members, approvers: employeeListDefaultApprovers, isDefault: true, name: defaultWorkflowName});
    const defaultWorkflowRuleShapes = new Set(defaultWorkflowRules.map(getRuleShape));

    // An `employeeList` chain with forks sends some reports where its rules wouldn't, so a workflow saved as rules never
    // matches it, which is how removing the default workflow's forks saves it
    const matchesDefaultWorkflow =
        !hasApprovalWorkflowForks({approvers: employeeListDefaultApprovers}) &&
        rulesAsDefault.length > 0 &&
        rulesAsDefault.every((rule) => defaultWorkflowRuleShapes.has(getRuleShape(rule)));

    if (!matchesDefaultWorkflow) {
        // `rulesAsDefault` is already the answer when this workflow is itself the default one.
        return approvalWorkflow.isDefault ? rulesAsDefault : buildApprovalWorkflowRules(approvalWorkflow);
    }
    if (hasRuleBasedDefault) {
        return rulesAsDefault;
    }

    // The default workflow has no rules to fold into, so writing none leaves these members on whatever
    // `employeeList` says. That is the default chain only for members who already submit to the default
    // approver. Anyone arriving from another workflow still carries that workflow's approver there, because
    // rules-based saves never touch `employeeList`. Dropping their rules would silently route them to it.
    const membersAlreadyRoutedToDefault = getWorkflowMemberEmails(approvalWorkflow.members).every((email) => employees[email]?.submitsTo === defaultApprover);
    return membersAlreadyRoutedToDefault ? [] : rulesAsDefault;
}

/**
 * Reconcile a freshly created workflow against the existing rules. New rules that match an
 * existing rule's structure (ignoring `from`) are folded into that existing rule by appending
 * the new workflow's members to its `from` list. Anything left over is saved under a fresh
 * client-generated ruleID.
 */
function reconcileApprovalWorkflowRulesForCreate(newRules: ApprovalWorkflowRule[], memberEmails: string[], context: ReconcileContext): ApprovalWorkflowRulesDiff {
    const diff: ApprovalWorkflowRulesDiff = {};
    const existingEntries = Object.entries(context.existingRules);

    for (const newRule of newRules) {
        const ruleShape = getRuleShape(newRule);
        const match = existingEntries.find(([, existing]) => getRuleShape(existing) === ruleShape);

        if (match) {
            const [existingID, existingRule] = match;
            diff[existingID] = addMembersToRule(existingRule, memberEmails);
            continue;
        }

        diff[rand64()] = newRule;
    }

    return diff;
}

/**
 * Reconcile an edit to an existing workflow into add/replace/remove instructions, preserving rules shared
 * with other workflows.
 */
function reconcileApprovalWorkflowRulesForEdit(newRules: ApprovalWorkflowRule[], memberEmails: string[], context: ReconcileContext): ApprovalWorkflowRulesDiff {
    const diff: ApprovalWorkflowRulesDiff = {};
    const memberSet = new Set(memberEmails);
    const newRuleShapes = new Set(newRules.map(getRuleShape));

    // Track which existing rules we've already turned into a no-op match so we don't drop them in pass 2.
    const matchedExistingIDs = new Set<string>();

    // Pass 1: walk existing rules that belong (at least partially) to this workflow.
    for (const [ruleID, existingRule] of Object.entries(context.existingRules)) {
        const ruleEmails = extractSubmitterEmails(existingRule);
        if (!ruleEmails.some((email) => memberSet.has(email))) {
            continue;
        }

        const ruleShape = getRuleShape(existingRule);
        if (newRuleShapes.has(ruleShape)) {
            // Structurally identical to a new rule, so it stands in for it. It can list only some of the members, such as
            // a step of another chain that lists the submitters carried along with the default workflow, so it gets the rest.
            matchedExistingIDs.add(ruleID);
            const ruleEmailSet = new Set(ruleEmails);
            const missingMemberEmails = memberEmails.filter((email) => !ruleEmailSet.has(email));
            if (missingMemberEmails.length > 0) {
                diff[ruleID] = addMembersToRule(existingRule, missingMemberEmails);
            }
            continue;
        }

        // Keep the rule (minus our members) for any other workflow that still needs it; drop it otherwise.
        diff[ruleID] = rewriteOrRemoveRule(existingRule, removeEmails(ruleEmails, memberEmails));
    }

    // Pass 2: create or extend rules for any new rule that wasn't already covered.
    const existingEntries = Object.entries(context.existingRules);
    for (const newRule of newRules) {
        const ruleShape = getRuleShape(newRule);

        // Already in place via a pass-1 match — nothing to do.
        const alreadyCovered = existingEntries.some(([id, existing]) => matchedExistingIDs.has(id) && getRuleShape(existing) === ruleShape);
        if (alreadyCovered) {
            continue;
        }

        // Look for a rule belonging to a different workflow that we can fold into.
        const foreignMatch = existingEntries.find(([id, existing]) => {
            if (matchedExistingIDs.has(id)) {
                return false;
            }
            if (getRuleShape(existing) !== ruleShape) {
                return false;
            }
            // "Different workflow" => no overlap with our members.
            return !extractSubmitterEmails(existing).some((email) => memberSet.has(email));
        });

        if (foreignMatch) {
            const [existingID, existingRule] = foreignMatch;
            diff[existingID] = addMembersToRule(existingRule, memberEmails);
            continue;
        }

        // Renaming a workflow keeps its submit rule's ID, so the rule is updated rather than replaced by another one
        const unnamedRuleShape = getRuleShape({...newRule, approvalWorkflowName: undefined});
        const renamedEntry = isSubmitRule(newRule)
            ? existingEntries.find(([id, existing]) => diff[id] === null && getRuleShape({...existing, approvalWorkflowName: undefined}) === unnamedRuleShape)
            : undefined;
        diff[renamedEntry?.[0] ?? rand64()] = newRule;
    }

    return diff;
}

/**
 * Reconcile the deletion of a workflow. Rules that listed only this workflow's members in
 * their `from` filter are removed outright; rules shared with other workflows have this workflow's members
 * stripped from `from`.
 */
function reconcileApprovalWorkflowRulesForRemove(memberEmails: string[], context: ReconcileContext): ApprovalWorkflowRulesDiff {
    const diff: ApprovalWorkflowRulesDiff = {};
    const memberSet = new Set(memberEmails);

    for (const [ruleID, existingRule] of Object.entries(context.existingRules)) {
        const ruleEmails = extractSubmitterEmails(existingRule);
        if (!ruleEmails.some((email) => memberSet.has(email))) {
            continue;
        }

        diff[ruleID] = rewriteOrRemoveRule(existingRule, removeEmails(ruleEmails, memberEmails));
    }

    return diff;
}

/**
 * Reconcile a member-only change (the approver chain is unchanged but the workflow's
 * member list changed). For every existing rule that includes any of the previous members
 * we add the new members and drop any previous members that aren't part of the new set.
 */
function reconcileApprovalWorkflowRulesForMembersChange(previousMemberEmails: string[], newMemberEmails: string[], context: ReconcileContext): ApprovalWorkflowRulesDiff {
    const diff: ApprovalWorkflowRulesDiff = {};
    const previousSet = new Set(previousMemberEmails);
    const newSet = new Set(newMemberEmails);
    const removed = previousMemberEmails.filter((email) => !newSet.has(email));

    for (const [ruleID, existingRule] of Object.entries(context.existingRules)) {
        const ruleEmails = extractSubmitterEmails(existingRule);
        if (!ruleEmails.some((email) => previousSet.has(email))) {
            continue;
        }

        const updatedEmails = mergeEmails(removeEmails(ruleEmails, removed), newMemberEmails);

        // No effective change to this rule's `from` — skip the round-trip.
        if (updatedEmails.length === ruleEmails.length && updatedEmails.every((email, idx) => email === ruleEmails.at(idx))) {
            continue;
        }

        diff[ruleID] = rewriteOrRemoveRule(existingRule, updatedEmails);
    }

    return diff;
}

/** Apply an `ApprovalWorkflowRulesDiff` to a rule map, returning a new map. A `null` value removes the rule. */
function applyApprovalWorkflowRulesDiff(existingRules: Record<string, ApprovalWorkflowRule>, diff: ApprovalWorkflowRulesDiff): Record<string, ApprovalWorkflowRule> {
    const result: Record<string, ApprovalWorkflowRule> = {...existingRules};
    for (const [ruleID, value] of Object.entries(diff)) {
        if (value === null) {
            delete result[ruleID];
        } else {
            result[ruleID] = value;
        }
    }
    return result;
}

/** True when the rule fires on report submission. */
function isSubmitRule(rule: ApprovalWorkflowRule): boolean {
    return fromIndexMap(rule.triggers).includes(CONST.RULES.TRIGGERS.REPORT_SUBMIT);
}

/** The name of the workflow the rules belong to, which only its submit rule has. */
function getWorkflowName(rules: ApprovalWorkflowRule[]): string | undefined {
    return rules.find((rule) => isSubmitRule(rule) && !!rule.approvalWorkflowName)?.approvalWorkflowName;
}

/** True when the rule approves (finalizes) the report. */
function isApproveReportRule(rule: ApprovalWorkflowRule): boolean {
    return fromIndexMap(rule.actions).some((action) => action.name === CONST.RULES.ACTIONS.APPROVE_REPORT);
}

/** The approver a `ForwardTo` rule routes to, if any. */
function getForwardApprover(rule: ApprovalWorkflowRule): string | undefined {
    return fromIndexMap(rule.actions).find((action) => action.name === CONST.RULES.ACTIONS.FORWARD_TO)?.approver;
}

/**
 * Who approves this person's report first, right after they submit it?
 *
 * Finds the rule that fires on submit for this submitter and returns whoever it forwards the report to.
 * A workspace set up before approval rules existed has no such rule until its workflow is saved again, so
 * we fall back to the older `submitsTo` field on the employee.
 */
function resolveFirstApprover(submitter: string, rules: Record<string, ApprovalWorkflowRule>, employees: PolicyEmployeeList): string | undefined {
    const submission = resolveApprovalHop(submitter, rules, undefined);
    if (submission?.nextEmail) {
        return submission.nextEmail;
    }
    return employees[submitter]?.submitsTo;
}

/** Where the rules send a submitter's report from one step of their approval chain. */
type ApprovalHop = {
    /**
     * Who receives the report next, or who receives it within the approval limit when there is one. Undefined when the
     * rules approve the report here.
     */
    nextEmail?: string;

    /** Who receives the report next instead once it is over the approval limit. */
    overLimitEmail?: string;

    /** The approval limit of whoever approves the report at this step. */
    approvalLimit?: number;
};

/**
 * Read where the rules send a report once `sourceApprover` approves it, or once it is submitted when `sourceApprover`
 * is undefined.
 *
 * An approval limit belongs to the approver whose rules split on the amount: once they approve a report over the
 * limit, it goes to `overLimitEmail` instead of `nextEmail`. Returns undefined when no rule covers this step, so
 * callers can fall back to `employeeList`.
 */
function resolveApprovalHop(submitter: string, rules: Record<string, ApprovalWorkflowRule>, sourceApprover: string | undefined): ApprovalHop | undefined {
    const hop: ApprovalHop = {};
    let didMatchRule = false;
    let doesApproveReport = false;

    for (const rule of Object.values(rules)) {
        if (!extractSubmitterEmails(rule).includes(submitter)) {
            continue;
        }

        const isFromSubmission = sourceApprover === undefined;
        if (isFromSubmission !== isSubmitRule(rule)) {
            continue;
        }

        const toLeaf = getFilter(rule.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.TO);
        if (isFromSubmission ? !!toLeaf : toLeaf?.right !== sourceApprover) {
            continue;
        }

        didMatchRule = true;

        const amountLeaf = getFilter(rule.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT);
        const isOverLimitBranch = amountLeaf?.operator === CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN;

        if (amountLeaf && typeof amountLeaf.right === 'number') {
            hop.approvalLimit = hop.approvalLimit ?? amountLeaf.right;
        }

        if (isOverLimitBranch) {
            hop.overLimitEmail = getForwardApprover(rule) ?? hop.overLimitEmail;
        } else if (isApproveReportRule(rule)) {
            doesApproveReport = true;
        } else {
            hop.nextEmail = getForwardApprover(rule) ?? hop.nextEmail;
        }
    }

    if (!didMatchRule) {
        return undefined;
    }

    if (doesApproveReport) {
        hop.nextEmail = undefined;
    }

    // A limit only means anything when both halves of the split are known.
    if (!hop.overLimitEmail) {
        hop.approvalLimit = undefined;
    }

    return hop;
}

type BuildApproverChainFromRulesParams = {
    submitter: string;
    rules: Record<string, ApprovalWorkflowRule>;
    employees: PolicyEmployeeList;
    personalDetailsByEmail: PersonalDetailsList;
};

/** The amounts a filter compares a report's total to */
function getFilterAmounts(node: RuleFilterNode): number[] {
    if (isRuleFilterComparison(node)) {
        return node.left === CONST.SEARCH.SYNTAX_FILTER_KEYS.AMOUNT && typeof node.right === 'number' ? [node.right] : [];
    }
    return [...getFilterAmounts(node.left), ...getFilterAmounts(node.right)];
}

/**
 * Group rules by the submitters they list. A rule listing several submitters lands in each of their groups.
 */
function groupApprovalWorkflowRulesBySubmitter(rules: Record<string, ApprovalWorkflowRule>): Map<string, Record<string, ApprovalWorkflowRule>> {
    const rulesBySubmitter = new Map<string, Record<string, ApprovalWorkflowRule>>();
    for (const [ruleID, rule] of Object.entries(rules)) {
        for (const submitter of extractSubmitterEmails(rule)) {
            let submitterRules = rulesBySubmitter.get(submitter);
            if (!submitterRules) {
                submitterRules = {};
                rulesBySubmitter.set(submitter, submitterRules);
            }
            submitterRules[ruleID] = rule;
        }
    }
    return rulesBySubmitter;
}

/**
 * Build a submitter's approvers from the routes their reports take. The first approver comes from the `ReportSubmit` rule, and
 * each approver's `to == approver` rules say where a report goes once they approve it, for its amount. Any step the rules don't
 * cover falls back to the legacy `employeeList` fields.
 *
 * Only rules listing `submitter` are read, even for later steps: an approver's own submit rules never route this submitter's
 * report. So passing just the submitter's group from `groupApprovalWorkflowRulesBySubmitter` gives the same chain as all rules.
 */
function buildApproverChainFromRules({submitter, rules, employees, personalDetailsByEmail}: BuildApproverChainFromRulesParams): Approver[] {
    const submission = resolveApprovalHop(submitter, rules, undefined);
    const approvalRules = Object.values(rules).filter((rule) => !isSubmitRule(rule) && extractSubmitterEmails(rule).includes(submitter));
    const getApproverRules = (email: string) => approvalRules.filter((rule) => getFilter(rule.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.TO)?.right === email);

    return buildApproversFromRoutes({
        firstEmail: submission ? submission.nextEmail : employees[submitter]?.submitsTo,
        approvalLimits: approvalRules.flatMap((rule) => getFilterAmounts(rule.filters)),
        getNextApproverEmail: (email, amount) => {
            const approverRules = getApproverRules(email);

            // When no rule covers a step, fall back to the legacy employeeList fields for it
            if (approverRules.length === 0) {
                return getEmployeeNextApproverEmail(employees[email], amount);
            }

            // No matching rule means the backend approves the report here
            const matchingRule = approverRules.find((rule) => evaluateApprovalWorkflowRule(rule, {submitterEmail: submitter, currentApproverEmail: email, reportTotal: amount}));
            return matchingRule ? getForwardApprover(matchingRule) : undefined;
        },
        getApprovalLimit: (email) => (getApproverRules(email).length === 0 ? getEmployeeApprovalLimit(employees[email]) : undefined),
        canRouteTo: () => true,
        buildApprover: (email) => {
            const hop = resolveApprovalHop(submitter, rules, email);
            return {
                email,
                forwardsTo: hop ? hop.nextEmail : employees[email]?.forwardsTo,
                avatar: personalDetailsByEmail[email]?.avatar,
                displayName: personalDetailsByEmail[email]?.displayName ?? email,
                pendingAction: employees[email]?.pendingAction,
                errors: employees[email]?.errors,
            };
        },
        isRoutedByEmployeeSettings: !submission && approvalRules.length === 0,
    });
}

/** Structural identity of a chain — used to fold submitters with identical chains into one workflow. */
function getApproverChainKey(chain: Approver[]): string {
    return JSON.stringify(
        chain.map((approver) => ({
            email: approver.email,
            overLimitAmount: approver.overLimitAmount ?? null,
            isCircularReference: !!approver.isCircularReference,
        })),
    );
}

/** Whether the workflow's name, members or steps differ from the ones it started with. A workflow that started from nothing has none of them. */
function hasApprovalWorkflowChanged(
    workflow: Pick<ApprovalWorkflowOnyx, 'members' | 'approvers' | 'name'>,
    initialWorkflow: Pick<ApprovalWorkflowOnyx, 'members' | 'approvers' | 'name'> | undefined,
): boolean {
    const getMemberEmailsKey = (members: Member[]) => getWorkflowMemberEmails(members).sort().join(',');
    const getStepsKey = (approvers: Array<Approver | undefined>) => getApproverChainKey(approvers.filter((approver): approver is Approver => !!approver));
    return (
        (workflow.name ?? '') !== (initialWorkflow?.name ?? '') ||
        getStepsKey(workflow.approvers) !== getStepsKey(initialWorkflow?.approvers ?? []) ||
        getMemberEmailsKey(workflow.members) !== getMemberEmailsKey(initialWorkflow?.members ?? [])
    );
}

/** Identity of a workflow: its approver chain, plus its name when it has one, since workflows with the same approvers can have different names. */
function getWorkflowKey(chain: Approver[], name: string | undefined): string {
    const chainKey = getApproverChainKey(chain);
    return name ? `${chainKey}|${name}` : chainKey;
}

/**
 * True when the policy's default workflow has rules of its own, meaning at least one rule declares itself part
 * of it through `isDefaultApprovalWorkflow`.
 *
 * Rules only say so once the default workflow has been saved through the rules backend. A policy that predates
 * that field, or has never had its default workflow edited, has none. Callers use this to decide whether the
 * rules can answer "which workflow is the default", or whether to fall back to matching the default approver.
 */
function hasRuleBasedDefaultWorkflow(rules: Record<string, ApprovalWorkflowRule>): boolean {
    return Object.values(rules).some((rule) => !!rule.isDefaultApprovalWorkflow);
}

/**
 * The rules of the policy's default workflow.
 *
 * A policy has a single default workflow, but rules saved before the backend refused a second one can declare several.
 * The first one starting at the default approver wins, as on the Workflows page, or else the first one. That workflow is
 * its submit rule plus the approve rules its chain reaches, found by walking from the first approver.
 *
 * Steps that route the same way are saved as one rule listing every submitter they route, so a step can list more
 * submitters than the workflow, or the submit rule more than each of the chains after it. At each approver, the walk keeps
 * the rules listing the most of the workflow's submitters, and carries on with only the submitters those rules list.
 */
function getDefaultWorkflowRules(rules: Record<string, ApprovalWorkflowRule>, defaultApprover: string): Record<string, ApprovalWorkflowRule> {
    const defaultRuleEntries = Object.entries(rules).filter(([, rule]) => !!rule.isDefaultApprovalWorkflow);
    const defaultSubmitEntries = defaultRuleEntries.filter(([, rule]) => isSubmitRule(rule));
    const chosenSubmitEntry = defaultSubmitEntries.find(([, rule]) => getForwardApprover(rule) === defaultApprover) ?? defaultSubmitEntries.at(0);
    if (!chosenSubmitEntry) {
        return {};
    }

    const [chosenSubmitRuleID, chosenSubmitRule] = chosenSubmitEntry;
    const getSubmittersKey = (rule: ApprovalWorkflowRule) => [...extractSubmitterEmails(rule)].sort().join(',');
    let workflowSubmitters = new Set(extractSubmitterEmails(chosenSubmitRule));
    const workflowRules: Record<string, ApprovalWorkflowRule> = {[chosenSubmitRuleID]: chosenSubmitRule};
    const reachedApprovers = new Set<string>();
    const approversToVisit = [getForwardApprover(chosenSubmitRule)];
    while (approversToVisit.length > 0) {
        const approver = approversToVisit.shift();
        if (!approver || reachedApprovers.has(approver)) {
            continue;
        }
        reachedApprovers.add(approver);

        const submittersToFollow = workflowSubmitters;
        const stepEntries = defaultRuleEntries
            .filter(([, rule]) => !isSubmitRule(rule) && getFilter(rule.filters, CONST.SEARCH.SYNTAX_FILTER_KEYS.TO)?.right === approver)
            .map(([ruleID, rule]) => ({ruleID, rule, listedWorkflowSubmitters: extractSubmitterEmails(rule).filter((email) => submittersToFollow.has(email))}))
            .filter(({listedWorkflowSubmitters}) => listedWorkflowSubmitters.length > 0);
        let bestStepEntry = stepEntries.at(0);
        for (const stepEntry of stepEntries) {
            if (bestStepEntry && stepEntry.listedWorkflowSubmitters.length > bestStepEntry.listedWorkflowSubmitters.length) {
                bestStepEntry = stepEntry;
            }
        }
        if (!bestStepEntry) {
            continue;
        }

        // Rules splitting this step on the report amount list the same submitters, so they all stay in the workflow.
        const bestSubmittersKey = getSubmittersKey(bestStepEntry.rule);
        for (const {ruleID, rule} of stepEntries) {
            if (getSubmittersKey(rule) !== bestSubmittersKey) {
                continue;
            }
            workflowRules[ruleID] = rule;
            approversToVisit.push(getForwardApprover(rule));
        }
        workflowSubmitters = new Set(bestStepEntry.listedWorkflowSubmitters);
    }

    return workflowRules;
}

/**
 * Whether approval workflow rules route the reports of the given policy.
 */
function hasApprovalWorkflowRules(rulesCollection: OnyxCollection<Rule> | undefined, policyID: string | undefined): boolean {
    return !isEmptyObject(getApprovalWorkflowRulesForPolicy(rulesCollection, policyID));
}

/**
 * Map every member whose approver is mid-change to that change's pending state.
 *
 * A change lands on the policy's employee list or, when the policy uses them, on the approval workflow rules, so a
 * surface showing a member's approver has to read whichever one the save went to.
 *
 * @param approvalWorkflows the workflows being shown, used to reach the first approver each member submits to.
 * @param rules the policy's rules, or nothing when the employee list holds the approver.
 */
function getApproverPendingActionByMemberEmail(
    policy: OnyxEntry<Policy>,
    approvalWorkflows: ApprovalWorkflow[],
    rules: NonNullable<OnyxCollection<Rule>> | undefined,
): Record<string, PendingAction> {
    const pendingActionByMemberEmail: Record<string, PendingAction> = {};
    const employees = policy?.employeeList ?? {};

    // Turning approvals on or off rewrites who every member submits to, so the whole column is mid-change. The members
    // themselves are never marked, the policy is, so this is the only signal that the change is in flight.
    const approvalModePendingAction = policy?.pendingFields?.approvalMode;
    if (approvalModePendingAction) {
        for (const email of Object.keys(employees)) {
            pendingActionByMemberEmail[email] = approvalModePendingAction;
        }
    }

    for (const employee of Object.values(employees)) {
        const pendingAction = employee.pendingFields?.submitsTo;
        if (!employee.email || !pendingAction) {
            continue;
        }

        pendingActionByMemberEmail[employee.email] ??= pendingAction;
    }

    // A change anywhere up the chain lands on the `forwardsTo` of whichever approver precedes it, leaving every
    // submitter's `submitsTo` alone. It still changes what their row shows, since the label follows how deep their
    // chain runs, so every approver of the chain counts.
    for (const workflow of approvalWorkflows) {
        const pendingAction = workflow.approvers.reduce<PendingAction | undefined>((found, approver) => found ?? employees[approver.email]?.pendingFields?.forwardsTo, undefined);
        if (!pendingAction) {
            continue;
        }

        for (const member of workflow.members) {
            if (!member.email) {
                continue;
            }

            pendingActionByMemberEmail[member.email] ??= pendingAction;
        }
    }

    for (const rule of Object.values(rules ?? {})) {
        if (!rule?.pendingAction || !isApprovalWorkflowRule(rule)) {
            continue;
        }

        for (const submitter of extractSubmitterEmails(rule)) {
            pendingActionByMemberEmail[submitter] ??= rule.pendingAction;
        }
    }

    // A member's approver is only ever changed, never taken away, since deleting the workflow they are on falls them
    // back to the default approver. Passing DELETE through would strike the name out as though it were going away.
    for (const [email, pendingAction] of Object.entries(pendingActionByMemberEmail)) {
        if (pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        pendingActionByMemberEmail[email] = CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
    }

    return pendingActionByMemberEmail;
}

/**
 * The submitters of the policy's default workflow, see `getDefaultWorkflowRules`. A rule can be shared with another
 * workflow, so they are the submitters every one of its rules lists.
 */
function getDefaultWorkflowSubmitterEmails(rules: Record<string, ApprovalWorkflowRule>, defaultApprover: string): Set<string> {
    let defaultWorkflowSubmitters: Set<string> | undefined;
    for (const rule of Object.values(getDefaultWorkflowRules(rules, defaultApprover))) {
        const ruleSubmitters = extractSubmitterEmails(rule);
        const previousSubmitters = defaultWorkflowSubmitters;
        defaultWorkflowSubmitters = new Set(previousSubmitters ? ruleSubmitters.filter((email) => previousSubmitters.has(email)) : ruleSubmitters);
    }
    return defaultWorkflowSubmitters ?? new Set();
}

/** Members for emails the Workflows page has no details for, such as submitters it doesn't show */
function buildMembersFromEmails(emails: string[]): Member[] {
    return emails.map((email) => ({email, displayName: email}));
}

/** The default workflow's rules, see `getDefaultWorkflowRules`, with `memberEmails` added to each of them */
function addMembersToDefaultWorkflowRules(rules: Record<string, ApprovalWorkflowRule>, defaultApprover: string, memberEmails: string[]): Record<string, ApprovalWorkflowRule> {
    return Object.fromEntries(Object.entries(getDefaultWorkflowRules(rules, defaultApprover)).map(([ruleID, rule]) => [ruleID, addMembersToRule(rule, memberEmails)]));
}

/**
 * Whether the Workflows page lists this employee in its workflows. It leaves out Expensify team accounts hidden from the
 * policy's admins, and members pending removal, since they keep a stale `submitsTo` and grouping them would build a
 * workflow with no members.
 */
function isEmployeeShownInApprovalWorkflows(employee: PolicyEmployee | null | undefined, shouldFilterOutExpensifyTeam: boolean): employee is PolicyEmployee & {email: string} {
    if (!employee?.email) {
        return false;
    }
    if (shouldFilterOutExpensifyTeam && isExpensifyTeam(employee.email)) {
        return false;
    }
    return employee.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

type DefaultFlaggedSubmittersOutsideWorkflow = {
    /** Submitters the Workflows page doesn't show, such as members removed from the policy whose rules keep their workflow for when they rejoin */
    unlistedSubmitterEmails: string[];

    /** Submitters the Workflows page shows in a workflow other than the default one */
    listedSubmitterEmails: string[];
};

/**
 * The submitters rules flagged as the default workflow's list, other than `workflowMemberEmails`, the members of the default
 * workflow being saved. The page shows a single default workflow, so these are either submitters it doesn't show or members
 * it shows in another workflow. Each of them keeps a default `ReportSubmit` rule alive unless the save moves them.
 */
function getDefaultFlaggedSubmittersOutsideWorkflow(
    rules: Record<string, ApprovalWorkflowRule>,
    employees: PolicyEmployeeList,
    shouldFilterOutExpensifyTeam: boolean,
    workflowMemberEmails: string[],
): DefaultFlaggedSubmittersOutsideWorkflow {
    const workflowMemberEmailSet = new Set(workflowMemberEmails);
    const submitterEmails = new Set(
        Object.values(rules)
            .filter((rule) => !!rule.isDefaultApprovalWorkflow)
            .flatMap(extractSubmitterEmails)
            .filter((email) => !workflowMemberEmailSet.has(email)),
    );
    const result: DefaultFlaggedSubmittersOutsideWorkflow = {unlistedSubmitterEmails: [], listedSubmitterEmails: []};
    for (const email of submitterEmails) {
        if (isEmployeeShownInApprovalWorkflows(employees[email], shouldFilterOutExpensifyTeam)) {
            result.listedSubmitterEmails.push(email);
        } else {
            result.unlistedSubmitterEmails.push(email);
        }
    }
    return result;
}

/**
 * Save as normal workflows the members the Workflows page shows outside the default workflow although rules flagged as the
 * default one list them. Rules can flag several chains as the default, and the page only shows one of them as the default
 * workflow. Each member keeps the name of their workflow and the chain their rules route them through, rewritten into rules that aren't flagged.
 */
function buildApprovalWorkflowRulesDiffToUnflagMembers(
    memberEmails: string[],
    existingRules: Record<string, ApprovalWorkflowRule>,
    employees: PolicyEmployeeList,
): ApprovalWorkflowRulesDiff {
    const rulesBySubmitter = groupApprovalWorkflowRulesBySubmitter(existingRules);
    const workflowsByKey = new Map<string, ApprovalWorkflow>();
    for (const email of memberEmails) {
        const submitterRules = rulesBySubmitter.get(email) ?? {};
        const approvers = buildApproverChainFromRules({submitter: email, rules: submitterRules, employees, personalDetailsByEmail: {}});
        const name = getWorkflowName(Object.values(submitterRules));
        const workflowKey = getWorkflowKey(approvers, name);
        const workflow = workflowsByKey.get(workflowKey) ?? {members: [], approvers, isDefault: false, name};
        workflow.members.push(...buildMembersFromEmails([email]));
        workflowsByKey.set(workflowKey, workflow);
    }

    let rules = existingRules;
    const diffs: ApprovalWorkflowRulesDiff[] = [];
    for (const workflow of workflowsByKey.values()) {
        const workflowMemberEmails = getWorkflowMemberEmails(workflow.members);
        const removeDiff = reconcileApprovalWorkflowRulesForRemove(workflowMemberEmails, {existingRules: rules});
        rules = applyApprovalWorkflowRulesDiff(rules, removeDiff);
        const createDiff = reconcileApprovalWorkflowRulesForCreate(buildApprovalWorkflowRules(workflow), workflowMemberEmails, {existingRules: rules});
        rules = applyApprovalWorkflowRulesDiff(rules, createDiff);
        diffs.push(removeDiff, createDiff);
    }
    return mergeApprovalWorkflowRulesDiffs(existingRules, diffs);
}

/**
 * Merge diffs that were each worked out on the rules the previous ones left, so the last body written for a rule wins. A rule
 * one of them creates and a later one removes never reached the backend, so there is nothing to delete.
 */
function mergeApprovalWorkflowRulesDiffs(existingRules: Record<string, ApprovalWorkflowRule>, diffs: ApprovalWorkflowRulesDiff[]): ApprovalWorkflowRulesDiff {
    const mergedDiff: ApprovalWorkflowRulesDiff = {};
    for (const diff of diffs) {
        Object.assign(mergedDiff, diff);
    }
    return Object.fromEntries(Object.entries(mergedDiff).filter(([ruleID, rule]) => rule !== null || ruleID in existingRules));
}

/**
 * Map every submitter found in the rules to their workflow's first approver.
 */
function getRulesSubmitterToFirstApprover(rules: Record<string, ApprovalWorkflowRule>, employees: PolicyEmployeeList = {}, defaultApprover?: string): Record<string, string> {
    const shouldExcludeDefaultWorkflow = defaultApprover !== undefined;
    const canReadDefaultWorkflowFromRules = shouldExcludeDefaultWorkflow && hasRuleBasedDefaultWorkflow(rules);

    // Rules can mark more than one workflow as the default, but only one is, so the members of the others still count as
    // being in a workflow.
    const defaultWorkflowSubmitters = canReadDefaultWorkflowFromRules ? getDefaultWorkflowSubmitterEmails(rules, defaultApprover) : undefined;

    const result: Record<string, string> = {};
    for (const [submitter, submitterRules] of groupApprovalWorkflowRulesBySubmitter(rules)) {
        // Resolving the chain is the expensive part, so skip it for submitters the rules already exclude.
        if (canReadDefaultWorkflowFromRules && defaultWorkflowSubmitters?.has(submitter)) {
            continue;
        }

        const firstApprover = resolveFirstApprover(submitter, submitterRules, employees);
        if (!firstApprover) {
            continue;
        }
        if (shouldExcludeDefaultWorkflow && !canReadDefaultWorkflowFromRules && firstApprover === defaultApprover) {
            continue;
        }
        result[submitter] = firstApprover;
    }
    return result;
}

/**
 * Map every submitter found in the rules to a stable key for the workflow they belong to, derived from their
 * full approver chain and name. Unlike `getRulesSubmitterToFirstApprover`, this distinguishes workflows that
 * share a first approver but diverge later, so callers can detect a genuine cross-workflow move rather than
 * treating "same first approver" as "same workflow".
 */
function getRulesSubmitterToWorkflowKey(rules: Record<string, ApprovalWorkflowRule>, employees: PolicyEmployeeList = {}): Record<string, string> {
    const result: Record<string, string> = {};
    for (const [submitter, submitterRules] of groupApprovalWorkflowRulesBySubmitter(rules)) {
        // The key ignores display/avatar fields, so personal details aren't needed here.
        const chain = buildApproverChainFromRules({submitter, rules: submitterRules, employees, personalDetailsByEmail: {}});
        if (chain.length > 0) {
            result[submitter] = getWorkflowKey(chain, getWorkflowName(Object.values(submitterRules)));
        }
    }
    return result;
}

/**
 * Map the approver chain of every custom workflow saved as rules, see `getApproverChainKey`, to the name of that workflow. When
 * several workflows have the same approvers, the oldest one wins, so members joining a workflow by its approvers alone always
 * join the same one.
 */
function getWorkflowNameByApproverChain(rulesCollection: OnyxCollection<Rule>, policyID: string, employees: PolicyEmployeeList): Map<string, string | undefined> {
    const oldestWorkflowByChain = new Map<string, {name: string | undefined; created: string | undefined}>();
    for (const [submitter, submitterRules] of groupApprovalWorkflowRulesBySubmitter(getApprovalWorkflowRulesForPolicy(rulesCollection, policyID))) {
        const submitEntry = Object.entries(submitterRules).find(([, rule]) => isSubmitRule(rule));
        if (!submitEntry || hasRuleBasedDefaultWorkflow(submitterRules)) {
            continue;
        }

        const [submitRuleID, submitRule] = submitEntry;
        const chainKey = getApproverChainKey(buildApproverChainFromRules({submitter, rules: submitterRules, employees, personalDetailsByEmail: {}}));
        const created = rulesCollection?.[`${ONYXKEYS.COLLECTION.RULE}${submitRuleID}`]?.created;
        const oldestWorkflow = oldestWorkflowByChain.get(chainKey);

        // Only the backend sets when a rule was created, so a rule without it was just added
        if (!oldestWorkflow || (!!created && (!oldestWorkflow.created || created < oldestWorkflow.created))) {
            oldestWorkflowByChain.set(chainKey, {name: submitRule.approvalWorkflowName, created});
        }
    }
    return new Map(Array.from(oldestWorkflowByChain, ([chainKey, {name}]) => [chainKey, name]));
}

/** The submitters and approver chain of one workflow, accumulated while grouping employees by workflow key. */
type WorkflowGroup = {
    chain: Approver[];
    members: Member[];
    isDefault: boolean;
    name: string | undefined;

    /** Whether rules route these members, rather than `employeeList`. */
    hasRuleBasedChain: boolean;
    pendingAction: ApprovalWorkflow['pendingAction'];
};

/**
 * Beta-enabled counterpart to `convertPolicyEmployeesToApprovalWorkflows`: rebuild the same
 * `PolicyConversionResult` from `params.rules`, falling back to `employeeList` for any chain step the
 * rules don't cover.
 */
function convertApprovalWorkflowRulesToWorkflows({
    policy,
    personalDetails,
    firstApprover,
    localeCompare,
    currentUserLogin,
    rules: rulesParam,
    hasLoadedMembers = false,
}: PolicyConversionParams): PolicyConversionResult {
    const employees = policy?.employeeList ?? {};
    const rules = rulesParam ?? {};
    const defaultApprover = getHRFinalApprover(policy) ?? getDefaultApprover(policy);
    const shouldFilterOutExpensifyTeam = shouldFilterExpensifyTeam(policy?.owner, currentUserLogin);
    const hrAdvancedModeFinalApproverEmail = getHRAdvancedModeFinalApprover(policy);

    const personalDetailsByEmail: PersonalDetailsList = {};
    for (const [key, value] of Object.entries(personalDetails)) {
        personalDetailsByEmail[value?.login ?? key] = value;
    }

    const rulesBySubmitter = groupApprovalWorkflowRulesBySubmitter(rules);

    // Keyed by a source-tagged workflow key so a legacy chain and a rule-based chain with the same shape stay
    // in separate workflows.
    const groupedByWorkflowKey = new Map<string, WorkflowGroup>();
    const usedApproverEmails = new Set<string>();
    const availableMembers: Member[] = [];

    for (const employee of Object.values(employees)) {
        // The type doesn't allow it, but `employeeList` can hold a null entry at runtime, so skip it rather than crash
        if (!employee) {
            continue;
        }

        if (!isEmployeeShownInApprovalWorkflows(employee, shouldFilterOutExpensifyTeam)) {
            continue;
        }
        const {email, submitsTo, pendingAction} = employee;

        const member = buildMemberFromEmployee(employee, personalDetailsByEmail, email);
        availableMembers.push(member);

        // Mirrors the legacy builder: a submitter whose approver is no longer on the workspace is still shown, flagged.
        const submitterRules = rulesBySubmitter.get(email) ?? {};
        const hasInitialRule = !!resolveFirstApprover(email, submitterRules, {});
        if (!hasInitialRule && !submitsTo) {
            continue;
        }

        let chain = buildApproverChainFromRules({submitter: email, rules: submitterRules, employees, personalDetailsByEmail}).map((approver) => ({
            ...approver,
            ...(isNonMemberApprover(policy, approver.email, hasLoadedMembers) ? {isNotWorkspaceMember: true} : {}),
        }));
        if (chain.length === 0) {
            continue;
        }

        if (shouldFilterOutExpensifyTeam) {
            chain = chain.filter((approver) => !!approver.isNotWorkspaceMember || !isExpensifyTeam(approver.email));
        }
        if (hrAdvancedModeFinalApproverEmail) {
            const last = chain.at(-1);
            if (last && last.email !== hrAdvancedModeFinalApproverEmail) {
                chain.push({
                    email: hrAdvancedModeFinalApproverEmail,
                    forwardsTo: undefined,
                    avatar: personalDetailsByEmail[hrAdvancedModeFinalApproverEmail]?.avatar,
                    displayName: personalDetailsByEmail[hrAdvancedModeFinalApproverEmail]?.displayName ?? hrAdvancedModeFinalApproverEmail,
                    isCircularReference: false,
                });
                usedApproverEmails.add(hrAdvancedModeFinalApproverEmail);
            }
        }
        if (chain.length === 0) {
            continue;
        }

        const firstApproverEmail = chain.at(0)?.email;
        if (firstApproverEmail !== firstApprover) {
            for (const approver of chain) {
                usedApproverEmails.add(approver.email);
            }
        }

        const hasRuleBasedChain = rulesBySubmitter.has(email);
        const isDefaultWorkflowChain = hasRuleBasedChain ? hasRuleBasedDefaultWorkflow(submitterRules) : firstApproverEmail === defaultApprover;

        const name = getWorkflowName(Object.values(submitterRules));
        const workflowKey = `${hasRuleBasedChain ? 'r' : 'l'}${isDefaultWorkflowChain ? 'd' : ''}|${getWorkflowKey(chain, name)}`;
        const existingGroup = groupedByWorkflowKey.get(workflowKey);

        if (existingGroup) {
            existingGroup.members.push(member);
            if (pendingAction) {
                existingGroup.pendingAction = pendingAction;
            }
            continue;
        }

        groupedByWorkflowKey.set(workflowKey, {
            chain,
            members: [member],
            isDefault: isDefaultWorkflowChain,
            name,
            hasRuleBasedChain,
            pendingAction,
        });
    }

    // Once rules declare the default workflow, it is the only default one. A member no rule covers is routed by
    // `employeeList` instead, so starting at the default approver only puts them in it when `employeeList` sends them
    // down its exact chain. Rules that declare two different default chains keep a single default too, preferring the
    // one that starts at the default approver.
    const ruleBasedDefaultGroups = Array.from(groupedByWorkflowKey.values()).filter((group) => group.isDefault && group.hasRuleBasedChain);
    const ruleBasedDefaultGroup = ruleBasedDefaultGroups.find((group) => group.chain.at(0)?.email === defaultApprover) ?? ruleBasedDefaultGroups.at(0);
    if (ruleBasedDefaultGroup) {
        const defaultChainKey = getApproverChainKey(ruleBasedDefaultGroup.chain);
        for (const [workflowKey, group] of groupedByWorkflowKey) {
            if (group === ruleBasedDefaultGroup || !group.isDefault) {
                continue;
            }
            if (!group.hasRuleBasedChain && getApproverChainKey(group.chain) === defaultChainKey) {
                ruleBasedDefaultGroup.members.push(...group.members);
                ruleBasedDefaultGroup.pendingAction = group.pendingAction ?? ruleBasedDefaultGroup.pendingAction;
                groupedByWorkflowKey.delete(workflowKey);
                continue;
            }
            group.isDefault = false;
        }
    }

    const workflowGroups = Array.from(groupedByWorkflowKey.values());

    if (!workflowGroups.some((group) => group.isDefault)) {
        // Naming a custom workflow sets it apart from the default one, even when both start at the default approver
        const groupStartingAtDefaultApprover = workflowGroups.find((group) => !group.name && group.chain.at(0)?.email === defaultApprover);
        if (groupStartingAtDefaultApprover) {
            groupStartingAtDefaultApprover.isDefault = true;
        }
    }

    const sortedApprovalWorkflows: ApprovalWorkflow[] = workflowGroups
        .map(({chain, members, isDefault, name, pendingAction}) => ({
            members,
            approvers: chain,
            isDefault,
            ...(name ? {name} : {}),
            pendingAction,
        }))
        .sort((a, b) => {
            if (a.isDefault) {
                return -1;
            }
            if (b.isDefault) {
                return 1;
            }
            return localeCompare(a.approvers.at(0)?.displayName ?? '', b.approvers.at(0)?.displayName ?? '');
        });

    const firstWorkflow = sortedApprovalWorkflows.at(0);
    if (firstWorkflow && !firstWorkflow.isDefault) {
        // Rules only route the reports of the members they list, so a default workflow without members can't be saved as rules,
        // which is how forks are removed. Its forks route no reports either, and they show up once members join it.
        sortedApprovalWorkflows.unshift({
            members: [],
            approvers: calculateApprovers({employees, firstEmail: defaultApprover, personalDetailsByEmail, policy, hasLoadedMembers}),
            isDefault: true,
        });
    }

    availableMembers.sort((a, b) => localeCompare(a.displayName ?? a.email, b.displayName ?? b.email));

    return {approvalWorkflows: sortedApprovalWorkflows, usedApproverEmails: [...usedApproverEmails], availableMembers};
}

/**
 * Every login the approval workflows can show, read straight from the policy and its rules without building the workflows.
 * It can hold logins no workflow shows, but never misses one.
 */
function getApprovalWorkflowLogins(policy: OnyxEntry<Policy>, rules: Record<string, ApprovalWorkflowRule>): string[] {
    const logins = new Set<string>();
    const addLogin = (email: string | null | undefined) => {
        if (!email) {
            return;
        }
        logins.add(email);
    };
    addLogin(getHRFinalApprover(policy) ?? getDefaultApprover(policy));
    addLogin(getHRAdvancedModeFinalApprover(policy));

    for (const employee of Object.values(policy?.employeeList ?? {})) {
        addLogin(employee?.email);
        addLogin(employee?.submitsTo);
        addLogin(employee?.forwardsTo);
        addLogin(employee?.overLimitForwardsTo);
    }

    for (const rule of Object.values(rules)) {
        for (const action of fromIndexMap(rule.actions)) {
            if (action.name === CONST.RULES.ACTIONS.FORWARD_TO) {
                addLogin(action.approver);
            }
        }
    }

    return [...logins];
}

type HasApprovalWorkflowWithNonMemberApproverParams = {
    /** Policy whose approval workflows are checked */
    policy: OnyxEntry<Policy>;

    /** Current user's login, used to check they can edit approvals and whether Expensify team members are filtered out */
    currentUserLogin: string | undefined;

    /** The policy's approval-workflow rules keyed by ruleID, which route the workflows under the `MULTIPLE_APPROVERS` beta */
    rules?: Record<string, ApprovalWorkflowRule>;

    /** Whether approval workflow rules route the policy's reports, whatever the beta, which keeps NetSuite from owning its workflows */
    hasPolicyApprovalWorkflowRules?: boolean;

    /** Whether the `MULTIPLE_APPROVERS` beta is enabled, which builds the workflows from rules */
    isMultipleApproversBetaEnabled: boolean;

    /** Whether the policy's full member list has loaded. Until it has, a missing approver may just not be loaded yet. */
    hasLoadedMembers: boolean;
};

/**
 * Whether the Workflows page shows the current user a workflow they can fix whose approver is no longer on the workspace.
 * The workflows are built with the same builder and approval-mode filter as the page, so the red dot shows exactly
 * when a flagged card does.
 */
function hasApprovalWorkflowWithNonMemberApprover({
    policy,
    currentUserLogin,
    rules,
    hasPolicyApprovalWorkflowRules = false,
    isMultipleApproversBetaEnabled,
    hasLoadedMembers,
}: HasApprovalWorkflowWithNonMemberApproverParams): boolean {
    // Only flag once the full member list has loaded, and only workflows the page shows with an Edit button: approvals are
    // on, an integration doesn't own the workflows, a Dynamic External Workflow doesn't hide them, and the user can edit approvals
    const areApprovalsEnabled = !!policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL && !isSubmitPolicy(policy);
    if (
        !hasLoadedMembers ||
        !areApprovalsEnabled ||
        isApprovalWorkflowLockedByIntegration(policy, hasPolicyApprovalWorkflowRules) ||
        shouldHideDynamicExternalWorkflowPeople(policy) ||
        !canMemberWrite(policy, currentUserLogin ?? '', CONST.POLICY.POLICY_FEATURE.WORKFLOWS_APPROVALS)
    ) {
        return false;
    }

    // Without the beta, an approver is only flagged when the default approver or some employee's `submitsTo`,
    // `forwardsTo` or `overLimitForwardsTo` points at a non-member, so skip building the workflows when none does
    if (!isMultipleApproversBetaEnabled) {
        const hasNonMemberRoute =
            isNonMemberApprover(policy, getHRFinalApprover(policy) ?? getDefaultApprover(policy), hasLoadedMembers) ||
            Object.values(policy?.employeeList ?? {}).some(
                // `employeeList` can hold a null entry at runtime, so read it optionally
                (employee) =>
                    isNonMemberApprover(policy, employee?.submitsTo, hasLoadedMembers) ||
                    isNonMemberApprover(policy, employee?.forwardsTo, hasLoadedMembers) ||
                    isNonMemberApprover(policy, employee?.overLimitForwardsTo, hasLoadedMembers),
            );
        if (!hasNonMemberRoute) {
            return false;
        }
    }

    // Only the approver flags are read, so personal details and sorting are skipped
    const params = {policy, personalDetails: {}, localeCompare: () => 0, currentUserLogin, rules, hasLoadedMembers};
    const {approvalWorkflows} = isMultipleApproversBetaEnabled ? convertApprovalWorkflowRulesToWorkflows(params) : convertPolicyEmployeesToApprovalWorkflows(params);
    const shownApprovalWorkflows = getEnforcedApprovalWorkflows(approvalWorkflows, policy, isMultipleApproversBetaEnabled);

    return shownApprovalWorkflows.some(hasNonMemberApprover);
}

/** The policy's approval workflow rules, keyed by their Onyx keys, that route any of the members' reports */
function getMembersApprovalWorkflowRuleEntries(members: Member[], rules: OnyxCollection<Rule>): Array<[`${typeof ONYXKEYS.COLLECTION.RULE}${string}`, Rule & ApprovalWorkflowRule]> {
    const memberEmails = new Set(getWorkflowMemberEmails(members));
    return Object.entries(rules ?? {}).filter(
        (entry): entry is [`${typeof ONYXKEYS.COLLECTION.RULE}${string}`, Rule & ApprovalWorkflowRule] =>
            entry[0].startsWith(ONYXKEYS.COLLECTION.RULE) && !!entry[1] && isApprovalWorkflowRule(entry[1]) && extractSubmitterEmails(entry[1]).some((email) => memberEmails.has(email)),
    );
}

/**
 * The pending state and errors of the rules that route a workflow's members, so the workflow shows a save that hasn't
 * reached the server yet, or failed. The members stay in the workflow when one of their rules is deleted, so a deleted rule
 * makes the workflow pending an update.
 */
function getApprovalWorkflowRulesOfflineFeedback(members: Member[], rules: OnyxCollection<Rule>): {pendingAction?: PendingAction; errors?: Errors} {
    let pendingAction: PendingAction | undefined;
    // Merge in rule order so later failures win on shared keys without copying earlier errors for each rule
    const errorsByKey = new Map<string, Errors[string]>();
    for (const [, rule] of getMembersApprovalWorkflowRuleEntries(members, rules)) {
        const rulePendingAction = rule.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : (rule.pendingAction ?? undefined);
        if (isEmptyObject(rule.errors)) {
            pendingAction ??= rulePendingAction;
            continue;
        }

        for (const [key, message] of Object.entries(rule.errors)) {
            errorsByKey.set(key, message);
        }

        // A failed rule decides how the workflow shows its error: a rule that failed to be added stays pending until it's dismissed
        pendingAction = rulePendingAction ?? pendingAction;
    }
    const errors = errorsByKey.size ? Object.fromEntries(errorsByKey) : undefined;
    return {pendingAction, errors};
}

/** Whether a workflow has an invalid approver, including its over-limit approver. */
function hasNonMemberApprover(workflow: ApprovalWorkflow): boolean {
    return workflow.approvers.some((approver) => !!getNonMemberApproverError(approver, workflow.isDefault));
}

/** Pin Everyone first, then surface broken workflows without changing the order within either group. */
function sortApprovalWorkflowsByErrors(workflows: ApprovalWorkflow[]): ApprovalWorkflow[] {
    return workflows.toSorted((first, second) => Number(!!second.isDefault) - Number(!!first.isDefault) || Number(hasNonMemberApprover(second)) - Number(hasNonMemberApprover(first)));
}

/**
 * The error for an approver who is no longer on the workspace, or undefined when they are. The default workflow can't be
 * deleted, so its copy only asks for a new approver.
 */
function getNonMemberApproverError(approver: Approver | undefined, isDefaultWorkflow: boolean | undefined): TranslationPaths | undefined {
    if (!approver?.isNotWorkspaceMember) {
        return undefined;
    }
    return isDefaultWorkflow ? 'workflowsPage.defaultWorkflowApproverNotWorkspaceMember' : 'workflowsPage.approverNotWorkspaceMember';
}

export {
    applyApprovalWorkflowRulesDiff,
    getApprovalsUpgradeRoute,
    buildApproverChainFromRules,
    getApproverChainKey,
    hasApprovalWorkflowChanged,
    buildApprovalWorkflowRules,
    buildApprovalWorkflowRulesForSave,
    calculateApprovers,
    hasApprovalWorkflowForks,
    convertApprovalWorkflowRulesToWorkflows,
    convertPolicyEmployeesToApprovalWorkflows,
    convertApprovalWorkflowToPolicyEmployees,
    extractSubmitterEmails,
    getApprovalForkDescription,
    getApproverTitles,
    getApproversFromImportedApprovers,
    getDefaultWorkflowRules,
    getDefaultFlaggedSubmittersOutsideWorkflow,
    buildMembersFromEmails,
    addMembersToDefaultWorkflowRules,
    buildApprovalWorkflowRulesDiffToUnflagMembers,
    mergeApprovalWorkflowRulesDiffs,
    getFirstApproverByMemberEmail,
    getEnforcedApprovalWorkflows,
    getEnforcedApprovalWorkflowsForMembers,
    getApprovalWorkflowLogins,
    getApprovalWorkflowRulesOfflineFeedback,
    getApprovalWorkflowSource,
    getNonMemberApproverError,
    getApproverPendingActionByMemberEmail,
    getRulesSubmitterToFirstApprover,
    getRulesSubmitterToWorkflowKey,
    getSuggestedWorkflowName,
    isWorkflowNameTooLong,
    getWorkflowKey,
    getWorkflowNameByApproverChain,
    groupApprovalWorkflowRulesBySubmitter,
    getWorkflowMemberEmails,
    getMembersApprovalWorkflowRuleEntries,
    hasApprovalWorkflowRules,
    hasApprovalWorkflowWithNonMemberApprover,
    hasMultiLevelApprovalWorkflow,
    getFirstApproverLabel,
    getUnsafeLegacyMemberWorkflowFirstApprovers,
    hasMemberApprovalWorkflowChanges,
    hasUnsafeLegacyMemberWorkflowChanges,
    hasRuleBasedDefaultWorkflow,
    includesEveryWorkspaceMember,
    getEligibleApprovalWorkflowEmployees,
    isApprovalWorkflowLockedByIntegration,
    getEligibleExistingBusinessBankAccounts,
    getOpenConnectedToPolicyBusinessBankAccounts,
    isOptionalOverLimitApprover,
    isEmptyApprovalStep,
    buildEmptyApprovalStep,
    canApprovalStepHaveCondition,
    hasApprovalStepConditions,
    isOverLimitAmountBelowPreviousApprover,
    INITIAL_APPROVAL_WORKFLOW,
    mergeWorkflowMembersWithAvailableMembers,
    reconcileApprovalWorkflowRulesForCreate,
    reconcileApprovalWorkflowRulesForEdit,
    reconcileApprovalWorkflowRulesForMembersChange,
    reconcileApprovalWorkflowRulesForRemove,
    sortApprovalWorkflowsByErrors,
    updateWorkflowDataOnApproverRemoval,
};
