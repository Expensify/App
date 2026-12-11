import {shouldUseUpdateNetSuiteTokens} from '@libs/actions/connections';
import {
    connectPolicyToNetSuite,
    getNetSuiteSetupLink,
    updateNetSuiteFxExpenseAccount,
    updateNetSuiteSyncPeople,
    updateNetSuiteTokens,
    updateNetSuiteTravelBillingJournalPostingPreference,
    updateNetSuiteTravelBillingPayableAccount,
} from '@libs/actions/connections/NetSuiteCommands';
import * as API from '@libs/API';
import type {WriteCommand} from '@libs/API/types';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {toIndexMap} from '@libs/RuleUtils';

import {getInitialSubPageForNetsuiteTokenInput} from '@pages/workspace/accounting/netsuite/utils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {AnyOnyxData} from '@src/types/onyx/Request';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/API');

const writeSpy = jest.spyOn(API, 'write');

const MOCK_POLICY_ID = 'MOCK_POLICY_ID';
const MOCK_CREDENTIALS = {
    netSuiteAccountID: 'account-123',
    netSuiteTokenID: 'token-123',
    netSuiteTokenSecret: 'secret-123',
};

function getFirstWriteCall(): {command: WriteCommand; parameters: unknown; onyxData?: AnyOnyxData} {
    const call = writeSpy.mock.calls.at(0);
    if (!call) {
        throw new Error('API.write was not called');
    }
    const [command, parameters, onyxData] = call;
    return {command, parameters, onyxData};
}

function createPolicy(options: {isAuthError?: boolean; verified?: boolean; tokenID?: string; authType?: typeof CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2}): OnyxEntry<Policy> {
    return createMock<Policy>({
        id: MOCK_POLICY_ID,
        connections: {
            netsuite: {
                verified: options.verified ?? false,
                tokenID: options.tokenID,
                config: {authType: options.authType},
                lastSync: {
                    isAuthenticationError: options.isAuthError ?? false,
                },
            },
        },
    });
}

