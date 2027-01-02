import {
    addAdminToDomain,
    addMemberToDomain,
    approveDomainAccountMergeRequest,
    approveDomainAdminshipRequest,
    changeDomainSecurityGroup,
    clearAdminshipRequesterError,
    clearDomainErrors,
    clearDomainMemberError,
    clearDomainMembersSelectedForMove,
    clearDomainSecurityGroupSettingError,
    clearGroupCreateError,
    clearGroupDeleteError,
    clearTwoFactorAuthExemptEmailsErrors,
    clearVacationDelegateError,
    closeUserAccount,
    createDomain,
    createDomainSecurityGroup,
    declineDomainAdminshipRequest,
    deleteDomainSecurityGroup,
    deleteDomainVacationDelegate,
    denyDomainAccountMergeRequest,
    getScimToken,
    requestDomainAdminship,
    resetCreateDomainForm,
    resetDomain,
    resetDomainMemberTwoFactorAuth,
    revokeDomainMemberSessions,
    setCreateDomainAlreadyHaveAccessError,
    setDefaultSecurityGroup,
    setDomainMembersSelectedForMove,
    setDomainVacationDelegate,
    setTwoFactorAuthExemptEmailForDomain,
    updateDomainSecurityGroup,
} from '@libs/actions/Domain';
import {ScimTokenState} from '@libs/actions/ScimToken/ScimTokenUtils';
import * as SignInRedirect from '@libs/actions/SignInRedirect';
import * as API from '@libs/API';
import type {makeRequestWithSideEffects, write} from '@libs/API';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import Growl from '@libs/Growl';
import * as NetworkState from '@libs/NetworkState';
import {generateAccountID} from '@libs/UserUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Domain, DomainSecurityGroup, UserSecurityGroupData} from '@src/types/onyx';
import type {SecurityGroupKey} from '@src/types/onyx/Domain';
import type {BaseVacationDelegate} from '@src/types/onyx/VacationDelegate';

import type {OnyxSetInput} from 'react-native-onyx';

import {Num} from 'expensify-common';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

