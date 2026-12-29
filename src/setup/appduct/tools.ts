import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import {getPersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import importTransactionsFromCSV from '@libs/actions/ImportTransactions';
import {isEmpty as isQueuedOnyxUpdatesEmpty} from '@libs/actions/QueuedOnyxUpdates';
import {getOnboardingMessages} from '@libs/actions/Welcome/OnboardingFlow';
import {waitForWrites} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import parseCSVDate from '@libs/CSVDateUtils';
import getIsSmallScreenWidth from '@libs/getIsSmallScreenWidth';
import {formatPhoneNumber} from '@libs/LocalePhoneNumber';
import {translate} from '@libs/Localize';
import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';
import navigationRef from '@libs/Navigation/navigationRef';
import {getAllPersonalDetails, getPersonalDetail, getPersonalDetailByLogin} from '@libs/PersonalDetailsStore';
import {getNewAccountIDsAndLogins, getPersonalDetailsOnyxDataForOptimisticUsers} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {
    SELECTABLE_ROLES,
    canMemberAssignRole,
    canMemberWrite,
    getMemberAccountIDsForWorkspace,
    getPolicyRole,
    isArchivedOrPendingDeletePolicy,
    isPolicyAdmin,
    isSubmitPolicy,
} from '@libs/PolicyUtils';
import {generateAccountID} from '@libs/UserUtils';

import {addMembersToWorkspace} from '@userActions/Policy/Member';
import {createWorkspace, openPolicyInitialPage, openWorkspace, upgradeToCorporate} from '@userActions/Policy/Policy';
import {generateDefaultWorkspaceName, generatePolicyID} from '@userActions/Policy/PolicyDraft';
import {completeOnboarding} from '@userActions/Report';
import {beginSignIn, isAnonymousUser, signUpUser} from '@userActions/Session';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import NAVIGATORS from '@src/NAVIGATORS';
import type {InvitedEmailsToAccountIDs, Policy, PolicyEmployeeList} from '@src/types/onyx';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type PolicyEmployee from '@src/types/onyx/PolicyEmployee';

import {hasSeenTourSelector} from '@selectors/Onboarding';
import {hasActiveAdminPoliciesSelector, lastWorkspaceNumberSelector, ownerPoliciesSelector} from '@selectors/Policy';
import {format} from 'date-fns';
import {Str} from 'expensify-common';

import {getCurrentAccountID, getOnboardingCompletedFlag, getPolicy, getSessionLogin, isRequestPending, isSignedIn, markSignInAttemptLoading, state} from './appductState';

type ToolResult = {
    ok: boolean;
    already?: boolean;
    state?: Record<string, unknown>;
    reason?: string;
};

type AppductTool = {
    name: string;
    description: string;
    inputSchema: Record<string, unknown>;
    outputSchema: Record<string, unknown>;
    timeoutMs: number;
    handler: (input: Record<string, unknown>) => Promise<ToolResult>;
};

const OUTPUT_SCHEMA = {
    type: 'object',
    properties: {
        ok: {type: 'boolean'},
        already: {type: 'boolean'},
        state: {type: 'object'},
        reason: {type: 'string'},
    },
    required: ['ok'],
};

const SIGN_IN_BUDGET_MS = 45_000;
const ONBOARDING_BUDGET_MS = 60_000;
const MODAL_CLOSE_BUDGET_MS = 5_000;
const POLICY_BUDGET_MS = 60_000;
const QUEUE_SETTLE_BUDGET_MS = 2_000;
const MEMBER_SETTLE_BUDGET_MS = 30_000;
const MEMBER_LIST_ARRIVAL_BUDGET_MS = 15_000;
const CREATE_SETTLE_GRACE_MS = 3_000;
const READ_GRACE_MS = 3_000;
// Shared by each handler's serial waits, so they cannot sum past the 180s timeoutMs the tools declare.
const TOOL_DEADLINE_MS = 165_000;
const MAX_INVITEES = 20;
const UPGRADE_START_BUDGET_MS = 3_000;
const CARD_IMPORT_BUDGET_MS = 90_000;
const MAX_CARD_EXPENSES = 20;

const stringInputSchema = (...fields: string[]) => ({
    type: 'object',
    properties: Object.fromEntries(fields.map((field) => [field, {type: 'string'}])),
    required: fields,
});

const fail = (reason: string): ToolResult => ({ok: false, reason});

const queueStuckReason = (command: string, remainingMs: number) =>
    `${command} never left the queue (${remainingMs === 0 ? 'the tool deadline ran out' : 'offline? the server never saw it'})`;

// The input schema is not enforced at call time.
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const toStringList = (value: unknown) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

const translateInCurrentLocale: LocalizedTranslate = (path, ...parameters) => translate(IntlStore.getCurrentLocale(), path, ...parameters);

function createDeadline(budgetMs: number) {
    const deadline = Date.now() + budgetMs;
    const remaining = () => Math.max(0, deadline - Date.now());
    const until = (check: () => boolean, waitBudgetMs: number) => waitFor(check, Math.min(waitBudgetMs, remaining()));
    return {until, remaining};
}

function getErrorMessages(source: {errors?: OnyxCommon.Errors; errorFields?: OnyxCommon.ErrorFields} | undefined, ignoreErrorKeys?: ReadonlySet<string>): string {
    if (!source) {
        return '';
    }
    const errors = ignoreErrorKeys ? Object.fromEntries(Object.entries(source.errors ?? {}).filter(([key]) => !ignoreErrorKeys.has(key))) : (source.errors ?? {});
    const messages = Object.values(errors).filter((message): message is string => !!message);
    for (const fieldErrors of Object.values(source.errorFields ?? {})) {
        messages.push(...Object.values(fieldErrors ?? {}).filter((message): message is string => !!message));
    }
    return messages.join('; ');
}

function waitFor(check: () => boolean, timeoutMs: number): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    return new Promise((resolve) => {
        const poll = () => {
            if (check()) {
                resolve(true);
            } else if (Date.now() >= deadline) {
                resolve(false);
            } else {
                setTimeout(poll, 100);
            }
        };
        poll();
    });
}

