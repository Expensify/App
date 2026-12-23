import {clearVacationDelegateError, deleteVacationDelegate, setVacationDelegate} from '@libs/actions/VacationDelegate';
import * as API from '@libs/API';
import type {SetVacationDelegateParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';
import type Response from '@src/types/onyx/Response';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import {createGlobalFetchMock, getFetchMockCalls} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

function spyOnApiWrite() {
    return jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
}

OnyxUpdateManager();
describe('actions/VacationDelegate', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    afterEach(() => jest.restoreAllMocks());

    /** Sends SetVacationDelegate through the real request pipeline, so the response's onyxData and the success or failure data are applied */
    async function mockSetVacationDelegateResponse(respond: (params: SetVacationDelegateParams) => Response<OnyxKey>) {
        const mockFetch = createGlobalFetchMock();
        global.fetch = mockFetch;
        await Onyx.set(ONYXKEYS.SESSION, {email: 'admin@test.com', accountID: 1, authToken: 'testAuthToken'});
        await waitForBatchedUpdates();
        mockFetch.mockAPICommand(WRITE_COMMANDS.SET_VACATION_DELEGATE, respond);
        return mockFetch;
    }

    /** Builds the response BE sends when the picked delegate is missing from some of the vacationer's workspaces */
    function getPolicyDiffResponse(policyDiff = {adminPolicies: ['1'], nonAdminPolicies: [] as string[]}): Response<OnyxKey> {
        return {
            jsonCode: CONST.JSON_CODE.SUCCESS,
            onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, value: {policyDiff}}],
        };
    }

    describe('setVacationDelegate', () => {
        it('sends SetVacationDelegate as a write that asks for the policy diff as Onyx data, and parks the pick in pendingDelegate', () => {
            // Given the write is spied on, since only the shape of the outgoing request matters here
            const apiWriteSpy = spyOnApiWrite();

            // When a delegate is picked while another delegate is already saved
            setVacationDelegate({creator: 'admin@test.com', delegate: 'delegate@test.com', clearAfter: '2026-10-02 06:59:59', currentDelegate: 'old@test.com'});

            // Then the request asks for the policy diff as Onyx data, so it never comes back as an error response
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_VACATION_DELEGATE,
                {
                    creator: 'admin@test.com',
                    vacationDelegateEmail: 'delegate@test.com',
                    clearAfter: '2026-10-02 06:59:59',
                    overridePolicyDiffWarning: false,
                    returnPolicyDiffAsOnyxData: true,
                },
                expect.objectContaining({failureData: expect.any(Array)}),
            );

            // Then the pick waits in pendingDelegate instead of delegate, because the response can still be a policy diff and Profile would flash it
            const onyxData = apiWriteSpy.mock.calls.at(0)?.[2];
            const optimisticValue = onyxData?.optimisticData?.at(0)?.value;
            expect(optimisticValue).not.toHaveProperty('delegate');
            expect(optimisticValue).toEqual(
                expect.objectContaining({pendingDelegate: 'delegate@test.com', pendingClearAfter: '2026-10-02 06:59:59', policyDiff: null, previousDelegate: 'old@test.com'}),
            );

            // Then the success data leaves the policy diff and the pick, because the response's Onyx data is applied before it
            const successValue = onyxData?.successData?.at(0)?.value;
            expect(successValue).not.toHaveProperty('policyDiff');
            expect(successValue).not.toHaveProperty('pendingDelegate');
        });

        it('applies the pick optimistically once the policy diff warning is overridden', () => {
            // Given the write is spied on
            const apiWriteSpy = spyOnApiWrite();

            // When the user confirms the missing workspaces step, so the override flag is set
            setVacationDelegate({creator: 'admin@test.com', delegate: 'delegate@test.com', shouldOverridePolicyDiffWarning: true});

            // Then the pick is applied optimistically, since no policy diff can come back that would take it away
            expect(apiWriteSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.SET_VACATION_DELEGATE,
                expect.objectContaining({overridePolicyDiffWarning: true}),
                expect.objectContaining({optimisticData: [expect.objectContaining({value: expect.objectContaining({delegate: 'delegate@test.com', pendingDelegate: null})})]}),
            );
        });

        it('stores the policy diff from the response Onyx data and keeps the saved delegate, without surfacing an error', async () => {
            // Given a saved delegate, a response with a policy diff, and an Onyx subscriber recording every delegate and errors value the NVP takes on
            const policyDiff = {adminPolicies: ['1'], nonAdminPolicies: ['2']};
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: 'admin@test.com', delegate: 'old@test.com', clearAfter: '2026-09-30 06:59:59'});
            await mockSetVacationDelegateResponse(() => getPolicyDiffResponse(policyDiff));
            const errorStates: Array<OnyxCommon.Errors | undefined> = [];
            const delegateStates: Array<string | undefined> = [];
            const connection = Onyx.connectWithoutView({
                key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
                callback: (value) => {
                    errorStates.push(value?.errors);
                    delegateStates.push(value?.delegate);
                },
            });

            // When a member who is missing from one of the workspaces is picked
            setVacationDelegate({
                creator: 'admin@test.com',
                delegate: 'delegate@test.com',
                clearAfter: '2026-10-02 06:59:59',
                currentDelegate: 'old@test.com',
                currentClearAfter: '2026-09-30 06:59:59',
            });
            await waitForBatchedUpdates();
            connection.unsubscribe();

            // Then the policy diff is stored next to the pick, and the saved delegate and its clear after datetime stay in place
            const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(vacationDelegate?.policyDiff).toEqual(policyDiff);
            expect(vacationDelegate?.pendingAction).toBeFalsy();
            expect(vacationDelegate?.pendingDelegate).toBe('delegate@test.com');
            expect(vacationDelegate?.pendingClearAfter).toBe('2026-10-02 06:59:59');
            expect(vacationDelegate?.delegate).toBe('old@test.com');
            expect(vacationDelegate?.clearAfter).toBe('2026-09-30 06:59:59');
            expect(vacationDelegate?.previousDelegate).toBe('old@test.com');

            // Then the pick never shows up as the delegate and no error is ever written, because either would flash on the profile page
            expect(delegateStates.every((delegate) => delegate === 'old@test.com')).toBe(true);
            expect(errorStates.every(isEmptyObject)).toBe(true);
        });

        it('replaces the parked pick with the delegate the backend saved, leaving no rollback target behind', async () => {
            // Given a saved delegate, and a response that sets the whole NVP to what the BE stored, which is how BE return in response once it saves
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: 'admin@test.com', delegate: 'old@test.com', clearAfter: '2026-09-30 06:59:59'});
            await mockSetVacationDelegateResponse(() => ({
                jsonCode: CONST.JSON_CODE.SUCCESS,
                onyxData: [
                    {
                        onyxMethod: Onyx.METHOD.SET,
                        key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
                        value: {creator: 'admin@test.com', delegate: 'delegate@test.com', clearAfter: '2026-10-02 06:59:59'},
                    },
                ],
            }));

            // When a member of every workspace is picked
            setVacationDelegate({
                creator: 'admin@test.com',
                delegate: 'delegate@test.com',
                clearAfter: '2026-10-02 06:59:59',
                currentDelegate: 'old@test.com',
                currentClearAfter: '2026-09-30 06:59:59',
            });
            await waitForBatchedUpdates();

            // Then the saved delegate is in place, and the parked pick and the rollback target are gone with the pending state
            const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(vacationDelegate?.delegate).toBe('delegate@test.com');
            expect(vacationDelegate?.clearAfter).toBe('2026-10-02 06:59:59');
            expect(vacationDelegate?.pendingAction).toBeFalsy();
            expect(vacationDelegate?.errors).toBeFalsy();
            expect(vacationDelegate?.pendingDelegate).toBeUndefined();
            expect(vacationDelegate?.pendingClearAfter).toBeUndefined();
            expect(vacationDelegate?.previousDelegate).toBeUndefined();
            expect(vacationDelegate?.previousClearAfter).toBeUndefined();
        });

        it('sends the pick after a queued write from the invite step, so that write cannot clear the policy diff the pick gets back', async () => {
            // Given the write sent by the invite step is still sitting in the paused sequential queue
            const policyDiff = {adminPolicies: ['1'], nonAdminPolicies: ['2']};
            const mockFetch = await mockSetVacationDelegateResponse((params) =>
                params.vacationDelegateEmail === 'second@test.com' ? getPolicyDiffResponse(policyDiff) : {jsonCode: CONST.JSON_CODE.SUCCESS},
            );
            mockFetch.pause();
            setVacationDelegate({creator: 'admin@test.com', delegate: 'first@test.com', shouldOverridePolicyDiffWarning: true});
            await waitForBatchedUpdates();

            // When the next delegate is picked before the queued write has drained
            setVacationDelegate({creator: 'admin@test.com', delegate: 'second@test.com', currentDelegate: 'first@test.com'});
            await waitForBatchedUpdates();

            // Then the second pick waits in the queue behind the first write
            expect(getFetchMockCalls(WRITE_COMMANDS.SET_VACATION_DELEGATE).length).toBe(1);

            await mockFetch.resume();
            await waitForBatchedUpdates();

            // Then, once the queue drains, the policy diff is kept for the second pick
            const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(vacationDelegate?.delegate).toBe('first@test.com');
            expect(vacationDelegate?.pendingDelegate).toBe('second@test.com');
            expect(vacationDelegate?.policyDiff).toEqual(policyDiff);
        });

        it('leaves a failed response in a state where dismissing the error restores the last confirmed delegate', async () => {
            // Given a pick that fails over a previously saved delegate
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: 'admin@test.com', delegate: 'old@test.com'});
            await mockSetVacationDelegateResponse(() => ({jsonCode: CONST.JSON_CODE.EXP_ERROR, message: 'Nope'}));
            setVacationDelegate({creator: 'admin@test.com', delegate: 'delegate@test.com', currentDelegate: 'old@test.com'});
            await waitForBatchedUpdates();

            // Then the failure is shown on the NVP, and the saved delegate and previousDelegate survive for the rollback
            const failed = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(failed?.pendingAction).toBeFalsy();
            expect(failed?.errors).toBeTruthy();
            expect(failed?.delegate).toBe('old@test.com');
            expect(failed?.previousDelegate).toBe('old@test.com');

            // When the error is dismissed the way the profile page does it, via clearVacationDelegateError with the stored previousDelegate
            clearVacationDelegateError(failed?.previousDelegate);
            await waitForBatchedUpdates();

            // Then the last confirmed delegate is restored and the errors are cleared
            const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(vacationDelegate?.delegate).toBe('old@test.com');
            expect(vacationDelegate?.errors).toBeFalsy();
        });
    });

    describe('deleteVacationDelegate', () => {
        it('does not leave the deleted delegate as the rollback target of the next pick', async () => {
            // Given a saved delegate, and a policy diff response for any later pick
            const mockFetch = await mockSetVacationDelegateResponse(() => getPolicyDiffResponse());
            mockFetch.mockAPICommand(WRITE_COMMANDS.DELETE_VACATION_DELEGATE, () => ({jsonCode: CONST.JSON_CODE.SUCCESS}));
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: 'admin@test.com', delegate: 'a@test.com'});
            await waitForBatchedUpdates();

            // When the delegate is deleted
            deleteVacationDelegate({creator: 'admin@test.com', delegate: 'a@test.com'});
            await waitForBatchedUpdates();

            // Then the delegate is gone and there is no previousDelegate left to roll back to
            const afterDelete = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(afterDelete?.delegate).toBeFalsy();
            expect(afterDelete?.previousDelegate).toBeFalsy();

            // When B is picked and the resulting missing workspaces step is dismissed
            setVacationDelegate({creator: 'admin@test.com', delegate: 'b@test.com', currentDelegate: afterDelete?.delegate});
            await waitForBatchedUpdates();

            const afterPick = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            clearVacationDelegateError(afterPick?.previousDelegate);
            await waitForBatchedUpdates();

            // Then the deleted delegate (A) does not come back
            expect((await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE))?.delegate).toBeFalsy();
        });
    });

    describe('clearVacationDelegateError', () => {
        it('clears errors, pendingAction, and policyDiff, and restores the previous delegate', async () => {
            // Given an NVP populated with every field the error path can leave behind
            const timestamp = 123;
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {
                creator: 'admin@test.com',
                delegate: 'delegate@test.com',
                previousDelegate: 'old@test.com',
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                errors: {[timestamp]: 'Some error'},
                policyDiff: {adminPolicies: ['1'], nonAdminPolicies: []},
                pendingDelegate: 'delegate@test.com',
            });

            // When the error is dismissed
            clearVacationDelegateError('old@test.com');
            await waitForBatchedUpdates();

            // Then everything the error path could have left behind is cleared and the previous delegate is restored
            const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(vacationDelegate?.delegate).toBe('old@test.com');
            expect(vacationDelegate?.previousDelegate).toBeFalsy();
            expect(vacationDelegate?.errors).toBeFalsy();
            expect(vacationDelegate?.pendingAction).toBeFalsy();
            expect(vacationDelegate?.policyDiff).toBeFalsy();
            expect(vacationDelegate?.pendingDelegate).toBeFalsy();
        });

        it('restores the previous clear after datetime along with the previous delegate', async () => {
            // Given a failed change that replaced both the delegate and the datetime it clears after
            const timestamp = 123;
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {
                delegate: 'delegate@test.com',
                clearAfter: '2026-10-02 06:59:59',
                previousDelegate: 'old@test.com',
                previousClearAfter: '2026-09-30 06:59:59',
                pendingClearAfter: '2026-10-02 06:59:59',
                errors: {[timestamp]: 'Some error'},
            });

            // When the error is dismissed
            clearVacationDelegateError('old@test.com', '2026-09-30 06:59:59');
            await waitForBatchedUpdates();

            // Then the last confirmed datetime is back, so the profile does not show a date the backend never saved
            const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
            expect(vacationDelegate?.clearAfter).toBe('2026-09-30 06:59:59');
            expect(vacationDelegate?.previousClearAfter).toBeFalsy();
            expect(vacationDelegate?.pendingClearAfter).toBeFalsy();
        });
    });
});
