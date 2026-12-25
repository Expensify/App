import {act, renderHook, waitFor} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useOnyx from '@hooks/useOnyx';
import usePolicyData from '@hooks/usePolicyData';

import OnyxUpdateManager from '@libs/actions/OnyxUpdateManager';
import {
    buildOptimisticPolicyRecentlyUsedTags,
    clearPolicyTagErrors,
    clearPolicyTagListErrorField,
    clearPolicyTagListErrors,
    cleanPolicyTags,
    createPolicyTag,
    deletePolicyTags,
    enablePolicyTags,
    renamePolicyTag,
    renamePolicyTagList,
    setPolicyRequiresTag,
    setPolicyShowTagGLCodes,
    clearPolicyMemberTagVisibilityError,
    setPolicyMemberTagVisibility,
    setPolicyTagApprover,
    setPolicyTagGLCode,
    setPolicyTagLevelsRequired,
    setPolicyTagsRequired,
    setWorkspaceTagEnabled,
} from '@libs/actions/Policy/Tag';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyTag, PolicyTagLists, PolicyTags, RecentlyUsedTags} from '@src/types/onyx';

import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import type {MockFetch} from '../utils/TestHelper';

import createRandomPolicy from '../utils/collections/policies';
import createRandomPolicyTags from '../utils/collections/policyTags';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();