const getState: AppductTool = {
    name: 'get_state',
    description:
        'Report the app state of the current identity without acting: booted, signedIn, anonymous, login, accountID, onboardingCompleted, isLoadingApp. ' +
        'onboardingCompleted is the raw stored flag; null means it has not loaded yet.',
    inputSchema: {type: 'object', properties: {}},
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 5_000,
    handler: async () => ({
        ok: true,
        state: {
            booted: !!state.session,
            signedIn: isSignedIn(),
            anonymous: isAnonymousUser(state.session),
            login: getPersonalDetail(getCurrentAccountID())?.login ?? getSessionLogin() ?? null,
            accountID: getCurrentAccountID() ?? null,
            onboardingCompleted: getOnboardingCompletedFlag(),
            isLoadingApp: state.isLoadingApp ?? null,
        },
    }),
};

const signIn: AppductTool = {
    name: 'sign_in',
    description:
        'Sign up and sign in a brand-new test account through the same actions the sign-in form performs (BeginSignIn, then SignUpUser). ' +
        'Only works for an email with no account yet: an existing account needs the emailed magic code, which this tool cannot read, so it returns ok:false. ' +
        'Guarantees a non-anonymous session whose login is the given email, checked before returning. Returns ok:false with a reason instead of throwing.',
    inputSchema: stringInputSchema('email'),
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 120_000,
    handler: async (input) => {
        const email = text(input.email);
        if (!email) {
            return fail('email is required and must be a string');
        }
        const deadline = Date.now() + SIGN_IN_BUDGET_MS;
        const until = (check: () => boolean) => waitFor(check, deadline - Date.now());
        const identity = () => ({signedIn: true, accountID: getCurrentAccountID() ?? null, login: getSessionLogin() ?? null});

        if (!(await until(() => !!state.session))) {
            return fail('session Onyx key never populated (app not booted yet?)');
        }

        if (isSignedIn()) {
            return (getSessionLogin() ?? '').toLowerCase() === email.toLowerCase()
                ? {ok: true, already: true, state: identity()}
                : fail(`already signed in as ${getSessionLogin() ?? 'an unknown login'}, not ${email}`);
        }

        await markSignInAttemptLoading();
        beginSignIn(email);
        if (!(await until(() => state.account?.isLoading === false))) {
            return fail(`BeginSignIn got no response within ${SIGN_IN_BUDGET_MS}ms`);
        }

        if (!isSignedIn()) {
            if (state.account?.accountExists) {
                return fail('account already exists and needs the emailed magic code to sign in');
            }
            if (state.account?.errors && Object.keys(state.account.errors).length > 0) {
                return fail(`beginSignIn failed: ${JSON.stringify(state.account.errors)}`);
            }
            signUpUser(email, IntlStore.getCurrentLocale(), undefined, undefined, state.session);
            if (!(await until(isSignedIn))) {
                return {
                    ...fail(`no session token within ${SIGN_IN_BUDGET_MS}ms`),
                    state: {isLoading: state.account?.isLoading ?? null, accountExists: state.account?.accountExists ?? null, errors: state.account?.errors ?? null},
                };
            }
        }
        return {ok: true, state: identity()};
    },
};

function isOnboardingModalClosed(): boolean {
    return !navigationRef.isReady() || !navigationRef.getRootState()?.routes.some((route) => route.name === NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);
}

