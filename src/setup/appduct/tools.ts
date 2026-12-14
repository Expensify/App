import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import {getPersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {isEmpty as isQueuedOnyxUpdatesEmpty} from '@libs/actions/QueuedOnyxUpdates';
import {getOnboardingMessages} from '@libs/actions/Welcome/OnboardingFlow';
import {waitForWrites} from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import getIsSmallScreenWidth from '@libs/getIsSmallScreenWidth';
import {formatPhoneNumberWithCountryCode} from '@libs/LocalePhoneNumber';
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
import {createWorkspace, openWorkspace} from '@userActions/Policy/Policy';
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

// A response's Onyx data lands shortly after the queue drains, or later only while another write is queued behind it.
const MEMBER_SETTLE_BUDGET_MS = 30_000;
// One budget per handler, so its serial waits can never sum past the tools' 180s timeout and have the SDK kill a
// call that would have answered with a reason. Leaves slack for the sync work between waits.
const TOOL_DEADLINE_MS = 165_000;
const MAX_INVITEES = 20;

const stringInputSchema = (...fields: string[]) => ({
    type: 'object',
    properties: Object.fromEntries(fields.map((field) => [field, {type: 'string'}])),
    required: fields,
});

const fail = (reason: string): ToolResult => ({ok: false, reason});

// The input schema is not enforced at call time.
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

const toStringList = (value: unknown) => (Array.isArray(value) ? value.map(text).filter(Boolean) : []);

// IntlStore holds the locale the render path already loaded, so tool output matches what the UI shows.
const translateInCurrentLocale: LocalizedTranslate = (path, ...parameters) => translate(IntlStore.getCurrentLocale(), path, ...parameters);

const formatPhoneNumber = (phoneNumber: string) => formatPhoneNumberWithCountryCode(phoneNumber, state.countryCode ?? CONST.DEFAULT_COUNTRY_CODE);

/**
 * One deadline for a whole handler call: every wait draws from the remaining budget, so serial waits cannot sum past
 * it and have the SDK kill a call at timeoutMs that would still have answered with a reason.
 */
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
            // The flag's optimistic true is reverted by the response's failure data, and for a write that data lands
            // only when the queued Onyx updates flush — which a data-gap pause defers. Read the flag only once that
            // flush ran, or a server-rejected onboarding reads back as its own optimistic value.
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

/**
 * A policy whose add pendingAction is still set never reached the server: CreateWorkspace clears it on success and its
 * failure data leaves it in place, so a stuck one is a failed create rather than a slow one.
 */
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
        return {ok: false, reason: `policy ${policyID} kept its add pendingAction, so CreateWorkspace did not succeed`};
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
        'Create a workspace owned and administered by the signed-in user through the same action the new-workspace flow performs (CreateWorkspace). ' +
        'Returns the policyID to pass to invite_members. Waits for the write to reach the server and reads the policy back, so ok:true means the ' +
        'workspace exists and this user administers it. With a name, a repeated call reports already:true and the existing policyID instead of ' +
        'creating a second workspace; the name match is case-insensitive and needs the currency to match, and fails if several workspaces share the name. ' +
        'Without a name, every call creates another. The new workspace becomes the active one when the user had no active non-personal workspace. ' +
        'Returns ok:false with a reason instead of throwing.',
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

        // A CreateWorkspace from an earlier call may still be in flight. Its optimistic policy carries the add
        // pendingAction, so neither the name match below nor the default-name counter can be trusted until it settles.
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
            // A CreateWorkspace whose queue entry just cleared can still be settling: the response's Onyx data lands
            // after the queue key, so the optimistic policy keeps its add pendingAction into that gap. Without this
            // wait, the match below skips it and this call creates a second workspace under the same name.
            const lowerName = requestedName.toLowerCase();
            const isSameNameBeingCreated = () =>
                Object.values(state.policies ?? {}).some((policy) => policy?.name?.toLowerCase() === lowerName && policy?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            if (isSameNameBeingCreated() && !(await until(() => !isSameNameBeingCreated(), POLICY_BUDGET_MS))) {
                return fail(`a workspace named "${requestedName}" was still being created (offline? the server never saw it)`);
            }

            // An earlier run's deleted workspace is archived rather than gone from Onyx, and it keeps the admin role, so
            // without this it would be handed back as an already-existing workspace the next invite cannot use.
            // A policy_ record can be merged field-by-field before its id lands, so an id is required to be matchable.
            const matches = Object.values(state.policies ?? {}).filter(
                (policy) =>
                    policy?.id &&
                    policy.name?.toLowerCase() === lowerName &&
                    policy.pendingAction == null &&
                    !isArchivedOrPendingDeletePolicy(policy) &&
                    !getErrorMessages(policy) &&
                    isPolicyAdmin(policy, login) &&
                    // The currency is part of what was asked for: handing back a USD workspace when the caller asked
                    // for PLN would seed a run with the wrong plan currency.
                    (!requestedCurrency || policy.outputCurrency === requestedCurrency),
            );
            if (matches.length === 1) {
                const [existing] = matches;
                return {
                    ok: true,
                    already: true,
                    state: {policyID: existing?.id, name: existing?.name ?? null, role: existing?.role ?? null, owner: existing?.owner ?? null},
                };
            }
            if (matches.length > 1) {
                // Two same-name workspaces mean the caller cannot identify the one it wants; creating a third would
                // add state it cannot find later either.
                return fail(`${matches.length} workspaces are named "${requestedName}" (${matches.map((policy) => policy?.id).join(', ')}); use unique names or create without a name`);
            }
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
            // A seeded test workspace gets no Concierge onboarding tasks and no welcome message, so a run that creates
            // several workspaces is not followed by a task in each #admins room.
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

        await waitForWrites(WRITE_COMMANDS.CREATE_WORKSPACE);
        if (!(await until(() => !isRequestPending(WRITE_COMMANDS.CREATE_WORKSPACE), QUEUE_SETTLE_BUDGET_MS))) {
            return fail('CreateWorkspace never left the queue (offline? the server never saw it)');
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
    /** The invitee's real accountID once a server-backed personal details entry holds it; null while only the synthetic ID used for the wire call is known */
    accountID: number | null;
    status: 'invited' | 'already' | 'failed' | 'not added';
    role?: string;
    detail?: string;

    /** Error keys the member entry held before this invite, ignored when reading the entry back */
    staleErrorKeys?: ReadonlySet<string>;
};

/**
 * The invitee's accountID once a server-backed personal details entry holds it, or null while the entry is still the
 * optimistic one the invite wrote: a rejected invite's cleanup rides the same deferred flush as the failure data, so
 * the optimistic entry can outlive the response, and its ID is a hash of the email, not one the server ever saw.
 */
function getConfirmedAccountIDByLogin(login: string): number | null {
    const detail = getPersonalDetailByLogin(login);
    return detail && !detail.isOptimisticPersonalDetail ? detail.accountID : null;
}

function findEmployee(employeeList: PolicyEmployeeList | undefined, email: string): PolicyEmployee | undefined {
    // The exact key is tried as given, then the list is matched case-insensitively, so a caller passing a mixed-case
    // email still finds the entry however Onyx happens to key it
    const lowerEmail = email.toLowerCase();
    return employeeList?.[email] ?? Object.entries(employeeList ?? {}).find(([login]) => login.toLowerCase() === lowerEmail)?.[1];
}

/**
 * Turns each 'invited' outcome into what the member reads back as. The queue key clears when the request is removed,
 * but the response's failure data is applied to Onyx only when the queued updates flush, which can be later, so
 * checking for errors without first waiting for the optimistic add to clear would report a rejected invite as invited.
 * A retry rolls the request back into the queue and removes the optimistic entry with it, so a missing member is only
 * settled when no AddMembersToWorkspace is pending that would re-add it. What stays unsettled by the budget end
 * reports 'not added': the server's answer for that address is not yet observable.
 * An accepted member's answer is the cleared add plus the personal details the response sends for every accepted
 * invitee; a rejected one is the errors merged onto the entry. Neither arriving means the invite flow dropped the
 * address before its error bookkeeping (see filterOutBlockedInviteeEmails server-side: blocked users and domains and
 * disposable addresses are skipped with no account created and no error), so that too reports 'not added'.
 */
async function settleInvitedOutcomes(policyID: string, outcomes: InviteOutcome[], role: string, budgetMs: number): Promise<void> {
    const pending = outcomes.filter((outcome) => outcome.status === 'invited');
    if (pending.length === 0) {
        return;
    }

    await waitFor(() => {
        // One policy read and one queue read per poll: values can change between polls, but not within one check
        const employeeList = getPolicy(policyID)?.employeeList;
        const writeQueued = isRequestPending(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE);
        // The case-insensitive fallback map is built at most once per poll, and only when some pending invitee
        // misses the exact key: a retry-rollback window misses all of them, and rescanning a large employeeList
        // per invitee per poll competes with Onyx applying that same list on the JS thread.
        let lower: Map<string, PolicyEmployee> | undefined;
        const find = (email: string) => {
            const exact = employeeList?.[email];
            if (exact) {
                return exact;
            }
            lower ??= new Map(Object.entries(employeeList ?? {}).map(([login, employee]) => [login.toLowerCase(), employee]));
            return lower.get(email.toLowerCase());
        };
        return pending.every((outcome) => {
            const member = find(outcome.email);
            if (!member) {
                // An absent entry with the write still queued is a rollback between retries, not a settled rejection
                return !writeQueued;
            }
            // The server's rejection for this address: its errors arrive with the same update that clears the add
            if (getErrorMessages(member, outcome.staleErrorKeys)) {
                return true;
            }
            if (member.pendingAction != null) {
                return false;
            }
            // The add cleared without a rejection: the response sends server-backed personal details for every address
            // it accepted, so their absence is the invite flow having dropped the address before its error bookkeeping
            return getConfirmedAccountIDByLogin(outcome.email) !== null;
        });
    }, budgetMs);

    // The loop below runs synchronously after the wait, so one read sees every member as the wait left them
    const employeeList = getPolicy(policyID)?.employeeList;
    for (const outcome of pending) {
        const member = findEmployee(employeeList, outcome.email);
        // The server resolves the invitee's real accountID into personal details, so it is only read here, not the
        // synthetic one sent for unknown logins, and not while personal details are still the optimistic ones.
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
            // The invite's own success data cleared the optimistic add for every address it sent, including ones the
            // server skipped without a rejection or an account (filterOutBlockedInviteeEmails: blocked users and
            // domains, disposable addresses). No server-backed details means nothing was ever added.
            outcome.status = 'not added';
            outcome.detail = 'the invite reached the server but the address was dropped (no account was created and no error was returned)';
            continue;
        }
        outcome.role = member.role ?? role;
    }
}

const inviteMembers: AppductTool = {
    name: 'invite_members',
    description:
        'Invite email addresses to a workspace the signed-in user administers, through the same action the invite flow performs (AddMembersToWorkspace). ' +
        'An address with no Expensify account gets one, and sign_in can no longer sign that account in afterwards because it only creates brand-new ones. ' +
        'The invite sends the invited user an email and an in-app mention, so invite addresses the run owns. Waits for the write to reach the server and ' +
        'reads each member back from the policy (a Submit workspace forces editor for everyone). An invite from an earlier call that is still in flight is ' +
        'waited for, never resent. Each member reports status: invited (a member now, confirmed by the server-backed personal details the response sends for ' +
        'accepted addresses), already (was a member before this call; its existing role is shown, the requested role is not applied to existing members), ' +
        'failed (the server rejected it; detail holds the error), or not added (unconfirmed when the budget ran out, or the server dropped the address ' +
        'without creating an account or returning an error: blocked or disposable addresses are skipped that way). accountID is the server-resolved ' +
        'accountID, null until the server answers for that login (an invite writes an optimistic personal ' +
        'details entry whose ID is a hash of the email, and that ID is only ever sent on the wire, never reported). ok:true only when every ' +
        'address ended up a member; already:true only when every address was a settled member and nothing was sent or waited for. Returns ok:false with a reason instead of throwing.',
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

        // The serial waits below share one budget, so they cannot sum past the tool's timeout
        const {until, remaining} = createDeadline(TOOL_DEADLINE_MS);

        if (!(await until(() => isSignedIn() && state.isLoadingApp === false, POLICY_BUDGET_MS))) {
            return fail(`invite preconditions never held: signedIn=${isSignedIn()}, isLoadingApp=${String(state.isLoadingApp)}`);
        }

        const accountID = getCurrentAccountID() ?? CONST.DEFAULT_NUMBER_ID;
        const currentUserDetail = getPersonalDetail(accountID);
        const login = currentUserDetail?.login ?? getSessionLogin() ?? '';

        // A valid policyID can be absent from this client's Onyx: the policies still stream in after boot, and a
        // workspace the caller was just added to arrives only when it is opened. Ask for it, the way the workspace
        // screens do, then wait for it rather than failing on the first poll.
        if (!getPolicy(policyID)) {
            openWorkspace(policyID, []);
        }
        // Presence is part of the predicate: without it `?.pendingAction == null` is true for an absent policy, so the
        // wait would resolve at once on the very case it is meant to cover.
        if (!(await until(() => !!getPolicy(policyID) && getPolicy(policyID)?.pendingAction == null, POLICY_BUDGET_MS))) {
            const policy = getPolicy(policyID);
            return fail(policy ? `workspace ${policyID} is still being created (pendingAction=${String(policy.pendingAction)})` : `policy ${policyID} never arrived in Onyx`);
        }
        const policy = getPolicy(policyID);
        if (!policy) {
            return fail(`policy ${policyID} not found in Onyx`);
        }
        // The invite screen gates on MEMBERS write access, which admins hold on any workspace and editors on Submit
        // ones (Submit has no admin role, so its editors manage it); People Admins hold it too. isPolicyAdmin would
        // turn away the Submit owner this tool is meant to help, and would not reject archived workspaces.
        if (!canMemberWrite(policy, login, CONST.POLICY.POLICY_FEATURE.MEMBERS)) {
            return fail(`the signed-in user cannot manage members of ${policyID} (role=${String(getPolicyRole(policy, login))})`);
        }

        const requestedRole = text(input.role) || CONST.POLICY.ROLE.USER;
        // A Submit workspace forces everyone to Editor regardless of the request, the way the action itself does, so
        // the request is only checked where it is actually honoured.
        const role = isSubmitPolicy(policy) ? CONST.POLICY.ROLE.EDITOR : requestedRole;
        if (!isSubmitPolicy(policy)) {
            // SELECTABLE_ROLES is the invite screen's own whitelist, and it leaves Editor out: an Editor invite on a
            // Collect or Control workspace is a payload the UI cannot build, so Auth would be the one to reject it.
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
        // How many addresses hold an optimistic add: an invite from an earlier call the server has not answered.
        // Re-sending would race it, and reporting it as `already` would claim a member the server never saw.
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

            // A server-backed accountID is what the outcome reports. The wire call may carry the optimistic (hashed)
            // ID for an unknown login, which the server replaces by resolving the login itself; reporting a hashed ID
            // as the invitee's accountID would hand a caller a number that is wrong.
            const knownAccountID = getPersonalDetailByLogin(email)?.accountID;
            const confirmedAccountID = getConfirmedAccountIDByLogin(email);
            const existing = findEmployee(policy.employeeList, email);
            if (existing && existing.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
                invitedAlreadyPending += 1;
                // Waited for below, never resent, and reported as what it becomes rather than as an already-member
                outcomes.push({email, accountID: confirmedAccountID, status: 'invited'});
                continue;
            }
            const existingErrors = getErrorMessages(existing);
            if (existing && existing.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !existingErrors) {
                outcomes.push({email, accountID: confirmedAccountID, status: 'already', role: existing.role ?? role});
                continue;
            }
            // A member whose add failed holds an entry with errors and no pendingAction; re-inviting is the way to
            // clear it, so the entry is neither an already-member nor an in-flight invite. The retry's own success
            // data clears only the pendingAction, so the old error keys survive a successful retry: record them now
            // and ignore them when reading the entry back, so only a fresh rejection counts as failed.
            outcomes.push({email, accountID: confirmedAccountID, status: 'invited', staleErrorKeys: existing ? new Set(Object.keys(existing.errors ?? {})) : undefined});
            invitedEmailsToAccountIDs[addSMSDomainIfPhoneNumber(email)] = knownAccountID ?? generateAccountID(email);
        }

        if (rejected.length > 0) {
            return fail(rejected.join('; '));
        }

        // An earlier call's invite may still be waiting for its response even when this call sends others; those
        // outcomes were kept above as 'invited' and settle below.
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
                // The list only un-archives the expense-chat reports of members who already had one, which a fresh test
                // workspace has none of, and the server sends the real report state either way.
                {},
            );

            await waitForWrites(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE);
            if (!(await until(() => !isRequestPending(WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE), QUEUE_SETTLE_BUDGET_MS))) {
                return fail('AddMembersToWorkspace never left the queue (offline? the server never saw it)');
            }
        }

        // Whatever the deadline leaves is the settle budget; an exhausted one reads the members once and reports
        // honestly rather than waiting past timeoutMs.
        await settleInvitedOutcomes(policyID, outcomes, role, Math.min(MEMBER_SETTLE_BUDGET_MS, remaining()));

        const failures = outcomes.filter((outcome) => outcome.status !== 'invited' && outcome.status !== 'already');
        const result: ToolResult = {
            ok: failures.length === 0,
            state: {policyID, role, members: outcomes},
        };
        if (failures.length > 0) {
            return {
                ...result,
                ok: false,
                reason: `members not invited: ${failures.map((outcome) => `${outcome.email} (${outcome.status}${outcome.detail ? `: ${outcome.detail}` : ''})`).join(', ')}`,
            };
        }
        // `already` means this call sent nothing and inherited nothing: every address was a settled member already.
        const sentNewInvites = Object.keys(invitedEmailsToAccountIDs).length > 0;
        return !sentNewInvites && invitedAlreadyPending === 0 ? {...result, already: true} : result;
    },
};

const tools: AppductTool[] = [getState, signIn, completeOnboardingTool, createWorkspaceTool, inviteMembers];

export default tools;
