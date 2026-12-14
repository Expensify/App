import {waitForWrites} from '@libs/API';
import type {CreateWorkspaceParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';
import navigationRef from '@libs/Navigation/navigationRef';

import {addMembersToWorkspace} from '@userActions/Policy/Member';
import {createWorkspace, openWorkspace} from '@userActions/Policy/Policy';
import {generatePolicyID} from '@userActions/Policy/PolicyDraft';
import {completeOnboarding} from '@userActions/Report';
import {beginSignIn, signUpUser} from '@userActions/Session';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import tools from '@src/setup/appduct/tools';
import type {AnyRequest, Policy} from '@src/types/onyx';
import type Account from '@src/types/onyx/Account';
import type PolicyEmployee from '@src/types/onyx/PolicyEmployee';
import {toCollectionDataSet} from '@src/types/utils/CollectionDataSet';

import type {NavigationState} from '@react-navigation/native';

import {addAppductListener, registerTool} from '@appduct/react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

jest.mock('@userActions/Session', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Session'),
    beginSignIn: jest.fn(),
    signUpUser: jest.fn(),
}));
jest.mock('@userActions/Report', () => ({completeOnboarding: jest.fn()}));
// The workspace actions are what the tools call into, and each one writes its own optimistic Onyx data. The tools are
// what is under test, so the actions are stubbed and each test applies the Onyx writes the real action would.
jest.mock('@userActions/Policy/Member', () => ({addMembersToWorkspace: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({createWorkspace: jest.fn(), openWorkspace: jest.fn()}));
jest.mock('@userActions/Policy/PolicyDraft', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Policy/PolicyDraft'),
    generatePolicyID: jest.fn(),
}));
jest.mock('@libs/API', () => ({waitForWrites: jest.fn()}));
jest.mock('@libs/navigateAfterOnboarding', () => ({
    navigateAfterOnboarding: jest.fn(),
    navigateAfterOnboardingWithMicrotaskQueue: jest.fn(),
    navigateToSubmitWorkspaceAfterOnboardingWithMicrotaskQueue: jest.fn(),
}));
// isReady false means no navigator is mounted, so the onboarding modal counts as closed unless a test opens it.
jest.mock('@libs/Navigation/navigationRef', () => ({
    __esModule: true,
    default: {isReady: jest.fn(), getRootState: jest.fn()},
}));

const ANONYMOUS_SESSION = {authToken: 'anon', authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS};
const ACCOUNT_ID = 7;
const SIGNED_IN_SESSION = {authToken: 'tok', email: 's@gmail.com', accountID: ACCOUNT_ID};
const GUIDED_SETUP_REQUEST: AnyRequest = {command: 'CompleteGuidedSetup'};
const QUEUED_GUIDED_SETUP: AnyRequest[] = [GUIDED_SETUP_REQUEST];
const CREATE_WORKSPACE_REQUEST: AnyRequest = {command: WRITE_COMMANDS.CREATE_WORKSPACE};
const ADD_MEMBERS_REQUEST: AnyRequest = {command: WRITE_COMMANDS.ADD_MEMBERS_TO_WORKSPACE};
const POLICY_ID = 'abc123';
const ADMIN_LOGIN = 's@gmail.com';
const INVITEE_LOGIN = 'mate@gmail.com';
const INVITEE_ACCOUNT_ID = 11;
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const;
// The server keys member errors by microsecond timestamps. One meaningful name per scenario lets the tests build
// object literals (a plain numeric key trips the naming-convention lint) and shows which error is stale per test.
const REJECTION_ERROR_KEY = '1';
const FIRST_ATTEMPT_ERROR_KEY = '123';
const RETRY_ERROR_KEY = '456';

function isStateChangeListener(listener: unknown): listener is (event: {state: 'connecting' | 'active'}) => void {
    return typeof listener === 'function';
}

/** Runs a tool to completion, fast-forwarding the fake clock through its polling waits. */
async function call(name: string, input: Record<string, unknown> = {}) {
    const result = tools.find((tool) => tool.name === name)?.handler(input);
    await jest.runAllTimersAsync();
    return result;
}

/** Makes beginSignIn answer with the given account state, as its response would. */
function mockBeginSignInResponse(account: Account) {
    jest.mocked(beginSignIn).mockImplementation(() => {
        Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: false, ...account});
    });
}