const completeOnboardingTool: AppductTool = {
    name: 'complete_onboarding',
    description:
        'Complete first-run onboarding with the "looking around" engagement choice and the given name, through the same action the onboarding form performs. ' +
        'Waits for the stored onboarding-complete flag after the write queue drains, then closes the onboarding modal and lands on the home screen. ' +
        'Returns ok:false with a reason instead of throwing.',
    inputSchema: stringInputSchema('firstName', 'lastName'),
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 180_000,
    handler: async (input) => {
        const firstName = text(input.firstName);
        const lastName = text(input.lastName);
        if (!firstName || !lastName) {
            return fail('firstName and lastName are required strings');
        }

        if (!(await waitFor(() => isSignedIn() && state.isLoadingApp === false && getOnboardingCompletedFlag() !== null, ONBOARDING_BUDGET_MS))) {
            return fail(
                `onboarding preconditions never held within ${ONBOARDING_BUDGET_MS}ms: ` +
                    `signedIn=${isSignedIn()}, isLoadingApp=${String(state.isLoadingApp)}, onboardingLoaded=${getOnboardingCompletedFlag() !== null}`,
            );
        }

        let already = false;
        if (isRequestPending(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP)) {
            if (!(await waitFor(() => !isRequestPending(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP) && getOnboardingCompletedFlag() === true, ONBOARDING_BUDGET_MS))) {
                return fail('a CompleteGuidedSetup request stayed queued past the timeout, or its response reverted the flag');
            }
        } else if (getOnboardingCompletedFlag() === true) {
            already = true;
        } else {
            // Without the Concierge chat as its target, completeOnboarding silently does nothing.
            if (!(await waitFor(() => !!state.conciergeReportID && !!state.conciergeChat?.reportID, ONBOARDING_BUDGET_MS))) {
                return fail(`concierge report never loaded (conciergeReportID=${String(state.conciergeReportID)})`);
            }

            const {onboardingMessages} = getOnboardingMessages(IntlStore.getCurrentLocale());
            await completeOnboarding({
                engagementChoice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
                onboardingMessage: onboardingMessages[CONST.ONBOARDING_CHOICES.LOOKING_AROUND],
                firstName,
                lastName,
                adminsChatReportID: state.onboardingAdminsChatReportID,
                onboardingPolicyID: state.onboardingPolicyID,
                introSelected: state.introSelected,
                isSelfTourViewed: hasSeenTourSelector(state.onboarding),
                conciergeChat: state.conciergeChat,
                currentUserAccountID: getCurrentAccountID() ?? CONST.DEFAULT_NUMBER_ID,
                delegateAccountID: undefined,
            });

            // waitForWrites also resolves offline, so check the queue too.
            await waitForWrites(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP);
            if (!(await waitFor(() => !isRequestPending(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP), QUEUE_SETTLE_BUDGET_MS))) {
                return fail('CompleteGuidedSetup never left the queue (offline? the server never saw it)');
            }
            if (!(await waitFor(isQueuedOnyxUpdatesEmpty, QUEUE_SETTLE_BUDGET_MS))) {
                return fail('the CompleteGuidedSetup response data never applied (the queue may be paused syncing a data gap)');
            }
            if (getOnboardingCompletedFlag() !== true) {
                return fail('server rejected CompleteGuidedSetup: the onboarding flag reverted to false');
            }
        }

        // A fresh signed-in CI account: canUseDefaultRooms and isAnonymousUser are both false.
        navigateAfterOnboardingWithMicrotaskQueue(getIsSmallScreenWidth(), false, state.conciergeReportID, undefined, false, state.onboardingPolicyID, undefined, false);
        if (!(await waitFor(isOnboardingModalClosed, MODAL_CLOSE_BUDGET_MS))) {
            return fail(`the onboarding modal stayed open after navigateAfterOnboarding (${MODAL_CLOSE_BUDGET_MS}ms)`);
        }

        const result = {ok: true, state: {onboardingCompleted: true, onboardingModalClosed: true}};
        return already ? {...result, already: true} : result;
    },
};

type PolicyReadBack = {ok: true; policy: Policy} | {ok: false; reason: string};

async function readBackPolicy(policyID: string, budgetMs: number): Promise<PolicyReadBack> {
    const settled = await waitFor(() => {
        const policy = getPolicy(policyID);
        return !!policy && policy.pendingAction == null;
    }, budgetMs);

    const policy = getPolicy(policyID);
    if (!policy) {
        return {ok: false, reason: `policy ${policyID} never appeared in Onyx`};
    }
    if (!settled) {
        const unsettledErrors = getErrorMessages(policy);
        const within = budgetMs === 0 ? 'the tool deadline ran out' : `within ${budgetMs}ms`;
        return {
            ok: false,
            reason: `policy ${policyID} kept its add pendingAction ${within}; the create may still be landing, retry to confirm${unsettledErrors ? `: ${unsettledErrors}` : ''}`,
        };
    }
    const errors = getErrorMessages(policy);
    if (errors) {
        return {ok: false, reason: `workspace holds errors: ${errors}`};
    }
    return {ok: true, policy};
}