OnyxUpdateManager();
describe('actions/Domain', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        IntlStore.load(CONST.LOCALES.EN);
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    it('createDomain', () => {
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        const domainKeysBeforeCreation = new Set([`${ONYXKEYS.COLLECTION.DOMAIN}123`]);
        createDomain('test.com', domainKeysBeforeCreation);

        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.CREATE_DOMAIN,
            {domainName: 'test.com'},
            {
                successData: [expect.objectContaining({value: {hasCreationSucceeded: true, isLoading: null}})],
                optimisticData: [expect.objectContaining({value: {hasCreationSucceeded: null, isLoading: true, errors: null, domainAccountID: null}})],
                failureData: [expect.objectContaining({value: {isLoading: null, domainKeysBeforeCreation: [...domainKeysBeforeCreation]}})],
            },
        );

        apiWriteSpy.mockRestore();
    });

    it('resetCreateDomainForm - clears form onyx data', async () => {
        const timestamp = 123;

        await Onyx.set(ONYXKEYS.FORMS.CREATE_DOMAIN_FORM, {
            hasCreationSucceeded: true,
            errors: {[timestamp]: 'error'},
        });

        resetCreateDomainForm();

        await TestHelper.getOnyxData({
            key: ONYXKEYS.FORMS.CREATE_DOMAIN_FORM,
            callback: (form) => {
                expect(form?.hasCreationSucceeded).toBeFalsy();
                expect(form?.errors).toBeFalsy();
            },
        });
    });

    it('setCreateDomainAlreadyHaveAccessError - sets an inline error and clears domainAccountID', async () => {
        await Onyx.set(ONYXKEYS.FORMS.CREATE_DOMAIN_FORM, {
            domainAccountID: 123,
        });

        setCreateDomainAlreadyHaveAccessError();

        await TestHelper.getOnyxData({
            key: ONYXKEYS.FORMS.CREATE_DOMAIN_FORM,
            callback: (form) => {
                expect(form?.domainAccountID).toBeFalsy();
                expect(form?.errors).toBeTruthy();
            },
        });
    });

    it('resetDomain', () => {
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        const domainAccountID = 123;
        const domainName = 'test.com';

        resetDomain(domainAccountID, domainName);

        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.DELETE_DOMAIN,
            {domainAccountID, domainName},
            {
                optimisticData: [
                    expect.objectContaining({value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}),
                    expect.objectContaining({value: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}),
                ],
                successData: [expect.objectContaining({value: null}), expect.objectContaining({value: {pendingAction: null}}), expect.objectContaining({value: {errors: null}})],
                failureData: [
                    expect.objectContaining({value: {pendingAction: null}}),
                    expect.objectContaining({value: {pendingAction: null}}),
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                    expect.objectContaining({value: {errors: expect.any(Object)}}),
                ],
            },
        );

        apiWriteSpy.mockRestore();
    });

    describe('requestDomainAdminship', () => {
        it('optimistically marks the requester as pending', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const currentUserAccountID = 456;

            requestDomainAdminship(domainAccountID, currentUserAccountID, false);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const optimisticUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.REQUEST_DOMAIN_ADMINSHIP, {domainAccountID}, expect.anything());
            // eslint-disable-next-line hosted/naming-convention
            expect(optimisticUpdate.value).toMatchObject({domain_adminRequesters: {[currentUserAccountID]: 'read'}});

            apiWriteSpy.mockRestore();
        });

        it('rolls only the requester back on failure when the domain is one the user can see', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const currentUserAccountID = 456;

            requestDomainAdminship(domainAccountID, currentUserAccountID, false);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const failureUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            // eslint-disable-next-line hosted/naming-convention
            expect(failureUpdate.value).toMatchObject({domain_adminRequesters: {[currentUserAccountID]: null}});

            apiWriteSpy.mockRestore();
        });

        it('drops the whole entry on failure when it only exists to carry the flow, so no empty domain lingers', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const currentUserAccountID = 456;

            requestDomainAdminship(domainAccountID, currentUserAccountID, true);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const failureUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, Onyx.METHOD.SET, false);

            expect(failureUpdate.value).toBeNull();

            apiWriteSpy.mockRestore();
        });
    });

    it('clearDomainErrors- clears domain errors and pending actions', async () => {
        const domainAccountID = 123;
        const timestamp = 456;

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
            errors: {[timestamp]: 'error'},
        });

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        });

        clearDomainErrors(domainAccountID);

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            callback: (errors) => {
                expect(errors?.errors).toBeFalsy();
            },
        });

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            callback: (pendingActions) => {
                expect(pendingActions?.pendingAction).toBeFalsy();
            },
        });
    });

    it('applies and clears added domain membership on success through real Onyx', async () => {
        // Given an existing security group with an unrelated member, as stored in the domain collection.
        const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}123` as const;
        const groupKey: SecurityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}10`;
        const domain: NonNullable<OnyxSetInput<typeof ONYXKEYS.COLLECTION.DOMAIN>> = {};
        domain[groupKey] = {shared: {[String(99)]: 'read'}};
        await Onyx.set(domainKey, domain);
        const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);
        // When the actual action creates membership for its generated account ID.
        addMemberToDomain(123, 'new@example.com', '10');
        const data = request.mock.calls.at(0)?.[2];
        expect(data).toBeDefined();
        await Onyx.update(data?.optimisticData ?? []);
        const accountID = generateAccountID('new@example.com');
        // Then real nested merges retain the unrelated member and success removes only the optimistic membership.
        const optimisticDomain = await getOnyxValue(domainKey);
        expect(optimisticDomain?.[groupKey]?.shared?.[String(accountID)]).toBe('read');
        expect(optimisticDomain?.[groupKey]?.shared?.['99']).toBe('read');
        await Onyx.update(data?.successData ?? []);
        const settledDomain = await getOnyxValue(domainKey);
        expect(settledDomain?.[groupKey]?.shared).not.toHaveProperty(String(accountID));
        expect(settledDomain?.[groupKey]?.shared?.['99']).toBe('read');
        request.mockRestore();
    });

    it('addMemberToDomain', () => {
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        const domainAccountID = 123;
        const email = 'test@example.com';
        const defaultSecurityGroupID = '1';

        addMemberToDomain(domainAccountID, email, defaultSecurityGroupID);

        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.ADD_DOMAIN_MEMBER,
            {email, domainAccountID},
            {
                optimisticData: [
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                        value: expect.any(Object),
                    }),
                    expect.objectContaining({
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                        value: expect.any(Object),
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                        value: {member: {[email]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}},
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                        value: {memberErrors: {[email]: {errors: null}}},
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                        value: {type: 'members', id: expect.any(String)},
                    }),
                ],
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                        value: {memberErrors: {[email]: {errors: null}}},
                    }),
                ]),
                failureData: expect.arrayContaining([
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                        value: {memberErrors: {[email]: {errors: expect.any(Object)}}},
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                        value: {member: {[email]: {pendingAction: null}}},
                    }),
                    expect.objectContaining({
                        key: `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`,
                        value: {type: null, id: null},
                    }),
                ]),
            },
        );

        apiWriteSpy.mockRestore();
    });

    it('addAdminToDomain - adds optimistic personal details, clears them on success and keeps them on failure', () => {
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        const domainAccountID = 123;
        const accountID = 456;
        const targetEmail = 'test@example.com';
        const domainName = 'test.com';

        addAdminToDomain(domainAccountID, accountID, targetEmail, domainName, true);

        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.ADD_DOMAIN_ADMIN,
            {domainName, targetEmail},
            {
                optimisticData: expect.arrayContaining([
                    expect.objectContaining({
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {
                            [accountID]: {
                                accountID,
                                login: targetEmail,
                                displayName: targetEmail,
                                isOptimisticPersonalDetail: true,
                            },
                        },
                    }),
                ]),
                successData: expect.arrayContaining([
                    expect.objectContaining({
                        key: ONYXKEYS.PERSONAL_DETAILS_LIST,
                        value: {[accountID]: null},
                    }),
                ]),
                // Kept on failure so the errored row still renders with its dismiss button.
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                failureData: expect.not.arrayContaining([expect.objectContaining({key: ONYXKEYS.PERSONAL_DETAILS_LIST})]),
            },
        );

        apiWriteSpy.mockRestore();
    });

    it('addAdminToDomain - does not update optimistic personal details for non-optimistic accounts', () => {
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        const domainAccountID = 123;
        const accountID = 456;
        const targetEmail = 'test@example.com';
        const domainName = 'test.com';

        addAdminToDomain(domainAccountID, accountID, targetEmail, domainName, false);

        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.ADD_DOMAIN_ADMIN,
            {domainName, targetEmail},
            expect.objectContaining({
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                optimisticData: expect.not.arrayContaining([expect.objectContaining({key: ONYXKEYS.PERSONAL_DETAILS_LIST})]),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                successData: expect.not.arrayContaining([expect.objectContaining({key: ONYXKEYS.PERSONAL_DETAILS_LIST})]),
                // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                failureData: expect.not.arrayContaining([expect.objectContaining({key: ONYXKEYS.PERSONAL_DETAILS_LIST})]),
            }),
        );

        apiWriteSpy.mockRestore();
    });

    describe('approveDomainAdminshipRequest', () => {
        it('calls API.write with ADD_DOMAIN_ADMIN and the domainAccountID', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;
            const targetEmail = 'test@example.com';
            const domainName = 'test.com';

            approveDomainAdminshipRequest(domainAccountID, accountID, targetEmail, domainName);

            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.ADD_DOMAIN_ADMIN, {domainName, targetEmail, domainAccountID}, expect.anything());

            apiWriteSpy.mockRestore();
        });

        it('optimistically grants the permission key and clears the pending request', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;
            const permissionKey = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${accountID}`;

            approveDomainAdminshipRequest(domainAccountID, accountID, 'test@example.com', 'test.com');

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const permissionUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, Onyx.METHOD.MERGE, true);
            const pendingActionUpdate = TestHelper.getRequiredOnyxUpdate(
                onyxData,
                'optimisticData',
                `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                Onyx.METHOD.MERGE,
                true,
            );
            const errorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, Onyx.METHOD.MERGE, true);
            const highlightUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            expect(permissionUpdate.value).toMatchObject({[permissionKey]: accountID});
            expect(pendingActionUpdate.value).toEqual({admin: {[accountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}});
            expect(errorsUpdate.value).toEqual({
                adminErrors: {[accountID]: {errors: null}},
                adminshipRequesterErrors: {[accountID]: {errors: null}},
            });
            expect(highlightUpdate.value).toEqual({type: 'admins', id: String(accountID)});

            apiWriteSpy.mockRestore();
        });

        it('restores the pending request and nulls the permission key on failure, with the error parked on the requester', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;
            const permissionKey = `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}${accountID}`;

            approveDomainAdminshipRequest(domainAccountID, accountID, 'test@example.com', 'test.com');

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const domainOnyxKey = `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`;
            const domainUpdates = TestHelper.getRequiredOnyxUpdates(onyxData, 'failureData').filter(
                (candidate): candidate is {key: string; value: Record<string, unknown>} =>
                    typeof candidate === 'object' && candidate !== null && 'key' in candidate && candidate.key === domainOnyxKey,
            );
            const combinedDomainValue = domainUpdates.reduce<Record<string, unknown>>((acc, update) => {
                Object.assign(acc, update.value);
                return acc;
            }, {});
            const pendingActionUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, Onyx.METHOD.MERGE, true);
            const errorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, Onyx.METHOD.MERGE, true);
            const highlightUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            expect(domainUpdates).toHaveLength(2);
            // eslint-disable-next-line hosted/naming-convention
            expect(combinedDomainValue).toEqual({[permissionKey]: null, domain_adminRequesters: {[accountID]: 'read'}});
            expect(pendingActionUpdate.value).toEqual({admin: {[accountID]: null}});
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            expect(errorsUpdate.value).toEqual({adminshipRequesterErrors: {[accountID]: {errors: expect.any(Object)}}});
            expect(highlightUpdate.value).toEqual({type: null, id: null});

            apiWriteSpy.mockRestore();
        });
    });

    describe.each([
        {resolveRequest: approveDomainAccountMergeRequest, command: WRITE_COMMANDS.APPROVE_DOMAIN_ACCOUNT_MERGE_REQUEST, successMarker: 'accountMergeRequestApproveSuccess' as const},
        {resolveRequest: denyDomainAccountMergeRequest, command: WRITE_COMMANDS.DENY_DOMAIN_ACCOUNT_MERGE_REQUEST, successMarker: 'accountMergeRequestDenySuccess' as const},
    ])('$command', ({resolveRequest, command, successMarker}) => {
        it('stores the pending action off the review entry, restores retry on failure and clears pending on success', () => {
            // Given one reviewable request, both resolutions must keep it retryable until the server confirms
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const mergeRequestID = 'merge-1';
            const reviewKey = `${ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW}${domainAccountID}` as const;
            const pendingKey = `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}` as const;
            const errorsKey = `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const;

            // When the chosen resolution is queued
            resolveRequest(domainAccountID, mergeRequestID);

            // Then it writes the matching command and we can inspect the Onyx updates it queued
            expect(apiWriteSpy).toHaveBeenCalledWith(command, {domainAccountID, mergeRequestID}, expect.anything());
            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);

            // Then the optimistic update marks the request pending and clears its error on the pending-actions/errors keys, which the OpenDomainPage response never replaces, so a slow response cannot clear a denial in flight
            const optimisticPending = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', pendingKey, Onyx.METHOD.MERGE, true);
            expect(optimisticPending.value.accountMergeRequest).toEqual({[mergeRequestID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});
            const optimisticErrors = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', errorsKey, Onyx.METHOD.MERGE, true);
            expect(optimisticErrors.value.accountMergeRequestErrors).toEqual({[mergeRequestID]: {errors: null}});

            // Then the failure update clears the pending action and surfaces a retryable error, leaving the review entry intact so the row stays on the page
            const failurePending = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', pendingKey, Onyx.METHOD.MERGE, true);
            expect(failurePending.value.accountMergeRequest).toEqual({[mergeRequestID]: {pendingAction: null}});
            const failureErrors = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', errorsKey, Onyx.METHOD.MERGE, true);
            expect(failureErrors.value.accountMergeRequestErrors).toEqual({[mergeRequestID]: {errors: expect.any(Object) as unknown}});

            // Then the success update merges null to drop the review entry outright
            const successReview = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', reviewKey, Onyx.METHOD.MERGE, true);
            expect(successReview.value[mergeRequestID]).toBeNull();

            // Then the success update clears the pending action and sets the confirmation marker the page consumes to show the toast once the server applied the denial
            const successPending = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', pendingKey, Onyx.METHOD.MERGE, true);
            expect(successPending.value.accountMergeRequest).toEqual({[mergeRequestID]: null});
            expect(successPending.value[successMarker]).toEqual({[mergeRequestID]: true});

            // Then the success update clears any earlier denial error
            const successErrors = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', errorsKey, Onyx.METHOD.MERGE, true);
            expect(successErrors.value.accountMergeRequestErrors).toEqual({[mergeRequestID]: null});

            apiWriteSpy.mockRestore();
        });
    });

    describe('declineDomainAdminshipRequest', () => {
        it('calls API.write with DECLINE_DOMAIN_ADMINSHIP_REQUEST and correct parameters', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;

            declineDomainAdminshipRequest(domainAccountID, accountID);

            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DECLINE_DOMAIN_ADMINSHIP_REQUEST, {domainAccountID, targetAccountID: accountID}, expect.anything());

            apiWriteSpy.mockRestore();
        });

        it('optimistically marks the requester pending delete and clears its error', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;

            declineDomainAdminshipRequest(domainAccountID, accountID);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const pendingActionUpdate = TestHelper.getRequiredOnyxUpdate(
                onyxData,
                'optimisticData',
                `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                Onyx.METHOD.MERGE,
                true,
            );
            const errorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            expect(pendingActionUpdate.value).toEqual({adminshipRequester: {[accountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}});
            expect(errorsUpdate.value).toEqual({adminshipRequesterErrors: {[accountID]: {errors: null}}});

            apiWriteSpy.mockRestore();
        });

        it('clears the pending action and sets an error on failure', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;

            declineDomainAdminshipRequest(domainAccountID, accountID);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const pendingActionUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, Onyx.METHOD.MERGE, true);
            const errorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            expect(pendingActionUpdate.value).toEqual({adminshipRequester: {[accountID]: {pendingAction: null}}});
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            expect(errorsUpdate.value).toEqual({adminshipRequesterErrors: {[accountID]: {errors: expect.any(Object)}}});

            apiWriteSpy.mockRestore();
        });

        it('drops the requester only once the decline succeeds, so the row survives offline and on failure', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const accountID = 456;

            declineDomainAdminshipRequest(domainAccountID, accountID);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const domainUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, Onyx.METHOD.MERGE, true);
            const pendingActionUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, Onyx.METHOD.MERGE, true);

            // eslint-disable-next-line hosted/naming-convention
            expect(domainUpdate.value).toEqual({domain_adminRequesters: {[accountID]: null}});
            expect(pendingActionUpdate.value).toEqual({adminshipRequester: {[accountID]: null}});

            // The requester has to stay put until then: offline the row renders from its pending action, and on failure it
            // renders to show the error, so neither the optimistic nor the failure data may touch the domain.
            const domainKeyUpdate = expect.objectContaining({key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`});
            expect(TestHelper.getRequiredOnyxUpdates(onyxData, 'optimisticData')).toEqual(expect.not.arrayContaining([domainKeyUpdate]));
            expect(TestHelper.getRequiredOnyxUpdates(onyxData, 'failureData')).toEqual(expect.not.arrayContaining([domainKeyUpdate]));

            apiWriteSpy.mockRestore();
        });
    });

    it('clearAdminshipRequesterError - clears the adminship requester error and pending action', async () => {
        const domainAccountID = 123;
        const accountID = 456;
        const timestamp = 789;

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
            adminshipRequesterErrors: {[accountID]: {errors: {[timestamp]: 'error'}}},
        });

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`, {
            adminshipRequester: {[accountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
        });

        clearAdminshipRequesterError(domainAccountID, accountID);

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            callback: (errors) => {
                expect(errors?.adminshipRequesterErrors?.[accountID]).toBeFalsy();
            },
        });

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            callback: (pendingActions) => {
                expect(pendingActions?.adminshipRequester?.[accountID]).toBeFalsy();
            },
        });
    });

    it('clearAddMemberError - clears member errors and optimistic data', async () => {
        const domainAccountID = 123;
        const email = 'test@example.com';
        const optimisticAccountID = generateAccountID(email);
        const defaultSecurityGroupID = '1';
        const DOMAIN_SECURITY_GROUP = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${defaultSecurityGroupID}` as const satisfies SecurityGroupKey;
        const timestamp = 456;

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const, {
            memberErrors: {
                [email]: {
                    errors: {[timestamp]: 'error'},
                },
            },
        });

        await Onyx.set(
            `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const,
            createMock<Domain>({
                [DOMAIN_SECURITY_GROUP]: {
                    shared: {
                        [optimisticAccountID]: 'read',
                    },
                },
            }),
        );

        clearDomainMemberError(domainAccountID, optimisticAccountID, email, defaultSecurityGroupID, true);

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            callback: (errors) => {
                expect(errors?.memberErrors?.[email]).toBeFalsy();
                expect(errors?.memberErrors?.[optimisticAccountID]).toBeFalsy();
            },
        });

        await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN}${string}`>({
            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
            callback: (domain) => {
                expect(domain).toBeTruthy();
                if (!domain) {
                    throw new Error('Expected domain data to be present.');
                }
                const securityGroup = domain[DOMAIN_SECURITY_GROUP];
                expect(securityGroup?.shared?.[optimisticAccountID]).toBeFalsy();
            },
        });
    });

    describe('closeUserAccount', () => {
        it('closeUserAccount - sends DELETE_DOMAIN_MEMBER API request with correct data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainName = 'test.com';
            const accountID = 456;
            const targetEmail = 'user@test.com';
            const securityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}1` as const;

            const securityGroupsData: UserSecurityGroupData = {
                key: securityGroupKey,
                securityGroup: {
                    shared: {
                        [accountID]: 'read',
                    },
                },
            };

            closeUserAccount(domainAccountID, domainName, targetEmail, accountID, securityGroupsData);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_MEMBER,
                {domain: domainName, domainAccountID, targetEmail, overrideProcessingReports: false},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {
                                member: {[targetEmail]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                                adminshipRequester: {[accountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                            },
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[targetEmail]: null}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[targetEmail]: null}, adminshipRequester: {[accountID]: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[targetEmail]: null}, adminshipRequesterErrors: {[accountID]: null}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {memberErrors: {[targetEmail]: expect.any(Object)}},
                        }),
                        // This restores the user to the security group if the API call fails
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[securityGroupKey]: {shared: {[accountID]: 'read'}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[targetEmail]: null}, adminshipRequester: {[accountID]: null}},
                        }),
                    ]),
                },
            );

            apiWriteSpy.mockRestore();
        });

        it('closeUserAccount - handles overrideProcessingReports flag', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainName = 'test.com';
            const targetEmail = 'user@test.com';
            const accountID = 456;

            closeUserAccount(domainAccountID, domainName, targetEmail, accountID, undefined, true);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_MEMBER,
                {domain: domainName, targetEmail, overrideProcessingReports: true, domainAccountID},
                expect.any(Object),
            );

            apiWriteSpy.mockRestore();
        });

        it('closeUserAccount - marks the adminship request for deletion and drops it only once the close lands', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainName = 'test.com';
            const targetEmail = 'user@test.com';
            const accountID = 456;

            closeUserAccount(domainAccountID, domainName, targetEmail, accountID, undefined);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_MEMBER,
                expect.any(Object),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: expect.objectContaining({adminshipRequester: {[accountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}}),
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            // eslint-disable-next-line hosted/naming-convention
                            value: {domain_adminRequesters: {[accountID]: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: expect.objectContaining({adminshipRequester: {[accountID]: null}}),
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: expect.objectContaining({adminshipRequester: {[accountID]: null}}),
                        }),
                    ]),
                }),
            );

            // The request entry is never removed optimistically, so there is nothing to restore on failure
            const requestersUpdate = expect.objectContaining({
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                // eslint-disable-next-line hosted/naming-convention, @typescript-eslint/no-unsafe-assignment
                value: expect.objectContaining({domain_adminRequesters: expect.anything()}),
            });
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_MEMBER,
                expect.any(Object),
                expect.objectContaining({
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                    optimisticData: expect.not.arrayContaining([requestersUpdate]),
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                    failureData: expect.not.arrayContaining([requestersUpdate]),
                }),
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('setDomainVacationDelegate', () => {
        it('sends SET_VACATION_DELEGATE request with ADD pending action when no existing delegate', () => {
            // Given a domain member with no vacation delegate set yet
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainMemberAccountID = 456;
            const creator = 'admin@test.com';
            const vacationer = 'vacationer@test.com';
            const delegate = 'delegate@test.com';
            const PRIVATE_VACATION_DELEGATE_KEY =
                `${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}` as const satisfies `${typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${string}`;

            // When a domain admin sets a delegate for that member
            setDomainVacationDelegate(domainAccountID, domainMemberAccountID, creator, vacationer, delegate);

            // Then the request is a persisted write with overridePolicyDiffWarning always true, since a domain admin
            // acting on someone else's behalf skips the per-workspace confirmation step entirely, and the pending
            // action is ADD because no delegate existed before this pick
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_VACATION_DELEGATE,
                {creator, vacationerEmail: vacationer, vacationDelegateEmail: delegate, overridePolicyDiffWarning: true, domainAccountID},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[PRIVATE_VACATION_DELEGATE_KEY]: {delegate, creator, clearAfter: null, previousDelegate: undefined, previousClearAfter: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[vacationer]: {vacationDelegateErrors: null}}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[PRIVATE_VACATION_DELEGATE_KEY]: {previousDelegate: null, previousClearAfter: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[vacationer]: {vacationDelegateErrors: null}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: null}}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {memberErrors: {[vacationer]: {vacationDelegateErrors: expect.any(Object)}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: null}}},
                        }),
                    ]),
                },
            );

            apiWriteSpy.mockRestore();
        });

        it('uses UPDATE pending action when existing delegate is present', () => {
            // Given a domain member who already has a vacation delegate set
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainMemberAccountID = 456;
            const creator = 'admin@test.com';
            const vacationer = 'vacationer@test.com';
            const delegate = 'newdelegate@test.com';
            const existingVacationDelegate: BaseVacationDelegate = {delegate: 'olddelegate@test.com'};

            // When a domain admin changes that member's delegate to someone new
            setDomainVacationDelegate(domainAccountID, domainMemberAccountID, creator, vacationer, delegate, existingVacationDelegate);

            // Then the pending action is UPDATE rather than ADD, since a delegate was already in place before this pick
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_VACATION_DELEGATE,
                expect.any(Object),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('setDomainVacationDelegate with clearAfter', () => {
        it('sends clearAfter and keeps the old one for rollback', () => {
            // Given a domain member whose delegate already clears on a date
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainMemberAccountID = 456;
            const vacationer = 'vacationer@test.com';
            const clearAfter = '2026-10-02 06:59:59';
            const vacationDelegate: BaseVacationDelegate = {delegate: 'old@test.com', creator: 'admin@test.com', clearAfter: '2026-09-30 06:59:59'};
            const PRIVATE_VACATION_DELEGATE_KEY =
                `${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}` as const satisfies `${typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${string}`;

            // When the admin saves a new delegate with a new clear after datetime
            setDomainVacationDelegate(domainAccountID, domainMemberAccountID, 'admin@test.com', vacationer, 'new@test.com', vacationDelegate, clearAfter);

            // Then the backend gets the datetime to clear the delegate at, and the old datetime is kept so dismissing an error can restore it
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_VACATION_DELEGATE,
                expect.objectContaining({vacationDelegateEmail: 'new@test.com', clearAfter}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {
                                [PRIVATE_VACATION_DELEGATE_KEY]: expect.objectContaining({
                                    delegate: 'new@test.com',
                                    clearAfter,
                                    previousDelegate: 'old@test.com',
                                    previousClearAfter: '2026-09-30 06:59:59',
                                }),
                            },
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('deleteDomainVacationDelegate', () => {
        it('deleteDomainVacationDelegate - sends DELETE_VACATION_DELEGATE request with correct data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const domainMemberAccountID = 456;
            const vacationer = 'vacationer@test.com';
            const vacationDelegate: BaseVacationDelegate = {delegate: 'delegate@test.com', creator: 'admin@test.com'};
            const PRIVATE_VACATION_DELEGATE_KEY =
                `${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}` as const satisfies `${typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${string}`;

            deleteDomainVacationDelegate(domainAccountID, domainMemberAccountID, vacationer, vacationDelegate);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_VACATION_DELEGATE,
                {vacationerEmail: vacationer, domainAccountID},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {
                                [PRIVATE_VACATION_DELEGATE_KEY]: {creator: null, delegate: null, clearAfter: null, previousDelegate: vacationDelegate.delegate, previousClearAfter: null},
                            },
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[vacationer]: {vacationDelegateErrors: null}}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: null}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[vacationer]: {vacationDelegateErrors: null}}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[PRIVATE_VACATION_DELEGATE_KEY]: vacationDelegate},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[vacationer]: {vacationDelegate: null}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {memberErrors: {[vacationer]: {vacationDelegateErrors: expect.any(Object)}}},
                        }),
                    ]),
                },
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('clearVacationDelegateError', () => {
        it('restores the previous delegate and clears errors and pending actions', async () => {
            const domainAccountID = 123;
            const domainMemberAccountID = 456;
            const domainMemberEmail = 'member@test.com';
            const previousDelegate = 'olddelegate@test.com';
            const PRIVATE_VACATION_DELEGATE_KEY =
                `${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}` as const satisfies `${typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${string}`;
            const timestamp = 789;

            await Onyx.set(
                `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const,
                createMock<Domain>({
                    [PRIVATE_VACATION_DELEGATE_KEY]: {delegate: 'currentdelegate@test.com', creator: 'admin@test.com'},
                }),
            );
            await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const, {
                memberErrors: {[domainMemberEmail]: {vacationDelegateErrors: {[timestamp]: 'error'}}},
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}` as const, {
                member: {[domainMemberEmail]: {vacationDelegate: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            });

            clearVacationDelegateError(domainAccountID, domainMemberAccountID, domainMemberEmail, previousDelegate);

            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                callback: (domain) => {
                    expect(domain).toBeTruthy();
                    if (!domain) {
                        throw new Error('Expected domain data to be present.');
                    }
                    const delegateData = domain[PRIVATE_VACATION_DELEGATE_KEY];
                    expect(delegateData?.delegate).toBe(previousDelegate);
                },
            });
            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                callback: (errors) => {
                    expect(errors?.memberErrors?.[domainMemberEmail]?.vacationDelegateErrors).toBeFalsy();
                },
            });
            await TestHelper.getOnyxData({
                key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                callback: (pendingActions) => {
                    expect(pendingActions?.member?.[domainMemberEmail]?.vacationDelegate).toBeFalsy();
                },
            });
        });

        it('sets delegate to null when no previousDelegate is provided', async () => {
            const domainAccountID = 123;
            const domainMemberAccountID = 456;
            const domainMemberEmail = 'member@test.com';
            const PRIVATE_VACATION_DELEGATE_KEY =
                `${CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${domainMemberAccountID}` as const satisfies `${typeof CONST.DOMAIN.PRIVATE_VACATION_DELEGATE_PREFIX}${string}`;

            await Onyx.set(
                `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const,
                createMock<Domain>({
                    [PRIVATE_VACATION_DELEGATE_KEY]: {delegate: 'currentdelegate@test.com', creator: 'admin@test.com'},
                }),
            );

            clearVacationDelegateError(domainAccountID, domainMemberAccountID, domainMemberEmail);

            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                callback: (domain) => {
                    expect(domain).toBeTruthy();
                    if (!domain) {
                        throw new Error('Expected domain data to be present.');
                    }
                    const delegateData = domain?.[PRIVATE_VACATION_DELEGATE_KEY];
                    expect(delegateData?.delegate).toBeFalsy();
                },
            });
        });
    });

    it('clearDomainMemberError - clears member errors and pending actions', async () => {
        const domainAccountID = 123;
        const accountID = 456;
        const email = 'user@test.com';

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const, {
            memberErrors: {
                // eslint-disable-next-line hosted/naming-convention
                [accountID]: {errors: {123: 'error'}},
                // eslint-disable-next-line hosted/naming-convention
                [email]: {errors: {456: 'error'}},
            },
        });

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}` as const, {
            member: {
                [email]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
            },
        });

        clearDomainMemberError(domainAccountID, accountID, email, '');

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            callback: (errors) => {
                expect(errors?.memberErrors?.[accountID]).toBeFalsy();
                expect(errors?.memberErrors?.[email]).toBeFalsy();
            },
        });

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
            callback: (pendingActions) => {
                expect(pendingActions?.member?.[email]).toBeFalsy();
            },
        });
    });

    it('clearDomainMemberError - preserves in-flight security actions', async () => {
        // Given an unrelated failed update while an unlock request is in flight
        const accountID = 456;
        const key = `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}123` as const;
        await Onyx.set(key, {member: {[accountID]: {vacationDelegate: 'update', lockAccount: 'update', unlockAccount: 'update'}}});

        // When the member error is dismissed from the list
        clearDomainMemberError(123, 456, 'member@example.com');

        // Then security actions retain their duplicate-request guards
        await TestHelper.getOnyxData({
            key,
            callback: (pending) => {
                expect(pending?.member?.[456]?.vacationDelegate).toBeFalsy();
                expect(pending?.member?.[456]?.lockAccount).toBe('update');
                expect(pending?.member?.[456]?.unlockAccount).toBe('update');
            },
        });
    });

    it('clearDomainMemberError - clears the placeholder personal details for an optimistic account', async () => {
        const domainAccountID = 123;
        const email = 'user@test.com';
        const optimisticAccountID = generateAccountID(email);

        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [optimisticAccountID]: {accountID: optimisticAccountID, login: email, isOptimisticPersonalDetail: true},
        });

        clearDomainMemberError(domainAccountID, optimisticAccountID, email, '', true);

        await TestHelper.getOnyxData({
            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
            callback: (personalDetails) => {
                expect(personalDetails?.[optimisticAccountID]).toBeFalsy();
            },
        });
    });

    it('clearDomainMemberError - keeps the personal details of a real account', async () => {
        const domainAccountID = 123;
        const accountID = 456;
        const email = 'user@test.com';

        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [accountID]: {accountID, login: email},
        });

        clearDomainMemberError(domainAccountID, accountID, email, '');

        await TestHelper.getOnyxData({
            key: ONYXKEYS.PERSONAL_DETAILS_LIST,
            callback: (personalDetails) => {
                expect(personalDetails?.[accountID]?.login).toBe(email);
            },
        });
    });

    it('clearTwoFactorAuthExemptEmailsErrors - clears twoFactorAuthExemptEmailsError for the given email', async () => {
        const domainAccountID = 123;
        const email = 'member@test.com';
        const timestamp = 456;

        await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}` as const, {
            memberErrors: {
                [email]: {twoFactorAuthExemptEmailsError: {[timestamp]: 'error'}},
            },
        });

        clearTwoFactorAuthExemptEmailsErrors(domainAccountID, email);

        await TestHelper.getOnyxData({
            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
            callback: (errors) => {
                expect(errors?.memberErrors?.[email]?.twoFactorAuthExemptEmailsError).toBeFalsy();
            },
        });
    });

    describe('setTwoFactorAuthExemptEmailForDomain', () => {
        const domainAccountID = 123;
        const accountID = 456;
        const targetEmail = 'member@test.com';
        const exemptEmails = ['other@test.com', targetEmail];

        it('removes targetEmail from exempt emails in optimisticData when force2FA is true', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

            setTwoFactorAuthExemptEmailForDomain(domainAccountID, accountID, exemptEmails, targetEmail, true);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN,
                expect.objectContaining({enabled: false}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
                            value: {settings: {twoFactorAuthExemptEmails: ['other@test.com']}},
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });

        it('adds targetEmail to exempt emails in optimisticData when force2FA is false and no twoFactorAuthCode is provided', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

            setTwoFactorAuthExemptEmailForDomain(domainAccountID, accountID, exemptEmails, targetEmail, false);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN,
                expect.objectContaining({enabled: true}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
                            value: {settings: {twoFactorAuthExemptEmails: [...exemptEmails, targetEmail]}},
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });

        it('keeps exempt emails unchanged in optimisticData when force2FA is false and twoFactorAuthCode is provided', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const twoFactorAuthCode = '123456';

            setTwoFactorAuthExemptEmailForDomain(domainAccountID, accountID, exemptEmails, targetEmail, false, twoFactorAuthCode);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN,
                expect.objectContaining({enabled: true}),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainAccountID}`,
                            value: {settings: {twoFactorAuthExemptEmails: exemptEmails}},
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });

        it('sets twoFactorAuthExemptEmailsError to null and adds VALIDATE_DOMAIN_TWO_FACTOR_CODE error in failureData when twoFactorAuthCode is provided', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const twoFactorAuthCode = '123456';

            setTwoFactorAuthExemptEmailForDomain(domainAccountID, accountID, exemptEmails, targetEmail, true, twoFactorAuthCode);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN,
                expect.any(Object),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[targetEmail]: {twoFactorAuthExemptEmailsError: null}}},
                        }),
                        expect.objectContaining({
                            key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {errors: expect.any(Object)},
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });

        it('sets twoFactorAuthExemptEmailsError to an error object and omits VALIDATE_DOMAIN_TWO_FACTOR_CODE from failureData when no twoFactorAuthCode is provided', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

            setTwoFactorAuthExemptEmailForDomain(domainAccountID, accountID, exemptEmails, targetEmail, true);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN,
                expect.any(Object),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {memberErrors: {[targetEmail]: {twoFactorAuthExemptEmailsError: expect.any(Object)}}},
                        }),
                    ]),
                }),
            );

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_TWO_FACTOR_AUTH_EXEMPT_EMAIL_FOR_DOMAIN,
                expect.any(Object),
                expect.objectContaining({
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                    failureData: expect.not.arrayContaining([expect.objectContaining({key: ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE})]),
                }),
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('resetDomainMemberTwoFactorAuth', () => {
        it('calls RESET_DOMAIN_MEMBER_TWO_FACTOR_AUTH with correct optimistic, success, and failure data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const targetAccountID = 456;
            const targetEmail = 'member@test.com';
            const twoFactorAuthCode = '123456';

            resetDomainMemberTwoFactorAuth(domainAccountID, targetAccountID, targetEmail, twoFactorAuthCode);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.RESET_DOMAIN_MEMBER_TWO_FACTOR_AUTH,
                {domainAccountID, targetAccountID, targetEmail, twoFactorAuthCode},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[targetAccountID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[targetAccountID]: {errors: null}}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[targetAccountID]: {pendingAction: null}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {memberErrors: {[targetAccountID]: {errors: null}}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {member: {[targetAccountID]: {pendingAction: null}}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {memberErrors: {[targetAccountID]: {errors: expect.any(Object)}}},
                        }),
                    ]),
                },
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('getScimToken', () => {
        test.each(['token-value', ''])('keeps successful string token %p', async (token) => {
            // Given a successful network response, including the valid empty string.
            const response = {jsonCode: CONST.JSON_CODE.SUCCESS, SCIMToken: token};
            const request = jest
                .spyOn(jest.requireActual<{makeRequestWithSideEffects: typeof makeRequestWithSideEffects}>('@libs/API'), 'makeRequestWithSideEffects')
                .mockResolvedValue(response);
            // When the production action consumes the response.
            const result = await getScimToken('example.com');
            // Then token display retains the exact string and the original request.
            expect(result).toEqual({state: ScimTokenState.VALUE, value: token});
            expect(request).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.GET_SCIM_TOKEN, {domain: 'example.com'});
            request.mockRestore();
        });

        test.each([
            {description: 'missing', response: {jsonCode: CONST.JSON_CODE.SUCCESS}},
            {description: 'undefined', response: {jsonCode: CONST.JSON_CODE.SUCCESS, SCIMToken: undefined}},
            {description: 'null', response: {jsonCode: CONST.JSON_CODE.SUCCESS, SCIMToken: null}},
            {description: 'number', response: {jsonCode: CONST.JSON_CODE.SUCCESS, SCIMToken: 123}},
            {description: 'object', response: {jsonCode: CONST.JSON_CODE.SUCCESS, SCIMToken: {token: 'value'}}},
        ])('returns the existing error for a successful $description token', async ({response}) => {
            // Given malformed token data at the network boundary, without changing the typed action call.
            const request = jest
                .spyOn(jest.requireActual<{makeRequestWithSideEffects: typeof makeRequestWithSideEffects}>('@libs/API'), 'makeRequestWithSideEffects')
                .mockResolvedValue(response);
            // When the production action handles an otherwise successful response.
            const result = await getScimToken('example.com');
            // Then the approved correction selects the existing error/retry state.
            expect(result).toEqual({state: ScimTokenState.ERROR, error: "Couldn't fetch SCIM token"});
            request.mockRestore();
        });

        test.each([
            {response: {jsonCode: 400, message: 'Server error', SCIMToken: 123}, error: 'Server error'},
            {response: {jsonCode: 400, message: ''}, error: "Couldn't fetch SCIM token"},
            {response: {jsonCode: 400}, error: "Couldn't fetch SCIM token"},
            {response: undefined, error: "Couldn't fetch SCIM token"},
        ])('preserves non-success response $response', async ({response, error}) => {
            // Given an unsuccessful or absent response, whose message must take precedence over token validation.
            const request = jest
                .spyOn(jest.requireActual<{makeRequestWithSideEffects: typeof makeRequestWithSideEffects}>('@libs/API'), 'makeRequestWithSideEffects')
                .mockResolvedValue(response);
            // When the action follows its existing non-success branch.
            const result = await getScimToken('example.com');
            // Then message selection and the generic fallback stay unchanged.
            expect(result).toEqual({state: ScimTokenState.ERROR, error});
            request.mockRestore();
        });

        it('preserves the generic error when the request rejects', async () => {
            // Given a rejected network request rather than a response object.
            const request = jest
                .spyOn(jest.requireActual<{makeRequestWithSideEffects: typeof makeRequestWithSideEffects}>('@libs/API'), 'makeRequestWithSideEffects')
                .mockRejectedValue(new Error('Network failure'));
            // When the production catch branch runs.
            const result = await getScimToken('example.com');
            // Then the existing retry state remains available.
            expect(result).toEqual({state: ScimTokenState.ERROR, error: "Couldn't fetch SCIM token"});
            request.mockRestore();
        });
    });

    describe('changeDomainSecurityGroup', () => {
        const DOMAIN_ACCOUNT_ID = 1001;
        const DOMAIN_NAME = 'example.com';
        const EMPLOYEE_EMAIL = 'member@example.com';
        const ACCOUNT_ID = 42;
        const CURRENT_SECURITY_GROUP_KEY: SecurityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}10`;
        const TARGET_SECURITY_GROUP_KEY: SecurityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}20`;
        const CURRENT_SECURITY_GROUP: Partial<DomainSecurityGroup> = {
            shared: {[String(ACCOUNT_ID)]: 'read'},
        };

        beforeEach(() => {
            jest.clearAllMocks();
        });

        it('calls API.write with CHANGE_DOMAIN_SECURITY_GROUP command', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => {});
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, CURRENT_SECURITY_GROUP, TARGET_SECURITY_GROUP_KEY);

            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CHANGE_DOMAIN_SECURITY_GROUP, expect.any(Object), expect.any(Object));
            apiWriteSpy.mockRestore();
        });

        it('passes correct parameters to API.write', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => {});
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, CURRENT_SECURITY_GROUP, TARGET_SECURITY_GROUP_KEY);

            const [, parameters] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            expect(parameters).toEqual({
                domainName: DOMAIN_NAME,
                newID: '20',
                employeeEmail: EMPLOYEE_EMAIL,
                domainAccountID: DOMAIN_ACCOUNT_ID,
            });
            apiWriteSpy.mockRestore();
        });

        it('optimisticData moves account from current to target security group and sets pending action', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => {});
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, CURRENT_SECURITY_GROUP, TARGET_SECURITY_GROUP_KEY);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const optimisticDomainUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE);
            const optimisticPendingUpdate = TestHelper.getRequiredOnyxUpdate(
                onyxData,
                'optimisticData',
                `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`,
                Onyx.METHOD.MERGE,
            );
            const optimisticErrorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'optimisticData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE);
            const accountIDStr = String(ACCOUNT_ID);

            expect(optimisticDomainUpdate.value).toMatchObject({
                [CURRENT_SECURITY_GROUP_KEY]: {shared: {[accountIDStr]: null}},
                [TARGET_SECURITY_GROUP_KEY]: {shared: {[accountIDStr]: 'read'}},
            });

            expect(optimisticPendingUpdate.value).toMatchObject({
                member: {[EMPLOYEE_EMAIL]: {changeDomainSecurityGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
            });

            expect(optimisticErrorsUpdate.value).toMatchObject({
                memberErrors: {[EMPLOYEE_EMAIL]: null},
            });
            apiWriteSpy.mockRestore();
        });

        it('successData clears pending action and errors for the member', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => {});
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, CURRENT_SECURITY_GROUP, TARGET_SECURITY_GROUP_KEY);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const successPendingUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE);
            const successErrorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'successData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE);

            expect(successPendingUpdate.value).toMatchObject({member: {[EMPLOYEE_EMAIL]: null}});

            expect(successErrorsUpdate.value).toMatchObject({memberErrors: {[EMPLOYEE_EMAIL]: null}});
            apiWriteSpy.mockRestore();
        });

        it('failureData reverts domain state, clears pending action and sets move member error', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => {});
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, CURRENT_SECURITY_GROUP, TARGET_SECURITY_GROUP_KEY);

            const [, , onyxData] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            const failureDomainUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE);
            const failurePendingUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE);
            const failureErrorsUpdate = TestHelper.getRequiredOnyxUpdate(onyxData, 'failureData', `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${DOMAIN_ACCOUNT_ID}`, Onyx.METHOD.MERGE, true);

            expect(failureDomainUpdate.value).toMatchObject({[CURRENT_SECURITY_GROUP_KEY]: CURRENT_SECURITY_GROUP});

            expect(failurePendingUpdate.value).toMatchObject({member: {[EMPLOYEE_EMAIL]: null}});

            expect(failureErrorsUpdate.value).toHaveProperty(['memberErrors', EMPLOYEE_EMAIL, 'changeDomainSecurityGroupErrors']);
            apiWriteSpy.mockRestore();
        });

        const membershipCases: Array<{description: string; shared: DomainSecurityGroup['shared']; collision: boolean}> = [
            {description: 'read membership', shared: {[String(ACCOUNT_ID)]: 'read'}, collision: false},
            {description: 'omitted membership', shared: {}, collision: false},
            // @ts-expect-error This stored undefined membership is malformed at this one field. Omitted valid membership is a separate case.
            {description: 'undefined membership', shared: {[String(ACCOUNT_ID)]: undefined}, collision: false},
            {description: 'colliding keys', shared: {[String(ACCOUNT_ID)]: 'read'}, collision: true},
        ];
        test.each(membershipCases)('applies and rolls back real Onyx merges for $description', async ({shared, collision}) => {
            // Given a domain snapshot with an unrelated member that must survive nested deletion.
            const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${DOMAIN_ACCOUNT_ID}` as const;
            const targetKey = collision ? CURRENT_SECURITY_GROUP_KEY : TARGET_SECURITY_GROUP_KEY;
            const currentGroup: Partial<DomainSecurityGroup> = {shared};
            const seededDomain: NonNullable<OnyxSetInput<typeof ONYXKEYS.COLLECTION.DOMAIN>> = {};
            seededDomain[CURRENT_SECURITY_GROUP_KEY] = {shared: {...shared, [String(99)]: 'read'}};
            if (!collision) {
                seededDomain[TARGET_SECURITY_GROUP_KEY] = {shared: {[String(98)]: 'read'}};
            }
            await Onyx.set(domainKey, seededDomain);
            const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);
            // When the actual action produces its ordered optimistic and failure updates.
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, currentGroup, targetKey);
            const data = request.mock.calls.at(0)?.[2];
            expect(data).toBeDefined();
            const [, , inspectedData] = TestHelper.getRequiredWriteCall(request.mock.calls, 0);
            const rollback = TestHelper.getRequiredOnyxUpdate(inspectedData, 'failureData', domainKey, Onyx.METHOD.MERGE);
            expect(rollback.value).toEqual(
                collision
                    ? {[targetKey]: {shared: {[ACCOUNT_ID]: null}}}
                    : {
                          [CURRENT_SECURITY_GROUP_KEY]: {shared: {[ACCOUNT_ID]: shared[String(ACCOUNT_ID)]}},
                          [targetKey]: {shared: {[ACCOUNT_ID]: null}},
                      },
            );
            await Onyx.update(data?.optimisticData ?? []);
            const optimisticDomain = await getOnyxValue(domainKey);
            expect(optimisticDomain?.[targetKey]?.shared?.[String(ACCOUNT_ID)]).toBe('read');
            expect(optimisticDomain?.[CURRENT_SECURITY_GROUP_KEY]?.shared?.['99']).toBe('read');
            if (!collision) {
                expect(optimisticDomain?.[CURRENT_SECURITY_GROUP_KEY]?.shared).not.toHaveProperty(String(ACCOUNT_ID));
            }
            await Onyx.update(data?.failureData ?? []);
            // Then explicit undefined remains in the payload, null deletes the target, and the last assignment wins collisions.
            const rollbackDomain = await getOnyxValue(domainKey);
            expect(rollbackDomain?.[targetKey]?.shared).not.toHaveProperty(String(ACCOUNT_ID));
            expect(rollbackDomain?.[CURRENT_SECURITY_GROUP_KEY]?.shared?.['99']).toBe('read');
            if (!collision) {
                expect(rollbackDomain?.[CURRENT_SECURITY_GROUP_KEY]?.shared?.[String(ACCOUNT_ID)]).toBe(shared[String(ACCOUNT_ID)]);
                expect(rollbackDomain?.[targetKey]?.shared?.['98']).toBe('read');
            }
            request.mockRestore();
        });

        it('extracts newID correctly from targetSecurityGroupKey', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => {});
            const customTargetKey: SecurityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}999`;
            changeDomainSecurityGroup(DOMAIN_ACCOUNT_ID, DOMAIN_NAME, EMPLOYEE_EMAIL, ACCOUNT_ID, CURRENT_SECURITY_GROUP_KEY, CURRENT_SECURITY_GROUP, customTargetKey);

            const [, parameters] = TestHelper.getRequiredWriteCall(apiWriteSpy.mock.calls, 0);
            expect(parameters.newID).toBe('999');
            apiWriteSpy.mockRestore();
        });
    });

    describe('setDomainMembersSelectedForMove and clearDomainMembersSelectedForMove', () => {
        it('sets the provided member account IDs in Onyx', async () => {
            const memberAccountIDs = ['100', '200', '300'];
            setDomainMembersSelectedForMove(memberAccountIDs);
            await TestHelper.getOnyxData({
                key: ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE,
                callback: (value) => {
                    expect(value).toEqual(memberAccountIDs);
                },
            });
        });

        it('sets an empty array when called with empty array', async () => {
            setDomainMembersSelectedForMove([]);
            await TestHelper.getOnyxData({
                key: ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE,
                callback: (value) => {
                    expect(value).toEqual([]);
                },
            });
        });

        it('clearDomainMembersSelectedForMove resets the selection to an empty array', async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE, ['100', '200']);
            clearDomainMembersSelectedForMove();
            await TestHelper.getOnyxData({
                key: ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE,
                callback: (value) => {
                    expect(value).toEqual([]);
                },
            });
        });
    });

    describe('updateDomainSecurityGroup', () => {
        it('sends UPDATE_DOMAIN_SECURITY_GROUP with correct optimistic, success, and failure data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const groupID = '456';
            const accountID = 789;
            const newGroupName = 'New Group Name';
            const settingsName = 'name';
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const satisfies SecurityGroupKey;
            const currentSecurityGroup: DomainSecurityGroup = {
                name: 'Old Group Name',
                shared: {[accountID]: 'read'},
                enableRestrictedPolicyCreation: false,
                enableRestrictedPrimaryLogin: false,
            };

            updateDomainSecurityGroup(domainAccountID, groupID, currentSecurityGroup, {name: newGroupName}, settingsName);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_DOMAIN_SECURITY_GROUP,
                {domainAccountID, name: SECURITY_GROUP_KEY, value: JSON.stringify({...currentSecurityGroup, name: newGroupName}), settingsName},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {...currentSecurityGroup, name: newGroupName}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {[settingsName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {[`${settingsName}Errors`]: null}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {[settingsName]: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {[`${settingsName}Errors`]: null}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {[settingsName]: currentSecurityGroup[settingsName]}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {[settingsName]: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {[SECURITY_GROUP_KEY]: {[`${settingsName}Errors`]: expect.any(Object)}},
                        }),
                    ]),
                },
            );

            apiWriteSpy.mockRestore();
        });

        const cardLimitCases: Array<{description: string; storedLimit: number | undefined; newLimit: number}> = [
            {description: 'a new card limit', storedLimit: 50000, newLimit: 100000},
            {description: 'a card limit of 0', storedLimit: 50000, newLimit: 0},
            {description: 'a card limit on a group without a stored one', storedLimit: undefined, newLimit: 100000},
        ];
        test.each(cardLimitCases)('applies $description optimistically and restores the stored limit on failure', async ({storedLimit, newLimit}) => {
            // Given a stored group, so a failed update must roll back to its stored limit or to no limit at all
            const domainAccountID = 123;
            const groupID = '456';
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const satisfies SecurityGroupKey;
            const currentSecurityGroup: DomainSecurityGroup = {
                name: 'Group',
                shared: {},
                enableRestrictedPolicyCreation: false,
                enableRestrictedPrimaryLogin: false,
                defaultCardUnapprovedExpenseLimit: storedLimit,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, {[SECURITY_GROUP_KEY]: currentSecurityGroup});
            const request = jest.spyOn(jest.requireActual<{write: typeof write}>('@libs/API'), 'write').mockResolvedValue(undefined);

            // When the group card limit is updated
            updateDomainSecurityGroup(domainAccountID, groupID, currentSecurityGroup, {defaultCardUnapprovedExpenseLimit: newLimit}, 'defaultCardUnapprovedExpenseLimit');

            // Then the request sends the new limit in the group value
            const [, parameters] = TestHelper.getRequiredWriteCall(request.mock.calls, 0);
            expect(parameters.settingsName).toBe('defaultCardUnapprovedExpenseLimit');
            expect(JSON.parse(String(parameters.value))).toEqual(expect.objectContaining({defaultCardUnapprovedExpenseLimit: newLimit}));

            // Then Onyx shows the new limit as pending until the request resolves
            const data = request.mock.calls.at(0)?.[2];
            await Onyx.update(data?.optimisticData ?? []);
            const optimisticDomain = await getOnyxValue(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`);
            const optimisticPendingActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`);
            expect(optimisticDomain?.[SECURITY_GROUP_KEY]?.defaultCardUnapprovedExpenseLimit).toBe(newLimit);
            expect(optimisticPendingActions?.[SECURITY_GROUP_KEY]?.defaultCardUnapprovedExpenseLimit).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);

            // Then a failed request restores the stored limit, clears the pending action, and shows an error on the limit
            await Onyx.update(data?.failureData ?? []);
            const failedDomain = await getOnyxValue(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`);
            const failedPendingActions = await getOnyxValue(`${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`);
            const failedErrors = await getOnyxValue(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`);
            expect(failedDomain?.[SECURITY_GROUP_KEY]?.defaultCardUnapprovedExpenseLimit).toBe(storedLimit);
            expect(failedPendingActions?.[SECURITY_GROUP_KEY]?.defaultCardUnapprovedExpenseLimit).toBeUndefined();
            expect(Object.keys(failedErrors?.[SECURITY_GROUP_KEY]?.defaultCardUnapprovedExpenseLimitErrors ?? {})).toHaveLength(1);
            request.mockRestore();
        });
    });

    describe('deleteDomainSecurityGroup', () => {
        const domainAccountID = 123;
        const groupID = '456';
        const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;

        let apiWriteSpy: jest.SpyInstance;

        beforeEach(() => {
            apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        });

        afterEach(() => {
            apiWriteSpy.mockRestore();
        });

        it('calls API.write with DELETE_DOMAIN_SECURITY_GROUP and correct parameters', () => {
            deleteDomainSecurityGroup(domainAccountID, groupID);

            expect(apiWriteSpy).toHaveBeenCalledTimes(1);
            expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DELETE_DOMAIN_SECURITY_GROUP, {domainAccountID, name: SECURITY_GROUP_KEY}, expect.any(Object));
        });

        it('optimisticData sets DELETE pending action and clears errors without removing the group', () => {
            deleteDomainSecurityGroup(domainAccountID, groupID);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_SECURITY_GROUP,
                expect.any(Object),
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {deleteGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: null},
                        }),
                    ]),
                }),
            );
        });

        it('successData removes the security group, clears the pending action and errors', () => {
            deleteDomainSecurityGroup(domainAccountID, groupID);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_SECURITY_GROUP,
                expect.any(Object),
                expect.objectContaining({
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: null},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {deleteGroup: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: null},
                        }),
                    ]),
                }),
            );
        });

        it('failureData clears the pending action and sets errors without touching the group', () => {
            deleteDomainSecurityGroup(domainAccountID, groupID);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.DELETE_DOMAIN_SECURITY_GROUP,
                expect.any(Object),
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {deleteGroup: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {[SECURITY_GROUP_KEY]: {errors: expect.any(Object)}},
                        }),
                    ]),
                }),
            );
        });
    });

    describe('clearGroupDeleteError', () => {
        it('clears the base errors for the given security group', async () => {
            const domainAccountID = 123;
            const groupID = '456';
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const satisfies SecurityGroupKey;
            const timestamp = 789;

            await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
                [SECURITY_GROUP_KEY]: {
                    errors: {[timestamp]: 'error'},
                },
            });

            clearGroupDeleteError(domainAccountID, groupID);

            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                callback: (errors) => {
                    expect(errors).toBeTruthy();
                    if (!errors) {
                        throw new Error('Expected domain errors data to be present.');
                    }
                    const groupErrors = errors[SECURITY_GROUP_KEY];
                    expect(groupErrors?.errors).toBeFalsy();
                },
            });
        });
    });

    describe('clearDomainSecurityGroupSettingError', () => {
        it('clears setting errors for the given security group', async () => {
            const domainAccountID = 123;
            const groupID = '456';
            const settingsName = 'nameErrors' as const;
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const satisfies SecurityGroupKey;
            const timestamp = 789;

            await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
                [SECURITY_GROUP_KEY]: {
                    [settingsName]: {[timestamp]: 'error'},
                },
            });

            clearDomainSecurityGroupSettingError(domainAccountID, groupID, settingsName);

            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                callback: (errors) => {
                    expect(errors).toBeTruthy();
                    if (!errors) {
                        throw new Error('Expected domain errors data to be present.');
                    }
                    const groupErrors = errors[SECURITY_GROUP_KEY];
                    expect(groupErrors?.[settingsName]).toBeFalsy();
                },
            });
        });
    });

    describe('setDefaultSecurityGroup', () => {
        it('sends SET_DEFAULT_DOMAIN_SECURITY_GROUP with correct optimistic, success, and failure data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const groupID = '456';
            const previousGroupID = '789';
            const SECURITY_GROUP_KEY: SecurityGroupKey = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;

            setDefaultSecurityGroup(domainAccountID, groupID, previousGroupID);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_DEFAULT_DOMAIN_SECURITY_GROUP,
                {domainAccountID, groupID},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            // eslint-disable-next-line hosted/naming-convention
                            value: {domain_defaultSecurityGroupID: groupID},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupIDErrors: null}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupID: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupIDErrors: null}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            // eslint-disable-next-line hosted/naming-convention
                            value: {domain_defaultSecurityGroupID: previousGroupID},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupID: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupIDErrors: expect.any(Object)}},
                        }),
                    ]),
                },
            );

            apiWriteSpy.mockRestore();
        });

        it('handles undefined previousGroupID in failure data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const groupID = '456';
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}`;

            setDefaultSecurityGroup(domainAccountID, groupID, undefined);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_DEFAULT_DOMAIN_SECURITY_GROUP,
                {domainAccountID, groupID},
                expect.objectContaining({
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            // eslint-disable-next-line hosted/naming-convention
                            value: {domain_defaultSecurityGroupID: undefined},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {[SECURITY_GROUP_KEY]: {defaultSecurityGroupIDErrors: expect.any(Object)}},
                        }),
                    ]),
                }),
            );

            apiWriteSpy.mockRestore();
        });
    });

    describe('createDomainSecurityGroup', () => {
        const FIXED_GROUP_ID = '123456';

        beforeEach(() => {
            jest.spyOn(Num, 'generateRandom6DigitID').mockReturnValue(Number(FIXED_GROUP_ID));
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it('sends CREATE_DOMAIN_SECURITY_GROUP with correct optimistic, success, and failure data', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const newSecurityGroup: DomainSecurityGroup = {
                name: 'New Group',
                shared: {},
                enableRestrictedPolicyCreation: false,
                enableRestrictedPrimaryLogin: false,
            };
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${FIXED_GROUP_ID}`;

            createDomainSecurityGroup(domainAccountID, newSecurityGroup);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_DOMAIN_SECURITY_GROUP,
                {domainAccountID, name: SECURITY_GROUP_KEY, value: JSON.stringify(newSecurityGroup), shouldSetAsDefaultGroup: false},
                {
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: newSecurityGroup},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {createGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {errors: null}},
                        }),
                    ]),
                    successData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {createGroup: null}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {errors: null}},
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: newSecurityGroup},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS}${domainAccountID}`,
                            value: {[SECURITY_GROUP_KEY]: {createGroup: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
                        }),
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
                            value: {[SECURITY_GROUP_KEY]: {errors: expect.any(Object)}},
                        }),
                    ]),
                },
            );
        });

        it('optimistically sets domain_defaultSecurityGroupID to the new group when shouldSetAsDefaultGroup is true and reverts it on failure', () => {
            const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
            const domainAccountID = 123;
            const previousDefaultGroupID = '999';
            const newSecurityGroup: DomainSecurityGroup = {
                name: 'Default Group',
                shared: {},
                enableRestrictedPolicyCreation: false,
                enableRestrictedPrimaryLogin: false,
            };
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${FIXED_GROUP_ID}`;

            createDomainSecurityGroup(domainAccountID, newSecurityGroup, true, previousDefaultGroupID);

            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.CREATE_DOMAIN_SECURITY_GROUP,
                {domainAccountID, name: SECURITY_GROUP_KEY, value: JSON.stringify(newSecurityGroup), shouldSetAsDefaultGroup: true},
                expect.objectContaining({
                    optimisticData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            // eslint-disable-next-line hosted/naming-convention
                            value: expect.objectContaining({domain_defaultSecurityGroupID: FIXED_GROUP_ID}),
                        }),
                    ]),
                    failureData: expect.arrayContaining([
                        expect.objectContaining({
                            key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                            // eslint-disable-next-line hosted/naming-convention
                            value: expect.objectContaining({domain_defaultSecurityGroupID: previousDefaultGroupID}),
                        }),
                    ]),
                }),
            );
        });
    });

    describe('clearGroupCreateError', () => {
        it('removes the optimistic group entry and its errors from Onyx', async () => {
            const domainAccountID = 123;
            const groupID = '456';
            const SECURITY_GROUP_KEY = `${CONST.DOMAIN.DOMAIN_SECURITY_GROUP_PREFIX}${groupID}` as const satisfies SecurityGroupKey;
            const timestamp = 789;

            await Onyx.merge(
                `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}` as const,
                createMock<Domain>({
                    [SECURITY_GROUP_KEY]: {name: 'Test Group', shared: {}},
                }),
            );
            await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`, {
                [SECURITY_GROUP_KEY]: {errors: {[timestamp]: 'error'}},
            });

            clearGroupCreateError(domainAccountID, groupID);

            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`,
                callback: (domain) => {
                    expect(domain).toBeTruthy();
                    if (!domain) {
                        throw new Error('Expected domain data to be present.');
                    }
                    expect(domain[SECURITY_GROUP_KEY]).toBeFalsy();
                },
            });

            await TestHelper.getOnyxData<`${typeof ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${string}`>({
                key: `${ONYXKEYS.COLLECTION.DOMAIN_ERRORS}${domainAccountID}`,
                callback: (errors) => {
                    expect(errors).toBeTruthy();
                    if (!errors) {
                        throw new Error('Expected domain errors data to be present.');
                    }
                    expect(errors[SECURITY_GROUP_KEY]).toBeFalsy();
                },
            });
        });
    });
});

