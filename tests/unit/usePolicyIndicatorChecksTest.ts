import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import usePolicyIndicatorChecks from '@hooks/usePolicyIndicatorChecks';

import {toIndexMap} from '@libs/RuleUtils';
import * as WorkflowUtils from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import initOnyxDerivedValues from '@src/libs/actions/OnyxDerived';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain, DomainAccountMergeRequestsToReview, Policy, PolicyDataLoadingState, Rule} from '@src/types/onyx';
import type {CustomUnit} from '@src/types/onyx/Policy';
import {toCollectionDataSet} from '@src/types/utils/CollectionDataSet';

import type {OnyxInputValue, OnyxMultiSetInput} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import createUKFuelRateTaxPolicy from '../utils/createUKFuelRateTaxPolicy';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const userID = 'admin@expensify.com';
const otherUserID = 'employee@example.com';

const WORKSPACE = {
    policyID: '1',
    policyAccountID: 12345,
    policyName: 'Test Workspace',
};

// The backend stores custom-unit errors under the reserved `customUnits.errors` key, although the typed policy map models valid custom units only.
type CustomUnitErrorMap = NonNullable<CustomUnit['errors']>;
type PolicyCollectionKey = `${typeof ONYXKEYS.COLLECTION.POLICY}${string}`;
type PolicyWithCustomUnitError = Omit<Policy, 'customUnits'> & {customUnits: {errors: CustomUnitErrorMap}};
type MalformedPolicyCollectionDataSet = Record<PolicyCollectionKey, OnyxInputValue<PolicyWithCustomUnitError>>;

function createCustomUnitErrorFixture(customUnitError: string): CustomUnitErrorMap {
    return {customUnitError};
}

function createPolicyCollectionDataSet(policy: Policy) {
    return toCollectionDataSet(ONYXKEYS.COLLECTION.POLICY, [policy], (item) => item.id);
}

/** Marks the policies' full member lists as loaded, so an approver missing from them counts as removed. */
function createMembersLoadedDataSet(policyIDs: string[]): Record<`${typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${string}`, PolicyDataLoadingState> {
    return Object.fromEntries(policyIDs.map((policyID) => [`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${policyID}`, {hasOnceLoaded: true}]));
}

function createNonMemberApproverPolicy(policyID: string) {
    return createMock<Policy>({
        id: policyID,
        name: WORKSPACE.policyName,
        type: CONST.POLICY.TYPE.CORPORATE,
        owner: userID,
        role: 'admin',
        approver: userID,
        approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
        employeeList: {
            [userID]: {email: userID, role: CONST.POLICY.ROLE.ADMIN, submitsTo: userID},
            [otherUserID]: {email: otherUserID, role: CONST.POLICY.ROLE.USER, submitsTo: 'removed@example.com'},
        },
    });
}

/** A submit rule and its matching approve rule, the pair the multiple-approvers builder writes for a `submitter -> approver` workflow. */
function createApprovalWorkflowRuleDataSet(policyID: string, submitter: string, approver: string): Record<`${typeof ONYXKEYS.COLLECTION.RULE}${string}`, Rule> {
    return {
        [`${ONYXKEYS.COLLECTION.RULE}${policyID}_submit`]: {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: policyID,
            triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_SUBMIT]),
            filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [submitter]},
            actions: toIndexMap([{name: CONST.RULES.ACTIONS.FORWARD_TO, approver}]),
        },
        [`${ONYXKEYS.COLLECTION.RULE}${policyID}_approve`]: {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: policyID,
            triggers: toIndexMap([CONST.RULES.TRIGGERS.REPORT_APPROVE]),
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: [submitter]},
                right: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TO, right: approver},
            },
            actions: toIndexMap([{name: CONST.RULES.ACTIONS.APPROVE_REPORT}]),
        },
    };
}

function BetasWrapper({children}: {children: React.ReactNode}) {
    return React.createElement(OnyxListItemProvider, null, children);
}