function rootStateWith(routeNames: string[]): NavigationState {
    return {key: 'root', index: Math.max(routeNames.length - 1, 0), routeNames, routes: routeNames.map((name) => ({key: name, name})), type: 'stack', stale: false};
}

/* eslint-disable @typescript-eslint/unbound-method -- jest.fn() mocks don't rely on `this` binding */
const mockIsReady = jest.mocked(navigationRef.isReady);
const mockGetRootState = jest.mocked(navigationRef.getRootState);
/* eslint-enable @typescript-eslint/unbound-method */

beforeEach(async () => {
    jest.useFakeTimers();
    for (const mock of [
        registerTool,
        beginSignIn,
        signUpUser,
        completeOnboarding,
        waitForWrites,
        navigateAfterOnboardingWithMicrotaskQueue,
        addMembersToWorkspace,
        createWorkspace,
        openWorkspace,
        generatePolicyID,
    ]) {
        jest.mocked(mock).mockReset();
    }
    jest.mocked(generatePolicyID).mockReturnValue(POLICY_ID);
    mockIsReady.mockReturnValue(false);
    mockGetRootState.mockReturnValue(rootStateWith([]));
    Onyx.init({keys: ONYXKEYS});
    await Onyx.clear();
});

afterEach(async () => {
    await Onyx.clear();
    jest.useRealTimers();
});

describe('registration', () => {
    it('registers the contract tools by name once a session is active', async () => {
        // Given the setup module loaded, with its stateChange listener added
        await import('@src/setup/appduct');
        const onStateChange = jest.mocked(addAppductListener).mock.calls.at(0)?.[1];
        if (!isStateChangeListener(onStateChange)) {
            throw new Error('no stateChange listener was added');
        }

        // When the session is only connecting
        onStateChange({state: 'connecting'});
        await jest.runAllTimersAsync();

        // Then nothing is registered, so a dev session that never links loads no tools
        expect(registerTool).not.toHaveBeenCalled();

        // When the session becomes active, and the dynamic import of ./tools settles
        onStateChange({state: 'active'});
        await jest.runAllTimersAsync();

        // Then the three tools are registered, in order
        expect(jest.mocked(registerTool).mock.calls.map(([tool]) => tool.name)).toEqual(['get_state', 'sign_in', 'complete_onboarding', 'create_workspace', 'invite_members']);
    });
});

describe('get_state', () => {
    it('reports an anonymous boot with the unloaded onboarding flag as null, without acting', async () => {
        await Onyx.multiSet({[ONYXKEYS.SESSION]: ANONYMOUS_SESSION, [ONYXKEYS.IS_LOADING_APP]: true});

        expect(await call('get_state')).toMatchObject({
            ok: true,
            state: {booted: true, signedIn: false, anonymous: true, onboardingCompleted: null, isLoadingApp: true},
        });
        expect(beginSignIn).not.toHaveBeenCalled();
        expect(signUpUser).not.toHaveBeenCalled();
    });

    it('reports the signed-in identity, taking the login from personal details', async () => {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {...SIGNED_IN_SESSION, email: 'session@gmail.com'},
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: 's@gmail.com'}},
            [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true},
            [ONYXKEYS.IS_LOADING_APP]: false,
        });

        expect(await call('get_state')).toMatchObject({
            ok: true,
            state: {booted: true, signedIn: true, anonymous: false, login: 's@gmail.com', accountID: ACCOUNT_ID, onboardingCompleted: true, isLoadingApp: false},
        });
    });

    it('keeps an unfinished onboarding flag as false, distinct from null', async () => {
        await Onyx.multiSet({[ONYXKEYS.SESSION]: SIGNED_IN_SESSION, [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false}});

        expect(await call('get_state')).toMatchObject({ok: true, state: {signedIn: true, onboardingCompleted: false}});
    });
});