const createWorkspaceTool: AppductTool = {
    name: 'create_workspace',
    description:
        'Create a workspace owned and administered by the signed-in user. state reports the policyID to pass to invite_members, plus name, role and owner. ' +
        'ok:true means the workspace reached the server and this user administers it, and it becomes the active workspace unless a non-personal one already was. ' +
        'Pass a name to make a repeated call report already:true with the existing policyID instead of creating a duplicate; without a name every call creates ' +
        'another workspace. Returns ok:false with a reason instead of throwing.',
    inputSchema: {type: 'object', properties: {name: {type: 'string'}, currency: {type: 'string'}}},
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 180_000,
    handler: async (input) => {
        const {until, remaining} = createDeadline(TOOL_DEADLINE_MS);

        if (!(await until(() => isSignedIn() && state.isLoadingApp === false, POLICY_BUDGET_MS))) {
            return fail(`workspace preconditions never held: signedIn=${isSignedIn()}, isLoadingApp=${String(state.isLoadingApp)}`);
        }

        const accountID = getCurrentAccountID() ?? CONST.DEFAULT_NUMBER_ID;
        const personalDetail = getPersonalDetail(accountID);
        const login = personalDetail?.login ?? getSessionLogin() ?? '';

        if (isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE) && !(await until(() => !isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE), POLICY_BUDGET_MS))) {
            return fail('a previous CreateWorkspace was still queued (offline? the server never saw it)');
        }

        const requestedName = text(input.name);
        const requestedCurrency = text(input.currency);
        const policyName =
            requestedName ||
            generateDefaultWorkspaceName(
                login,
                personalDetail?.displayName,
                lastWorkspaceNumberSelector(state.policies, login, personalDetail?.displayName, translateInCurrentLocale),
                translateInCurrentLocale,
            );
        if (!policyName) {
            return fail(`could not name the workspace from login "${login}"; pass name`);
        }

        if (requestedName) {
            const lowerName = requestedName.toLowerCase();
            const findMatches = () =>
                Object.values(state.policies ?? {}).filter(
                    (policy) =>
                        policy?.id &&
                        policy.name?.toLowerCase() === lowerName &&
                        policy.pendingAction == null &&
                        !isArchivedOrPendingDeletePolicy(policy) &&
                        !getErrorMessages(policy) &&
                        isPolicyAdmin(policy, login) &&
                        (!requestedCurrency || policy.outputCurrency === requestedCurrency),
                );
            const resolveNameMatch = (): ToolResult | null => {
                const matches = findMatches();
                if (matches.length > 1) {
                    return fail(`${matches.length} workspaces are named "${requestedName}" (${matches.map((policy) => policy?.id).join(', ')}); use unique names or create without a name`);
                }
                if (matches.length === 1) {
                    const [existing] = matches;
                    return {
                        ok: true,
                        already: true,
                        state: {policyID: existing?.id, name: existing?.name ?? null, role: existing?.role ?? null, owner: existing?.owner ?? null},
                    };
                }
                return null;
            };

            const firstCheck = resolveNameMatch();
            if (firstCheck) {
                return firstCheck;
            }

            const isSameNamePending = () =>
                Object.values(state.policies ?? {}).some((policy) => policy?.name?.toLowerCase() === lowerName && policy?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            if (isSameNamePending()) {
                if (isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE)) {
                    if (!(await until(() => !isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE) || !isSameNamePending(), POLICY_BUDGET_MS))) {
                        return fail(`a workspace named "${requestedName}" was still being created (offline? the server never saw it)`);
                    }
                }
                // A create's response data lands after its queue key clears, so a row left pending can still be a
                // success mid-flush: give it this grace before treating the create as failed and freeing the name.
                if (isSameNamePending()) {
                    await until(() => !isSameNamePending(), CREATE_SETTLE_GRACE_MS);
                }
                const afterWaits = resolveNameMatch();
                if (afterWaits) {
                    return afterWaits;
                }
            }
        }

        if (isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE)) {
            return fail('a CreateWorkspace is already queued; retry after it settles');
        }

        const policyID = generatePolicyID();
        createWorkspace({
            policyOwner: undefined,
            makeMeAdmin: false,
            policyName,
            policyID,
            engagementChoice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            currency: requestedCurrency || personalDetail?.localCurrencyCode || '',
            file: undefined,
            // Seeded workspaces skip onboarding tasks and the welcome message, so a run that creates several is not
            // followed by a task in each #admins room.
            shouldAddOnboardingTasks: false,
            shouldAddGuideWelcomeMessage: false,
            introSelected: state.introSelected,
            activePolicy: state.activePolicyID ? getPolicy(state.activePolicyID) : undefined,
            conciergeChat: state.conciergeChat,
            currentUserAccountIDParam: accountID,
            currentUserEmailParam: login,
            isSelfTourViewed: hasSeenTourSelector(state.onboarding),
            hasActiveAdminPolicies: hasActiveAdminPoliciesSelector(state.policies, login),
            hasOwnedPaidPolicy: ownerPoliciesSelector(state.policies, accountID).length > 0,
            delegateAccountID: undefined,
        });

        if (!(await until(() => !isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE), POLICY_BUDGET_MS))) {
            return fail(queueStuckReason('CreateWorkspace', remaining()));
        }

        const readBack = await readBackPolicy(policyID, remaining());
        if (!readBack.ok) {
            return fail(readBack.reason);
        }
        if (readBack.policy.role !== CONST.POLICY.ROLE.ADMIN) {
            return fail(`workspace ${policyID} was created with role ${String(readBack.policy.role)}, not ${CONST.POLICY.ROLE.ADMIN}`);
        }

        return {ok: true, state: {policyID, name: readBack.policy.name, role: readBack.policy.role, owner: readBack.policy.owner ?? null}};
    },
};