describe('usePolicyIndicatorChecks', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        initOnyxDerivedValues();
    });

    describe('policy error statuses', () => {
        let checkSpy: jest.SpyInstance | undefined;

        afterEach(() => {
            checkSpy?.mockRestore();
            checkSpy = undefined;
        });

        it.each([false, true])('returns the fuel VAT warning status unless dismissed: %s', async (isDismissed) => {
            // Given an admin workspace with an invalid fuel-band tax mapping
            const policy = createUKFuelRateTaxPolicy();
            const attributes = policy.customUnits?.distance.attributes;
            if (!attributes) {
                throw new Error('Expected distance attributes');
            }
            attributes.isUKFuelRateTaxErrorDismissed = isDismissed;
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(policy),
                    [ONYXKEYS.CARD_LIST]: {},
                });
                await waitForBatchedUpdatesWithAct();
            });
            // When the Workspaces tab checks policy indicators
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();
            // Then the warning leads to this workspace, until it is dismissed
            expect(result.current.policyErrorStatus).toBe(isDismissed ? undefined : CONST.INDICATOR_STATUS.HAS_UK_FUEL_RATE_TAX_ERROR);
            expect(result.current.indicatorPolicyID).toBe(isDismissed ? undefined : policy.id);
        });
        it('returns HAS_POLICY_ERRORS when policy has errors', async () => {
            await act(async () => {
                const policyCollectionDataSet = createPolicyCollectionDataSet(
                    createMock<Policy>({
                        id: WORKSPACE.policyID,
                        name: WORKSPACE.policyName,
                        owner: userID,
                        role: 'admin',
                        policyAccountID: WORKSPACE.policyAccountID,
                        errors: {policyError: 'Something went wrong'},
                    }),
                );
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...policyCollectionDataSet,
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it.each([CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, null])('tracks report field failure and dismissal after mounting: %s', async (pendingAction) => {
            // Given an admin workspace with no shared errors and an error-free field
            const policy = createMock<Policy>({
                id: WORKSPACE.policyID,
                name: WORKSPACE.policyName,
                type: CONST.POLICY.TYPE.CORPORATE,
                owner: userID,
                role: CONST.POLICY.ROLE.ADMIN,
                fieldList: {test: {pendingAction}},
            });
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(policy),
                    [ONYXKEYS.CARD_LIST]: {},
                });
                await waitForBatchedUpdatesWithAct();
            });
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();
            expect(result.current.policyErrorStatus).toBeUndefined();

            // When an offline save fails after the indicator has already mounted
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {fieldList: {test: {errors: {save: 'Field save failed'}}}});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the cached policy check refreshes and points to the affected workspace
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(policy.id);

            // When another field also fails and only the first error is dismissed
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {
                    fieldList: {test: {errors: null}, other: {errors: {save: 'Another field failed'}}},
                });
                await waitForBatchedUpdatesWithAct();
            });

            // Then the remaining failure keeps the indicator visible
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS);

            // When the last failed field is removed
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, {fieldList: {other: null}});
                await waitForBatchedUpdatesWithAct();
            });

            // Then no stale workspace error indicator remains
            expect(result.current.policyErrorStatus).toBeUndefined();
            expect(result.current.indicatorPolicyID).toBeUndefined();
        });

        it('returns HAS_CUSTOM_UNITS_ERROR when custom units have errors', async () => {
            await act(async () => {
                const customUnitErrorPolicy = createMock<PolicyWithCustomUnitError>({
                    id: WORKSPACE.policyID,
                    name: WORKSPACE.policyName,
                    owner: userID,
                    role: 'admin',
                    policyAccountID: WORKSPACE.policyAccountID,
                    customUnits: {errors: createCustomUnitErrorFixture('Invalid custom unit')},
                });
                const customUnitErrorDataSet: MalformedPolicyCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.POLICY}${WORKSPACE.policyID}`]: customUnitErrorPolicy,
                };
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...customUnitErrorDataSet,
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_CUSTOM_UNITS_ERROR);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('returns HAS_EMPLOYEE_LIST_ERROR when employee list has errors', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            employeeList: {
                                [otherUserID]: {
                                    email: otherUserID,
                                    errors: {employeeError: 'Employee error'},
                                },
                            },
                        }),
                    ),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_EMPLOYEE_LIST_ERROR);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('returns HAS_SYNC_ERRORS when sync has errors', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            connections: {
                                quickbooksOnline: {
                                    lastSync: {
                                        errorMessage: 'Sync failed',
                                        isSuccessful: false,
                                        errorDate: new Date().toISOString(),
                                    },
                                },
                            },
                        }),
                    ),
                    [`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${WORKSPACE.policyID}` as const]: {
                        stageInProgress: null,
                        connectionName: 'quickbooksOnline',
                    },
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('returns HAS_REIMBURSEMENT_EXPORT_ERROR when QBO export has errors', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            connections: {
                                quickbooksOnline: {
                                    config: {
                                        reimbursableExpensesExportDestination: CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL,
                                        reimbursableExpensesAccount: undefined,
                                    },
                                },
                            },
                        }),
                    ),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_EXPORT_ERROR);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('returns HAS_UBER_CREDENTIALS_ERROR when Uber credentials have errors', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            receiptPartners: {
                                uber: {error: 'Invalid Uber credentials'},
                            },
                        }),
                    ),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_UBER_CREDENTIALS_ERROR);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('returns HAS_POLICY_ADMIN_CARD_FEED_ERRORS when admin has card feed errors', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                        }),
                    ),
                    [ONYXKEYS.CARD_LIST]: {
                        card1: {
                            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                            fundID: String(WORKSPACE.policyAccountID),
                            lastScrapeResult: 403,
                        },
                    },
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ADMIN_CARD_FEED_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('defers HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER until the workspace members have loaded', async () => {
            // Given an advanced-approval workspace summary cannot establish whether an absent approver was removed
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            type: CONST.POLICY.TYPE.CORPORATE,
                            owner: userID,
                            role: 'admin',
                            approver: userID,
                            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
                            policyAccountID: WORKSPACE.policyAccountID,
                            employeeList: {
                                [userID]: {email: userID, role: CONST.POLICY.ROLE.ADMIN, submitsTo: userID},
                                [otherUserID]: {email: otherUserID, role: CONST.POLICY.ROLE.USER, submitsTo: 'removed@example.com'},
                            },
                        }),
                    ),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            // When the policy indicator checks run before the member request finishes
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();
            expect(result.current.policyErrorStatus).toBeUndefined();

            // When the full member list loads and the approver really is absent
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE}${WORKSPACE.policyID}`, {hasOnceLoaded: true});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the Workspaces tab gets the red dot for that workspace, matching the flagged card on its Workflows page
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('links the non-member approver red dot to the first flagged workspace in collection order', async () => {
            // Given two workspaces that both have a member submitting to a removed approver
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...toCollectionDataSet(ONYXKEYS.COLLECTION.POLICY, [createNonMemberApproverPolicy('1'), createNonMemberApproverPolicy('2')], (item) => item.id),
                    ...createMembersLoadedDataSet(['1', '2']),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            // When the policy indicator checks run
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            // Then the dot links to the first one, the same workspace the check picked before it moved into a selector
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER);
            expect(result.current.indicatorPolicyID).toBe('1');
        });

        it('drops the non-member approver red dot when the signed-in user can no longer edit approvals', async () => {
            // Given an admin who sees the red dot for a workspace with a removed approver
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(createNonMemberApproverPolicy(WORKSPACE.policyID)),
                    ...createMembersLoadedDataSet([WORKSPACE.policyID]),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER);

            // When the session switches to a regular member, with no change to the workspace itself
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {email: otherUserID});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the dot goes away, because the check reruns when the login it depends on changes
            expect(result.current.policyErrorStatus).toBeUndefined();
        });

        it('does not rebuild approval workflows when the hook re-renders without any data change', async () => {
            // Given a workspace with a removed approver, so the check builds its approval workflows
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(createNonMemberApproverPolicy(WORKSPACE.policyID)),
                    ...createMembersLoadedDataSet([WORKSPACE.policyID]),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
            checkSpy = jest.spyOn(WorkflowUtils, 'hasApprovalWorkflowWithNonMemberApprover');
            const {rerender} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();
            expect(checkSpy).toHaveBeenCalled();
            checkSpy.mockClear();

            // When the hook re-renders, like the Workspaces tab button does on every tab switch
            rerender({});
            await waitForBatchedUpdatesWithAct();

            // Then the heavy check doesn't run again, since none of its inputs changed
            expect(checkSpy).not.toHaveBeenCalled();
        });

        it('flags the workspace whose own approval rules route to a removed approver when the multiple-approvers beta is on', async () => {
            // Given two workspaces whose member lists route only to members, so only the rules can flag them,
            // and only the second workspace's rules forward to someone who isn't a member
            const createRulesOnlyPolicy = (policyID: string) =>
                createMock<Policy>({
                    ...createNonMemberApproverPolicy(policyID),
                    employeeList: {
                        [userID]: {email: userID, role: CONST.POLICY.ROLE.ADMIN, submitsTo: userID},
                        [otherUserID]: {email: otherUserID, role: CONST.POLICY.ROLE.USER, submitsTo: userID},
                    },
                });
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    [ONYXKEYS.BETAS]: [CONST.BETAS.MULTIPLE_APPROVERS],
                    ...toCollectionDataSet(ONYXKEYS.COLLECTION.POLICY, [createRulesOnlyPolicy('1'), createRulesOnlyPolicy('2')], (item) => item.id),
                    ...createMembersLoadedDataSet(['1', '2']),
                    ...createApprovalWorkflowRuleDataSet('1', otherUserID, userID),
                    ...createApprovalWorkflowRuleDataSet('2', otherUserID, 'removed@example.com'),
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            // When the indicator checks run with the beta on
            const {result} = renderHook(() => usePolicyIndicatorChecks(), {wrapper: BetasWrapper});
            await waitForBatchedUpdatesWithAct();

            // Then the dot points at the second workspace, because each workspace is checked against its own rules only
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER);
            expect(result.current.indicatorPolicyID).toBe('2');
        });
    });

    describe('policy info statuses', () => {
        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('returns HAS_MERGE_HR_SETUP_NEEDED when merge HR setup is needed', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            connections: {
                                [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                                    config: {integration: 'workday'},
                                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                                },
                            },
                        }),
                    ),
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBeUndefined();
            expect(result.current.policyInfoStatus).toBe(CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });

        it('does not return HAS_MERGE_HR_SETUP_NEEDED for non-admin users', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: otherUserID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'user',
                            policyAccountID: WORKSPACE.policyAccountID,
                            connections: {
                                [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                                    config: {integration: 'workday'},
                                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                                },
                            },
                        }),
                    ),
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyInfoStatus).toBeUndefined();
            expect(result.current.indicatorPolicyID).toBeUndefined();
        });
    });

    describe('domain error statuses', () => {
        const requesterAccountID = 777;
        const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}domain1` as const;
        const domainErrorsKey = `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}domain1` as const;

        const createDomainFixture = (domainAdminRequesters: Domain['domain_adminRequesters']): Domain => ({
            validated: true,
            accountID: 1,
            email: 'domain.com',
            // eslint-disable-next-line hosted/naming-convention
            domain_defaultSecurityGroupID: '',
            // eslint-disable-next-line hosted/naming-convention
            domain_adminRequesters: domainAdminRequesters,
        });

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('returns HAS_DOMAIN_ERRORS when domain has errors', async () => {
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}domain1` as const, {
                    errors: {domainError: 'Domain error'},
                });
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.domainErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_DOMAIN_ERRORS);
        });

        it('returns HAS_DOMAIN_ERRORS for an adminship request error while that request is still pending', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [domainKey]: createDomainFixture({[requesterAccountID]: 'read'}),
                    [domainErrorsKey]: {adminshipRequesterErrors: {[requesterAccountID]: {errors: {timestamp: 'Approve error'}}}},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.domainErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_DOMAIN_ERRORS);
        });

        it('does not return HAS_DOMAIN_ERRORS once the request is gone, since no row is left to dismiss the error from', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [domainKey]: createDomainFixture({}),
                    [domainErrorsKey]: {adminshipRequesterErrors: {[requesterAccountID]: {errors: {timestamp: 'Approve error'}}}},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.domainErrorStatus).toBeUndefined();
        });
    });

    describe('domain info statuses', () => {
        const domainAdminAccountID = 555;
        const requesterAccountID = 777;
        const domainAccountID = 1;
        const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}domain1` as const;
        const domainPendingActionsKey = `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}domain1` as const;
        const reviewableMergeRequestsKey = `${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}domain1` as const;
        const reviewableMergeRequests: DomainAccountMergeRequestsToReview = {
            request1: {
                requestID: 'request1',
                requesterAccountID,
                sourceAccountID: 2,
                targetAccountID: 3,
                sourceDomainAccountID: 99,
                targetDomainAccountID: domainAccountID,
                createdAt: '2026-11-20T00:00:00Z',
            },
        };

        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('returns HAS_PENDING_DOMAIN_ADMIN_REQUESTS when the current user is a domain admin with pending requests', async () => {
            const domainWithAdmin: Domain = {
                validated: true,
                accountID: domainAccountID,
                email: 'domain.com',
                // eslint-disable-next-line hosted/naming-convention
                domain_defaultSecurityGroupID: '',
                // eslint-disable-next-line hosted/naming-convention
                domain_adminRequesters: {[requesterAccountID]: 'read'},
            };
            Reflect.set(domainWithAdmin, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${domainAdminAccountID}`, domainAdminAccountID);

            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {accountID: domainAdminAccountID, email: userID},
                    [domainKey]: domainWithAdmin,
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.domainInfoStatus).toBe(CONST.INDICATOR_STATUS.HAS_PENDING_DOMAIN_ADMIN_REQUESTS);
        });

        it('does not return an indicator when the last pending request has been denied but the decline has not landed yet', async () => {
            const domainWithAdmin: Domain = {
                validated: true,
                accountID: domainAccountID,
                email: 'domain.com',
                // eslint-disable-next-line hosted/naming-convention
                domain_defaultSecurityGroupID: '',
                // eslint-disable-next-line hosted/naming-convention
                domain_adminRequesters: {[requesterAccountID]: 'read'},
            };
            Reflect.set(domainWithAdmin, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${domainAdminAccountID}`, domainAdminAccountID);

            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {accountID: domainAdminAccountID, email: userID},
                    [domainKey]: domainWithAdmin,
                    [domainPendingActionsKey]: {
                        adminshipRequester: {[requesterAccountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                    },
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.domainInfoStatus).toBeUndefined();
        });

        it('does not return an indicator when the current user is only a requester, not a domain admin', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {accountID: requesterAccountID, email: otherUserID},
                    [domainKey]: {
                        validated: true,
                        accountID: domainAccountID,
                        email: 'domain.com',
                        // eslint-disable-next-line hosted/naming-convention
                        domain_defaultSecurityGroupID: '',
                        // eslint-disable-next-line hosted/naming-convention
                        domain_adminRequesters: {[requesterAccountID]: 'read'},
                    },
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.domainInfoStatus).toBeUndefined();
        });

        it('returns HAS_PENDING_DOMAIN_ACCOUNT_MERGE_REQUESTS when a domain admin has a reviewable merge request and the beta is on', async () => {
            // Given a domain the current user administers that carries a reviewable merge request, with the merge beta on
            const domainWithAdmin: Domain = {
                validated: true,
                accountID: domainAccountID,
                email: 'domain.com',
                // eslint-disable-next-line hosted/naming-convention
                domain_defaultSecurityGroupID: '',
            };
            Reflect.set(domainWithAdmin, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${domainAdminAccountID}`, domainAdminAccountID);

            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {accountID: domainAdminAccountID, email: userID},
                    [ONYXKEYS.BETAS]: [CONST.BETAS.MERGE_DOMAIN_ACCOUNTS],
                    [domainKey]: domainWithAdmin,
                    [reviewableMergeRequestsKey]: reviewableMergeRequests,
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            // When the indicator checks run for that admin
            const {result} = renderHook(() => usePolicyIndicatorChecks(), {wrapper: BetasWrapper});
            await waitForBatchedUpdatesWithAct();

            // Then the workspaces-tab info status reports the pending merge approval, so its green dot shows
            expect(result.current.domainInfoStatus).toBe(CONST.INDICATOR_STATUS.HAS_PENDING_DOMAIN_ACCOUNT_MERGE_REQUESTS);
        });

        it('does not return a merge indicator when the beta is off even if a reviewable merge request exists', async () => {
            // Given the same administered domain and reviewable merge request but without the merge beta
            const domainWithAdmin: Domain = {
                validated: true,
                accountID: domainAccountID,
                email: 'domain.com',
                // eslint-disable-next-line hosted/naming-convention
                domain_defaultSecurityGroupID: '',
            };
            Reflect.set(domainWithAdmin, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${domainAdminAccountID}`, domainAdminAccountID);

            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {accountID: domainAdminAccountID, email: userID},
                    [domainKey]: domainWithAdmin,
                    [reviewableMergeRequestsKey]: reviewableMergeRequests,
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            // When the indicator checks run with the beta gated off
            const {result} = renderHook(() => usePolicyIndicatorChecks(), {wrapper: BetasWrapper});
            await waitForBatchedUpdatesWithAct();

            // Then no merge info status is reported, so the beta gates the indicator
            expect(result.current.domainInfoStatus).toBeUndefined();
        });
    });

    describe('no errors', () => {
        beforeAll(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                        }),
                    ),
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('returns undefined for all statuses', async () => {
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBeUndefined();
            expect(result.current.policyInfoStatus).toBeUndefined();
            expect(result.current.domainErrorStatus).toBeUndefined();
            expect(result.current.indicatorPolicyID).toBeUndefined();
        });
    });

    describe('missing data', () => {
        beforeAll(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('handles missing data gracefully', async () => {
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBeUndefined();
            expect(result.current.policyInfoStatus).toBeUndefined();
            expect(result.current.domainErrorStatus).toBeUndefined();
            expect(result.current.indicatorPolicyID).toBeUndefined();
        });
    });

    describe('error priority', () => {
        beforeAll(async () => {
            await act(async () => {
                const customUnitErrorPolicy = createMock<PolicyWithCustomUnitError>({
                    id: WORKSPACE.policyID,
                    name: WORKSPACE.policyName,
                    owner: userID,
                    role: 'admin',
                    policyAccountID: WORKSPACE.policyAccountID,
                    errors: {policyError: 'Policy error'},
                    customUnits: {errors: createCustomUnitErrorFixture('Custom unit error')},
                    employeeList: {
                        [otherUserID]: {
                            email: otherUserID,
                            errors: {employeeError: 'Employee error'},
                        },
                    },
                });
                const customUnitErrorDataSet: MalformedPolicyCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.POLICY}${WORKSPACE.policyID}`]: customUnitErrorPolicy,
                };
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...customUnitErrorDataSet,
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('returns the first error found based on check order', async () => {
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            // HAS_POLICY_ERRORS is checked first
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });
    });

    describe('concurrent error and info statuses', () => {
        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('returns both sync error and merge HR setup statuses when policy has both conditions', async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            connections: {
                                quickbooksOnline: {
                                    lastSync: {
                                        errorMessage: 'Sync failed',
                                        isSuccessful: false,
                                        errorDate: new Date().toISOString(),
                                    },
                                },
                                [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: {
                                    config: {integration: 'workday'},
                                    data: {groups: [{id: 'g1', name: 'Eng', type: 'Department'}]},
                                    lastSync: {syncStatus: CONST.MERGE.SYNC_STATUS.DONE},
                                },
                            },
                        }),
                    ),
                    [`${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${WORKSPACE.policyID}` as const]: {
                        stageInProgress: null,
                        connectionName: 'quickbooksOnline',
                    },
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_SYNC_ERRORS);
            expect(result.current.policyInfoStatus).toBe(CONST.INDICATOR_STATUS.HAS_MERGE_HR_SETUP_NEEDED);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });
    });

    describe('policy writes', () => {
        afterEach(async () => {
            await act(async () => {
                await Onyx.clear();
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('should follow a policy error as writes clear it and add it to another policy', async () => {
            // Given two admin workspaces, the first one with an error
            const firstPolicy = createMock<Policy>({id: '10', name: 'First', owner: userID, role: 'admin', errors: {policyError: 'Something went wrong'}});
            const secondPolicy = createMock<Policy>({id: '11', name: 'Second', owner: userID, role: 'admin'});
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(firstPolicy),
                    ...createPolicyCollectionDataSet(secondPolicy),
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            // Then the indicator starts on the first policy
            expect(result.current.indicatorPolicyID).toBe(firstPolicy.id);

            // When a write clears that error
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${firstPolicy.id}`, {errors: null});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the cached check results of the replaced policy are not reused, so the indicator clears
            expect(result.current.policyErrorStatus).toBeUndefined();

            // When another write adds an error to the second policy
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${secondPolicy.id}`, {errors: {policyError: 'Something else went wrong'}});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the indicator points to the second policy
            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(secondPolicy.id);
        });

        it.each([
            [CONST.POLICY.ROLE.ADMIN, CONST.INDICATOR_STATUS.HAS_HR_CONNECTION_ERROR],
            [CONST.POLICY.ROLE.USER, undefined],
        ])('should show an HR connection error only to an admin: %s', async (role, expectedStatus) => {
            // Given a workspace whose Gusto connection lost its authentication
            const policy = createMock<Policy>({
                id: '20',
                name: 'HR Workspace',
                owner: userID,
                role,
                connections: {gusto: {lastSync: {isAuthenticationError: true}}},
            });
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(policy),
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });

            // When the Workspaces tab checks policy indicators
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            // Then only an admin, who can reconnect it, sees the error
            expect(result.current.policyErrorStatus).toBe(expectedStatus);
        });
    });

    describe('multiple policies', () => {
        const SECOND_WORKSPACE = {
            policyID: '2',
            policyAccountID: 67890,
            policyName: 'Second Workspace',
        };

        beforeAll(async () => {
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                        }),
                    ),
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: SECOND_WORKSPACE.policyID,
                            name: SECOND_WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: SECOND_WORKSPACE.policyAccountID,
                            errors: {policyError: 'Something went wrong'},
                        }),
                    ),
                    [ONYXKEYS.CARD_LIST]: {},
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('returns policyID of the policy with errors', async () => {
            const {result} = renderHook(() => usePolicyIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.policyErrorStatus).toBe(CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS);
            expect(result.current.indicatorPolicyID).toBe(SECOND_WORKSPACE.policyID);
        });
    });

    describe('policy updates', () => {
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${WORKSPACE.policyID}` as const;

        async function setWorkspace(policy: Partial<Policy>) {
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {email: userID},
                    ...createPolicyCollectionDataSet(
                        createMock<Policy>({
                            id: WORKSPACE.policyID,
                            name: WORKSPACE.policyName,
                            owner: userID,
                            role: 'admin',
                            policyAccountID: WORKSPACE.policyAccountID,
                            ...policy,
                        }),
                    ),
                    [ONYXKEYS.CARD_LIST]: {
                        card1: {
                            bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
                            fundID: String(WORKSPACE.policyAccountID),
                            lastScrapeResult: 403,
                        },
                    },
                } satisfies OnyxMultiSetInput);
                await waitForBatchedUpdatesWithAct();
            });
        }

        function renderCountingHook() {
            const renders = {count: 0};
            const {result} = renderHook(() => {
                renders.count++;
                return usePolicyIndicatorChecks();
            });
            return {result, renders};
        }

        it('does not render again when a policy field none of the checks read changes', async () => {
            // Given a workspace the user is only a member of, so its card feed errors don't light the Workspaces tab
            await setWorkspace({role: CONST.POLICY.ROLE.USER});
            const {result, renders} = renderCountingHook();
            await waitForBatchedUpdatesWithAct();
            const rendersBeforeUpdate = renders.count;

            // When the workspace is renamed, as any unrelated policy update does
            await act(async () => {
                await Onyx.merge(policyKey, {name: 'Renamed workspace'});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the hook doesn't render, so the tab bar that reads it doesn't either
            expect(renders.count).toBe(rendersBeforeUpdate);
            expect(result.current.policyErrorStatus).toBeUndefined();
        });

        it.each([
            {
                case: 'an admin workspace gets an error',
                // Not linked to the broken card feed, so only the new error can light the indicator
                initial: {role: CONST.POLICY.ROLE.ADMIN, policyAccountID: WORKSPACE.policyAccountID + 1},
                update: {errors: {policyError: 'Something went wrong'}},
                expectedStatus: CONST.INDICATOR_STATUS.HAS_POLICY_ERRORS,
            },
            {
                case: 'the user becomes an admin of a workspace with card feed errors',
                initial: {role: CONST.POLICY.ROLE.USER},
                update: {role: CONST.POLICY.ROLE.ADMIN},
                expectedStatus: CONST.INDICATOR_STATUS.HAS_POLICY_ADMIN_CARD_FEED_ERRORS,
            },
        ])('reports the workspace when $case', async ({initial, update, expectedStatus}) => {
            // Given a workspace with no indicator showing
            await setWorkspace(initial);
            const {result} = renderCountingHook();
            await waitForBatchedUpdatesWithAct();
            expect(result.current.policyErrorStatus).toBeUndefined();

            // When the workspace changes in a way one of the checks reads
            await act(async () => {
                await Onyx.merge(policyKey, update);
                await waitForBatchedUpdatesWithAct();
            });

            // Then the indicator shows and leads to that workspace
            expect(result.current.policyErrorStatus).toBe(expectedStatus);
            expect(result.current.indicatorPolicyID).toBe(WORKSPACE.policyID);
        });
    });
});