describe('actions/Domain revokeDomainMemberSessions', () => {
    const DOMAIN_ACCOUNT_ID = 100;
    const MEMBER_ACCOUNT_ID = 200;
    // The outcome fields aren't on the shared Response type, so these are declared up front rather than passed as object literals.
    const memberSignedOutResponse = {jsonCode: CONST.JSON_CODE.SUCCESS, status: CONST.DOMAIN.REVOKE_MEMBER_SESSIONS_STATUS.COMPLETED, wasCallerSignedOut: false};
    const callerSignedOutResponse = {...memberSignedOutResponse, wasCallerSignedOut: true};

    let makeRequestWithSideEffectsSpy: jest.SpiedFunction<typeof makeRequestWithSideEffects>;
    let writeSpy: jest.SpiedFunction<typeof write>;

    beforeAll(() => {
        // The tests assert the English toast text, and translateLocal uses the current locale.
        IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(() => {
        jest.spyOn(NetworkState, 'getIsOffline').mockReturnValue(false);
        jest.spyOn(Growl, 'success').mockResolvedValue(undefined);
        makeRequestWithSideEffectsSpy = jest.spyOn(API, 'makeRequestWithSideEffects').mockResolvedValue(undefined);
        // eslint-disable-next-line rulesdir/no-multiple-api-calls -- This only spies on write to prove the sign-out is never queued; no API call is made here.
        writeSpy = jest.spyOn(API, 'write').mockResolvedValue(undefined);
        jest.spyOn(SignInRedirect, 'default').mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('sends the one member in accountIDList and keeps the admin signed in', async () => {
        // Given the server signs out another member without touching the admin's sessions
        makeRequestWithSideEffectsSpy.mockResolvedValueOnce(memberSignedOutResponse);

        // When the admin signs out that member from their details
        const result = await revokeDomainMemberSessions(DOMAIN_ACCOUNT_ID, MEMBER_ACCOUNT_ID, TestHelper.translateLocal);

        // Then the request waits for the server instead of entering the write queue, and the admin only sees the member toast
        expect(result).toBe(true);
        expect(makeRequestWithSideEffectsSpy).toHaveBeenCalledWith(SIDE_EFFECT_REQUEST_COMMANDS.REVOKE_DOMAIN_MEMBER_SESSIONS, {
            domainAccountID: DOMAIN_ACCOUNT_ID,
            accountIDList: String(MEMBER_ACCOUNT_ID),
        });
        expect(writeSpy).not.toHaveBeenCalled();
        expect(SignInRedirect.default).not.toHaveBeenCalled();
        expect(Growl.success).toHaveBeenCalledWith({bodyText: 'This member has been signed out on all devices.', position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
    });

    it('finishes signing out this device before the self-service toast when the caller was signed out', async () => {
        // Given the admin targeted their own account, so the server also revoked this session
        const redirect = Promise.withResolvers<void>();
        jest.mocked(SignInRedirect.default).mockReturnValueOnce(redirect.promise);
        makeRequestWithSideEffectsSpy.mockResolvedValueOnce(callerSignedOutResponse);

        // When the request completes
        const result = revokeDomainMemberSessions(DOMAIN_ACCOUNT_ID, MEMBER_ACCOUNT_ID, TestHelper.translateLocal);
        await waitForBatchedUpdates();

        // Then the toast waits for the credential cleanup and redirect, so it appears on the sign-in screen
        expect(SignInRedirect.default).toHaveBeenCalledWith(CONST.SIGN_OUT_REASON.USER_SIGN_OUT);
        expect(Growl.success).not.toHaveBeenCalled();
        redirect.resolve();
        await expect(result).resolves.toBe(true);
        expect(Growl.success).toHaveBeenCalledTimes(1);
        expect(Growl.success).toHaveBeenCalledWith({bodyText: 'You’ve been signed out on all devices.', position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
    });

    it.each([undefined, {jsonCode: 500}, {jsonCode: CONST.JSON_CODE.SUCCESS}])('reports failure for a response that does not confirm completion: %p', async (response) => {
        // Given a response that is an error, or a success without a completed status
        makeRequestWithSideEffectsSpy.mockResolvedValueOnce(response);

        // When the action finishes
        const result = await revokeDomainMemberSessions(DOMAIN_ACCOUNT_ID, MEMBER_ACCOUNT_ID, TestHelper.translateLocal);

        // Then the confirmation can show the error and offer a retry, without claiming success or signing out
        expect(result).toBe(false);
        expect(SignInRedirect.default).not.toHaveBeenCalled();
        expect(Growl.success).not.toHaveBeenCalled();
    });

    it('reports failure when the request fails before a response arrives', async () => {
        // Given the connection drops during the request
        makeRequestWithSideEffectsSpy.mockRejectedValueOnce(new Error('Connection lost'));

        // When the action handles the failure
        const result = await revokeDomainMemberSessions(DOMAIN_ACCOUNT_ID, MEMBER_ACCOUNT_ID, TestHelper.translateLocal);

        // Then the failure goes back to the confirmation without a toast
        expect(result).toBe(false);
        expect(Growl.success).not.toHaveBeenCalled();
    });

    it('does not send or queue the request while offline', async () => {
        // Given connectivity was lost before the action could send its request
        jest.mocked(NetworkState.getIsOffline).mockReturnValue(true);

        // When the confirmation tries to submit
        const result = await revokeDomainMemberSessions(DOMAIN_ACCOUNT_ID, MEMBER_ACCOUNT_ID, TestHelper.translateLocal);

        // Then reconnecting cannot later sign the member out
        expect(result).toBe(false);
        expect(makeRequestWithSideEffectsSpy).not.toHaveBeenCalled();
        expect(writeSpy).not.toHaveBeenCalled();
    });
});