type InviteOutcome = {
    email: string;
    accountID: number | null;
    status: 'invited' | 'already' | 'failed' | 'not added';
    role?: string;
    detail?: string;
    staleErrorKeys?: ReadonlySet<string>;
};

function getConfirmedAccountIDByLogin(login: string): number | null {
    const detail = getPersonalDetailByLogin(login);
    return detail && !detail.isOptimisticPersonalDetail ? detail.accountID : null;
}

function findEmployee(employeeList: PolicyEmployeeList | undefined, email: string): PolicyEmployee | undefined {
    const lowerEmail = email.toLowerCase();
    return employeeList?.[email] ?? Object.entries(employeeList ?? {}).find(([login]) => login.toLowerCase() === lowerEmail)?.[1];
}

async function settleInvitedOutcomes(policyID: string, outcomes: InviteOutcome[], role: string, budgetMs: number): Promise<void> {
    const pending = outcomes.filter((outcome) => outcome.status === 'invited');
    if (pending.length === 0) {
        return;
    }

    await waitFor(() => {
        const employeeList = getPolicy(policyID)?.employeeList;
        const writeQueued = isRequestPending(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE);
        return pending.every((outcome) => {
            const member = findEmployee(employeeList, outcome.email);
            if (!member) {
                // A missing entry while the write is queued is a retry rollback window, not a settled rejection
                return !writeQueued;
            }
            if (getErrorMessages(member, outcome.staleErrorKeys)) {
                return true;
            }
            if (member.pendingAction != null) {
                return false;
            }
            // A cleared add without a rejection is only settled once the response's personal details for the accepted
            // address arrive; without them the invite flow dropped the address before its error bookkeeping
            return getConfirmedAccountIDByLogin(outcome.email) !== null;
        });
    }, budgetMs);

    const employeeList = getPolicy(policyID)?.employeeList;
    for (const outcome of pending) {
        const member = findEmployee(employeeList, outcome.email);
        outcome.accountID = getConfirmedAccountIDByLogin(outcome.email);
        if (!member) {
            outcome.status = 'not added';
            outcome.detail = 'the member entry never appeared';
            continue;
        }
        const errors = getErrorMessages(member, outcome.staleErrorKeys);
        if (errors) {
            outcome.status = 'failed';
            outcome.detail = errors;
            continue;
        }
        if (member.pendingAction != null) {
            outcome.status = 'not added';
            outcome.detail = 'the invite stayed pending (offline? the server never saw it)';
            continue;
        }
        if (outcome.accountID === null) {
            outcome.status = 'not added';
            outcome.detail = 'the invite reached the server but the address was dropped (no account was created and no error was returned)';
            continue;
        }
        outcome.role = member.role ?? role;
    }
}

// A member-list read proves only that an address is missing: merging a member's role over a row that already carries
// it changes nothing. So a row this read deletes was never a member, whatever local state says.
async function refuteOutcomesAgainstFreshMemberList(policyID: string, outcomes: InviteOutcome[], budgetMs: number): Promise<void> {
    const watched = outcomes.flatMap((outcome) =>
        (outcome.status === 'invited' || outcome.status === 'already') && outcome.accountID !== null ? [{outcome, accountID: outcome.accountID}] : [],
    );
    if (watched.length === 0) {
        return;
    }

    // Only ever called after this tool's own write settled, so a queued AddMembersToWorkspace here is another call's,
    // whose optimistic rows this read would delete.
    if (isRequestPending(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE)) {
        return;
    }

    openWorkspace(
        policyID,
        watched.map((entry) => entry.accountID),
    );
    const isRowGone = (email: string) => findEmployee(getPolicy(policyID)?.employeeList, email) === undefined;
    await waitFor(() => watched.some((entry) => isRowGone(entry.outcome.email)), budgetMs);

    for (const {outcome} of watched) {
        if (isRowGone(outcome.email)) {
            outcome.status = 'not added';
            outcome.detail = 'the fresh member list from the server did not include this address';
        }
    }
}