describe('sign_in', () => {
    it('waits for boot, then signs up a new account', async () => {
        mockBeginSignInResponse({accountExists: false});
        jest.mocked(signUpUser).mockImplementation(() => {
            Onyx.merge(ONYXKEYS.SESSION, {...SIGNED_IN_SESSION, email: 'x+1@gmail.com', accountID: 42, authTokenType: null});
        });

        const result = call('sign_in', {email: 'x+1@gmail.com'});
        await Onyx.merge(ONYXKEYS.SESSION, ANONYMOUS_SESSION);

        expect(await result).toMatchObject({ok: true, state: {accountID: 42, login: 'x+1@gmail.com'}});
        expect(beginSignIn).toHaveBeenCalledWith('x+1@gmail.com');
        expect(signUpUser).toHaveBeenCalledTimes(1);
    });

    it('asks for the magic code without signing up an existing account, even while ACCOUNT holds its idle boot value', async () => {
        // Given the idle ACCOUNT seeded at boot, and a BeginSignIn that applies its optimistic isLoading late, like
        // the real one does after Device.getDeviceInfoWithID() resolves
        await Onyx.multiSet({[ONYXKEYS.SESSION]: ANONYMOUS_SESSION, [ONYXKEYS.ACCOUNT]: CONST.DEFAULT_ACCOUNT_DATA});
        jest.mocked(beginSignIn).mockImplementation(() => {
            setTimeout(() => {
                Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: true, loadingForm: CONST.FORMS.LOGIN_FORM});
            }, 50);
            setTimeout(() => {
                Onyx.merge(ONYXKEYS.ACCOUNT, {isLoading: false, accountExists: true});
            }, 150);
        });

        // When the response says the account exists
        const result = await call('sign_in', {email: 'x@gmail.com'});

        // Then the tool asks for the magic code instead of reading the idle value and signing the account up
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('magic code');
        expect(signUpUser).not.toHaveBeenCalled();
    });

    it('reports already when the session matches the email, without acting', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, SIGNED_IN_SESSION);

        expect(await call('sign_in', {email: 'S@gmail.com'})).toMatchObject({ok: true, already: true, state: {login: 's@gmail.com'}});
        expect(beginSignIn).not.toHaveBeenCalled();
    });

    it('refuses a session that belongs to a different login', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, SIGNED_IN_SESSION);

        const result = await call('sign_in', {email: 'wanted@gmail.com'});

        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('s@gmail.com');
        expect(result?.reason).toContain('wanted@gmail.com');
        expect(beginSignIn).not.toHaveBeenCalled();
    });

    it.each([
        ['beginSignIn reports errors', {errors: {errorCode: 'Blocked'}}, 'Blocked', 0],
        ['sign-up never lands a session', {accountExists: false}, 'no session token', 1],
    ])('fails when %s', async (_title, account, reason, signUps) => {
        await Onyx.merge(ONYXKEYS.SESSION, ANONYMOUS_SESSION);
        mockBeginSignInResponse(account);

        const result = await call('sign_in', {email: 'x@gmail.com'});

        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain(reason);
        expect(signUpUser).toHaveBeenCalledTimes(signUps);
    });

    it('fails without signing up when BeginSignIn never responds', async () => {
        // Given a BeginSignIn whose response never arrives
        await Onyx.merge(ONYXKEYS.SESSION, ANONYMOUS_SESSION);
        jest.mocked(beginSignIn).mockImplementation(() => {});

        // When the tool runs out of its sign-in budget
        const result = await call('sign_in', {email: 'x@gmail.com'});

        // Then it reports the missing response instead of racing a sign-up against the pending attempt
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('BeginSignIn got no response');
        expect(signUpUser).not.toHaveBeenCalled();
    });
});

