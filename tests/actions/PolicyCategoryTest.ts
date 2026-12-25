import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import usePolicyData from '@hooks/usePolicyData';
import type PolicyData from '@hooks/usePolicyData/types';

import {
    clearPolicyMemberCategoryVisibilityError,
    createPolicyCategory,
    deleteWorkspaceCategories,
    enablePolicyCategories,
    importPolicyCategories,
    renamePolicyCategory,
    setPolicyCategoryReceiptsAndItemizedReceiptRequired,
    setPolicyCategoryMemberVisibility,
    setPolicyMemberCategoryVisibility,
    setWorkspaceCategoryEnabled,
    setWorkspaceRequiresCategory,
} from '@libs/actions/Policy/Category';
import {
    buildOptimisticMccGroup,
    buildOptimisticPolicyCategories,
    buildOptimisticPolicyWithExistingCategories,
    DEFAULT_MCC_GROUP,
    isDefaultMccGroupID,
} from '@libs/actions/Policy/OptimisticPolicyCategoriesAndMccGroups';
import * as API from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyCategory, Report, TransactionViolation} from '@src/types/onyx';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import createRandomPolicyCategories from '../utils/collections/policyCategory';
import createRandomPolicyTags from '../utils/collections/policyTags';
import {createExpenseReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

/** Builds a visibleTo map, keyed by accountID like the server sends it */
const buildVisibleTo = (...accountIDs: number[]): Record<string, boolean> => Object.fromEntries(accountIDs.map((accountID) => [accountID, true]));

OnyxUpdateManager();
describe('actions/PolicyCategory', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    let mockFetch: MockFetch;
    beforeEach(() => {
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('setWorkspaceRequiresCategory', () => {
        it('Enable require category', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.requiresCategory = false;

            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            setWorkspaceRequiresCategory(policyData.current, true, false);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        // Check if policy requiresCategory was updated with correct values
                        expect(policy?.requiresCategory).toBeTruthy();
                        expect(policy?.pendingFields?.requiresCategory).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(policy?.errors?.requiresCategory).toBeFalsy();
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        // Check if the policy pendingFields was cleared
                        expect(policy?.pendingFields?.requiresCategory).toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('Requiring categories on a Control workspace turns Rules on', async () => {
            // Given a Control workspace with Rules off and categories not required
            const fakePolicy: Policy = {
                ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
                requiresCategory: false,
                areRulesEnabled: false,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            // When categories become required
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            setWorkspaceRequiresCategory(policyData.current, true, false);
            await waitForBatchedUpdates();

            // Then Rules is turned on, since required categories are a rule
            const optimisticPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(optimisticPolicy?.requiresCategory).toBe(true);
            expect(optimisticPolicy?.areRulesEnabled).toBe(true);

            // And when the request fails, Rules goes back to off
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            const failedPolicy = await getOnyxValue(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            expect(failedPolicy?.requiresCategory).toBe(false);
            expect(failedPolicy?.areRulesEnabled).toBe(false);
        });
    });
    describe('setPolicyMemberCategoryVisibility', () => {
        const policyID = 'policyID';
        const policyMemberAccountIDs = [1, 2, 3];
        const policyCategories: PolicyCategories = {
            Travel: {name: 'Travel', enabled: true, visibleTo: null},
            Meals: {name: 'Meals', enabled: true, visibleTo: null},
            Software: {name: 'Software', enabled: true, visibleTo: buildVisibleTo(2)},
            Office: {name: 'Office', enabled: false},
        };

        it('optimistically restricts the member and clears the pending fields on success', async () => {
            // Given a member who can use every category but Software
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin limits them to Travel and Software
            setPolicyMemberCategoryVisibility(policyID, [1], ['Travel', 'Software'], policyCategories, policyMemberAccountIDs, ['alice@example.com']);
            await waitForBatchedUpdates();

            // Then Meals, open to everyone, is restricted to every other member, Software gains the member, and the
            // unchanged and disabled categories are left alone
            let updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Meals?.visibleTo).toEqual(buildVisibleTo(2, 3));
            expect(updatedCategories?.Meals?.pendingFields?.visibleTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedCategories?.Software?.visibleTo).toEqual(buildVisibleTo(1, 2));
            // Onyx drops null values, so a category open to everyone has no visibleTo at all
            expect(updatedCategories?.Travel?.visibleTo).toBeUndefined();
            expect(updatedCategories?.Travel?.pendingFields?.visibleTo).toBeUndefined();
            expect(updatedCategories?.Office?.visibleTo).toBeUndefined();

            // And the change shows as pending on the member who was changed, not on the categories it touched
            let updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['alice@example.com']?.pendingFields?.categoryVisibility).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the request succeeds
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the change is no longer pending
            updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Meals?.pendingFields?.visibleTo).toBeFalsy();
            expect(updatedCategories?.Software?.pendingFields?.visibleTo).toBeFalsy();
            updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['alice@example.com']?.pendingFields?.categoryVisibility).toBeFalsy();
        });

        it('restores the previous visibility and sets the error on the member on failure', async () => {
            // Given a request that will fail
            mockFetch?.fail?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin removes Software from the only member who can use it
            setPolicyMemberCategoryVisibility(policyID, [2], ['Travel', 'Meals'], policyCategories, policyMemberAccountIDs, ['bob@example.com']);
            await waitForBatchedUpdates();

            // Then Software goes back to its previous members without an error of its own, so the Categories page stays clean
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Software?.visibleTo).toEqual(buildVisibleTo(2));
            expect(updatedCategories?.Software?.pendingFields?.visibleTo).toBeFalsy();
            expect(updatedCategories?.Software?.errors).toBeFalsy();

            // And the error shows on the member instead, where the admin made the change
            let updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['bob@example.com']?.errorFields?.categoryVisibility).toBeTruthy();
            expect(updatedPolicy?.employeeList?.['bob@example.com']?.pendingFields?.categoryVisibility).toBeFalsy();

            // When the admin dismisses it
            clearPolicyMemberCategoryVisibilityError(policyID, 'bob@example.com');
            await waitForBatchedUpdates();

            // Then the error is gone
            updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['bob@example.com']?.errorFields?.categoryVisibility).toBeFalsy();
        });

        it('removes the member from a restricted category without touching the other members', async () => {
            // Given a category restricted to two members
            mockFetch?.pause?.();
            const restrictedCategories: PolicyCategories = {
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
                Software: {name: 'Software', enabled: true, visibleTo: buildVisibleTo(1, 2)},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, restrictedCategories);

            // When the admin takes Software away from one of them
            setPolicyMemberCategoryVisibility(policyID, [1], ['Travel'], restrictedCategories, policyMemberAccountIDs, ['alice@example.com']);
            await waitForBatchedUpdates();

            // Then visibleTo is merged rather than replaced, so the member's key has to be deleted for them to lose access
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Software?.visibleTo).toEqual(buildVisibleTo(2));
            await mockFetch?.resume?.();
        });

        it('restricts every category open to everyone to the same other members when several members lose access', async () => {
            // Given three categories open to everyone, so the restriction for the other members is shared by all of them
            mockFetch?.pause?.();
            const openCategories: PolicyCategories = {
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
                Meals: {name: 'Meals', enabled: true, visibleTo: null},
                Office: {name: 'Office', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, openCategories);

            // When the admin limits two members to Travel only
            setPolicyMemberCategoryVisibility(policyID, [1, 3], ['Travel'], openCategories, policyMemberAccountIDs, ['alice@example.com', 'carol@example.com']);
            await waitForBatchedUpdates();

            // Then both other categories are restricted to the only member left out of the change, and Travel stays open
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Meals?.visibleTo).toEqual(buildVisibleTo(2));
            expect(updatedCategories?.Office?.visibleTo).toEqual(buildVisibleTo(2));
            expect(updatedCategories?.Travel?.visibleTo).toBeUndefined();
            await mockFetch?.resume?.();
        });
    });
    describe('setPolicyCategoryMemberVisibility', () => {
        const policyID = 'policyID';

        /** Builds the policy data the page passes in, with expenses only when a test needs them */
        const buildPolicyData = (categories: PolicyCategories, reports: Report[] = [], transactionsAndViolations: PolicyData['transactionsAndViolations'] = {}): PolicyData => ({
            policy: {...createRandomPolicy(0), id: policyID, type: CONST.POLICY.TYPE.CORPORATE, areCategoriesEnabled: true},
            categories,
            tags: {},
            reports,
            transactionsAndViolations,
        });

        it('restricts a category open to everyone to the selected members and clears the pending field on success', async () => {
            // Given a category every member can use
            mockFetch?.pause?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: null},
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin unchecks member 3 on the Fees "Visible to" page
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [1, 2], [3], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then only the checked members can use Fees, the change is pending, and Travel is left for the server's MERGE
            let updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.visibleTo).toEqual(buildVisibleTo(1, 2));
            expect(updatedCategories?.Fees?.pendingFields?.visibleTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedCategories?.Travel?.visibleTo).toBeUndefined();

            // When the request succeeds
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the change is no longer pending
            updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.pendingFields?.visibleTo).toBeFalsy();
        });

        it('patches only the members that change on a category that is already restricted', async () => {
            // Given Fees restricted to members 1 and 2
            mockFetch?.pause?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: buildVisibleTo(1, 2)},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin swaps member 2 for member 3
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [1, 3], [2], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then visibleTo is merged rather than replaced, so member 2's key has to be deleted for them to lose access
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.visibleTo).toEqual(buildVisibleTo(1, 3));
            await mockFetch?.resume?.();
        });

        it('opens the category to everyone when every member is checked', async () => {
            // Given Fees restricted to member 1
            mockFetch?.pause?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: buildVisibleTo(1)},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin checks every member
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [1, 2, 3], [], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then visibleTo is cleared, which means everyone, rather than listing every member
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.visibleTo).toBeUndefined();
            await mockFetch?.resume?.();
        });

        it('disables the category when every member is unchecked', async () => {
            // Given an enabled category every member can use
            mockFetch?.pause?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin unchecks every member
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [], [1, 2, 3], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then the category is disabled instead of left enabled for nobody, matching what the server does
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.enabled).toBe(false);
            expect(updatedCategories?.Fees?.pendingFields?.enabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            await mockFetch?.resume?.();
        });

        it('opens a restricted category to everyone right away when unchecking every member disables it', async () => {
            // Given Fees restricted to member 1, and a request that hasn't reached the server yet, like when offline
            mockFetch?.pause?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: buildVisibleTo(1)},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin unchecks every member
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [], [1, 2, 3], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then the old restriction is cleared along with disabling Fees, so the Visible to row shows Everyone instead of 1 member
            let updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.enabled).toBe(false);
            expect(updatedCategories?.Fees?.visibleTo).toBeUndefined();
            expect(updatedCategories?.Fees?.pendingFields?.visibleTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // When the request succeeds
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then neither change is pending anymore
            updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.pendingFields?.enabled).toBeFalsy();
            expect(updatedCategories?.Fees?.pendingFields?.visibleTo).toBeFalsy();
        });

        it('puts the restriction back and re-enables the category when unchecking every member fails', async () => {
            // Given Fees restricted to members 1 and 2, and a request that will fail
            mockFetch?.fail?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: buildVisibleTo(1, 2)},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin unchecks every member
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [], [1, 2, 3], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then Fees is enabled for members 1 and 2 again, since the server kept it that way, and shows the error
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.enabled).toBe(true);
            expect(updatedCategories?.Fees?.visibleTo).toEqual(buildVisibleTo(1, 2));
            expect(updatedCategories?.Fees?.pendingFields?.enabled).toBeFalsy();
            expect(updatedCategories?.Fees?.pendingFields?.visibleTo).toBeFalsy();
            expect(updatedCategories?.Fees?.errors).toBeTruthy();
            mockFetch?.succeed?.();
        });

        it('puts the previous members back and shows an error on the category on failure', async () => {
            // Given Fees restricted to members 1 and 2, and a request that will fail
            mockFetch?.fail?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: buildVisibleTo(1, 2)},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);

            // When the admin swaps member 2 for member 3
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [1, 3], [2], buildPolicyData(policyCategories), false);
            await waitForBatchedUpdates();

            // Then member 3 is removed again, member 2 is back, and the category shows the error
            const updatedCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
            expect(updatedCategories?.Fees?.visibleTo).toEqual(buildVisibleTo(1, 2));
            expect(updatedCategories?.Fees?.pendingFields?.visibleTo).toBeFalsy();
            expect(updatedCategories?.Fees?.errors).toBeTruthy();
            mockFetch?.succeed?.();
        });

        it('flags expenses on the category when unchecking every member disables it, like the Enable toggle does', async () => {
            // Given an expense categorized as Fees on a report in the workspace
            mockFetch?.pause?.();
            const policyCategories: PolicyCategories = {
                Fees: {name: 'Fees', enabled: true, visibleTo: null},
                Travel: {name: 'Travel', enabled: true, visibleTo: null},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`, policyCategories);
            const report: Report = {...createExpenseReport(1), policyID};
            const transaction = {...createRandomTransaction(1), reportID: report.reportID, category: 'Fees'};
            const policyData = buildPolicyData(policyCategories, [report], {
                [report.reportID]: {transactions: {[transaction.transactionID]: transaction}, violations: {}},
            });

            // When the admin unchecks every member on the Fees "Visible to" page
            setPolicyCategoryMemberVisibility(policyID, ['Fees'], [], [1, 2, 3], policyData, false);
            await waitForBatchedUpdates();

            // Then the expense is flagged right away, since Fees is now disabled, without waiting for the server
            const violations = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`);
            expect(violations).toEqual(expect.arrayContaining([expect.objectContaining({name: CONST.VIOLATIONS.CATEGORY_OUT_OF_POLICY})]));
            await mockFetch?.resume?.();
        });
    });
    describe('createWorkspaceCategories', () => {
        it('Create a new policy category', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const newCategoryName = 'New category';
            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
            createPolicyCategory({
                policyID: fakePolicy.id,
                categoryName: newCategoryName,
                isSetupCategoriesTaskParentReportArchived: false,
                setupCategoryTaskReport: undefined,
                setupCategoryTaskParentReport: undefined,
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                hasOutstandingChildTask: false,
                parentReportAction: undefined,
            });
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        const newCategory = policyCategories?.[newCategoryName];

                        expect(newCategory?.name).toBe(newCategoryName);
                        expect(newCategory?.errors).toBeFalsy();

                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();

                        const newCategory = policyCategories?.[newCategoryName];
                        expect(newCategory?.errors).toBeFalsy();
                        expect(newCategory?.pendingAction).toBeFalsy();

                        resolve();
                    },
                });
            });
        });
    });
    describe('renameWorkspaceCategory', () => {
        it('restores the approval rule of the renamed category when the server rejects the rename', async () => {
            // Given a category with an approver, next to another rule that also has no ID from the server yet
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const oldCategoryName = Object.keys(fakeCategories).at(0) ?? '';
            const buildRule = (value: string) => ({
                applyWhen: [{condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, field: CONST.POLICY.FIELDS.CATEGORY, value}],
                approver: 'admin@company.com',
            });
            fakePolicy.rules = {approvalRules: [buildRule('Other category'), buildRule(oldCategoryName)]};
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}` as const;
            mockFetch?.pause?.();
            await Onyx.set(policyKey, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // When the category is renamed
            renamePolicyCategory(policyData.current, {oldName: oldCategoryName, newName: 'New category'}, false);
            await waitForBatchedUpdates();

            // Then only its own rule gets the new name
            expect((await OnyxUtils.get(policyKey))?.rules?.approvalRules).toEqual([buildRule('Other category'), buildRule('New category')]);

            // When the server rejects the rename
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the rule has the old name again
            expect((await OnyxUtils.get(policyKey))?.rules?.approvalRules).toEqual([buildRule('Other category'), buildRule(oldCategoryName)]);
        });

        it('Rename category', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const oldCategoryName = Object.keys(fakeCategories).at(0);
            const newCategoryName = 'Updated category';
            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            renamePolicyCategory(
                policyData.current,
                {
                    oldName: oldCategoryName ?? '',
                    newName: newCategoryName,
                },
                false,
            );
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();

                        expect(policyCategories?.[oldCategoryName ?? '']).toBeFalsy();
                        expect(policyCategories?.[newCategoryName]?.name).toBe(newCategoryName);
                        expect(policyCategories?.[newCategoryName]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(policyCategories?.[newCategoryName]?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();

                        expect(policyCategories?.[newCategoryName]?.pendingAction).toBeFalsy();
                        expect(policyCategories?.[newCategoryName]?.pendingFields?.name).toBeFalsy();

                        resolve();
                    },
                });
            });
        });
    });
    describe('setWorkspaceCategoriesEnabled', () => {
        it('rolls back a failed toggle while preserving a newer GL code edit', async () => {
            // Given a disabled category and a paused request.
            const fakePolicy = createRandomPolicy(0);
            const categoriesKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}` as const;
            const glCodeField = 'GL Code';
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(categoriesKey, {Fees: {name: 'Fees', enabled: false, [glCodeField]: '100'}});
            mockFetch?.pause?.();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // When the category is enabled and its GL code is edited while the toggle is pending.
            setWorkspaceCategoryEnabled({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                categoriesToUpdate: {Fees: {name: 'Fees', enabled: true}},
                isSetupCategoriesTaskParentReportArchived: false,
                setupCategoryTaskReport: undefined,
                setupCategoryTaskParentReport: undefined,
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                hasOutstandingChildTask: false,
                parentReportAction: undefined,
            });
            await waitForBatchedUpdates();
            expect((await Onyx.get(categoriesKey))?.Fees?.enabled).toBe(true);
            await Onyx.merge(categoriesKey, {Fees: {[glCodeField]: '200'}});
            mockFetch?.fail?.();
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the toggle rolls back and shows its error while the GL code edit survives.
            const categories = await Onyx.get(categoriesKey);
            expect(categories?.Fees?.enabled).toBe(false);
            expect(categories?.Fees?.pendingFields?.enabled).toBeFalsy();
            expect(categories?.Fees?.errors).toBeTruthy();
            expect(categories?.Fees?.[glCodeField]).toBe('200');
        });

        it('Enable category', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const categoryNameToUpdate = Object.keys(fakeCategories).at(0) ?? '';
            const categoriesToUpdate = {
                [categoryNameToUpdate]: {
                    name: categoryNameToUpdate,
                    enabled: true,
                },
            };
            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            setWorkspaceCategoryEnabled({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                categoriesToUpdate,
                isSetupCategoriesTaskParentReportArchived: false,
                setupCategoryTaskReport: undefined,
                setupCategoryTaskParentReport: undefined,
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                hasOutstandingChildTask: false,
                parentReportAction: undefined,
            });
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();

                        expect(policyCategories?.[categoryNameToUpdate]?.enabled).toBeTruthy();
                        expect(policyCategories?.[categoryNameToUpdate]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(policyCategories?.[categoryNameToUpdate]?.pendingFields?.enabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(policyCategories?.[categoryNameToUpdate]?.errors).toBeFalsy();
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();

                        expect(policyCategories?.[categoryNameToUpdate]?.pendingAction).toBeFalsy();
                        expect(policyCategories?.[categoryNameToUpdate]?.pendingFields?.enabled).toBeFalsy();

                        resolve();
                    },
                });
            });
        });
    });

    describe('deleteWorkspaceCategories', () => {
        it.each<{
            description: string;
            remaining?: PolicyCategory;
            shouldKeepMissingCategoryViolation: boolean;
        }>([
            {
                description: 'an enabled category remains',
                remaining: {name: 'Other', enabled: true},
                shouldKeepMissingCategoryViolation: true,
            },
            {
                description: 'only a disabled category remains',
                remaining: {name: 'Other', enabled: false},
                shouldKeepMissingCategoryViolation: false,
            },
            {
                description: 'the remaining enabled category is pending deletion',
                remaining: {
                    name: 'Other',
                    enabled: true,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
                shouldKeepMissingCategoryViolation: false,
            },
            {
                description: 'all categories are selected',
                shouldKeepMissingCategoryViolation: false,
            },
        ])('sets requiresCategory correctly when $description', async ({remaining, shouldKeepMissingCategoryViolation}) => {
            // Given a selected enabled category and a remaining category whose availability determines the requirement.
            const selectedName = 'Travel';
            const categories: PolicyCategories = {
                [selectedName]: {name: selectedName, enabled: true},
            };
            if (remaining) {
                categories[remaining.name] = remaining;
            }
            const policy = {...createRandomPolicy(0), type: CONST.POLICY.TYPE.CORPORATE, requiresCategory: true};
            const report = {...createExpenseReport(1), policyID: policy.id};
            const transaction = {...createRandomTransaction(1), reportID: report.reportID, category: '', tag: ''};
            const violationKey = `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}` as const;
            const existingViolations: TransactionViolation[] = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}];
            await Onyx.set(violationKey, existingViolations);
            const policyData: PolicyData = {
                policy,
                categories,
                tags: {},
                reports: [report],
                transactionsAndViolations: {
                    [report.reportID]: {
                        transactions: {[transaction.transactionID]: transaction},
                        violations: {[violationKey]: existingViolations},
                    },
                },
            };
            const write = jest.spyOn(API, 'write').mockResolvedValue(undefined);

            try {
                // When deletion prepares the optimistic category state before the API write.
                deleteWorkspaceCategories(policyData, [selectedName], false, undefined, undefined, CONST.DEFAULT_NUMBER_ID, false, undefined, false);

                // Then the uncategorized expense keeps its violation only while an enabled category remains.
                const onyxData = write.mock.calls.at(0)?.[2];
                if (shouldKeepMissingCategoryViolation) {
                    expect(onyxData?.optimisticData).not.toContainEqual(expect.objectContaining({key: violationKey}));
                    expect(onyxData?.failureData).not.toContainEqual(expect.objectContaining({key: violationKey}));
                }
                await Onyx.update(onyxData?.optimisticData ?? []);
                expect(await getOnyxValue(violationKey)).toEqual(shouldKeepMissingCategoryViolation ? existingViolations : []);

                await Onyx.update(onyxData?.failureData ?? []);
                expect(await getOnyxValue(violationKey)).toEqual(existingViolations);
                expect(write.mock.calls.at(0)?.[1]).toEqual(expect.objectContaining({categories: JSON.stringify([selectedName])}));
                expect(categories[selectedName].enabled).toBe(true);
            } finally {
                write.mockRestore();
            }
        });

        it('Delete category', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const categoryNameToDelete = Object.keys(fakeCategories).at(0) ?? '';
            const categoriesToDelete = [categoryNameToDelete];
            mockFetch?.pause?.();
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            deleteWorkspaceCategories(policyData.current, categoriesToDelete, false, undefined, undefined, CONST.DEFAULT_NUMBER_ID, false, undefined, false);
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();

                        expect(policyCategories?.[categoryNameToDelete]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
                        resolve();
                    },
                });
            });
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        expect(policyCategories?.[categoryNameToDelete]).toBeFalsy();

                        resolve();
                    },
                });
            });
        });
    });

    describe('enablePolicyCategories', () => {
        it('Disable categories feature should also disable all category lists', async () => {
            // Given the policy data consisting of policy workspace, categories lists & tags
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                areCategoriesEnabled: true,
            };
            const fakeCategories = createRandomPolicyCategories(3);
            const fakeTags = createRandomPolicyTags('Fake tag', 3);
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // Then pause the network requests to test the offline behaviour
            mockFetch?.pause?.();
            await act(async () => {
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
                await waitForBatchedUpdates();
            });

            // Then disable the categories feature
            enablePolicyCategories({...policyData.current, categories: fakeCategories}, false, false, false);

            // Then verify the categories feature are disabled and all the lists are disabled too (offline + online behaviour)
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.pendingFields?.areCategoriesEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        expect(Object.values(policyCategories ?? {}).every((category) => category.enabled === false)).toBeTruthy();
                        resolve();
                    },
                });
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.areCategoriesEnabled).toBe(false);
                        expect(policy?.requiresCategory).toBe(false);
                        expect(policy?.pendingFields?.areCategoriesEnabled).toBeFalsy();
                        resolve();
                    },
                });
            });
        });
        it('Re-enable categories feature should enable all category lists', async () => {
            // Give policy data consisting of policy workspace with categories feature disabled, categories lists & tags
            const fakePolicy: Policy = {
                ...createRandomPolicy(0),
                areCategoriesEnabled: false,
                requiresCategory: false,
            };
            const fakeCategories = createRandomPolicyCategories(3);
            const fakeTags = createRandomPolicyTags('Fake tag', 3);
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // Then pause the network requests to test the offline behaviour
            mockFetch?.pause?.();

            await act(async () => {
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
                Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
                await waitForBatchedUpdates();
            });

            // Then enable the categories feature
            enablePolicyCategories({...policyData.current, categories: fakeCategories}, true, false, false);

            // Then verify the categories feature are enabled and all the lists are enabled too (offline + online behaviour)
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.pendingFields?.areCategoriesEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        expect(Object.values(policyCategories ?? {}).every((category) => category.enabled === true)).toBeTruthy();
                        resolve();
                    },
                });
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                    callback: (policy) => {
                        connection.unsubscribe();
                        expect(policy?.areCategoriesEnabled).toBe(true);

                        // Turning categories on does not require them
                        expect(policy?.requiresCategory).toBe(false);
                        expect(policy?.pendingFields?.areCategoriesEnabled).toBeFalsy();
                        resolve();
                    },
                });
            });
        });
    });

    describe('createPolicyCategory with onboarding task completion', () => {
        it('should complete SETUP_CATEGORIES_AND_TAGS task when creating category and tags already exist', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const fakeTags = createRandomPolicyTags('TestTagList', 2);
            const newCategoryName = 'New category';

            // Create a fake task report for SETUP_CATEGORIES_AND_TAGS
            const fakeTaskReportID = '123456';
            const fakeTaskReport = {
                reportID: fakeTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`, fakeTaskReport);

            createPolicyCategory({
                policyID: fakePolicy.id,
                categoryName: newCategoryName,
                isSetupCategoriesTaskParentReportArchived: false,
                setupCategoryTaskReport: undefined,
                setupCategoryTaskParentReport: undefined,
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                hasOutstandingChildTask: false,
                parentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: fakeTaskReport,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                policyHasTags: true,
            });

            await waitForBatchedUpdates();

            // Verify the category was created
            const policyCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`);
            const newCategory = policyCategories?.[newCategoryName];
            expect(newCategory?.name).toBe(newCategoryName);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('should NOT complete SETUP_CATEGORIES_AND_TAGS task when creating category but no tags exist', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeCategories = createRandomPolicyCategories(3);
            const newCategoryName = 'New category without tags';

            // Create a fake task report for SETUP_CATEGORIES_AND_TAGS
            const fakeTaskReportID = '789012';
            const fakeTaskReport = {
                reportID: fakeTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`, fakeTaskReport);

            createPolicyCategory({
                policyID: fakePolicy.id,
                categoryName: newCategoryName,
                isSetupCategoriesTaskParentReportArchived: false,
                setupCategoryTaskReport: undefined,
                setupCategoryTaskParentReport: undefined,
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                hasOutstandingChildTask: false,
                parentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: fakeTaskReport,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                policyHasTags: false,
            });

            await waitForBatchedUpdates();

            // Verify the category was created
            const policyCategories = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`);
            const newCategory = policyCategories?.[newCategoryName];
            expect(newCategory?.name).toBe(newCategoryName);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });
    });

    describe('importPolicyCategories', () => {
        it('Import categories with correct success modal data', async () => {
            const fakePolicy = createRandomPolicy(0);
            const categoriesToImport: PolicyCategory[] = [
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Advertising', enabled: true, 'GL Code': '6000'},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Benefits', enabled: true, 'GL Code': '6001'},
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const importFinalModal = await importPolicyCategories(fakePolicy.id, categoriesToImport);

            expect(importFinalModal).toStrictEqual({
                titleKey: 'spreadsheet.importSuccessfulTitle',
                promptKey: 'spreadsheet.importCategoriesAdded',
                promptKeyParams: {count: 2},
            });
        });

        it('Import categories with failure modal data', async () => {
            const fakePolicy = createRandomPolicy(0);
            const categoriesToImport: PolicyCategory[] = [
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Travel', enabled: true, 'GL Code': 'GL001'},
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            mockFetch?.fail?.();
            const importFinalModal = await importPolicyCategories(fakePolicy.id, categoriesToImport);

            expect(importFinalModal).toStrictEqual({
                titleKey: 'spreadsheet.importFailedTitle',
                promptKey: 'spreadsheet.importFailedDescription',
            });
        });

        it('Duplicate category names are counted only once for the unique categories length', async () => {
            const fakePolicy = createRandomPolicy(0);
            const categoriesToImport: PolicyCategory[] = [
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Advertising', enabled: true, 'GL Code': '6000'},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Advertising', enabled: false, 'GL Code': '9999'},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Benefits', enabled: true, 'GL Code': '6001'},
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const importFinalModal = await importPolicyCategories(fakePolicy.id, categoriesToImport);

            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 2});
        });

        it('Categories with empty names are skipped when counting unique categories', async () => {
            const fakePolicy = createRandomPolicy(0);
            const categoriesToImport: PolicyCategory[] = [
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: '', enabled: true, 'GL Code': '6000'},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Meals', enabled: true, 'GL Code': '100'},
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const importFinalModal = await importPolicyCategories(fakePolicy.id, categoriesToImport);

            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 1});
        });

        it('Empty categories array results in zero unique count', async () => {
            const fakePolicy = createRandomPolicy(0);

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const importFinalModal = await importPolicyCategories(fakePolicy.id, []);

            expect(importFinalModal.promptKey).toStrictEqual('spreadsheet.importCategoriesNoneAddedOrUpdated');
        });

        it('Sends payroll code and category rule fields to the API', async () => {
            // Given a category import that maps every Classic category column
            const fakePolicy = createRandomPolicy(0);
            const categoriesToImport: PolicyCategory[] = [
                {
                    name: 'Travel',
                    enabled: true,
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'GL Code': '6000',
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'Payroll Code': 'P100',
                    areCommentsRequired: true,
                    commentHint: 'Add the trip purpose',
                    expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY,
                    maxExpenseAmount: 5000,
                },
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the categories are imported
            await importPolicyCategories(fakePolicy.id, categoriesToImport);

            // Then the new fields are passed through to the backend instead of being dropped from the payload
            TestHelper.expectAPICommandToHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_CATEGORIES_SPREADSHEET, 0, {
                policyID: fakePolicy.id,
                categories: JSON.stringify([
                    {
                        name: 'Travel',
                        enabled: true,
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'GL Code': '6000',
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        'Payroll Code': 'P100',
                        areCommentsRequired: true,
                        commentHint: 'Add the trip purpose',
                        expenseLimitType: CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY,
                        maxExpenseAmount: 5000,
                    },
                ]),
            });
        });

        it('Counts a category as updated when only its payroll code or description hint changes', async () => {
            // Given existing categories whose GL code and enabled state will not change
            const fakePolicy = createRandomPolicy(0);
            const existingCategories = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                Travel: {name: 'Travel', enabled: true, 'GL Code': '6000', 'Payroll Code': 'P100'},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                Meals: {name: 'Meals', enabled: true, 'GL Code': '6001', commentHint: 'Old hint'},
            };
            const categoriesToImport: PolicyCategory[] = [
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Travel', enabled: true, 'GL Code': '6000', 'Payroll Code': 'P200'},
                // eslint-disable-next-line @typescript-eslint/naming-convention
                {name: 'Meals', enabled: true, 'GL Code': '6001', commentHint: 'New hint'},
            ];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            // When the categories are imported
            const importFinalModal = await importPolicyCategories(fakePolicy.id, categoriesToImport, existingCategories);

            // Then both categories are reported as updated in the confirmation modal
            expect(importFinalModal.promptKey).toBe('spreadsheet.importCategoriesUpdated');
            expect(importFinalModal.promptKeyParams).toStrictEqual({count: 2});
        });
    });

    describe('setPolicyCategoryReceiptsAndItemizedReceiptRequired', () => {
        it('should cascade receipt required to Never and also disable itemized receipt because an itemized receipt cannot be required when no receipt is required', async () => {
            // Given a policy with a category that requires both receipts and itemized receipts (Always = 0)
            const fakePolicy = createRandomPolicy(0);
            const categoryName = 'Food';
            const fakeCategories = {
                [categoryName]: {
                    name: categoryName,
                    enabled: true,
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'GL Code': '',
                    unencodedName: categoryName,
                    externalID: '',
                    areCommentsRequired: false,
                    origin: '',
                    maxAmountNoReceipt: 0,
                    maxAmountNoItemizedReceipt: 0,
                },
            };

            mockFetch?.pause?.();

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
            });

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // When setting receipt required to Never, which should cascade itemized receipt to Never as well
            setPolicyCategoryReceiptsAndItemizedReceiptRequired(policyData.current, categoryName, CONST.DISABLED_MAX_EXPENSE_VALUE, CONST.DISABLED_MAX_EXPENSE_VALUE, false);
            await waitForBatchedUpdates();

            // Then both fields should be optimistically updated to Never (DISABLED_MAX_EXPENSE_VALUE) with pending state
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        const category = policyCategories?.[categoryName];

                        expect(category?.maxAmountNoReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
                        expect(category?.maxAmountNoItemizedReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
                        expect(category?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(category?.pendingFields?.maxAmountNoReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(category?.pendingFields?.maxAmountNoItemizedReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then after the API call resolves, pending state should be cleared while values persist
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        const category = policyCategories?.[categoryName];

                        expect(category?.maxAmountNoReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
                        expect(category?.maxAmountNoItemizedReceipt).toBe(CONST.DISABLED_MAX_EXPENSE_VALUE);
                        expect(category?.pendingAction).toBeFalsy();
                        expect(category?.pendingFields?.maxAmountNoReceipt).toBeFalsy();
                        expect(category?.pendingFields?.maxAmountNoItemizedReceipt).toBeFalsy();
                        resolve();
                    },
                });
            });
        });

        it('should cascade itemized receipt required to Always and also enable receipt required because a receipt must exist before it can be itemized', async () => {
            // Given a policy with a category where both receipts and itemized receipts are disabled (Never = DISABLED_MAX_EXPENSE_VALUE)
            const fakePolicy = createRandomPolicy(0);
            const categoryName = 'Travel';
            const fakeCategories = {
                [categoryName]: {
                    name: categoryName,
                    enabled: true,
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    'GL Code': '',
                    unencodedName: categoryName,
                    externalID: '',
                    areCommentsRequired: false,
                    origin: '',
                    maxAmountNoReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
                    maxAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
                },
            };

            mockFetch?.pause?.();

            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`, fakeCategories);
            });

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // When setting itemized receipt required to Always, which should cascade receipt required to Always as well
            setPolicyCategoryReceiptsAndItemizedReceiptRequired(policyData.current, categoryName, 0, 0, false);
            await waitForBatchedUpdates();

            // Then both fields should be optimistically updated to Always (0) with pending state
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        const category = policyCategories?.[categoryName];

                        expect(category?.maxAmountNoReceipt).toBe(0);
                        expect(category?.maxAmountNoItemizedReceipt).toBe(0);
                        expect(category?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(category?.pendingFields?.maxAmountNoReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        expect(category?.pendingFields?.maxAmountNoItemizedReceipt).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                        resolve();
                    },
                });
            });

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then after the API call resolves, pending state should be cleared while values persist
            await new Promise<void>((resolve) => {
                const connection = Onyx.connect({
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${fakePolicy.id}`,
                    callback: (policyCategories) => {
                        connection.unsubscribe();
                        const category = policyCategories?.[categoryName];

                        expect(category?.maxAmountNoReceipt).toBe(0);
                        expect(category?.maxAmountNoItemizedReceipt).toBe(0);
                        expect(category?.pendingAction).toBeFalsy();
                        expect(category?.pendingFields?.maxAmountNoReceipt).toBeFalsy();
                        expect(category?.pendingFields?.maxAmountNoItemizedReceipt).toBeFalsy();
                        resolve();
                    },
                });
            });
        });
    });

    describe('OptimisticPolicyCategoriesAndMccGroups', () => {
        it('buildOptimisticPolicyCategories adds each category, clears the draft and clears the pending action on success', () => {
            const policyID = 'policy1';

            const onyxData = buildOptimisticPolicyCategories(policyID, ['Advertising', 'Benefits']);

            expect(onyxData.optimisticData).toStrictEqual([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}policy1`,
                    value: {
                        Advertising: {name: 'Advertising', enabled: true, errors: null, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                        Benefits: {name: 'Benefits', enabled: true, errors: null, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT}policy1`,
                    value: null,
                },
            ]);

            expect(onyxData.successData).toStrictEqual([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}policy1`,
                    value: {
                        Advertising: {errors: null, pendingAction: null},
                        Benefits: {errors: null, pendingAction: null},
                    },
                },
            ]);

            const failureUpdate = onyxData.failureData?.[0];
            expect(onyxData.failureData).toHaveLength(1);
            expect(failureUpdate?.onyxMethod).toBe(Onyx.METHOD.MERGE);
            expect(failureUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}policy1`);

            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- MERGE value is a partial policy categories patch
            const failureCategories = failureUpdate && 'value' in failureUpdate ? (failureUpdate.value as PolicyCategories) : undefined;
            expect(Object.keys(failureCategories ?? {})).toStrictEqual(['Advertising', 'Benefits']);
            expect(Object.keys(failureCategories?.Advertising?.errors ?? {})).toHaveLength(1);
            expect(Object.keys(failureCategories?.Benefits?.errors ?? {})).toHaveLength(1);
        });

        it('buildOptimisticPolicyWithExistingCategories keeps every category field and skips the ones pending delete', () => {
            const policyID = 'policy2';
            const categories: PolicyCategories = {
                Advertising: {name: 'Advertising', enabled: true, areCommentsRequired: true},
                Travel: {name: 'Travel', enabled: true, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            };

            const onyxData = buildOptimisticPolicyWithExistingCategories(policyID, categories);

            expect(onyxData.optimisticData).toStrictEqual([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}policy2`,
                    value: {
                        Advertising: {name: 'Advertising', enabled: true, areCommentsRequired: true, errors: null, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT}policy2`,
                    value: null,
                },
            ]);

            expect(onyxData.successData).toStrictEqual([
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}policy2`,
                    value: {
                        Advertising: {errors: null, pendingAction: null},
                        Travel: {errors: null, pendingAction: null},
                    },
                },
            ]);

            const failureUpdate = onyxData.failureData?.[0];
            expect(onyxData.failureData).toHaveLength(1);
            expect(failureUpdate?.onyxMethod).toBe(Onyx.METHOD.MERGE);
            expect(failureUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}policy2`);

            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- MERGE value is a partial policy categories patch
            const failureCategories = failureUpdate && 'value' in failureUpdate ? (failureUpdate.value as PolicyCategories) : undefined;
            expect(Object.keys(failureCategories ?? {})).toStrictEqual(['Advertising', 'Travel']);
            expect(Object.keys(failureCategories?.Advertising?.errors ?? {})).toHaveLength(1);
            expect(Object.keys(failureCategories?.Travel?.errors ?? {})).toHaveLength(1);
        });

        it('DEFAULT_MCC_GROUP mirrors the default MCC groups with a pending add action', () => {
            for (const [groupID, definition] of Object.entries(CONST.POLICY.DEFAULT_MCC_GROUPS)) {
                expect(DEFAULT_MCC_GROUP[groupID]).toStrictEqual({...definition, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD});
            }
        });

        it('buildOptimisticMccGroup returns copies of the default groups so callers cannot mutate the shared constant', () => {
            const mccGroupData = buildOptimisticMccGroup();

            expect(Object.keys(mccGroupData.optimisticData.mccGroup)).toStrictEqual(Object.keys(DEFAULT_MCC_GROUP));

            for (const groupID of Object.keys(DEFAULT_MCC_GROUP)) {
                expect(mccGroupData.optimisticData.mccGroup[groupID]).toStrictEqual(DEFAULT_MCC_GROUP[groupID]);
                expect(mccGroupData.optimisticData.mccGroup[groupID]).not.toBe(DEFAULT_MCC_GROUP[groupID]);
            }

            expect(mccGroupData.successData.mccGroup).toStrictEqual(Object.fromEntries(Object.keys(DEFAULT_MCC_GROUP).map((groupID) => [groupID, {pendingAction: null}])));
            expect(mccGroupData.failureData).toStrictEqual({mccGroup: null});
        });

        it('isDefaultMccGroupID only accepts IDs present in the default MCC groups', () => {
            // Given the default MCC group IDs from CONST
            for (const groupID of Object.keys(CONST.POLICY.DEFAULT_MCC_GROUPS)) {
                // When the ID is checked
                // Then it is recognized as a default group ID
                expect(isDefaultMccGroupID(groupID)).toBe(true);
            }

            // Given an ID that is not a default MCC group
            // When it is checked
            // Then it is rejected
            expect(isDefaultMccGroupID('notAMccGroupID')).toBe(false);
        });
    });
});