const inviteMembers: AppductTool = {
    name: 'invite_members',
    description:
        'Invite email addresses to a workspace the signed-in user administers. Each member reports status invited, already, failed or not added, with a detail ' +
        'explaining any status other than invited, and its server-resolved accountID once known. ok:true means the server confirmed every address as a member; ' +
        'already:true when they all were already. Inviting an address with no Expensify account creates one, which sign_in can no longer sign in afterwards, ' +
        'and the invite emails the address and mentions it in the workspace, so invite addresses the run owns. A Submit workspace makes every member an editor. ' +
        'Returns ok:false with a reason instead of throwing.',
    inputSchema: {
        type: 'object',
        properties: {policyID: {type: 'string'}, emails: {type: 'array', items: {type: 'string'}}, role: {type: 'string'}},
        required: ['policyID', 'emails'],
    },
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 180_000,
    handler: async (input) => {
        const policyID = text(input.policyID);
        if (!policyID) {
            return fail('policyID is required and must be a string');
        }
        const emails = toStringList(input.emails);
        if (emails.length === 0) {
            return fail('emails is required and must be a non-empty array of email strings');
        }
        if (emails.length > MAX_INVITEES) {
            return fail(`emails holds ${emails.length} addresses; the limit is ${MAX_INVITEES}`);
        }

        const {until, remaining} = createDeadline(TOOL_DEADLINE_MS);

        if (!(await until(() => isSignedIn() && state.isLoadingApp === false, POLICY_BUDGET_MS))) {
            return fail(`invite preconditions never held: signedIn=${isSignedIn()}, isLoadingApp=${String(state.isLoadingApp)}`);
        }

        const accountID = getCurrentAccountID() ?? CONST.DEFAULT_NUMBER_ID;
        const currentUserDetail = getPersonalDetail(accountID);
        const login = currentUserDetail?.login ?? getSessionLogin() ?? '';

        if (!getPolicy(policyID)?.id) {
            openPolicyInitialPage(policyID);
        }
        if (
            !(await until(() => {
                const loaded = getPolicy(policyID);
                return !!loaded?.id && loaded.pendingAction == null;
            }, POLICY_BUDGET_MS))
        ) {
            const loaded = getPolicy(policyID);
            return fail(loaded ? `workspace ${policyID} is still being created (pendingAction=${String(loaded.pendingAction)})` : `policy ${policyID} never arrived in Onyx`);
        }
        const loadedWithoutMembers = getPolicy(policyID);
        if (!loadedWithoutMembers) {
            return fail(`policy ${policyID} not found in Onyx`);
        }
        if (!loadedWithoutMembers.employeeList && !isRequestPending(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE)) {
            openWorkspace(policyID, []);
            await until(() => !!getPolicy(policyID)?.employeeList, MEMBER_LIST_ARRIVAL_BUDGET_MS);
        }
        const policy = getPolicy(policyID) ?? loadedWithoutMembers;
        if (!canMemberWrite(policy, login, CONST.POLICY.POLICY_FEATURE.MEMBERS)) {
            return fail(`the signed-in user cannot manage members of ${policyID} (role=${String(getPolicyRole(policy, login))})`);
        }

        const requestedRole = text(input.role) || CONST.POLICY.ROLE.USER;
        // A Submit workspace gives everyone the editor role regardless of the request, the way the invite flow itself does.
        const role = isSubmitPolicy(policy) ? CONST.POLICY.ROLE.EDITOR : requestedRole;
        if (!isSubmitPolicy(policy)) {
            if (!(SELECTABLE_ROLES as readonly string[]).includes(requestedRole)) {
                return fail(`"${requestedRole}" is not a role the invite flow assigns (${SELECTABLE_ROLES.join(', ')}); pass one of those or omit role for "${CONST.POLICY.ROLE.USER}"`);
            }
            if (!canMemberAssignRole(policy, login, requestedRole)) {
                return fail(`the signed-in user cannot assign the "${requestedRole}" role on ${policyID}`);
            }
        }

        const rejected: string[] = [];
        const invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs = {};
        const outcomes: InviteOutcome[] = [];
        let invitedAlreadyPending = 0;
        const seen = new Set<string>();
        for (const rawEmail of emails) {
            const email = rawEmail.toLowerCase();
            if (seen.has(email)) {
                continue;
            }
            seen.add(email);
            if (!Str.isValidEmail(email)) {
                rejected.push(`${rawEmail} is not a valid email address`);
                continue;
            }
            if (email === login.toLowerCase()) {
                rejected.push(`${email} is the signed-in user, who is already a member`);
                continue;
            }
            if (CONST.EXPENSIFY_EMAILS_OBJECT[email]) {
                rejected.push(`${email} is an Expensify system address, which the invite flow excludes`);
                continue;
            }

            const knownAccountID = getPersonalDetailByLogin(email)?.accountID;
            const confirmedAccountID = getConfirmedAccountIDByLogin(email);
            const existing = findEmployee(policy.employeeList, email);
            if (existing && existing.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
                invitedAlreadyPending += 1;
                outcomes.push({email, accountID: confirmedAccountID, status: 'invited', staleErrorKeys: new Set(Object.keys(existing.errors ?? {}))});
                continue;
            }
            const existingErrors = getErrorMessages(existing);
            if (existing && existing.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !existingErrors) {
                outcomes.push({email, accountID: confirmedAccountID, status: 'already', role: existing.role ?? role});
                continue;
            }
            outcomes.push({email, accountID: confirmedAccountID, status: 'invited', staleErrorKeys: existing ? new Set(Object.keys(existing.errors ?? {})) : undefined});
            invitedEmailsToAccountIDs[addSMSDomainIfPhoneNumber(email)] = knownAccountID ?? generateAccountID(email);
        }

        if (rejected.length > 0) {
            return fail(rejected.join('; '));
        }

        if (Object.keys(invitedEmailsToAccountIDs).length > 0) {
            const {newAccountIDs, newLogins} = getNewAccountIDsAndLogins(invitedEmailsToAccountIDs, getAllPersonalDetails());
            const invitation = translateInCurrentLocale('workspace.common.invitedYouToWorkspace', currentUserDetail?.displayName ?? '', policy.name);
            addMembersToWorkspace(
                invitedEmailsToAccountIDs,
                getPersonalDetailsOnyxDataForOptimisticUsers(newLogins, newAccountIDs, formatPhoneNumber),
                `${invitation}\n\n${translateInCurrentLocale('workspace.common.welcomeNote')}`,
                policy,
                Object.values(getMemberAccountIDsForWorkspace(policy.employeeList, getPersonalDetailsByLogin(getAllPersonalDetails()), false, false)),
                role,
                {accountID, displayName: currentUserDetail?.displayName, email: login, avatar: currentUserDetail?.avatar},
                {},
            );

            if (!(await until(() => !isRequestPending(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE), POLICY_BUDGET_MS))) {
                return fail(queueStuckReason('AddMembersToWorkspace', remaining()));
            }
        }

        await settleInvitedOutcomes(policyID, outcomes, role, Math.min(MEMBER_SETTLE_BUDGET_MS, remaining()));
        await refuteOutcomesAgainstFreshMemberList(policyID, outcomes, Math.min(READ_GRACE_MS, remaining()));

        const failures = outcomes.filter((outcome) => outcome.status !== 'invited' && outcome.status !== 'already');
        const members = outcomes.map((outcome) => ({
            email: outcome.email,
            accountID: outcome.accountID,
            status: outcome.status,
            ...(outcome.role !== undefined && {role: outcome.role}),
            ...(outcome.detail !== undefined && {detail: outcome.detail}),
        }));
        const result: ToolResult = {
            ok: failures.length === 0,
            state: {policyID, role, members},
        };
        if (failures.length > 0) {
            return {
                ...result,
                ok: false,
                reason: `members not invited: ${failures.map((outcome) => `${outcome.email} (${outcome.status}${outcome.detail ? `: ${outcome.detail}` : ''})`).join(', ')}`,
            };
        }
        const sentNewInvites = Object.keys(invitedEmailsToAccountIDs).length > 0;
        return !sentNewInvites && invitedAlreadyPending === 0 ? {...result, already: true} : result;
    },
};