describe('actions/connections/NetSuite', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('getNetSuiteSetupLink', () => {
        it('builds a ConnectPolicyToNetSuiteOAuth URL carrying the policyID and account ID', () => {
            const setupLink = getNetSuiteSetupLink(MOCK_POLICY_ID, MOCK_CREDENTIALS.netSuiteAccountID);

            expect(setupLink).toContain(`api/${READ_COMMANDS.CONNECT_POLICY_TO_NETSUITE_OAUTH}?`);

            const params = new URLSearchParams(setupLink.slice(setupLink.indexOf('?') + 1));
            expect(params.get('policyID')).toBe(MOCK_POLICY_ID);
            expect(params.get('netSuiteAccountID')).toBe(MOCK_CREDENTIALS.netSuiteAccountID);
        });

        it('only builds the link, since the OAuth handoff happens over a browser redirect', () => {
            getNetSuiteSetupLink(MOCK_POLICY_ID, MOCK_CREDENTIALS.netSuiteAccountID);

            expect(writeSpy).not.toHaveBeenCalled();
        });

        it('appends isMigration=true to the URL when migrating a TBA connection to OAuth', () => {
            // Given a migration scenario
            const setupLink = getNetSuiteSetupLink(MOCK_POLICY_ID, MOCK_CREDENTIALS.netSuiteAccountID, true);

            // When we inspect the URL params
            const params = new URLSearchParams(setupLink.slice(setupLink.indexOf('?') + 1));

            // Then isMigration is present
            expect(params.get('isMigration')).toBe('true');
        });

        it('omits isMigration from the URL for a fresh connection', () => {
            // Given a fresh (non-migration) connection
            const setupLink = getNetSuiteSetupLink(MOCK_POLICY_ID, MOCK_CREDENTIALS.netSuiteAccountID);

            // When we inspect the URL params
            const params = new URLSearchParams(setupLink.slice(setupLink.indexOf('?') + 1));

            // Then isMigration is absent
            expect(params.has('isMigration')).toBe(false);
        });
    });

    describe('connectPolicyToNetSuite', () => {
        it('writes the ConnectPolicyToNetSuite command', () => {
            connectPolicyToNetSuite(MOCK_POLICY_ID, MOCK_CREDENTIALS);

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.CONNECT_POLICY_TO_NETSUITE);
        });

        it('passes the policyID and credentials as parameters', () => {
            connectPolicyToNetSuite(MOCK_POLICY_ID, MOCK_CREDENTIALS);

            const call = writeSpy.mock.calls.at(0);
            expect(call).toBeDefined();
            const params = call?.[1];
            expect(params).toEqual({
                policyID: MOCK_POLICY_ID,
                ...MOCK_CREDENTIALS,
            });
        });

        it('sets optimistic sync progress data', () => {
            connectPolicyToNetSuite(MOCK_POLICY_ID, MOCK_CREDENTIALS);

            const {onyxData} = getFirstWriteCall();
            const optimisticUpdate = onyxData?.optimisticData?.at(0);

            expect(optimisticUpdate?.onyxMethod).toBe(Onyx.METHOD.MERGE);
            expect(optimisticUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${MOCK_POLICY_ID}`);
            expect(optimisticUpdate?.value).toEqual(
                expect.objectContaining({
                    stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.NETSUITE_SYNC_CONNECTION,
                    connectionName: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
                }),
            );
        });
    });

    describe('updateNetSuiteTokens', () => {
        it('writes the UpdateNetSuiteTokens command', () => {
            updateNetSuiteTokens(MOCK_POLICY_ID, MOCK_CREDENTIALS);

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_NETSUITE_TOKENS);
        });

        it('passes the policyID and credentials as parameters', () => {
            updateNetSuiteTokens(MOCK_POLICY_ID, MOCK_CREDENTIALS);

            const call = writeSpy.mock.calls.at(0);
            expect(call).toBeDefined();
            const params = call?.[1];
            expect(params).toEqual({
                policyID: MOCK_POLICY_ID,
                ...MOCK_CREDENTIALS,
            });
        });

        it('sets optimistic sync progress data', () => {
            updateNetSuiteTokens(MOCK_POLICY_ID, MOCK_CREDENTIALS);

            const {onyxData} = getFirstWriteCall();
            const optimisticUpdate = onyxData?.optimisticData?.at(0);

            expect(optimisticUpdate?.onyxMethod).toBe(Onyx.METHOD.MERGE);
            expect(optimisticUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${MOCK_POLICY_ID}`);
            expect(optimisticUpdate?.value).toEqual(
                expect.objectContaining({
                    stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.NETSUITE_SYNC_CONNECTION,
                    connectionName: CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
                }),
            );
        });
    });

    describe('shouldUseUpdateNetSuiteTokens', () => {
        it('returns false for unverified connection with auth error (regression case)', () => {
            const policy = createPolicy({isAuthError: true, verified: false});
            expect(shouldUseUpdateNetSuiteTokens(policy)).toBe(false);
        });

        it('returns true for verified connection with auth error', () => {
            const policy = createPolicy({isAuthError: true, verified: true});
            expect(shouldUseUpdateNetSuiteTokens(policy)).toBe(true);
        });

        it('returns false when there is no auth error', () => {
            const policy = createPolicy({isAuthError: false, verified: true});
            expect(shouldUseUpdateNetSuiteTokens(policy)).toBe(false);
        });

        it('returns false when policy is undefined', () => {
            expect(shouldUseUpdateNetSuiteTokens(undefined)).toBe(false);
        });

        it('returns false for unverified connection without auth error', () => {
            const policy = createPolicy({isAuthError: false, verified: false});
            expect(shouldUseUpdateNetSuiteTokens(policy)).toBe(false);
        });
    });

    describe('updateNetSuiteTravelBillingPayableAccount', () => {
        it('writes the UpdateNetSuiteTravelBillingPayableAccount command with the bankAccountID', () => {
            updateNetSuiteTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_NETSUITE_TRAVEL_BILLING_PAYABLE_ACCOUNT);

            const call = writeSpy.mock.calls.at(0);

            expect(call?.[1]).toEqual(expect.objectContaining({bankAccountID: 'account-123', policyID: MOCK_POLICY_ID}));
        });

        it('merges travelInvoicingPayableAccountID optimistically onto the NetSuite options config', () => {
            updateNetSuiteTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const optimisticUpdate = onyxData?.optimisticData?.at(0);
            expect(optimisticUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`);

            expect(optimisticUpdate?.value).toEqual(
                expect.objectContaining({
                    connections: expect.objectContaining({
                        netsuite: expect.objectContaining({
                            options: expect.objectContaining({
                                config: expect.objectContaining({
                                    [CONST.NETSUITE_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]: 'account-123',
                                }),
                            }),
                        }),
                    }),
                }),
            );
        });
    });

    describe('updateNetSuiteTravelBillingJournalPostingPreference', () => {
        it('writes the UpdateNetSuiteTravelBillingJournalPostingPreference command with the posting preference', () => {
            updateNetSuiteTravelBillingJournalPostingPreference(
                MOCK_POLICY_ID,
                CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE,
                CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE,
            );

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_NETSUITE_TRAVEL_BILLING_JOURNAL_POSTING_PREFERENCE);

            const call = writeSpy.mock.calls.at(0);
            expect(call?.[1]).toEqual(
                expect.objectContaining({
                    policyID: MOCK_POLICY_ID,
                    value: CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE,
                }),
            );
        });

        it('merges travelInvoicingJournalPostingPreference optimistically onto the NetSuite options config', () => {
            updateNetSuiteTravelBillingJournalPostingPreference(
                MOCK_POLICY_ID,
                CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE,
                CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE,
            );

            const {onyxData} = getFirstWriteCall();
            const optimisticUpdate = onyxData?.optimisticData?.at(0);
            expect(optimisticUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`);

            expect(optimisticUpdate?.value).toEqual(
                expect.objectContaining({
                    connections: expect.objectContaining({
                        netsuite: expect.objectContaining({
                            options: expect.objectContaining({
                                config: expect.objectContaining({
                                    [CONST.NETSUITE_CONFIG.TRAVEL_BILLING_JOURNAL_POSTING_PREFERENCE]: CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE,
                                }),
                            }),
                        }),
                    }),
                }),
            );
        });

        it('reverts travelInvoicingJournalPostingPreference to the old value on failure', () => {
            updateNetSuiteTravelBillingJournalPostingPreference(
                MOCK_POLICY_ID,
                CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE,
                CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE,
            );

            const {onyxData} = getFirstWriteCall();
            const failureUpdate = onyxData?.failureData?.at(0);
            expect(failureUpdate?.value).toEqual(
                expect.objectContaining({
                    connections: expect.objectContaining({
                        netsuite: expect.objectContaining({
                            options: expect.objectContaining({
                                config: expect.objectContaining({
                                    [CONST.NETSUITE_CONFIG.TRAVEL_BILLING_JOURNAL_POSTING_PREFERENCE]: CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE,
                                }),
                            }),
                        }),
                    }),
                }),
            );
        });
    });

    describe('updateNetSuiteFxExpenseAccount', () => {
        it('writes the UpdateNetSuiteFxExpenseAccount command with the selected account', () => {
            updateNetSuiteFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_NETSUITE_FX_EXPENSE_ACCOUNT);

            const call = writeSpy.mock.calls.at(0);
            expect(call?.[1]).toEqual(expect.objectContaining({policyID: MOCK_POLICY_ID, value: 'account-123'}));
        });

        it('merges fxExpenseAccount optimistically onto the NetSuite options config', () => {
            updateNetSuiteFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const optimisticUpdate = onyxData?.optimisticData?.at(0);
            expect(optimisticUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`);

            expect(optimisticUpdate?.value).toEqual(
                expect.objectContaining({
                    connections: expect.objectContaining({
                        netsuite: expect.objectContaining({
                            options: expect.objectContaining({
                                config: expect.objectContaining({
                                    [CONST.NETSUITE_CONFIG.FX_EXPENSE_ACCOUNT]: 'account-123',
                                }),
                            }),
                        }),
                    }),
                }),
            );
        });

        it('reverts fxExpenseAccount to the old value on failure', () => {
            updateNetSuiteFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const failureUpdate = onyxData?.failureData?.at(0);
            expect(failureUpdate?.value).toEqual(
                expect.objectContaining({
                    connections: expect.objectContaining({
                        netsuite: expect.objectContaining({
                            options: expect.objectContaining({
                                config: expect.objectContaining({
                                    [CONST.NETSUITE_CONFIG.FX_EXPENSE_ACCOUNT]: 'old-account',
                                }),
                            }),
                        }),
                    }),
                }),
            );
        });
    });

    describe('getInitialSubPageForNetsuiteTokenInput', () => {
        const PAGE_NAME = CONST.NETSUITE_CONFIG.TOKEN_INPUT.PAGE_NAME;

        it('lands on INSTALL for a fresh connection (no existing connection)', () => {
            // Given a policy with no NetSuite connection
            // When determining the initial sub-page
            // Then the wizard starts at the beginning
            expect(getInitialSubPageForNetsuiteTokenInput(undefined)).toBe(PAGE_NAME.INSTALL);
        });

        it('lands on INSTALL for a TBA connection without an auth error', () => {
            // Given an existing TBA connection (tokenID present) that is healthy
            const policy = createPolicy({tokenID: 'encrypted-token', isAuthError: false});

            // When determining the initial sub-page
            // Then the migration wizard starts at INSTALL so the user installs the OAuth bundle
            expect(getInitialSubPageForNetsuiteTokenInput(policy)).toBe(PAGE_NAME.INSTALL);
        });

        it('lands on INSTALL for a TBA connection with an auth error', () => {
            // Given an existing TBA connection (tokenID present) that has an auth error
            const policy = createPolicy({tokenID: 'encrypted-token', isAuthError: true});

            // When determining the initial sub-page
            // Then the migration wizard still starts at INSTALL, not CREDENTIALS,
            // because TBA reconnects migrate through the full OAuth wizard
            expect(getInitialSubPageForNetsuiteTokenInput(policy)).toBe(PAGE_NAME.INSTALL);
        });

        it('lands on CREDENTIALS for an OAuth connection with an auth error', () => {
            // Given an existing OAuth connection (no tokenID) that has an auth error
            const policy = createPolicy({tokenID: '', isAuthError: true});

            // When determining the initial sub-page
            // Then the user is sent directly to re-enter their credentials
            expect(getInitialSubPageForNetsuiteTokenInput(policy)).toBe(PAGE_NAME.CREDENTIALS);
        });

        it('lands on CREDENTIALS for an OAuth connection without an auth error', () => {
            // Given a healthy OAuth connection (no tokenID, no auth error)
            const policy = createPolicy({tokenID: '', isAuthError: false, authType: CONST.NETSUITE_CONFIG.AUTH_TYPE.OAUTH2});

            // When determining the initial sub-page
            // Then the wizard skips the OAuth setup steps, because the admin either authenticates again or switches to TBA from CREDENTIALS
            expect(getInitialSubPageForNetsuiteTokenInput(policy)).toBe(PAGE_NAME.CREDENTIALS);
        });
    });

    describe('updateNetSuiteSyncPeople', () => {
        const approvalWorkflowRuleKey = `${ONYXKEYS.COLLECTION.RULE}1`;
        const approvalWorkflowRule: Rule = {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: MOCK_POLICY_ID,
            triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
            filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: 'submitter@example.com'},
            actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@example.com'}]),
        };

        function isRuleUpdate(update: {key: string}) {
            return update.key.startsWith(ONYXKEYS.COLLECTION.RULE);
        }

        it("deletes the workspace's approval workflow rules when employee import takes over the approvers", () => {
            // Given a workspace whose reports an approval workflow rule routes
            // When employee import is turned on in an approval mode where NetSuite sets the approvers, so the backend deletes the rules
            updateNetSuiteSyncPeople(MOCK_POLICY_ID, true, {[approvalWorkflowRuleKey]: approvalWorkflowRule});

            // Then the request tells the backend the admin confirmed deleting the rules, so it deletes them
            const {command, parameters, onyxData} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_NETSUITE_SYNC_PEOPLE);
            expect(parameters).toEqual({policyID: MOCK_POLICY_ID, enabled: true, hasConfirmedApprovalWorkflowRulesDeletion: true});

            // And the rule stops routing while the request is pending, and it is gone once the request succeeds or back if it fails
            expect(onyxData?.optimisticData).toContainEqual({
                onyxMethod: Onyx.METHOD.MERGE,
                key: approvalWorkflowRuleKey,
                value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null},
            });
            expect(onyxData?.successData).toContainEqual({onyxMethod: Onyx.METHOD.SET, key: approvalWorkflowRuleKey, value: null});
            expect(onyxData?.failureData).toContainEqual({
                onyxMethod: Onyx.METHOD.SET,
                key: approvalWorkflowRuleKey,
                value: expect.objectContaining({...approvalWorkflowRule, pendingAction: null}),
            });
        });

        it("leaves the workspace's approval workflow rules alone when the change doesn't take over the approvers", () => {
            // Given a change that leaves the approvers to the workspace, like turning employee import off or importing in Configure manually
            // When it is saved without rules to delete
            updateNetSuiteSyncPeople(MOCK_POLICY_ID, false);

            // Then the request only updates the setting, since the backend keeps the rules too, and it doesn't confirm deleting
            // rules, so the backend rejects it if it would delete rules this device never warned about
            const {parameters, onyxData} = getFirstWriteCall();
            expect(parameters).toEqual({policyID: MOCK_POLICY_ID, enabled: false, hasConfirmedApprovalWorkflowRulesDeletion: false});
            expect(onyxData?.optimisticData?.some(isRuleUpdate)).toBe(false);
            expect(onyxData?.successData?.some(isRuleUpdate)).toBe(false);
            expect(onyxData?.failureData?.some(isRuleUpdate)).toBe(false);
        });
    });
});
