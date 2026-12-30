import importTransactionsFromCSV from '@libs/actions/ImportTransactions';
import {waitForWrites} from '@libs/API';
import type {CreateWorkspaceParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {navigateAfterOnboardingWithMicrotaskQueue} from '@libs/navigateAfterOnboarding';
import navigationRef from '@libs/Navigation/navigationRef';

import {addMembersToWorkspace} from '@userActions/Policy/Member';
import {createWorkspace, openPolicyInitialPage, openWorkspace, upgradeToCorporate} from '@userActions/Policy/Policy';
import {generatePolicyID} from '@userActions/Policy/PolicyDraft';
import {completeOnboarding} from '@userActions/Report';
import {beginSignIn, signUpUser} from '@userActions/Session';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import tools from '@src/setup/appduct/tools';
import type {AnyRequest, Card, Policy} from '@src/types/onyx';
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
jest.mock('@userActions/Policy/Member', () => ({addMembersToWorkspace: jest.fn()}));
jest.mock('@userActions/Policy/Policy', () => ({createWorkspace: jest.fn(), openWorkspace: jest.fn(), openPolicyInitialPage: jest.fn(), upgradeToCorporate: jest.fn()}));
jest.mock('@libs/actions/ImportTransactions', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@userActions/Policy/PolicyDraft', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Policy/PolicyDraft'),
    generatePolicyID: jest.fn(),
}));
jest.mock('@libs/API', () => ({waitForWrites: jest.fn()}));
jest.mock('@libs/navigateAfterOnboarding', () => ({
    navigateAfterOnboarding: jest.fn(),
    navigateAfterOnboardingWithMicrotaskQueue: jest.fn(),
    navigateToConciergeAfterSubmitOnboardingWithMicrotaskQueue: jest.fn(),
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
const CARD_ID = 42;
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const;
const REJECTION_ERROR_KEY = '1';
const FIRST_ATTEMPT_ERROR_KEY = '123';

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
        openPolicyInitialPage,
        upgradeToCorporate,
        importTransactionsFromCSV,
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
        expect(jest.mocked(registerTool).mock.calls.map(([tool]) => tool.name)).toEqual([
            'get_state',
            'sign_in',
            'complete_onboarding',
            'create_workspace',
            'invite_members',
            'upgrade_workspace',
            'add_personal_card',
        ]);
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
    async function seedSignedIn() {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ADMIN_LOGIN}},
            [ONYXKEYS.IS_LOADING_APP]: false,
        });
    }

    function mockCreateWorkspaceAction() {
        jest.mocked(createWorkspace).mockImplementation(() => {
            Onyx.merge(POLICY_KEY, {
                id: POLICY_ID,
                name: 'QA workspace',
                role: CONST.POLICY.ROLE.ADMIN,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            });
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [CREATE_WORKSPACE_REQUEST]);
            setTimeout(() => {
                Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
                Onyx.merge(POLICY_KEY, {pendingAction: null, owner: ADMIN_LOGIN});
            }, 50);
            return createMock<CreateWorkspaceParams>({});
        });
    }

    it.each([
        ['the same name', 'QA workspace', {name: 'QA workspace'}],
        ['a differently-cased name', 'qa WORKSPACE', {name: 'QA Workspace'}],
        ['the requested currency', 'QA workspace', {name: 'QA workspace', currency: 'PLN'}],
    ])('reports already for a live workspace matched by %s, without creating a second one', async (_title, storedName, input) => {
        // Given a live workspace the caller administers, holding the name and the currency the caller will ask for
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {id: POLICY_ID, name: storedName, role: CONST.POLICY.ROLE.ADMIN, outputCurrency: 'PLN'});

        // When creating under that name again
        const result = await call('create_workspace', input);

        // Then the existing workspace is reported, and no second one is created
        expect(result).toMatchObject({ok: true, already: true, state: {policyID: POLICY_ID}});
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('creates a new workspace rather than handing back an archived name match', async () => {
        // Given an archived workspace an earlier run deleted: it stays in Onyx under its own key and keeps the name
        await seedSignedIn();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}archived1`, {id: 'archived1', name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN, archivedDate: '2026-01-01'});
        mockCreateWorkspaceAction();

        // When creating under that name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then a new workspace is created, and the archived one is never reported as already
        expect(result).toMatchObject({ok: true, state: {policyID: POLICY_ID}});
        expect(result?.already).toBeUndefined();
        expect(createWorkspace).toHaveBeenCalledTimes(1);
    });

    it('creates a new workspace rather than handing back a name match in another currency', async () => {
        // Given a live workspace under the requested name but in a currency the caller will not ask for
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {id: POLICY_ID, name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN, outputCurrency: 'USD'});
        mockCreateWorkspaceAction();

        // When creating under that name, asking for the other currency
        const result = await call('create_workspace', {name: 'QA workspace', currency: 'PLN'});

        // Then a new workspace is created, and the wrong-currency one is never reported as already
        expect(result).toMatchObject({ok: true, state: {policyID: POLICY_ID}});
        expect(result?.already).toBeUndefined();
        expect(createWorkspace).toHaveBeenCalledTimes(1);
    });

    it('fails instead of creating a third workspace when two share the name', async () => {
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

    it('fails while a previous create never leaves the queue, instead of creating a second one', async () => {
        // Given offline: an earlier CreateWorkspace sits in the queue and the server never saw it
        await seedSignedIn();
        await Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [CREATE_WORKSPACE_REQUEST]);

        // When creating a workspace under a name
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the call reports the stuck write instead of stacking a second CreateWorkspace onto it
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('still queued');
        expect(createWorkspace).not.toHaveBeenCalled();
    });

    it('waits for a same-named workspace that is mid-settle instead of creating a duplicate', async () => {
        // Given a same-named policy still carrying its add pendingAction with the queue already drained: the create's
        // response data lands after the queue key clears, and the settle grace must wait it out rather than treat the
        // row as a failed create whose name is free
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

    it('creates under the name again once a same-named create is confirmed dead', async () => {
        // Given a same-named policy stuck on its add pendingAction with no CreateWorkspace queued: the earlier create
        // never reached the server, so its row cannot become the workspace and must not hold the name hostage
        await seedSignedIn();
        await Onyx.merge(POLICY_KEY, {
            id: POLICY_ID,
            name: 'QA workspace',
            role: CONST.POLICY.ROLE.ADMIN,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        });
        const newPolicyKey = `${ONYXKEYS.COLLECTION.POLICY}fresh1` as const;
        jest.mocked(generatePolicyID).mockReturnValue('fresh1');
        jest.mocked(createWorkspace).mockImplementation(() => {
            Onyx.merge(newPolicyKey, {id: 'fresh1', name: 'QA workspace', role: CONST.POLICY.ROLE.ADMIN, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [CREATE_WORKSPACE_REQUEST]);
            setTimeout(() => {
                Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
                Onyx.merge(newPolicyKey, {pendingAction: null, owner: ADMIN_LOGIN});
            }, 50);
            return createMock<CreateWorkspaceParams>({});
        });

        // When creating under that name again, past the grace that lets a mid-flush create settle
        const result = await call('create_workspace', {name: 'QA workspace'});

        // Then the name is free: a new workspace is created under its own ID, and the dead row is never reported as
        // the already-existing workspace
        expect(result).toMatchObject({ok: true, state: {policyID: 'fresh1'}});
        expect(result?.already).toBeUndefined();
        expect(createWorkspace).toHaveBeenCalledTimes(1);
    });
});

describe('invite_members', () => {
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

    async function respondAccepted(email: string, accountID: number, role?: string) {
        await Onyx.merge(POLICY_KEY, {employeeList: {[email]: {pendingAction: null, ...(role ? {role} : {})}}});
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[accountID]: {accountID, login: email}});
    }

    function mockAddMembersAction(emailsToAccountIDs: Record<string, number>) {
        jest.mocked(addMembersToWorkspace).mockImplementation(() => {
            const employeeList: Record<string, PolicyEmployee> = Object.fromEntries(
                Object.keys(emailsToAccountIDs).map((email) => [email, {email, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, role: CONST.POLICY.ROLE.USER}]),
            );
            Onyx.merge(POLICY_KEY, {employeeList});
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);
            setTimeout(() => {
                Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
            }, 50);
        });
    }

    it('reports a rejected invite as failed, not invited', async () => {
        // Given the invite wrote its optimistic personal details for the unknown address, whose accountID is only a
        // hash of the email, and the response's data applies after the queue key clears: the queue drains first and
        // the failure data lands later
        await seedSignedIn(buildAdminPolicy());
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[INVITEE_ACCOUNT_ID]: {accountID: INVITEE_ACCOUNT_ID, login: INVITEE_LOGIN, isOptimisticPersonalDetail: true}});
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null, errors: {[REJECTION_ERROR_KEY]: 'add failed'}}}});
        }, 100);

        // When inviting the address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the late error is awaited and read, so the rejection is reported as failed, and the hashed ID of the
        // optimistic details is never reported as the invitee's accountID
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain(INVITEE_LOGIN);
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: null, status: 'failed', detail: 'add failed'}]);
    });

    it('reports invited when the response confirms the address', async () => {
        // Given an address no personal details entry holds, so the write can only carry the synthetic ID the invite
        // flow generates for it, and the invite's response data applies once the queue drains: it clears the
        // optimistic add, adds no errors and sends the real personal details for the accepted address
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 100);

        // When inviting the address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the member reads back as invited with the accountID the response carried, never the synthetic one the
        // write itself had to carry
        expect(result).toMatchObject({ok: true});
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
        const [invitedEmailsToAccountIDs] = jest.mocked(addMembersToWorkspace).mock.calls.at(0) ?? [];
        expect(Object.keys(invitedEmailsToAccountIDs ?? {})).toEqual([INVITEE_LOGIN]);
        expect(Object.values(invitedEmailsToAccountIDs ?? {})).not.toEqual([INVITEE_ACCOUNT_ID]);
    });

    it('reports not added when the entry settles with no server answer for the address', async () => {
        // Given the invite flow dropped the address before its error bookkeeping (server-side blocked-invitee
        // filtering): the success data clears the optimistic add, but no account was created and no error was returned,
        // so personal details stay optimistic
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: {pendingAction: null}}});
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
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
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
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 150);
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, buildAdminPolicy());
        }, 100);

        // When inviting into the not-yet-loaded workspace
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the tool asked the server for the policy record and waited for it, instead of failing on the absent record
        expect(openPolicyInitialPage).toHaveBeenCalledWith(POLICY_ID);
        expect(result).toMatchObject({ok: true});
        expect(openWorkspace).toHaveBeenCalledWith(POLICY_ID, [INVITEE_ACCOUNT_ID]);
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
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 100);

        // When re-inviting the same address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the leftover error from the earlier attempt does not fail a retry the server accepted
        expect(result).toMatchObject({ok: true});
        expect(result?.state?.members).toEqual([expect.objectContaining({email: INVITEE_LOGIN, status: 'invited', role: CONST.POLICY.ROLE.USER})]);
    });

    it('keeps waiting through a retry that rolls the request back and removes the optimistic member', async () => {
        // Given the member entry gone (a retry rolled the optimistic add back) while the request is queued again
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        setTimeout(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: null}});
            Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);
        }, 100);
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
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
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID, CONST.POLICY.ROLE.EDITOR);
        }, 100);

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

    it('waits for another call retrying the invite, instead of reporting the first attempt error', async () => {
        // Given a member row an earlier failed attempt left its error on, now pending again under a retry this call
        // did not send, with the retry's request queued
        await seedSignedIn(
            buildAdminPolicy({
                employeeList: {
                    ...buildAdminPolicy().employeeList,
                    [INVITEE_LOGIN]: {
                        email: INVITEE_LOGIN,
                        role: CONST.POLICY.ROLE.USER,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        errors: {[FIRST_ATTEMPT_ERROR_KEY]: 'add failed'},
                    },
                },
            }),
        );
        await Onyx.merge(ONYXKEYS.PERSISTED_REQUESTS, [ADD_MEMBERS_REQUEST]);
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
            Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, []);
        }, 100);

        // When inviting the address while that retry is in flight
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the retry's own success decides the outcome: the leftover error is treated as stale, not as a rejection
        expect(result).toMatchObject({ok: true});
        expect(result?.state?.members).toEqual([{email: INVITEE_LOGIN, accountID: INVITEE_ACCOUNT_ID, status: 'invited', role: CONST.POLICY.ROLE.USER}]);
        expect(addMembersToWorkspace).not.toHaveBeenCalled();
    });

    it('reports not added when the fresh member list the server returned lacks the address', async () => {
        // Given the invite settles locally as invited, with the server's personal details for the address arriving:
        // local state alone cannot tell an accepted invite from one the server silently dropped for a cached account.
        // The member-list read answers only by deleting the rows of addresses the server does not hold
        await seedSignedIn(buildAdminPolicy());
        mockAddMembersAction({[INVITEE_LOGIN]: INVITEE_ACCOUNT_ID});
        jest.mocked(openWorkspace).mockImplementation(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: null}});
        });
        setTimeout(() => {
            respondAccepted(INVITEE_LOGIN, INVITEE_ACCOUNT_ID);
        }, 100);

        // When inviting the address
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the read's deletion wins over the settled local row
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('did not include this address');
        expect(result?.state?.members).toEqual([expect.objectContaining({email: INVITEE_LOGIN, status: 'not added'})]);
    });

    it('reports not added for a leftover member row the fresh member list deleted, instead of reporting already', async () => {
        // Given a settled member row for the address with the server's personal details for it: an earlier dropped
        // invite could leave exactly this row behind, and only the member-list read can tell the two apart
        await seedSignedIn(buildAdminPolicy({employeeList: {...buildAdminPolicy().employeeList, [INVITEE_LOGIN]: {email: INVITEE_LOGIN, role: CONST.POLICY.ROLE.USER}}}));
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[INVITEE_ACCOUNT_ID]: {accountID: INVITEE_ACCOUNT_ID, login: INVITEE_LOGIN}});
        jest.mocked(openWorkspace).mockImplementation(() => {
            Onyx.merge(POLICY_KEY, {employeeList: {[INVITEE_LOGIN]: null}});
        });

        // When inviting that address again
        const result = await call('invite_members', {policyID: POLICY_ID, emails: [INVITEE_LOGIN]});

        // Then the leftover row is not trusted as already: the read's deletion is reported instead, and the next call
        // will see the row gone and re-invite
        expect(result?.ok).toBe(false);
        expect(result?.already).toBeUndefined();
        expect(result?.reason).toContain('did not include this address');
    });
});

describe('upgrade_workspace', () => {
    async function seedCollectWorkspace() {
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: ADMIN_LOGIN}},
            [ONYXKEYS.IS_LOADING_APP]: false,
            [POLICY_KEY]: createMock<Policy>({id: POLICY_ID, type: CONST.POLICY.TYPE.TEAM, role: CONST.POLICY.ROLE.ADMIN, owner: ADMIN_LOGIN}),
        });
    }

    function mockUpgradeResponse(type: Policy['type']) {
        jest.mocked(upgradeToCorporate).mockImplementation(() => {
            Onyx.merge(POLICY_KEY, {type: CONST.POLICY.TYPE.CORPORATE, isPendingUpgrade: true});
            setTimeout(() => {
                Onyx.merge(POLICY_KEY, {type, isPendingUpgrade: false});
            }, 1_000);
        });
    }

    it('reports success only after the server accepts the upgrade', async () => {
        // Given a Collect workspace whose upgrade the server will accept
        await seedCollectWorkspace();
        mockUpgradeResponse(CONST.POLICY.TYPE.CORPORATE);

        // When upgrading, with the optimistic Control type set but no response yet
        let settled = false;
        const pending = tools.find((tool) => tool.name === 'upgrade_workspace')?.handler({policyID: POLICY_ID});
        Promise.resolve(pending).then(() => {
            settled = true;
        });
        await jest.advanceTimersByTimeAsync(500);

        // Then the optimistic type is not reported as success, and the response is
        expect(upgradeToCorporate).toHaveBeenCalledTimes(1);
        expect(settled).toBe(false);
        await jest.runAllTimersAsync();
        expect(await pending).toEqual({ok: true, state: {policyID: POLICY_ID, type: CONST.POLICY.TYPE.CORPORATE}});
    });

    it('fails when the server rejects the upgrade and the workspace returns to Collect', async () => {
        // Given a Collect workspace whose upgrade the server will roll back
        await seedCollectWorkspace();
        mockUpgradeResponse(CONST.POLICY.TYPE.TEAM);

        // When upgrading
        const result = await call('upgrade_workspace', {policyID: POLICY_ID});

        // Then the rollback is reported as a failure
        expect(result?.ok).toBe(false);
        expect(result?.reason).toContain('rejected the upgrade');
    });
});

describe('add_personal_card', () => {
    it('reports already for a card imported under the same name, without importing again', async () => {
        // Given a signed-in user who already imported a card with this name
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: SIGNED_IN_SESSION,
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.CARD_LIST]: {[CARD_ID]: createMock<Card>({cardID: CARD_ID, bank: CONST.PERSONAL_CARDS.BANK_NAME.CSV, nameValuePairs: {cardTitle: 'QA card'}})},
        });

        // When adding a card with that name
        const result = await call('add_personal_card', {name: 'QA card'});

        // Then the existing card is reported, and no expenses are imported
        expect(result).toEqual({ok: true, already: true, state: {cardID: CARD_ID, name: 'QA card'}});
        expect(importTransactionsFromCSV).not.toHaveBeenCalled();
    });
});