describe('actions/Policy', () => {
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

    describe('SetPolicyRequiresTag', () => {
        it('enable require tag', () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.requiresTag = false;

            mockFetch?.pause?.();

            return Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy)
                .then(() => {
                    const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
                    setPolicyRequiresTag(policyData.current, true, false);
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();

                                    // RequiresTag is enabled and pending
                                    expect(policy?.requiresTag).toBeTruthy();
                                    expect(policy?.pendingFields?.requiresTag).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.pendingFields?.requiresTag).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('disable require tag', () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.requiresTag = true;

            mockFetch?.pause?.();

            return Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy)
                .then(() => {
                    const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
                    setPolicyRequiresTag(policyData.current, false, false);
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();

                                    // RequiresTag is disabled and pending
                                    expect(policy?.requiresTag).toBeFalsy();
                                    expect(policy?.pendingFields?.requiresTag).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.pendingFields?.requiresTag).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('reset require tag when api returns an error', () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.requiresTag = true;

            mockFetch?.pause?.();

            return Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy)
                .then(() => {
                    mockFetch?.fail?.();
                    const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
                    setPolicyRequiresTag(policyData.current, false, false);
                    return waitForBatchedUpdates();
                })

                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.pendingFields?.requiresTag).toBeFalsy();
                                    expect(policy?.errors).toBeTruthy();
                                    expect(policy?.requiresTag).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('should update required field in policy tag list', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Tag';
            fakePolicy.requiresTag = false;

            const fakePolicyTags = createRandomPolicyTags(tagListName);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            setPolicyRequiresTag(policyData.current, true, false);
            await waitForBatchedUpdates();

            let updatePolicyTags: PolicyTagLists | undefined;

            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatePolicyTags = val),
            });

            expect(updatePolicyTags?.[tagListName]?.required).toBeTruthy();
        });
    });

    describe('SetPolicyShowTagGLCodes', () => {
        it('enable show tag GL codes', () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.showTagGLCodes = false;

            mockFetch?.pause?.();

            return Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy)
                .then(() => {
                    setPolicyShowTagGLCodes(fakePolicy.id, true, false);
                    return waitForBatchedUpdates();
                })
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();

                                    expect(policy?.showTagGLCodes).toBeTruthy();
                                    expect(policy?.pendingFields?.showTagGLCodes).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

                                    resolve();
                                },
                            });
                        }),
                )
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.pendingFields?.showTagGLCodes).toBeFalsy();
                                    resolve();
                                },
                            });
                        }),
                );
        });

        it('reset show tag GL codes when api returns an error', () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.showTagGLCodes = true;

            mockFetch?.pause?.();

            return Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy)
                .then(() => {
                    mockFetch?.fail?.();
                    setPolicyShowTagGLCodes(fakePolicy.id, false, true);
                    return waitForBatchedUpdates();
                })
                .then(mockFetch?.resume)
                .then(waitForBatchedUpdates)
                .then(
                    () =>
                        new Promise<void>((resolve) => {
                            const connection = Onyx.connect({
                                key: `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`,
                                callback: (policy) => {
                                    connection.unsubscribe();
                                    expect(policy?.pendingFields?.showTagGLCodes).toBeFalsy();
                                    expect(policy?.errorFields?.showTagGLCodes).toBeTruthy();
                                    expect(policy?.showTagGLCodes).toBeTruthy();
                                    resolve();
                                },
                            });
                        }),
                );
        });
    });

    describe('renamePolicyTagList', () => {
        it('rename policy tag list', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const oldTagListName = 'Old tag list name';
            const newTagListName = 'New tag list name';
            const fakePolicyTags = createRandomPolicyTags(oldTagListName);

            mockFetch?.pause?.();

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            renamePolicyTagList(
                fakePolicy.id,
                {
                    oldName: oldTagListName,
                    newName: newTagListName,
                },
                fakePolicyTags,
                Object.values(fakePolicyTags).at(0)?.orderWeight ?? 0,
            );

            await waitForBatchedUpdates();

            let policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            // Tag list name is updated and pending
            expect(Object.keys(policyTags?.[oldTagListName] ?? {}).length).toBe(0);
            expect(policyTags?.[newTagListName]?.name).toBe(newTagListName);
            expect(policyTags?.[newTagListName]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            mockFetch?.resume();
            await waitForBatchedUpdates();

            policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            expect(policyTags?.[newTagListName]?.pendingAction).toBeFalsy();
            expect(Object.keys(policyTags?.[oldTagListName] ?? {}).length).toBe(0);
        });

        it('reset the policy tag list name when api returns error', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const oldTagListName = 'Old tag list name';
            const newTagListName = 'New tag list name';
            const fakePolicyTags = createRandomPolicyTags(oldTagListName);

            mockFetch?.pause?.();

            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();
            mockFetch?.fail?.();

            renamePolicyTagList(
                fakePolicy.id,
                {
                    oldName: oldTagListName,
                    newName: newTagListName,
                },
                fakePolicyTags,
                Object.values(fakePolicyTags).at(0)?.orderWeight ?? 0,
            );

            mockFetch?.resume();
            await waitForBatchedUpdates();

            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(policyTags?.[newTagListName]).toBeFalsy();
            expect(policyTags?.[oldTagListName]).toBeTruthy();
            expect(policyTags?.[oldTagListName]?.errors).toBeTruthy();
        });
    });

    describe('CreatePolicyTag', () => {
        it('create new policy tag', async () => {
            // Given a policy with existing tags
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const newTagName = 'new tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName);

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            mockFetch.pause();
            await waitForBatchedUpdates();

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When creating a new tag
            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: undefined,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: 0,
                policyHasCustomCategories: false,
            });
            await waitForBatchedUpdates();

            // Then the tag should appear optimistically with pending state so the user sees immediate feedback
            const policyTagsOptimistic = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const newTagOptimistic = policyTagsOptimistic?.[tagListName]?.tags?.[newTagName];
            expect(newTagOptimistic?.name).toBe(newTagName);
            expect(newTagOptimistic?.enabled).toBe(true);
            expect(newTagOptimistic?.errors).toBeFalsy();
            expect(newTagOptimistic?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the pending state should be cleared after API success
            const policyTagsSuccess = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const newTagSuccess = policyTagsSuccess?.[tagListName]?.tags?.[newTagName];
            expect(newTagSuccess?.errors).toBeFalsy();
            expect(newTagSuccess?.pendingAction).toBeFalsy();
        });

        it('reset new policy tag when api returns error', async () => {
            // Given a policy with existing tags
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const newTagName = 'new tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName);

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            mockFetch.pause();
            await waitForBatchedUpdates();
            mockFetch.fail();

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When the API fails
            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: undefined,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: 0,
                policyHasCustomCategories: false,
            });
            await waitForBatchedUpdates();
            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the tag should have errors
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const newTag = policyTags?.[tagListName]?.tags?.[newTagName];
            expect(newTag?.errors).toBeTruthy();
        });

        it('restores required tags when creating the first tag after required tags were cleared by switching tag levels', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;
            fakePolicy.requiresTag = true;

            const tagListName = CONST.POLICY.DEFAULT_TAG_NAME;
            const newTagName = 'new tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            fakePolicyTags[tagListName].required = true;

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            mockFetch.pause();
            cleanPolicyTags(fakePolicy.id, true);
            await waitForBatchedUpdates();

            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, {requiresTag: false});
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, CONST.POLICY.DEFAULT_TAG_LIST);
            await waitForBatchedUpdates();

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: undefined,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: 0,
                policyHasCustomCategories: false,
                pendingRequiresTagRestore: policyData.current.policy?.pendingRequiresTagRestore === true,
            });
            await waitForBatchedUpdates();

            const policy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(policy?.requiresTag).toBe(true);
            expect(policyTags?.[tagListName]?.required).toBe(true);
            expect(policy?.pendingRequiresTagRestore).toBeFalsy();

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should handle empty policy tags object', async () => {
            // Given a policy with no existing tags
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const newTagName = 'new tag';

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);

            mockFetch.pause();
            await waitForBatchedUpdates();

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When adding the first tag
            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: undefined,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: 0,
                policyHasCustomCategories: false,
            });
            await waitForBatchedUpdates();

            // Then the tag should be created in a new list with pending state so the user sees immediate feedback
            const policyTagsOptimistic = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const tagListKeys = Object.keys(policyTagsOptimistic ?? {});
            const firstTagList = tagListKeys.at(0);
            if (firstTagList != null) {
                const newTagOptimistic = policyTagsOptimistic?.[firstTagList]?.tags?.[newTagName];
                expect(newTagOptimistic?.name).toBe(newTagName);
                expect(newTagOptimistic?.enabled).toBe(true);
                expect(newTagOptimistic?.errors).toBeFalsy();
                expect(newTagOptimistic?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the pending state should be cleared after API success
            const policyTagsSuccess = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const tagListKeysSuccess = Object.keys(policyTagsSuccess ?? {});
            const firstTagListSuccess = tagListKeysSuccess.at(0);
            if (firstTagListSuccess != null) {
                const newTagSuccess = policyTagsSuccess?.[firstTagListSuccess]?.tags?.[newTagName];
                expect(newTagSuccess?.errors).toBeFalsy();
                expect(newTagSuccess?.pendingAction).toBeFalsy();
            }
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a policy with tags loaded via useOnyx
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Integration tag';
            const newTagName = 'useOnyx tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName);

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When using data from useOnyx hook
            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: undefined,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: 0,
                policyHasCustomCategories: false,
            });
            await waitForBatchedUpdates();

            // Then the tag should appear optimistically with pending state so the user sees immediate feedback
            const policyTagsOptimistic = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const newTagOptimistic = policyTagsOptimistic?.[tagListName]?.tags?.[newTagName];
            expect(newTagOptimistic?.name).toBe(newTagName);
            expect(newTagOptimistic?.enabled).toBe(true);
            expect(newTagOptimistic?.errors).toBeFalsy();
            expect(newTagOptimistic?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the pending state should be cleared after API success
            const policyTagsSuccess = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const newTagSuccess = policyTagsSuccess?.[tagListName]?.tags?.[newTagName];
            expect(newTagSuccess?.errors).toBeFalsy();
            expect(newTagSuccess?.pendingAction).toBeFalsy();
        });
    });

    describe('SetWorkspaceTagEnabled', () => {
        it('disables tags without overwriting unrelated tag edits', async () => {
            // Given existing tags with a GL code.
            const glCodeField = 'GL Code';
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const tagsToUpdate = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).reduce<PolicyTags>((acc, key) => {
                fakePolicyTags[tagListName].tags[key][glCodeField] = '100';
                acc[key] = {
                    name: fakePolicyTags?.[tagListName]?.tags[key].name,
                    enabled: false,
                };
                return acc;
            }, {});

            mockFetch?.pause?.();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            // When the tags are disabled while the request is paused.
            setWorkspaceTagEnabled(policyData.current, tagsToUpdate, 0, false);
            await waitForBatchedUpdates();

            // Then the enable state changes immediately and the GL code is preserved.
            let optimisticPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (optimisticPolicyTags = val),
            });

            for (const key of Object.keys(tagsToUpdate)) {
                const updatedTag = optimisticPolicyTags?.[tagListName]?.tags[key];
                expect(updatedTag?.enabled).toBeFalsy();
                expect(updatedTag?.errors).toBeFalsy();
                expect(updatedTag?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expect(updatedTag?.pendingFields?.enabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
                expect(updatedTag?.[glCodeField]).toBe('100');
            }

            // When another update changes the GL code before the disable request finishes.
            const glCodeUpdates = Object.fromEntries(
                Object.keys(tagsToUpdate).map((key) => [key, {[glCodeField]: '200', pendingFields: {[glCodeField]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}]),
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, {[tagListName]: {tags: glCodeUpdates}});
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then the disable request clears its own pending state and keeps the newer GL code.
            let successPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (successPolicyTags = val),
            });

            for (const key of Object.keys(tagsToUpdate)) {
                const updatedTag = successPolicyTags?.[tagListName]?.tags[key];
                expect(updatedTag?.errors).toBeFalsy();
                expect(updatedTag?.pendingAction).toBeFalsy();
                expect(updatedTag?.pendingFields?.enabled).toBeFalsy();
                expect(updatedTag?.[glCodeField]).toBe('200');
                expect(updatedTag?.pendingFields?.[glCodeField]).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            }
        });

        it('reset policy tag enable when api returns error', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const tagsToUpdate = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).reduce<PolicyTags>((acc, key) => {
                acc[key] = {
                    name: fakePolicyTags?.[tagListName]?.tags[key].name,
                    enabled: false,
                };
                return acc;
            }, {});

            mockFetch?.pause?.();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            mockFetch?.fail?.();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            setWorkspaceTagEnabled(policyData.current, tagsToUpdate, 0, false);
            await waitForBatchedUpdates();

            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Check failure updates
            let failurePolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (failurePolicyTags = val),
            });

            for (const key of Object.keys(tagsToUpdate)) {
                const updatedTag = failurePolicyTags?.[tagListName]?.tags[key];
                expect(updatedTag?.errors).toBeTruthy();
                expect(updatedTag?.pendingAction).toBeFalsy();
                expect(updatedTag?.pendingFields?.enabled).toBeFalsy();
            }
        });

        it('should work with data from useOnyx hook', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdates();

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            setWorkspaceTagEnabled(policyData.current, {[tagName]: {name: tagName, enabled: false}}, 0, false);

            await waitForBatchedUpdates();

            // Check optimistic updates
            let optimisticPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (optimisticPolicyTags = val),
            });

            const optimisticTag = optimisticPolicyTags?.[tagListName]?.tags[tagName];
            expect(optimisticTag?.enabled).toBe(false);
            expect(optimisticTag?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // Check success updates
            mockFetch?.resume?.();
            await waitForBatchedUpdates();

            let successPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (successPolicyTags = val),
            });

            const successTag = successPolicyTags?.[tagListName]?.tags[tagName];
            expect(successTag?.enabled).toBe(false);
            expect(successTag?.pendingAction).toBeFalsy();
        });
    });

    describe('RenamePolicyTag', () => {
        it('should rename policy tag with optimistic updates', async () => {
            // Given a policy with tags enabled and an existing tag
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const oldTagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';
            const newTagName = 'New tag';

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When the tag is renamed
            const policyData = {
                policy: fakePolicy,
                tags: fakePolicyTags,
                categories: {},
                reports: [],
                transactionsAndViolations: {},
            };
            renamePolicyTag(
                policyData,
                {
                    oldName: oldTagName,
                    newName: newTagName,
                },
                0,
                false,
            );
            await waitForBatchedUpdates();

            // Then the tag should be renamed optimistically with pending action
            const optimisticPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            const tags = optimisticPolicyTags?.[tagListName]?.tags;
            expect(tags?.[oldTagName]).toBeFalsy();
            expect(tags?.[newTagName]?.name).toBe(newTagName);
            expect(tags?.[newTagName]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(tags?.[newTagName]?.pendingFields?.name).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the pending action should be cleared after API success and the tag name should be updated
            const successPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            const successTags = successPolicyTags?.[tagListName]?.tags;
            expect(successTags?.[oldTagName]).toBeFalsy();
            expect(successTags?.[newTagName]?.name).toBe(newTagName);
            expect(successTags?.[newTagName]?.pendingAction).toBeFalsy();
            expect(successTags?.[newTagName]?.pendingFields?.name).toBeFalsy();
        });

        it('should revert tag name when API returns error', async () => {
            // Given a policy with tags enabled and an existing tag
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const oldTagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';
            const newTagName = 'New tag';

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            mockFetch.fail();

            // When the tag rename fails
            const policyData = {
                policy: fakePolicy,
                tags: fakePolicyTags,
                categories: {},
                reports: [],
                transactionsAndViolations: {},
            };
            renamePolicyTag(
                policyData,
                {
                    oldName: oldTagName,
                    newName: newTagName,
                },
                0,
                false,
            );
            await waitForBatchedUpdates();

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the tag name should be reverted and an error should be set
            const failurePolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            const tags = failurePolicyTags?.[tagListName]?.tags;
            expect(tags?.[newTagName]).toBeFalsy();
            expect(tags?.[oldTagName]?.errors).toBeTruthy();
        });

        it('should not modify Onyx data when tag list does not exist at given index', async () => {
            // Given a policy with tags but an invalid tag list index
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const existingPolicyTags = createRandomPolicyTags(tagListName, 2);

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, existingPolicyTags);

            // When trying to rename a tag with invalid index
            const policyData = {
                policy: fakePolicy,
                tags: {},
                categories: {},
                reports: [],
                transactionsAndViolations: {},
            };

            expect(() => {
                renamePolicyTag(
                    policyData,
                    {
                        oldName: 'oldTag',
                        newName: 'newTag',
                    },
                    5,
                    false,
                );
            }).not.toThrow();

            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then Onyx data should remain unchanged
            const updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags).toEqual(existingPolicyTags);
        });

        it('should update approval rules when tag is used in approval conditions', async () => {
            // Given a policy with approval rules that reference a tag
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;
            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const oldTagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';
            const newTagName = 'New tag';

            // Create approval rule that uses the tag
            fakePolicy.rules = {
                approvalRules: [
                    {
                        id: 'rule-1',
                        applyWhen: [
                            {
                                condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                                field: CONST.POLICY.FIELDS.TAG,
                                value: oldTagName,
                            },
                        ],
                        approver: 'admin@company.com',
                    },
                ],
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When the tag is renamed
            const policyData = {
                policy: fakePolicy,
                tags: fakePolicyTags,
                categories: {},
                reports: [],
                transactionsAndViolations: {},
            };
            renamePolicyTag(
                policyData,
                {
                    oldName: oldTagName,
                    newName: newTagName,
                },
                0,
                false,
            );
            await waitForBatchedUpdates();

            // Then the approval rule should be updated with the new tag name
            const updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);

            expect(updatedPolicy?.rules?.approvalRules).toHaveLength(1);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.value).toBe(newTagName);

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should restore the approval rule of the renamed tag when the server rejects the rename', async () => {
            // Given a tag with an approver, next to another rule that also has no ID from the server yet
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const oldTagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';
            const buildRule = (value: string) => ({
                id: '-1',
                applyWhen: [{condition: CONST.POLICY.RULE_CONDITIONS.MATCHES, field: CONST.POLICY.FIELDS.TAG, value}],
                approver: 'admin@company.com',
            });
            fakePolicy.rules = {approvalRules: [buildRule('Other tag'), buildRule(oldTagName)]};
            const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}` as const;
            mockFetch.pause();
            await Onyx.set(policyKey, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When the tag is renamed
            renamePolicyTag({policy: fakePolicy, tags: fakePolicyTags, categories: {}, reports: [], transactionsAndViolations: {}}, {oldName: oldTagName, newName: 'New tag'}, 0, false);
            await waitForBatchedUpdates();

            // Then only its own rule gets the new name
            expect((await OnyxUtils.get(policyKey))?.rules?.approvalRules).toEqual([buildRule('Other tag'), buildRule('New tag')]);

            // When the server rejects the rename
            mockFetch.fail();
            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the rule has the old name again
            expect((await OnyxUtils.get(policyKey))?.rules?.approvalRules).toEqual([buildRule('Other tag'), buildRule(oldTagName)]);
        });

        it('should work with data from usePolicyData hook', async () => {
            // Given a policy with tags from usePolicyData hook
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const oldTagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';
            const newTagName = 'New tag name';

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            await waitFor(() => {
                expect(policyData.current.policy).toBeDefined();
            });

            // When renaming tag with data from usePolicyData
            await act(async () => {
                renamePolicyTag(
                    policyData.current,
                    {
                        oldName: oldTagName,
                        newName: newTagName,
                    },
                    0,
                    false,
                );
                await waitForBatchedUpdates();
            });

            // Then optimistic update should be applied
            const optimisticPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            const optimisticTag = optimisticPolicyTags?.[tagListName]?.tags[newTagName];
            expect(optimisticTag?.name).toBe(newTagName);
            expect(optimisticTag?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // Then success update should clear pending state and the tag name should be updated
            mockFetch.resume();
            await act(async () => {
                await waitForBatchedUpdates();
            });

            const successPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            const successTags = successPolicyTags?.[tagListName]?.tags;
            expect(successTags?.[oldTagName]).toBeFalsy();
            expect(successTags?.[newTagName]?.name).toBe(newTagName);
            expect(successTags?.[newTagName]?.pendingAction).toBeFalsy();
        });
    });

    describe('SetPolicyTagApprover', () => {
        it('should set approval rule when tag approval rule is not present', async () => {
            // Given a policy
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;
            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            setPolicyTagApprover(fakePolicy, tagName, 'admin@company.com');
            await waitForBatchedUpdates();

            // Then the approval rule should be created with the tag name
            const updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);

            expect(updatedPolicy?.rules?.approvalRules).toHaveLength(1);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.value).toBe(tagName);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.condition).toBe(CONST.POLICY.RULE_CONDITIONS.MATCHES);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.field).toBe(CONST.POLICY.FIELDS.TAG);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.approver).toBe('admin@company.com');

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should update approval rule when tag approval rule is present', async () => {
            // Given a policy with approval rules that reference a tag
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;
            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags).at(0) ?? '';

            // Create approval rule that uses the tag
            fakePolicy.rules = {
                approvalRules: [
                    {
                        id: 'rule-1',
                        applyWhen: [
                            {
                                condition: CONST.POLICY.RULE_CONDITIONS.MATCHES,
                                field: CONST.POLICY.FIELDS.TAG,
                                value: tagName,
                            },
                        ],
                        approver: 'admin2@company.com',
                    },
                ],
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            setPolicyTagApprover(fakePolicy, tagName, 'admin@company.com');
            await waitForBatchedUpdates();

            // Then the approval rule should be created with the tag name
            const updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`);

            expect(updatedPolicy?.rules?.approvalRules).toHaveLength(1);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.id).toBe('rule-1');
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.value).toBe(tagName);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.condition).toBe(CONST.POLICY.RULE_CONDITIONS.MATCHES);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.applyWhen?.[0]?.field).toBe(CONST.POLICY.FIELDS.TAG);
            expect(updatedPolicy?.rules?.approvalRules?.[0]?.approver).toBe('admin@company.com');

            mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('DeletePolicyTags', () => {
        it('should not modify Onyx data when policyTags is empty', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'ExistingTagList';
            const existingPolicyTags = createRandomPolicyTags(tagListName, 3);

            existingPolicyTags[tagListName] = {
                ...existingPolicyTags[tagListName],
                required: true,
                orderWeight: 1,
            };

            mockFetch?.pause?.();

            const tagsToDelete = ['tag1', 'tag2'];

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, existingPolicyTags);
            await waitForBatchedUpdates();

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            expect(() => {
                deletePolicyTags(policyData.current, tagsToDelete, false);
            }).not.toThrow();

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            expect(updatedPolicyTags).toEqual(existingPolicyTags);
            expect(Object.keys(updatedPolicyTags?.[tagListName]?.tags ?? {}).length).toBe(3);
            expect(updatedPolicyTags?.[tagListName]?.required).toBe(true);
            expect(updatedPolicyTags?.[tagListName]?.orderWeight).toBe(1);
        });

        it('should not modify Onyx data when tagsToDelete do not exist', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'ExistingTagList';
            const existingPolicyTags = createRandomPolicyTags(tagListName, 3);

            existingPolicyTags[tagListName] = {
                ...existingPolicyTags[tagListName],
                required: true,
                orderWeight: 1,
            };

            const tagsToDelete = ['NonExistentTag1', 'NonExistentTag2', 'NonExistentTag3'];

            mockFetch?.pause?.();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, existingPolicyTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, existingPolicyTags);

            await waitForBatchedUpdates();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            expect(() => {
                deletePolicyTags(policyData.current, tagsToDelete, false);
            }).not.toThrow();

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            expect(updatedPolicyTags).toEqual(existingPolicyTags);
            expect(Object.keys(updatedPolicyTags?.[tagListName]?.tags ?? {}).length).toBe(3);
            expect(updatedPolicyTags?.[tagListName]?.required).toBe(true);
            expect(updatedPolicyTags?.[tagListName]?.orderWeight).toBe(1);
        });

        it('delete policy tag', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const tagsToDelete = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {});

            mockFetch?.pause?.();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            deletePolicyTags(policyData.current, tagsToDelete, false);

            await waitForBatchedUpdates();

            // Verify optimistic data
            let updatePolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatePolicyTags = val),
            });

            for (const tagName of tagsToDelete) {
                expect(updatePolicyTags?.[tagListName]?.tags[tagName]?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
            }

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Verify success data
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatePolicyTags = val),
            });

            for (const tagName of tagsToDelete) {
                expect(updatePolicyTags?.[tagListName]?.tags[tagName]).toBeFalsy();
            }
        });

        it('reset the deleted policy tag when api returns error', async () => {
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Fake tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const tagsToDelete = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {});

            mockFetch?.pause?.();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            mockFetch?.fail?.();
            deletePolicyTags(policyData.current, tagsToDelete, false);
            await waitForBatchedUpdates();

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Verify failure data
            let updatePolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatePolicyTags = val),
            });

            for (const tagName of tagsToDelete) {
                expect(updatePolicyTags?.[tagListName]?.tags[tagName].pendingAction).toBeFalsy();
                expect(updatePolicyTags?.[tagListName]?.tags[tagName].errors).toBeTruthy();
            }
        });

        it('should work with data from useOnyx hook', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const tagsToDelete = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {});

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            deletePolicyTags(policyData.current, tagsToDelete, false);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Verify success data
            let updatePolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatePolicyTags = val),
            });

            for (const tagName of tagsToDelete) {
                expect(updatePolicyTags?.[tagListName]?.tags[tagName]).toBeFalsy();
            }
        });
    });

    describe('ClearPolicyTagListErrors', () => {
        it('should clear errors for a tag list', async () => {
            // Given a policy with a tag list that has errors
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                errors: {field1: 'Error on tag list'},
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When clearing the errors from the tag list
            clearPolicyTagListErrors({policyID: fakePolicy.id, tagListIndex: 0, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then the errors should be cleared while other properties remain unchanged
            expect(updatedPolicyTags?.[tagListName]).toBeDefined();
            expect(updatedPolicyTags?.[tagListName]?.errors).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.name).toBe(tagListName);
            expect(updatedPolicyTags?.[tagListName]?.orderWeight).toBe(0);
            expect(Object.keys(updatedPolicyTags?.[tagListName]?.tags ?? {}).length).toBe(2);
        });

        it('should not modify Onyx data when tag list does not exist at given index', async () => {
            // Given a policy with a tag list
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When attempting to clear errors for a non-existent tag list using an invalid index
            clearPolicyTagListErrors({policyID: fakePolicy.id, tagListIndex: 99, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then the policy tags should remain unchanged because the index is invalid
            expect(updatedPolicyTags).toEqual(fakePolicyTags);
        });

        it('should not modify Onyx data when tag list name is empty', async () => {
            // Given a policy with a tag list that has an empty name
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                name: '',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When attempting to clear errors for the tag list with empty name
            clearPolicyTagListErrors({policyID: fakePolicy.id, tagListIndex: 0, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then the policy tags should remain unchanged because the tag list name is empty
            expect(updatedPolicyTags).toEqual(fakePolicyTags);
        });

        it('should clear multiple errors from a tag list', async () => {
            // Given a policy with a tag list that has multiple errors
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 3);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                errors: {
                    field1: 'Error 1',
                    field2: 'Error 2',
                    field3: 'Error 3',
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When clearing errors from the tag list
            clearPolicyTagListErrors({policyID: fakePolicy.id, tagListIndex: 0, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then all errors should be cleared from the tag list
            expect(updatedPolicyTags?.[tagListName]?.errors).toBeUndefined();
        });

        it('should handle multiple tag lists correctly', async () => {
            // Given a policy with multiple tag lists that both have errors
            const fakePolicy = createRandomPolicy(0);
            const tagListName1 = 'Tag list 1';
            const tagListName2 = 'Tag list 2';

            const fakePolicyTags: PolicyTagLists = {
                [tagListName1]: {
                    name: tagListName1,
                    orderWeight: 0,
                    required: false,
                    tags: {
                        tag1: {name: 'tag1', enabled: true},
                    },
                    errors: {field: 'Error on list 1'},
                },
                [tagListName2]: {
                    name: tagListName2,
                    orderWeight: 1,
                    required: false,
                    tags: {
                        tag2: {name: 'tag2', enabled: true},
                    },
                    errors: {field: 'Error on list 2'},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When clearing errors only for the second tag list
            clearPolicyTagListErrors({policyID: fakePolicy.id, tagListIndex: 1, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then only the second list should have errors cleared while the first list keeps its errors
            expect(updatedPolicyTags?.[tagListName1]?.errors).toEqual({field: 'Error on list 1'});
            expect(updatedPolicyTags?.[tagListName2]?.errors).toBeUndefined();
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a policy with a tag list that has errors and is accessed via useOnyx hook
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                errors: {field: 'Test error'},
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            // When clearing errors using data from the useOnyx hook
            clearPolicyTagListErrors({policyID: fakePolicy.id, tagListIndex: 0, policyTags: result.current[0]});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then the errors should be cleared and other properties should remain unchanged
            expect(updatedPolicyTags?.[tagListName]).toBeDefined();
            expect(updatedPolicyTags?.[tagListName]?.errors).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.name).toBe(tagListName);
            expect(updatedPolicyTags?.[tagListName]?.orderWeight).toBe(0);
        });
    });

    describe('ClearPolicyTagErrors', () => {
        it('should clear errors for a tag', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const tagNames = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {});
            const tagToClear = tagNames.at(0) ?? '';
            const tagToKeep = tagNames.at(1) ?? '';

            // Add errors to both tags
            fakePolicyTags[tagListName].tags[tagToClear] = {
                ...fakePolicyTags[tagListName].tags[tagToClear],
                errors: {field: 'Error on first tag'},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            };
            fakePolicyTags[tagListName].tags[tagToKeep] = {
                ...fakePolicyTags[tagListName].tags[tagToKeep],
                errors: {field: 'Error on second tag'},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // Clear errors only for the first tag
            clearPolicyTagErrors({policyID: fakePolicy.id, tagName: tagToClear, tagListIndex: 0, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Verify that the first tag has errors cleared
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToClear]).toBeDefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToClear].name).toBe(tagToClear);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToClear].enabled).toBe(true);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToClear].errors).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToClear].pendingAction).toBeUndefined();

            // Verify that the second tag still has errors
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToKeep]).toBeDefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToKeep].name).toBe(tagToKeep);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToKeep].enabled).toBe(true);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToKeep].errors).toEqual({field: 'Error on second tag'});
            expect(updatedPolicyTags?.[tagListName]?.tags[tagToKeep].pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        });

        it('should delete tag when pendingAction is ADD', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';

            fakePolicyTags[tagListName].tags[tagName] = {
                ...fakePolicyTags[tagListName].tags[tagName],
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            clearPolicyTagErrors({policyID: fakePolicy.id, tagName, tagListIndex: 0, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]).toBeUndefined();
        });

        it('should return early if tag does not exist', () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            const nonExistentTagName = 'nonExistentTag';
            clearPolicyTagErrors({policyID: fakePolicy.id, tagName: nonExistentTagName, tagListIndex: 0, policyTags: fakePolicyTags});

            const existingTagNames = Object.keys(fakePolicyTags[tagListName].tags);
            expect(existingTagNames).toHaveLength(2);
            expect(fakePolicyTags[tagListName].tags[nonExistentTagName]).toBeUndefined();
        });

        it('should work with data from useOnyx hook', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';

            fakePolicyTags[tagListName].tags[tagName] = {
                ...fakePolicyTags[tagListName].tags[tagName],
                errors: {field: 'Test error'},
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            clearPolicyTagErrors({policyID: fakePolicy.id, tagName, tagListIndex: 0, policyTags: result.current[0]});
            await waitForBatchedUpdates();

            // Verify errors are cleared
            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]).toBeDefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].name).toBe(tagName);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].enabled).toBe(true);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].errors).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].pendingAction).toBeUndefined();
        });
    });

    describe('ClearPolicyTagListErrorField', () => {
        it('should clear specific error field from tag list', async () => {
            // Given a policy with a tag list that has multiple error fields
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                errorFields: {
                    name: {genericError: 'Name error'},
                    required: {genericError: 'Required error'},
                    maxTagsSelected: {genericError: 'Max tags error'},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When clearing only the 'required' error field from the tag list
            clearPolicyTagListErrorField({policyID: fakePolicy.id, tagListIndex: 0, errorField: 'required', policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then only the 'required' error field should be cleared while other error fields remain
            expect(updatedPolicyTags?.[tagListName]).toBeDefined();
            expect(updatedPolicyTags?.[tagListName].errorFields?.required).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName].errorFields?.name).toEqual({genericError: 'Name error'});
            expect(updatedPolicyTags?.[tagListName].errorFields?.maxTagsSelected).toEqual({genericError: 'Max tags error'});
        });

        it('should not modify Onyx data when tag list does not exist', async () => {
            // Given a policy with no tag lists
            const fakePolicy = createRandomPolicy(0);
            const fakePolicyTags = {};

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When attempting to clear an error field from a non-existent tag list
            expect(() => {
                clearPolicyTagListErrorField({policyID: fakePolicy.id, tagListIndex: 0, errorField: 'required', policyTags: fakePolicyTags});
            }).not.toThrow();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then the policy tags should remain unchanged because the tag list does not exist
            expect(updatedPolicyTags).toEqual(fakePolicyTags);
        });

        it('should not modify Onyx data when tag list has no name', async () => {
            // Given a policy with a tag list that has an empty name and error fields
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                name: '',
                errorFields: {
                    required: {genericError: 'This error should not be cleared'},
                    name: {genericError: 'This error should also remain'},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When attempting to clear an error field from a tag list with no name
            expect(() => {
                clearPolicyTagListErrorField({policyID: fakePolicy.id, tagListIndex: 0, errorField: 'required', policyTags: fakePolicyTags});
            }).not.toThrow();

            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then the error fields should remain unchanged because the tag list name is empty
            expect(updatedPolicyTags?.[tagListName].errorFields?.required).toEqual({genericError: 'This error should not be cleared'});
            expect(updatedPolicyTags?.[tagListName].errorFields?.name).toEqual({genericError: 'This error should also remain'});
            expect(updatedPolicyTags?.[tagListName].name).toBe('');
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a policy with a tag list that has error fields and is accessed via useOnyx hook
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test tag list';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                errorFields: {
                    required: {genericError: 'Required field error'},
                    name: {genericError: 'Name field error'},
                },
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            // When clearing the 'name' error field using data from the useOnyx hook
            clearPolicyTagListErrorField({policyID: fakePolicy.id, tagListIndex: 0, errorField: 'name', policyTags: result.current[0]});
            await waitForBatchedUpdates();

            let updatedPolicyTags: PolicyTagLists | undefined;
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`,
                callback: (val) => (updatedPolicyTags = val),
            });

            // Then only the 'name' error field should be cleared while the 'required' error field remains
            expect(updatedPolicyTags?.[tagListName].errorFields?.name).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName].errorFields?.required).toEqual({genericError: 'Required field error'});
        });
    });

    describe('buildOptimisticPolicyRecentlyUsedTags', () => {
        it('should return empty object when transactionTags is undefined', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {},
                policyRecentlyUsedTags: {},
                transactionTags: undefined,
            });
            expect(result).toEqual({});
        });

        it('should return empty object when transactionTags is empty string', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {
                    Tag: {
                        name: 'Tag',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                            Marketing: {name: 'Marketing', enabled: true},
                            Sales: {name: 'Sales', enabled: true},
                        },
                    },
                },
                policyRecentlyUsedTags: {
                    Tag: ['Marketing', 'Sales'],
                },
                transactionTags: '',
            });
            expect(result).toEqual({});
        });

        it('should build optimistic recently used tags', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {
                    Tag: {
                        name: 'Tag',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                            Marketing: {name: 'Marketing', enabled: true},
                            Sales: {name: 'Sales', enabled: true},
                        },
                    },
                },
                policyRecentlyUsedTags: {
                    Tag: ['Marketing', 'Sales'],
                },
                transactionTags: 'Engineering',
            });

            expect(result).toEqual({
                Tag: ['Engineering', 'Marketing', 'Sales'],
            });
        });

        it('should handle multi-level tags', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {
                    Tag: {
                        name: 'Tag',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                            Marketing: {name: 'Marketing', enabled: true},
                        },
                    },
                    Team: {
                        name: 'Team',
                        orderWeight: 1,
                        required: false,
                        tags: {
                            Frontend: {name: 'Frontend', enabled: true},
                            Backend: {name: 'Backend', enabled: true},
                        },
                    },
                },
                policyRecentlyUsedTags: {
                    Tag: ['Marketing'],
                    Team: ['Backend', 'DevOps'],
                },
                transactionTags: 'Engineering:Frontend',
            });

            expect(result).toEqual({
                Tag: ['Engineering', 'Marketing'],
                Team: ['Frontend', 'Backend', 'DevOps'],
            });
        });

        it('should handle missing recently used tags', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {
                    Tag: {
                        name: 'Tag',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                        },
                    },
                },
                policyRecentlyUsedTags: {},
                transactionTags: 'Engineering',
            });

            expect(result).toEqual({
                Tag: ['Engineering'],
            });
        });

        it('should prevent duplicate tags in recently used array', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {
                    Tag: {
                        name: 'Tag',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                        },
                    },
                },
                policyRecentlyUsedTags: {
                    Tag: ['Engineering', 'Marketing', 'Sales'],
                },
                transactionTags: 'Engineering',
            });

            expect(result).toEqual({
                Tag: ['Engineering', 'Marketing', 'Sales'],
            });
        });

        it('should handle mismatched recently used tags keys', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {
                    Tag: {
                        name: 'Tag',
                        orderWeight: 0,
                        required: false,
                        tags: {
                            Engineering: {name: 'Engineering', enabled: true},
                        },
                    },
                    Team: {
                        name: 'Team',
                        orderWeight: 1,
                        required: false,
                        tags: {
                            Frontend: {name: 'Frontend', enabled: true},
                        },
                    },
                },
                policyRecentlyUsedTags: {
                    OldTag: ['Marketing'],
                    Team: ['Backend'],
                    AnotherOldList: ['SomeTag'],
                },
                transactionTags: 'Engineering:Frontend',
            });

            expect(result).toEqual({
                Tag: ['Engineering'],
                Team: ['Frontend', 'Backend'],
            });
        });

        it('should handle empty policy tags', () => {
            const result = buildOptimisticPolicyRecentlyUsedTags({
                policyTags: {},
                policyRecentlyUsedTags: {},
                transactionTags: 'Engineering',
            });

            expect(result).toEqual({
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '': ['Engineering'],
            });
        });

        it('should work with useOnyx data integration', async () => {
            const policyID = 'policy123';
            const transactionTags = 'Engineering';

            const policyTags: PolicyTagLists = {
                Tag: {
                    name: 'Tag',
                    orderWeight: 0,
                    required: false,
                    tags: {
                        Engineering: {name: 'Engineering', enabled: true},
                        Marketing: {name: 'Marketing', enabled: true},
                        Sales: {name: 'Sales', enabled: true},
                    },
                },
            };

            const existingRecentlyUsedTags: RecentlyUsedTags = {
                Tag: ['Marketing', 'Sales'],
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, policyTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`, existingRecentlyUsedTags);
            await waitForBatchedUpdates();

            function useTestHook() {
                const [policyTagsFromOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
                const [policyRecentlyUsedTagsFromOnyx] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS}${policyID}`);

                return buildOptimisticPolicyRecentlyUsedTags({
                    policyTags: policyTagsFromOnyx ?? {},
                    policyRecentlyUsedTags: policyRecentlyUsedTagsFromOnyx ?? {},
                    transactionTags,
                });
            }

            const {result} = renderHook(() => useTestHook());

            await waitFor(() => {
                expect(result.current).toEqual({
                    Tag: ['Engineering', 'Marketing', 'Sales'],
                });
            });
        });
    });

    describe('EnablePolicyTags', () => {
        it.each([false, true])('toggles the feature to %p with missing tags in the first list', async (enabled) => {
            // Given an empty first level and a healthy sibling that must not be changed.
            const fakePolicy = {...createRandomPolicy(0), areTagsEnabled: !enabled};
            const lists = createMock<PolicyTagLists>({
                Broken: {name: 'Broken', orderWeight: 0},
                Region: {name: 'Region', orderWeight: 1, tags: {North: {name: 'North', enabled: true}}},
            });
            mockFetch.pause();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, lists);
            await waitForBatchedUpdates();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When toggling the feature before the API responds.
            enablePolicyTags(policyData.current, enabled, false);
            await waitForBatchedUpdates();

            // Then the feature changes while both level identities and the sibling's tags are retained.
            expect(policyData.current.policy?.areTagsEnabled).toBe(enabled);
            expect(policyData.current.tags.Broken).toMatchObject({name: 'Broken', orderWeight: 0});
            expect(policyData.current.tags.Region).toEqual(lists.Region);
            await mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should enable tags and create default tag list if none exists', async () => {
            // Given a policy without tags
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = false;

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When enabling tags
            enablePolicyTags(policyData.current, true, false);
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // Then the policy should be updated optimistically
            expect(policyData.current.policy?.areTagsEnabled).toBe(true);
            expect(policyData.current.policy?.pendingFields?.areTagsEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // And a default tag list should be created
            const defaultTag = Object.values(policyData.current?.tags ?? {}).at(0);
            expect(defaultTag?.name).toBe('Tag');
            expect(defaultTag?.orderWeight).toBe(0);
            expect(defaultTag?.required).toBe(false);
            expect(defaultTag?.tags).toEqual({});

            mockFetch.resume();
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);
            // And after API success, pending fields should be cleared
            expect(policyData.current.policy?.pendingFields?.areTagsEnabled).toBeFalsy();
        });

        it('should disable tags and update existing tag list', async () => {
            // Given a policy with enabled tags and existing tag list
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const tagListName = 'Tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const existingTags = fakePolicyTags[tagListName]?.tags ?? {};

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When disabling tags
            enablePolicyTags(policyData.current, false, false);
            await waitForBatchedUpdates();

            // Then the policy should be updated optimistically
            rerender(fakePolicy.id);
            expect(policyData.current.policy?.areTagsEnabled).toBe(false);
            expect(policyData.current.policy?.requiresTag).toBe(false);
            expect(policyData.current.policy?.pendingFields?.areTagsEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // And all tags should be disabled
            for (const tagName of Object.keys(existingTags)) {
                expect(policyData.current?.tags?.[tagListName]?.tags[tagName]?.enabled).toBe(false);
            }

            await mockFetch.resume();

            await waitForBatchedUpdates();

            // And after API success, pending fields should be cleared
            rerender(fakePolicy.id);
            expect(policyData.current.policy?.pendingFields).toBeDefined();
        });

        it('should re-enable the tags it previously disabled when enabling the feature again', async () => {
            // Given a policy whose tags were turned off when the Tags feature was disabled
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = false;

            const tagListName = 'Tag';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);
            const existingTags = fakePolicyTags[tagListName]?.tags ?? {};
            for (const tagName of Object.keys(existingTags)) {
                existingTags[tagName].enabled = false;
            }

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When re-enabling the feature
            enablePolicyTags(policyData.current, true, false);
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // Then the feature is on and the tags are restored to enabled, so a stale tagOutOfPolicy clears optimistically
            expect(policyData.current.policy?.areTagsEnabled).toBe(true);
            for (const tagName of Object.keys(existingTags)) {
                expect(policyData.current?.tags?.[tagListName]?.tags[tagName]?.enabled).toBe(true);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should disable only the first level when disabling a multi-level tag policy', async () => {
            // Given a multi-level tag policy with two enabled levels (Department is the first level, Region the second)
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = true;

            const multiLevelTags: PolicyTagLists = {
                ...createRandomPolicyTags('Department', 2),
                ...createRandomPolicyTags('Region', 2),
            };
            multiLevelTags.Region.orderWeight = 1;

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, multiLevelTags);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When disabling the feature
            enablePolicyTags(policyData.current, false, false);
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // Then only the first level's tags are disabled; deeper levels stay enabled (BE flags only the first level)
            for (const tagName of Object.keys(multiLevelTags.Department.tags)) {
                expect(policyData.current?.tags?.Department?.tags[tagName]?.enabled).toBe(false);
            }
            for (const tagName of Object.keys(multiLevelTags.Region.tags)) {
                expect(policyData.current?.tags?.Region?.tags[tagName]?.enabled).toBe(true);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should re-enable only the first level when re-enabling a multi-level tag policy', async () => {
            // Given a multi-level tag policy whose tags are all currently disabled (Department first, Region second)
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = false;

            const multiLevelTags: PolicyTagLists = {
                ...createRandomPolicyTags('Department', 2),
                ...createRandomPolicyTags('Region', 2),
            };
            multiLevelTags.Region.orderWeight = 1;
            for (const tagList of Object.values(multiLevelTags)) {
                for (const tag of Object.values(tagList.tags)) {
                    tag.enabled = false;
                }
            }

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, multiLevelTags);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When re-enabling the feature
            enablePolicyTags(policyData.current, true, false);
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // Then only the first level's tags are restored (mirrors the disable that only turned off the first level)
            for (const tagName of Object.keys(multiLevelTags.Department.tags)) {
                expect(policyData.current?.tags?.Department?.tags[tagName]?.enabled).toBe(true);
            }
            for (const tagName of Object.keys(multiLevelTags.Region.tags)) {
                expect(policyData.current?.tags?.Region?.tags[tagName]?.enabled).toBe(false);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should reset changes when API returns error', async () => {
            // Given a policy with disabled tags
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = false;

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            mockFetch.fail();

            // When enabling tags fails
            enablePolicyTags(policyData.current, true, false);
            await waitForBatchedUpdates();

            await mockFetch.resume();
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // After the API request failure, the policy should be reset to original state
            expect(policyData.current.policy.areTagsEnabled).toBe(false);
            expect(policyData.current.policy.pendingFields?.areTagsEnabled).toBeUndefined();
            expect(policyData.current.tags).toMatchObject({});
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a policy data loaded via useOnyx
            const fakePolicy = createRandomPolicy(0);
            fakePolicy.areTagsEnabled = false;

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            expect(policyData.current.policy).toBeDefined();

            enablePolicyTags(policyData.current, true, false);
            await waitForBatchedUpdates();
            rerender(fakePolicy.id);

            // Then the policy should be updated optimistically
            expect(policyData.current.policy.areTagsEnabled).toBe(true);
            expect(policyData.current.policy.pendingFields?.areTagsEnabled).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            await mockFetch.resume();
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // And after API success, policy should be enabled
            expect(policyData.current.policy.areTagsEnabled).toBe(true);
            expect(policyData.current.policy.pendingFields?.areTagsEnabled).toBeUndefined();

            // And default tag list should be created
            expect(policyData.current.tags.Tag).toBeDefined();
        });
    });

    describe('SetPolicyTagsRequired', () => {
        it('should set tag list as required when requiresTag is true', async () => {
            // Given a policy with a tag list that is not required
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                required: false,
                orderWeight: 0,
            };

            mockFetch.pause();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When setPolicyTagsRequired is called with requiresTag = true
            setPolicyTagsRequired(policyData.current, true, 0, false);
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);

            // Then the tag list should be marked as required with pending fields
            let updatedPolicyTags = policyData.current.tags;

            expect(updatedPolicyTags?.[tagListName]?.required).toBe(true);
            // Check optimistic data - pendingFields should be set
            if (updatedPolicyTags?.[tagListName]?.pendingFields?.required) {
                expect(updatedPolicyTags[tagListName].pendingFields.required).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();
            rerender(fakePolicy.id);
            // Then after API success, pending fields should be cleared
            updatedPolicyTags = policyData.current.tags;

            expect(updatedPolicyTags?.[tagListName]?.required).toBe(true);
            expect(updatedPolicyTags?.[tagListName]?.pendingFields?.required).toBeUndefined();
        });

        it('should set tag list as not required when requiresTag is false', async () => {
            // Given a policy with a tag list that is required
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                required: true,
                orderWeight: 0,
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When setPolicyTagsRequired is called with requiresTag = false
            setPolicyTagsRequired(policyData.current, false, 0, false);
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);
            // Then the tag list should be marked as not required with pending fields
            let updatedPolicyTags = policyData.current.tags;

            expect(updatedPolicyTags?.[tagListName]?.required).toBe(false);
            // Check optimistic data - pendingFields should be set
            if (updatedPolicyTags?.[tagListName]?.pendingFields?.required) {
                expect(updatedPolicyTags[tagListName].pendingFields.required).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            }

            mockFetch.resume();
            await waitForBatchedUpdates();

            rerender(fakePolicy.id);
            // Then after API success, pending fields should be cleared
            updatedPolicyTags = policyData.current.tags;

            expect(updatedPolicyTags?.[tagListName]?.required).toBe(false);
            expect(updatedPolicyTags?.[tagListName]?.pendingFields?.required).toBeUndefined();
        });

        it('should handle API failure and restore original state with error', async () => {
            // Given a policy with a tag list that is not required
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                required: false,
                orderWeight: 0,
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When setPolicyTagsRequired is called and API fails
            mockFetch.fail();
            setPolicyTagsRequired(policyData.current, true, 0, false);
            await waitForBatchedUpdates();

            mockFetch.resume();
            await waitForBatchedUpdates();
            rerender(fakePolicy.id);

            // Then the tag list should be restored to original state with error
            const updatedPolicyTags = policyData.current.tags;
            expect(updatedPolicyTags?.[tagListName]?.required).toBe(false);
            expect(updatedPolicyTags?.[tagListName]?.pendingFields?.required).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.errorFields?.required).toBeTruthy();
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a policy with a tag list that is not required
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 2);

            fakePolicyTags[tagListName] = {
                ...fakePolicyTags[tagListName],
                required: false,
                orderWeight: 0,
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            const {result: policyData, rerender} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            await act(async () => {
                // When setPolicyTagsRequired is called with data from useOnyx
                setPolicyTagsRequired(policyData.current, true, 0, false);
                await waitForBatchedUpdates();
            });

            rerender(fakePolicy.id);

            // Then the tag list should be marked as required
            const updatedPolicyTags = policyData.current.tags;

            expect(updatedPolicyTags?.[tagListName]?.required).toBe(true);
            // Check optimistic data - pendingFields should be set
            if (updatedPolicyTags?.[tagListName]?.pendingFields?.required) {
                expect(updatedPolicyTags[tagListName].pendingFields.required).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            }
        });
    });

    describe('Tag lists that share a name', () => {
        // A no-header import of independent tags with GL codes in adjacent columns can return tag lists that share a name.
        // Their Onyx keys and orderWeights stay unique.
        const buildTagListsWithDuplicateNames = (): PolicyTagLists => ({
            Clients: {name: 'Clients', required: false, orderWeight: 0, tags: {Engineering: {name: 'Engineering', enabled: true}}},
            // eslint-disable-next-line @typescript-eslint/naming-convention
            'Sub-projects': {name: 'Sub-projects', required: false, orderWeight: 1, tags: {'North America': {name: 'North America', enabled: true}}},
            // eslint-disable-next-line @typescript-eslint/naming-convention
            'Sub-projects_2': {name: 'Sub-projects', required: false, orderWeight: 2, tags: {'Project Apollo': {name: 'Project Apollo', enabled: true}}},
        });

        const setUpPolicy = async () => {
            const fakePolicy = {...createRandomPolicy(0), areTagsEnabled: true, hasMultipleTagLists: true};
            const fakePolicyTags = buildTagListsWithDuplicateNames();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);
            await waitForBatchedUpdates();
            return {fakePolicy, fakePolicyTags};
        };

        it('setPolicyTagsRequired updates the list at the given index, not the first list with the same name', async () => {
            // Given two tag lists named "Sub-projects" at orderWeight 1 and 2
            const {fakePolicy} = await setUpPolicy();
            mockFetch.pause();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When the list at index 2 is made required
            setPolicyTagsRequired(policyData.current, true, 2, false);
            await waitForBatchedUpdates();

            // Then only the list stored under "Sub-projects_2" is required
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            expect(policyTags?.['Sub-projects_2']?.required).toBe(true);
            expect(policyTags?.['Sub-projects']?.required).toBe(false);
            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('setWorkspaceTagEnabled updates the list at the given index, not the first list with the same name', async () => {
            // Given two tag lists named "Sub-projects" at orderWeight 1 and 2
            const {fakePolicy} = await setUpPolicy();
            mockFetch.pause();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When a tag of the list at index 2 is disabled
            // eslint-disable-next-line @typescript-eslint/naming-convention
            setWorkspaceTagEnabled(policyData.current, {'Project Apollo': {name: 'Project Apollo', enabled: false}}, 2, false);
            await waitForBatchedUpdates();

            // Then the tag is disabled in "Sub-projects_2", and nothing is written to the first "Sub-projects" list
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            expect(policyTags?.['Sub-projects_2']?.tags['Project Apollo']?.enabled).toBe(false);
            expect(Object.keys(policyTags?.['Sub-projects']?.tags ?? {})).toEqual(['North America']);
            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('renamePolicyTagList renames the list at the given index, not the first list with the same name', async () => {
            // Given two tag lists named "Sub-projects" at orderWeight 1 and 2
            const {fakePolicy, fakePolicyTags} = await setUpPolicy();
            mockFetch.pause();

            // When the list at index 2 is renamed to "Projects"
            renamePolicyTagList(fakePolicy.id, {oldName: 'Sub-projects', newName: 'Projects'}, fakePolicyTags, 2);
            await waitForBatchedUpdates();

            // Then "Sub-projects_2" is replaced by "Projects" with its own tags, and the first "Sub-projects" list is untouched
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            expect(policyTags?.['Sub-projects_2']).toBeUndefined();
            expect(policyTags?.Projects?.orderWeight).toBe(2);
            expect(Object.keys(policyTags?.Projects?.tags ?? {})).toEqual(['Project Apollo']);
            expect(policyTags?.['Sub-projects']?.orderWeight).toBe(1);
            expect(Object.keys(policyTags?.['Sub-projects']?.tags ?? {})).toEqual(['North America']);
            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('setPolicyTagLevelsRequired updates each list by its own key, not the first list with the same name', async () => {
            // Given two tag lists named "Sub-projects" at orderWeight 1 and 2
            const {fakePolicy} = await setUpPolicy();
            mockFetch.pause();
            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            // When the list at orderWeight 2 is made required and the list at orderWeight 1 stays optional in one save
            // eslint-disable-next-line @typescript-eslint/naming-convention
            setPolicyTagLevelsRequired(policyData.current, {1: false, 2: true}, false);
            await waitForBatchedUpdates();

            // Then each change is written to its own list, so the two same-named lists don't overwrite each other
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            expect(policyTags?.['Sub-projects_2']?.required).toBe(true);
            expect(policyTags?.['Sub-projects']?.required).toBe(false);
            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('setPolicyTagGLCode updates the tag in the list at the given orderWeight, not the first list with the same name', async () => {
            // Given two tag lists named "Sub-projects" at orderWeight 1 and 2
            const {fakePolicy, fakePolicyTags} = await setUpPolicy();
            mockFetch.pause();

            // When the GL code of a tag in the list at orderWeight 2 is set
            setPolicyTagGLCode({policyID: fakePolicy.id, tagName: 'Project Apollo', tagListIndex: 2, glCode: '500', policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            // Then the GL code is set in "Sub-projects_2", and nothing is written to the first "Sub-projects" list
            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            expect(policyTags?.['Sub-projects_2']?.tags['Project Apollo']?.['GL Code']).toBe('500');
            expect(Object.keys(policyTags?.['Sub-projects']?.tags ?? {})).toEqual(['North America']);
            mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('SetPolicyTagGLCode', () => {
        it('should update GL code for a tag with optimistic and success data', async () => {
            // Given a policy with a tag that has an existing GL Code
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';
            const newGLCode = 'NEW_GL_CODE_123';

            // Set initial GL Code
            fakePolicyTags[tagListName].tags[tagName] = {
                ...fakePolicyTags[tagListName].tags[tagName],
                // eslint-disable-next-line @typescript-eslint/naming-convention
                'GL Code': 'OLD_GL_CODE_456',
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When setPolicyTagGLCode is called with a new GL code
            setPolicyTagGLCode({policyID: fakePolicy.id, tagName, tagListIndex: 0, glCode: newGLCode, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            // Then the tag should have updated GL code with pending fields
            let updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]['GL Code']).toBe(newGLCode);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].pendingFields?.['GL Code']).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then after API success, pending fields should be cleared
            updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]['GL Code']).toBe(newGLCode);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].pendingAction).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].pendingFields?.['GL Code']).toBeUndefined();
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].errors).toBeUndefined();
        });

        it('should handle empty GL code update', async () => {
            // Given a policy with a tag that has an existing GL Code
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';
            const emptyGLCode = '';

            fakePolicyTags[tagListName].tags[tagName] = {
                ...fakePolicyTags[tagListName].tags[tagName],
                // eslint-disable-next-line @typescript-eslint/naming-convention
                'GL Code': 'EXISTING_GL_CODE',
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When setPolicyTagGLCode is called with empty GL code to clear it
            setPolicyTagGLCode({policyID: fakePolicy.id, tagName, tagListIndex: 0, glCode: emptyGLCode, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            // Then the tag should have empty GL code
            const updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]['GL Code']).toBe(emptyGLCode);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            mockFetch.resume();
            await waitForBatchedUpdates();
        });

        it('should handle API failure and restore original state with error', async () => {
            // Given a policy with a tag that has an existing GL Code
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';
            const originalGLCode = 'ORIGINAL_GL_CODE_789';
            const newGLCode = 'NEW_GL_CODE_123';

            fakePolicyTags[tagListName].tags[tagName] = {
                ...fakePolicyTags[tagListName].tags[tagName],
                // eslint-disable-next-line @typescript-eslint/naming-convention
                'GL Code': originalGLCode,
            };

            mockFetch.pause();

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            // When setPolicyTagGLCode is called and API fails
            mockFetch.fail();
            setPolicyTagGLCode({policyID: fakePolicy.id, tagName, tagListIndex: 0, glCode: newGLCode, policyTags: fakePolicyTags});
            await waitForBatchedUpdates();

            mockFetch.resume();
            await waitForBatchedUpdates();

            // Then the tag should be restored to original state with error
            const updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]['GL Code']).toBe(originalGLCode);
            expect(updatedPolicyTags?.[tagListName]?.tags[tagName].errors).toBeTruthy();
        });

        it('should work with data from useOnyx hook', async () => {
            // Given a policy with a tag that has an existing GL Code
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Test Tag List';
            const fakePolicyTags = createRandomPolicyTags(tagListName, 1);
            const tagName = Object.keys(fakePolicyTags?.[tagListName]?.tags ?? {}).at(0) ?? '';
            const newGLCode = 'NEW_GL_CODE_123';

            fakePolicyTags[tagListName].tags[tagName] = {
                ...fakePolicyTags[tagListName].tags[tagName],
                // eslint-disable-next-line @typescript-eslint/naming-convention
                'GL Code': 'OLD_GL_CODE',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            const {result} = renderHook(() => useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`));

            await waitFor(() => {
                expect(result.current[0]).toBeDefined();
            });

            await act(async () => {
                // When setPolicyTagGLCode is called with data from useOnyx
                setPolicyTagGLCode({policyID: fakePolicy.id, tagName, tagListIndex: 0, glCode: newGLCode, policyTags: result.current[0]});
                await waitForBatchedUpdates();
            });

            // Then the tag should have updated GL code
            const updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags?.[tagListName]?.tags[tagName]['GL Code']).toBe(newGLCode);
            // Check optimistic data - pendingAction should be set
            if (updatedPolicyTags?.[tagListName]?.tags[tagName].pendingAction) {
                expect(updatedPolicyTags[tagListName].tags[tagName].pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            }
        });

        it('should update GL code for a dependent tag stored under a unique record key', async () => {
            const fakePolicy = createRandomPolicy(0);
            const tagListName = 'Project';
            const engineeringRoadshowKey = 'Roadshow-1';
            const fakePolicyTags: PolicyTagLists = {
                [tagListName]: {
                    name: tagListName,
                    orderWeight: 1,
                    required: false,
                    tags: {
                        Roadshow: {name: 'Roadshow', enabled: true, rules: {parentTagsFilter: '^Marketing$'}},
                    },
                },
            };
            const engineeringRoadshowTag: PolicyTag = {
                name: 'Roadshow',
                enabled: true,
                rules: {parentTagsFilter: '^Engineering$'},
            };
            engineeringRoadshowTag['GL Code'] = '1111';
            fakePolicyTags[tagListName].tags[engineeringRoadshowKey] = engineeringRoadshowTag;
            const newGLCode = 'NEW_GL_CODE_789';

            mockFetch.pause();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakePolicyTags);

            setPolicyTagGLCode({
                policyID: fakePolicy.id,
                tagName: 'Roadshow',
                tagListIndex: 1,
                glCode: newGLCode,
                policyTags: fakePolicyTags,
                parentTagsFilter: '^Engineering$',
            });
            await waitForBatchedUpdates();

            const updatedPolicyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);

            expect(updatedPolicyTags?.[tagListName]?.tags['Roadshow-1']['GL Code']).toBe(newGLCode);
            expect(updatedPolicyTags?.[tagListName]?.tags.Roadshow['GL Code']).toBeUndefined();

            mockFetch.resume();
            await waitForBatchedUpdates();
        });
    });

    describe('createPolicyTag with onboarding task completion', () => {
        const FAKE_ACCOUNT_ID = 12345;
        const FAKE_PARENT_REPORT_ID = '999999';
        const fakeParentReport = {
            reportID: FAKE_PARENT_REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
        };

        it('should create a new tag and complete SETUP_TAGS task', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeTags = createRandomPolicyTags('TestTagList', 2);
            const newTagName = 'New tag';

            const fakeTaskReportID = '123456';
            const fakeTaskReport = {
                reportID: fakeTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: FAKE_ACCOUNT_ID,
                parentReportID: FAKE_PARENT_REPORT_ID,
                policyID: fakePolicy.id,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`, fakeTaskReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_PARENT_REPORT_ID}`, fakeParentReport);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: fakeTaskReport,
                setupTagsTaskParentReport: fakeParentReport,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: undefined,
                setupCategoriesAndTagsTaskParentReport: undefined,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: FAKE_ACCOUNT_ID,
                policyHasCustomCategories: false,
            });

            await waitForBatchedUpdates();

            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const tagList = Object.values(policyTags ?? {}).at(0);
            const newTag = tagList?.tags?.[newTagName];
            expect(newTag?.name).toBe(newTagName);

            const taskReport = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`);
            expect(taskReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(taskReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('should complete SETUP_CATEGORIES_AND_TAGS task when creating tag and categories already exist', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeTags = createRandomPolicyTags('TestTagList', 2);
            const newTagName = 'New tag with categories';

            const fakeTaskReportID = '789012';
            const fakeTaskReport = {
                reportID: fakeTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: FAKE_ACCOUNT_ID,
                parentReportID: FAKE_PARENT_REPORT_ID,
                policyID: fakePolicy.id,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`, fakeTaskReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_PARENT_REPORT_ID}`, fakeParentReport);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});
            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: fakeTaskReport,
                setupCategoriesAndTagsTaskParentReport: fakeParentReport,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: FAKE_ACCOUNT_ID,
                policyHasCustomCategories: true,
            });

            await waitForBatchedUpdates();

            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const tagList = Object.values(policyTags ?? {}).at(0);
            const newTag = tagList?.tags?.[newTagName];
            expect(newTag?.name).toBe(newTagName);

            const taskReport = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`);
            expect(taskReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.APPROVED);
            expect(taskReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.APPROVED);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('should NOT complete SETUP_CATEGORIES_AND_TAGS task when creating tag but no custom categories exist', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeTags = createRandomPolicyTags('TestTagList', 2);
            const newTagName = 'New tag without categories';

            const fakeTaskReportID = '345678';
            const fakeTaskReport = {
                reportID: fakeTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: FAKE_ACCOUNT_ID,
                parentReportID: FAKE_PARENT_REPORT_ID,
                policyID: fakePolicy.id,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`, fakeTaskReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_PARENT_REPORT_ID}`, fakeParentReport);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: undefined,
                setupTagsTaskParentReport: undefined,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: fakeTaskReport,
                setupCategoriesAndTagsTaskParentReport: fakeParentReport,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: FAKE_ACCOUNT_ID,
                policyHasCustomCategories: false,
            });

            await waitForBatchedUpdates();

            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const tagList = Object.values(policyTags ?? {}).at(0);
            const newTag = tagList?.tags?.[newTagName];
            expect(newTag?.name).toBe(newTagName);

            const taskReport = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`);
            expect(taskReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(taskReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('should NOT complete onboarding task when task belongs to a different workspace', async () => {
            const fakePolicy = createRandomPolicy(0);
            const fakeTags = createRandomPolicyTags('TestTagList', 2);
            const newTagName = 'New tag in different workspace';
            const differentPolicyID = 'different-policy-id';

            const fakeTaskReportID = '567890';
            const fakeTaskReport = {
                reportID: fakeTaskReportID,
                type: CONST.REPORT.TYPE.TASK,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                ownerAccountID: FAKE_ACCOUNT_ID,
                parentReportID: FAKE_PARENT_REPORT_ID,
                policyID: differentPolicyID,
            };

            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicy.id}`, fakePolicy);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`, fakeTags);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`, fakeTaskReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${FAKE_PARENT_REPORT_ID}`, fakeParentReport);

            const {result: policyData} = renderHook(() => usePolicyData(fakePolicy.id), {wrapper: OnyxListItemProvider});

            createPolicyTag({
                isVendorMatchingBetaEnabled: false,
                policyData: policyData.current,
                tagName: newTagName,
                setupTagsTaskReport: fakeTaskReport,
                setupTagsTaskParentReport: fakeParentReport,
                isSetupTagsTaskParentReportArchived: false,
                setupTagsHasOutstandingChildTask: false,
                setupTagsParentReportAction: undefined,
                setupCategoriesAndTagsTaskReport: fakeTaskReport,
                setupCategoriesAndTagsTaskParentReport: fakeParentReport,
                isSetupCategoriesAndTagsTaskParentReportArchived: false,
                setupCategoriesAndTagsHasOutstandingChildTask: false,
                setupCategoriesAndTagsParentReportAction: undefined,
                currentUserAccountID: FAKE_ACCOUNT_ID,
                policyHasCustomCategories: true,
            });

            await waitForBatchedUpdates();

            const policyTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${fakePolicy.id}`);
            const tagList = Object.values(policyTags ?? {}).at(0);
            const newTag = tagList?.tags?.[newTagName];
            expect(newTag?.name).toBe(newTagName);

            const taskReport = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.REPORT}${fakeTaskReportID}`);
            expect(taskReport?.stateNum).toBe(CONST.REPORT.STATE_NUM.OPEN);
            expect(taskReport?.statusNum).toBe(CONST.REPORT.STATUS_NUM.OPEN);

            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });
    });
    describe('setPolicyMemberTagVisibility', () => {
        const policyID = 'FE51B783319C2F40';
        const alice = 111;
        const bob = 222;
        const carol = 333;
        const policyMemberAccountIDs = [alice, bob, carol];
        const buildVisibleTo = (...accountIDs: number[]): Record<string, boolean> => Object.fromEntries(accountIDs.map((accountID) => [accountID, true]));

        // The Onyx key of the Department list differs from its name, so the action has to send the name and write under the key
        const policyTags: PolicyTagLists = {
            DepartmentKey: {
                name: 'Department',
                orderWeight: 0,
                required: false,
                tags: {
                    Sales: {name: 'Sales', enabled: true, visibleTo: null},
                    Engineering: {name: 'Engineering', enabled: true, visibleTo: buildVisibleTo(alice, bob)},
                    Marketing: {name: 'Marketing', enabled: true, visibleTo: buildVisibleTo(alice)},
                },
            },
            Project: {
                name: 'Project',
                orderWeight: 1,
                required: false,
                tags: {Apollo: {name: 'Apollo', enabled: true, visibleTo: null}},
            },
        };

        it('optimistically gives the member the tag, sends the list name, and clears the pending state on success', async () => {
            // Given Carol can only use Sales in Department
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, policyTags);

            // When the admin checks Marketing as well
            setPolicyMemberTagVisibility(policyID, [carol], 0, ['Sales', 'Marketing'], policyTags, policyMemberAccountIDs, ['carol@example.com']);
            await waitForBatchedUpdates();

            // Then the API gets the list's name, not its Onyx key or orderWeight
            TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_POLICY_MEMBER_TAG_VISIBILITY, 0, {
                policyID,
                accountIDList: JSON.stringify([carol]),
                tagListName: 'Department',
                tags: JSON.stringify(['Sales', 'Marketing']),
            });

            // And Marketing gains Carol under the list's Onyx key, while Sales stays open and Project is untouched
            let updatedTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
            expect(updatedTags?.DepartmentKey?.tags?.Marketing?.visibleTo).toEqual(buildVisibleTo(alice, carol));
            expect(updatedTags?.DepartmentKey?.tags?.Marketing?.pendingFields?.visibleTo).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedTags?.DepartmentKey?.tags?.Sales?.visibleTo).toBeUndefined();
            expect(updatedTags?.Project?.tags?.Apollo?.pendingFields?.visibleTo).toBeUndefined();

            // And the change is pending on Carol's Department field only
            let updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['carol@example.com']?.pendingFields?.tagVisibility_0).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(updatedPolicy?.employeeList?.['carol@example.com']?.pendingFields?.tagVisibility_1).toBeUndefined();

            // When the request succeeds
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();

            // Then nothing is pending anymore
            updatedTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
            expect(updatedTags?.DepartmentKey?.tags?.Marketing?.pendingFields?.visibleTo).toBeFalsy();
            updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['carol@example.com']?.pendingFields?.tagVisibility_0).toBeFalsy();
        });

        it('restricts an open tag to every other member', async () => {
            // Given Sales is open to everyone
            mockFetch?.pause?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, policyTags);

            // When the admin unchecks Sales for Bob
            setPolicyMemberTagVisibility(policyID, [bob], 0, ['Engineering'], policyTags, policyMemberAccountIDs, ['bob@example.com']);
            await waitForBatchedUpdates();

            // Then Sales is limited to every member but Bob
            const updatedTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
            expect(updatedTags?.DepartmentKey?.tags?.Sales?.visibleTo).toEqual(buildVisibleTo(alice, carol));
            await mockFetch?.resume?.();
            await waitForBatchedUpdates();
        });

        it('restores the previous visibility and sets the error on the member on failure', async () => {
            // Given a request that will fail
            mockFetch?.fail?.();
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`, policyTags);

            // When the admin unchecks Sales for Bob
            setPolicyMemberTagVisibility(policyID, [bob], 0, ['Engineering'], policyTags, policyMemberAccountIDs, ['bob@example.com']);
            await waitForBatchedUpdates();

            // Then Sales is open to everyone again, with no error on the tag itself
            const updatedTags = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
            expect(updatedTags?.DepartmentKey?.tags?.Sales?.visibleTo).toBeFalsy();
            expect(updatedTags?.DepartmentKey?.tags?.Sales?.pendingFields?.visibleTo).toBeFalsy();
            expect(updatedTags?.DepartmentKey?.tags?.Sales?.errors).toBeFalsy();

            // And the error shows on Bob's Department field
            let updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['bob@example.com']?.errorFields?.tagVisibility_0).toBeTruthy();

            // When the admin dismisses it
            clearPolicyMemberTagVisibilityError(policyID, 'bob@example.com', 0);
            await waitForBatchedUpdates();

            // Then the error is gone
            updatedPolicy = await OnyxUtils.get(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
            expect(updatedPolicy?.employeeList?.['bob@example.com']?.errorFields?.tagVisibility_0).toBeFalsy();
        });
    });
});