const upgradeWorkspace: AppductTool = {
    name: 'upgrade_workspace',
    description:
        'Upgrade a workspace the signed-in user administers from the Collect plan to the Control plan, through the same action the upgrade page performs. ' +
        'ok:true means the server accepted the upgrade and the workspace is on Control; already:true when it was before the call. ' +
        'Returns ok:false with a reason instead of throwing.',
    inputSchema: stringInputSchema('policyID'),
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 180_000,
    handler: async (input) => {
        const policyID = text(input.policyID);
        if (!policyID) {
            return fail('policyID is required and must be a string');
        }
        const {until, remaining} = createDeadline(TOOL_DEADLINE_MS);

        if (!(await until(() => isSignedIn() && state.isLoadingApp === false, POLICY_BUDGET_MS))) {
            return fail(`upgrade preconditions never held: signedIn=${isSignedIn()}, isLoadingApp=${String(state.isLoadingApp)}`);
        }
        if (!getPolicy(policyID)?.id) {
            openPolicyInitialPage(policyID);
        }
        const isSettled = () => {
            const loaded = getPolicy(policyID);
            return !!loaded?.id && loaded.pendingAction == null && !loaded.isPendingUpgrade;
        };
        if (!(await until(isSettled, POLICY_BUDGET_MS))) {
            return fail(`workspace ${policyID} never loaded, or is still being created or upgraded`);
        }

        const policy = getPolicy(policyID);
        const result = {ok: true, state: {policyID, type: CONST.POLICY.TYPE.CORPORATE}};
        if (policy?.type === CONST.POLICY.TYPE.CORPORATE) {
            return {...result, already: true};
        }
        if (policy?.type !== CONST.POLICY.TYPE.TEAM) {
            return fail(`only a Collect workspace can be upgraded; ${policyID} has type ${String(policy?.type)}`);
        }
        const login = getPersonalDetail(getCurrentAccountID())?.login ?? getSessionLogin() ?? '';
        if (!isPolicyAdmin(policy, login)) {
            return fail(`the signed-in user is not an admin of ${policyID}`);
        }

        upgradeToCorporate(policy);
        // The optimistic type is already Control, so only the pending flag clearing shows the server answered.
        if (!(await until(() => getPolicy(policyID)?.type === CONST.POLICY.TYPE.CORPORATE, UPGRADE_START_BUDGET_MS))) {
            return fail('the upgrade never started');
        }
        if (!(await until(() => !getPolicy(policyID)?.isPendingUpgrade, POLICY_BUDGET_MS))) {
            return fail(queueStuckReason('UpgradeToCorporate', remaining()));
        }
        const type = getPolicy(policyID)?.type;
        return type === CONST.POLICY.TYPE.CORPORATE ? result : fail(`the server rejected the upgrade; ${policyID} is back on type ${String(type)}`);
    },
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

function parseCardExpenses(value: unknown): {rows: string[][]} | {error: string} {
    const today = format(new Date(), CONST.DATE.FNS_FORMAT_STRING);
    if (value === undefined) {
        return {rows: [[today, 'Test merchant', '10.00']]};
    }
    if (!Array.isArray(value) || value.length === 0 || value.length > MAX_CARD_EXPENSES) {
        return {error: `expenses must be an array of 1 to ${MAX_CARD_EXPENSES} items`};
    }
    const rows: string[][] = [];
    for (const expense of value as unknown[]) {
        const {merchant, amount, date} = isRecord(expense) ? expense : {};
        const merchantName = text(merchant);
        const parsedAmount = Number(amount);
        const parsedDate = date === undefined ? today : parseCSVDate(text(date));
        if (!merchantName || !Number.isFinite(parsedAmount) || parsedAmount === 0 || !parsedDate) {
            return {error: `each expense needs a merchant, a non-zero amount such as 25.00, and optionally a yyyy-MM-dd date; got ${JSON.stringify(expense)}`};
        }
        rows.push([parsedDate, merchantName, parsedAmount.toFixed(2)]);
    }
    return {rows};
}

const addPersonalCard: AppductTool = {
    name: 'add_personal_card',
    description:
        'Add a personal card with posted expenses to the signed-in user, through the same spreadsheet import the Wallet page performs. ' +
        'A positive amount is a charge and a negative one a credit; without expenses the card gets one 10.00 charge dated today. ' +
        'ok:true means the server accepted the import and the card is in the Wallet; its unreported expenses can take a little longer to finish syncing. ' +
        'already:true when a card with this name was imported before, in which case no expenses are added. ' +
        'The card has no bank connection, so it cannot stand in for a bank-linked, broken, company or Expensify card, or for pending expenses. ' +
        'Returns ok:false with a reason instead of throwing.',
    inputSchema: {
        type: 'object',
        properties: {
            name: {type: 'string'},
            currency: {type: 'string'},
            expenses: {
                type: 'array',
                items: {type: 'object', properties: {merchant: {type: 'string'}, amount: {type: 'number'}, date: {type: 'string'}}, required: ['merchant', 'amount']},
            },
        },
        required: ['name'],
    },
    outputSchema: OUTPUT_SCHEMA,
    timeoutMs: 180_000,
    handler: async (input) => {
        const name = text(input.name);
        if (!name) {
            return fail('name is required and must be a string');
        }
        const expenses = parseCardExpenses(input.expenses);
        if ('error' in expenses) {
            return fail(expenses.error);
        }
        const {until} = createDeadline(TOOL_DEADLINE_MS);

        if (!(await until(() => isSignedIn() && state.isLoadingApp === false, POLICY_BUDGET_MS))) {
            return fail(`card preconditions never held: signedIn=${isSignedIn()}, isLoadingApp=${String(state.isLoadingApp)}`);
        }
        const accountID = getCurrentAccountID();
        if (!accountID) {
            return fail('the signed-in user has no accountID yet');
        }
        if (isRequestPending(WRITE_COMMANDS.IMPORT_CSV_TRANSACTIONS)) {
            return fail('a card import is already queued; retry after it settles');
        }

        const findCard = () =>
            Object.values(state.cardList ?? {}).find((card) => card?.bank === CONST.PERSONAL_CARDS.BANK_NAME.CSV && (card.nameValuePairs?.cardTitle ?? card.cardName) === name);
        const existing = findCard();
        if (existing) {
            return {ok: true, already: true, state: {cardID: existing.cardID, name}};
        }

        let titleKey: string | undefined;
        importTransactionsFromCSV(
            {
                data: [0, 1, 2].map((column) => expenses.rows.map((row) => row.at(column) ?? '')),
                columns: [CONST.CSV_IMPORT_COLUMNS.DATE, CONST.CSV_IMPORT_COLUMNS.MERCHANT, CONST.CSV_IMPORT_COLUMNS.AMOUNT],
                containsHeader: false,
                isImportingMultiLevelTags: false,
                isImportingIndependentMultiLevelTags: false,
                isGLAdjacent: false,
                // Card feeds store charges as negative amounts.
                importTransactionSettings: {cardDisplayName: name, currency: text(input.currency) || CONST.CURRENCY.USD, isReimbursable: true, flipAmountSign: true},
            },
            accountID,
        ).then((outcome) => (titleKey = outcome.titleKey));
        if (!(await until(() => titleKey !== undefined, CARD_IMPORT_BUDGET_MS))) {
            return fail(`ImportCSVTransactions got no response within ${CARD_IMPORT_BUDGET_MS}ms (offline?)`);
        }
        if (titleKey !== 'spreadsheet.importSuccessfulTitle') {
            return fail('the server rejected the card import');
        }
        const card = findCard();
        return card ? {ok: true, state: {cardID: card.cardID, name, expenses: expenses.rows.length}} : fail(`the import succeeded but no card named "${name}" is in the Wallet`);
    },
};

const tools: AppductTool[] = [getState, signIn, completeOnboardingTool, createWorkspaceTool, inviteMembers, upgradeWorkspace, addPersonalCard];

export default tools;