describe('complete_onboarding', () => {
    async function seed({flag, concierge = true}: {flag: boolean; concierge?: boolean}) {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: flag},
            [ONYXKEYS.IS_LOADING_APP]: false,
        });
        if (concierge) {
            await Onyx.merge(ONYXKEYS.CONCIERGE_REPORT_ID, '99');
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}99`, {reportID: '99'});
        }
    }

    /** Behaves like the real action: optimistic flag, queued request, promise resolved at queue time. */
    function mockOptimisticCompletion() {
        jest.mocked(completeOnboarding).mockImplementation(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
            await Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, QUEUED_GUIDED_SETUP);
        });
    }

    it('completes with the looking-around choice and returns only after the queue drains', async () => {
        await seed({flag: false});
        mockOptimisticCompletion();
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));

        const result = await call('complete_onboarding', {firstName: ' Test', lastName: 'Account'});

        expect(result).toMatchObject({ok: true, state: {onboardingCompleted: true}});
        expect(completeOnboarding).toHaveBeenCalledTimes(1);
        expect(completeOnboarding).toHaveBeenCalledWith(
            expect.objectContaining({
                engagementChoice: CONST.ONBOARDING_CHOICES.LOOKING_AROUND,
                firstName: 'Test',
                lastName: 'Account',
                conciergeChat: expect.objectContaining({reportID: '99'}),
            }),
        );
        expect(navigateAfterOnboardingWithMicrotaskQueue).toHaveBeenCalledTimes(1);
    });

    it('reports already when the flag is true and nothing is queued, still closing the modal', async () => {
        await seed({flag: true, concierge: false});

        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        expect(result).toMatchObject({ok: true, already: true, state: {onboardingCompleted: true}});
        expect(completeOnboarding).not.toHaveBeenCalled();
        expect(navigateAfterOnboardingWithMicrotaskQueue).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['queue', (pending: boolean) => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, pending ? QUEUED_GUIDED_SETUP : [])],
        ['ongoing slot', (pending: boolean) => Onyx.set(ONYXKEYS.PERSISTED_ONGOING_REQUESTS, pending ? GUIDED_SETUP_REQUEST : null)],
    ])('waits for a request in the %s instead of posting a second one', async (_slot, park) => {
        // Given an optimistic completed flag while the request is still pending; the sequential queue moves its head
        // request into the ongoing slot before the response lands, so either key means pending
        await seed({flag: true, concierge: false});
        await park(true);
        setTimeout(() => {
            park(false);
        }, 250);

        // When the tool runs and the request leaves the slot later
        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        // Then it waits instead of posting a second request, and reports no `already`, which would mean the pending
        // request was missed and the optimistic flag taken as final
        expect(result).toEqual({ok: true, state: {onboardingCompleted: true, onboardingModalClosed: true}});
        expect(completeOnboarding).not.toHaveBeenCalled();
    });

    it('fails when the onboarding modal stays open after navigating', async () => {
        // Given a completed onboarding whose modal stays on the navigation stack after navigateAfterOnboarding
        await seed({flag: true, concierge: false});
        mockIsReady.mockReturnValue(true);
        mockGetRootState.mockReturnValue(rootStateWith([NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR]));

        // When the close wait times out
        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        // Then the tool fails instead of telling the caller the app is usable behind the modal
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('modal stayed open');
    });

    it('fails with the reason when the response reverts the flag', async () => {
        await seed({flag: false});
        mockOptimisticCompletion();
        jest.mocked(waitForWrites).mockImplementation(async () => {
            await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
        });

        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('reverted');
        expect(navigateAfterOnboardingWithMicrotaskQueue).not.toHaveBeenCalled();
    });

    it('fails when the request never leaves the queue', async () => {
        await seed({flag: false});
        mockOptimisticCompletion();

        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('never left the queue');
    });

    it('fails with the unmet precondition when the app never becomes ready', async () => {
        await Onyx.multiSet({[ONYXKEYS.SESSION]: ANONYMOUS_SESSION, [ONYXKEYS.IS_LOADING_APP]: true});

        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('signedIn=false');
        expect(completeOnboarding).not.toHaveBeenCalled();
    });

    it('fails when the concierge report never loads', async () => {
        await seed({flag: false, concierge: false});

        const result = await call('complete_onboarding', {firstName: 'A', lastName: 'B'});

        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('concierge report never loaded');
        expect(completeOnboarding).not.toHaveBeenCalled();
    });
});

describe('create_workspace', () => {
    /** Signs in and finishes booting, the precondition every call waits for. */
    async function seedSignedIn() {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ADMIN_LOGIN}},
            [ONYXKEYS.IS_LOADING_APP]: false,
        });
    }

    /** Behaves like the real action: an optimistic policy with the add pendingAction plus a queued CreateWorkspace. */
    function mockCreateWorkspaceAction() {
        jest.mocked(createWorkspace).mockImplementation(() => {
            Onyx.merge(POLICY_KEY, {
                id: POLICY_ID,
                name: 'QA workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [CREATE_WORKSPACE_REQUEST]);
            // The real action returns the write's params, which the tool ignores
            return {} as CreateWorkspaceParams;
        });
    }

    /** Like the real queue: removing the request from the queue is what lets the policy's response data apply. */
    function mockQueueDrainsOnWrites() {
        jest.mocked(waitForWrites).mockImplementation(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await Onyx.merge(POLICY_KEY, {pendingAction: null, owner: ADMIN_LOGIN});
        });
    }

    it('reports already only for a named workspace that is not archived', async () => {
        // Given an archived workspace an earlier run deleted: it stays in Onyx and keeps the admin role
        await seedSignedIn();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}archived1`, {
            id: 'archived1',
            name: 'QA workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            archivedDate: '2026-01-01',
        });
        mockCreateWorkspaceAction();
        mockQueueDrainsOnWrites();

        // When creating a workspace under that name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the archived workspace is not handed back; a new one is created instead
        expect(result).toMatchObject({ok: true, state: {policyID: POLICY_ID}});
        expect(result?.already).toBeUndefined();
        expect(createWorkspace).toHaveBeenCalledTimes(1);
    });

    it('reports already for a live named workspace without creating a second one', async () => {
        // Given a live workspace the caller administers, under the requested name
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {id: POLICY_ID, name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN});

        // When creating under that name again
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the existing workspace is reported, and no second one is created
        expect(result).toMatchObject({ok: true, already: true, state: {policyID: POLICY_ID}});
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('matches the requested name regardless of case, so a differently-cased repeat is not a new workspace', async () => {
        // Given a live workspace whose stored name differs in case from what the caller will ask for
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {id: POLICY_ID, name: 'qa WORKSPACE', role: CONST.POLICY.ROLE.ADMIN});

        // When creating under the differently-cased name
        const result = await call('create_workspace', {name: 'QA Workspace'});

        // Then the existing workspace is reported rather than a second one created on a casing technicality
        expect(result).toMatchObject({ok: true, already: true, state: {policyID: POLICY_ID}});
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('ignores a name match whose record has no id yet, which would report a null policyID', async () => {
        // Given a policy_ record merged field-by-field before its id lands: name and role can be there first
        await seedSignedIn();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}noId`, {name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN});
        mockCreateWorkspaceAction();
        mockQueueDrainsOnWrites();

        // When creating under that name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the id-less record is not handed back, and the created policyID is a real one
        expect(result).toMatchObject({ok: true, state: {policyID: POLICY_ID}});
        expect(result?.already).toBeUndefined();
    });

    it('will not return a name match whose currency differs from the one asked for', async () => {
        // Given a live workspace under the requested name but in a different currency than the caller will ask for
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {id: POLICY_ID, name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN, outputCurrency: 'USD'});
        mockCreateWorkspaceAction();
        mockQueueDrainsOnWrites();

        // When creating under that name with the other currency
        const result = await call('create_workspace', {name: 'QA workspace', currency: 'PLN'});

        // Then the wrong-currency workspace is not handed back, and a correctly-currencied one is created instead
        expect(result?.already).toBeUndefined();
        expect(createWorkspace).toHaveBeenCalledTimes(1);
    });

    it('returns the name match when the requested currency is the one it holds', async () => {
        // Given a live workspace under the requested name in the very currency the caller will ask for
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {id: POLICY_ID, name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN, outputCurrency: 'PLN'});

        // When creating under that name and currency
        const result = await call('create_workspace', {name: 'QA workspace', currency: 'PLN'});

        // Then the matching workspace is reported as already existing, with no second create
        expect(result).toMatchObject({ok: true, already: true});
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('fails loudly instead of creating a third workspace when two share the name', async () => {
        // Given two live workspaces that share the name the caller will ask for
        await seedSignedIn();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}one`, {id: 'one', name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}two`, {id: 'two', name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN});

        // When creating under that shared name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the call fails naming both candidates: neither can be identified as the caller's, and a third would
        // make the ambiguity worse
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('one');
        expect(result?.reason).toContain('two');
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('waits for a same-named workspace that is mid-settle instead of creating a duplicate', async () => {
        // Given a same-named policy still carrying its add pendingAction with the queue already drained: the create's
        // response data lands after the queue key clears, and until it does the optimistic record cannot be matched
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {
            id: POLICY_ID,
            name: 'QA workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        });
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {pendingAction: null, owner: ADMIN_LOGIN});
        }, 100);

        // When creating under that name again
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the tool waited for the settle and handed back the first workspace, creating no second one
        expect(result).toMatchObject({ok: true, already: true, state: {policyID: POLICY_ID}});
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('fails when a same-named workspace never settles its create', async () => {
        // Given a same-named policy stuck on its add pendingAction: the create never reached the server
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {
            id: POLICY_ID,
            name: 'QA workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        });

        // When creating under that name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the call reports the stuck create rather than stacking a second same-name workspace on it
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('still being created');
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('fails while a previous create never leaves the queue, instead of creating a second one', async () => {
        // Given offline: an earlier CreateWorkspace sits in the queue and its optimistic policy is still pending
        await seedSignedIn();
        await Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [CREATE_WORKSPACE_REQUEST]);

        // When creating a workspace under a name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the call reports the stuck write instead of stacking a second CreateWorkspace onto it
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('still queued');
        expect(createWorkspace).not.toHaveBeenCalled();
    });
});

describe('invite_members', () => {
    /** A Collect workspace whose only admin is the signed-in user. */
    function buildAdminPolicy(overrides: Partial<Policy> = {}): Policy {
        return createMock<Policy>({
            id: POLICY_ID,
            name: 'QA workspace',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: ADMIN_LOGIN,
            employeeList: {[ADMIN_LOGIN]: {email: ADMIN_LOGIN, role: CONST.POLICY.ROLE.ADMIN}},
            ...overrides,
        });
    }

    async function seedSignedIn(policy: Policy) {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ADMIN_LOGIN}},
            [ONYXKEYS.IS_LOADING_APP]: false,
            [POLICY_KEY]: policy,
        });
    }

    /**
     * Applies what the response sends when the server accepted an address: the success data clearing the optimistic
     * add, and personal details for the member. A test that skips this second half simulates the invite flow dropping
     * the address without an error, which the tool must report as 'not added'.
     */
    async function respondAccepted(email: string, accountID: number, role?: string) {
        await Onyx.merge(POLICY_KEY, {employeeList: {[email]: {pendingAction: null, ...(role ? {role} : {})}}});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountID]: {accountID, login: email}});
    }

    /** Behaves like the real action: an optimistic member entry with the add pendingAction and a queued write. */
    function mockAddMembersAction(emailsToAccountIDs: Record<string, number>) {
        jest.mocked(addMembersToWorkspace).mockImplementation(() => {
            const employeeList: Record<string, PolicyEmployee> = Object.fromEntries(
                Object.keys(emailsToAccountIDs).map((email) => [email, {email, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, role: CONST.POLICY.ROLE.USER}]),
            );
            Onyx.merge(POLICY_KEY, {employeeList});
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);
        });
    }

    it('reports a rejected invite as failed, not invited', async () => {
        // Given the member entry keeps the optimistic add until the response's data applies, which can be after the
        // queue key clears: the queue drains first and the failure data lands later
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null, errors: {[REJECTION_ERROR_KEY]: 'add failed'}}}});
        }, 100);

        // When inviting the address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the late error is awaited and read, so the rejection is reported as failed rather than invited
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain(INVITEE_LOGIN);
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: null, status: 'failed', detail: 'add failed'}]);
    });

    it('reports invited when the response confirms the address', async () => {
        // Given the invite's response data applies once the queue drains: it clears the optimistic add, adds no
        // errors and sends personal details for the accepted address
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            void respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 100);

        // When inviting the address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the member reads back as invited, with the accountID the response carried
        expect(result).toMatchObject({ok: true});
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
    });

    it('reports not added when the entry settles with no server answer for the address', async () => {
        // Given the invite flow dropped the address before its error bookkeeping (server-side blocked-invitee
        // filtering): the success data clears the optimistic add, but no account was created and no error was returned,
        // so personal details stay optimistic
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            void Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null}}});
        }, 100);

        // When inviting that address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the tool does not trust the optimistic clear: it reports the address as not added
        expect(result?.ok).toBe(false);
        expect(result?.state?.members).toEqual([expect.objectContaining({email: INVITEE_LOGIN, accountID: null, status: 'not added'})]);
        expect(result?.reason).toContain('dropped');
    });

    it('waits for an invite still in flight instead of reporting it as already or resending it', async () => {
        // Given an earlier call's invite: the member holds the optimistic add and the request sits in the queue
        await seedSignedIn(
            buildAdminPolicy({employeeList: {...buildAdminPolicy().employeeList, [INVITEE_LOGIN]: {email: INVITEE_LOGIN, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}}),
        );
        await Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);
        setTimeout(() => {
            void respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 100);

        // When the tool is called again for the same address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the invite is waited for, never resent, and only `already` is dropped, which would mean nothing was pending
        expect(result).toMatchObject({ok: true});
        expect(result?.already).toBeUndefined();
        expect(addMembersToWorkspace).not.toHaveBeenCalled();
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
    });

    it('asks the server for a policy this client never loaded, instead of failing on the spot', async () => {
        // Given the workspace is signed into but its record has not arrived under its own key yet
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ADMIN_LOGIN}},
            [ONYXKEYS.IS_LOADING_APP]: false,
            ...toCollectionDataSet(ONYXKEYS.COLLECTION.POLICY, [buildAdminPolicy({id: 'other'})], (policy) => policy.id),
        });
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        });
        // The read backfills the policy mid-wait, the way OpenWorkspace's response does
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, buildAdminPolicy());
        }, 100);

        // When inviting into the not-yet-loaded workspace
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the tool asked the server for the policy and waited for it, instead of failing on the absent record
        expect(openWorkspace).toHaveBeenCalledWith(POLICY_ID, []);
        expect(result).toMatchObject({ok: true});
    });

    it('never reports the optimistic accountID of a rejected invite', async () => {
        // Given the invite wrote its optimistic personal details for the unknown address, and the invite is then
        // rejected: the details cleanup rides the same deferred flush as the failure data, so the optimistic entry,
        // whose ID is only a hash of the email, is still in Onyx when the outcome is read back
        await seedSignedIn(buildAdminPolicy());
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[INVITEE_ACCOUNT_ID]: {accountID: INVITEE_ACCOUNT_ID, login: INVITEE_LOGIN, isOptimisticPersonalDetail: true}});
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null, errors: {[REJECTION_ERROR_KEY]: 'add failed'}}}});
        }, 100);

        // When inviting that address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the hashed ID is never reported as the invitee's accountID
        expect(result?.ok).toBe(false);
        expect(result?.state?.members).toEqual([expect.objectContaining({email: INVITEE_LOGIN, accountID: null, status: 'failed'})]);
    });

    it('refuses a role the invite flow cannot assign, instead of shipping Auth a payload the UI cannot build', async () => {
        // Given the admin of a Collect workspace, and Editor is deliberately outside SELECTABLE_ROLES: no role selector offers it
        await seedSignedIn(buildAdminPolicy());

        // When asking for the unassignable role
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN], role: CONST.POLICY.ROLE.EDITOR});

        // Then the call refuses instead of shipping the UI-impossible payload to Auth
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('not a role the invite flow assigns');
        expect(addMembersToWorkspace).not.toHaveBeenCalled();
    });

    it('reports a successful retry even though the failed attempt left its error on the member', async () => {
        // Given a first invite the server rejected: the entry holds the error and no pendingAction, and a retry's
        // success data clears only the pendingAction, leaving that error behind
        await seedSignedIn(
            buildAdminPolicy({employeeList: {...buildAdminPolicy().employeeList, [INVITEE_LOGIN]: {email: INVITEE_LOGIN, errors: {[FIRST_ATTEMPT_ERROR_KEY]: 'add failed'}}}}),
        );
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            void respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 100);

        // When re-inviting the same address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the leftover error from the earlier attempt does not fail a retry the server accepted
        expect(result).toMatchObject({ok: true});
        expect(result?.state?.members).toEqual([expect.objectContaining({email: INVITEE_LOGIN, status: 'invited', role: CONST.POLICY.ROLE.USER})]);
    });

    it('still reports failed when the retry itself is rejected', async () => {
        // Given the same stale error from a first rejection, and a retry the server also rejects with a new error
        await seedSignedIn(
            buildAdminPolicy({employeeList: {...buildAdminPolicy().employeeList, [INVITEE_LOGIN]: {email: INVITEE_LOGIN, errors: {[FIRST_ATTEMPT_ERROR_KEY]: 'old failure'}}}}),
        );
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null, errors: {[RETRY_ERROR_KEY]: 'rate limited'}}}});
        }, 100);

        // When re-inviting the address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the fresh rejection still fails the call, and only the new error is reported; the stale one is history
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('rate limited');
        expect(result?.reason).not.toContain('old failure');
    });

    it('keeps waiting through a retry that rolls the request back and removes the optimistic member', async () => {
        // Given the member entry gone (a retry rolled the optimistic add back) while the request is queued again
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(() => Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []));
        setTimeout(() => {
            // Rollback: entry removed and the write sits in the queue again
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: null}});
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);
        }, 100);
        // The retry lands for real, and the member returns without the queue being idle in between
        setTimeout(() => {
            void respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
            Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
        }, 300);

        // When the tool runs while the rollback window is open, and the retry lands before the budget ends
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the tool kept waiting through the window instead of reporting the transient absence as 'not added'
        expect(result).toMatchObject({ok: true});
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
    });

    it('reports already when every address is already a settled member', async () => {
        // Given a settled member entry for the address and nothing queued
        await seedSignedIn(buildAdminPolicy({employeeList: {...buildAdminPolicy().employeeList, [INVITEE_LOGIN]: {email: INVITEE_LOGIN, role: CONST.POLICY.ROLE.USER}}}));

        // When inviting that address again
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then nothing is sent and the call reports it was already done
        expect(result).toMatchObject({ok: true, already: true});
        expect(addMembersToWorkspace).not.toHaveBeenCalled();
    });

    it('fails an invite still in flight that never settles, instead of reporting it as already', async () => {
        // Given an offline retry: the earlier invite keeps its optimistic add and its request stays queued
        await seedSignedIn(
            buildAdminPolicy({employeeList: {...buildAdminPolicy().employeeList, [INVITEE_LOGIN]: {email: INVITEE_LOGIN, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}}),
        );
        await Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);

        // When the tool waits out its budget for the invite to settle
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then it reports the write as unconfirmed rather than claiming a member the server never saw
        expect(result?.ok).toBe(false);
        expect(result?.already).toBeUndefined();
        expect(result?.reason).toContain(INVITEE_LOGIN);
        expect(addMembersToWorkspace).not.toHaveBeenCalled();
    });

    it('lets a Submit workspace editor invite, which the admin-only check turned away', async () => {
        // Given a Submit workspace, where every member including the owner reads as an editor
        await seedSignedIn(
            buildAdminPolicy({
                type: CONST.POLICY.TYPE.SUBMIT,
                role: CONST.POLICY.ROLE.EDITOR,
                owner: ADMIN_LOGIN,
                employeeList: {[ADMIN_LOGIN]: {email: ADMIN_LOGIN, role: CONST.POLICY.ROLE.EDITOR}},
            }),
        );
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID, CONST.POLICY.ROLE.EDITOR);
        });

        // When that editor invites
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the invite goes through with the plan's forced editor role, which an admin-only gate would have refused
        expect(result).toMatchObject({ok: true});
        expect(result?.state).toMatchObject({role: CONST.POLICY.ROLE.EDITOR});
        expect(addMembersToWorkspace).toHaveBeenCalledTimes(1);
    });

    it('rejects a member without members write access', async () => {
        // Given the signed-in user is a plain employee of the workspace
        await seedSignedIn(
            buildAdminPolicy({
                role: undefined,
                employeeList: {
                    [ADMIN_LOGIN]: {email: ADMIN_LOGIN, role: CONST.POLICY.ROLE.USER},
                    [INVITEE_LOGIN]: {email: INVITEE_LOGIN, role: CONST.POLICY.ROLE.ADMIN},
                },
            }),
        );

        // When that plain employee invites someone
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the tool refuses with the same gate the invite screen applies, before sending anything
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('cannot manage members');
        expect(addMembersToWorkspace).not.toHaveBeenCalled();
    });

    it('reports a member-only accountID once personal details resolve it', async () => {
        // Given the invitee's real accountID arrives with the invite's response
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null}}});
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[INVITEE_ACCOUNT_ID]: {accountID: INVITEE_ACCOUNT_ID, login: INVITEE_LOGIN}});
        });

        // When inviting an address no personal details entry holds yet
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the ID reported is the confirmed one, not the synthetic stand-in sent for the write
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
        const [invitedEmailsToAccountIDs] = jest.mocked(addMembersToWorkspace).mock.calls.at(0) ?? [];
        // The write carries a stand-in for the uncached login, which is not the confirmed accountID the response resolved
        expect(Object.keys(invitedEmailsToAccountIDs ?? {})).toEqual([INVITEE_LOGIN]);
        expect(Object.values(invitedEmailsToAccountIDs ?? {})).not.toEqual([INVITEE_ACCOUNT_ID]);
    });

    it('uses the invitee accountID it already knows for the write', async () => {
        // Given the invitee is cached before the call
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                [ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ADMIN_LOGIN},
                [INVITEE_ACCOUNT_ID]: {accountID: INVITEE_ACCOUNT_ID, login: INVITEE_LOGIN},
            },
            [ONYXKEYS.IS_LOADING_APP]: false,
            [POLICY_KEY]: buildAdminPolicy(),
        });
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(waitForWrites).mockImplementation(async () => {
            await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            await Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null}}});
        });

        // When inviting that address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the reported ID is the cached real one, and it is what the write carried
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
    });
});
