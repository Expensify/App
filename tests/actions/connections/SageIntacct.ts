import {updateSageIntacctCanCreateVendors, updateSageIntacctFxExpenseAccount, updateSageIntacctTravelBillingPayableAccount} from '@libs/actions/connections/SageIntacct';
import * as API from '@libs/API';
import type {WriteCommand} from '@libs/API/types';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SageIntacctConnectionsConfig} from '@src/types/onyx/Policy';
import type {AnyOnyxData} from '@src/types/onyx/Request';

import type {NullishDeep, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/API');
jest.mock('@libs/ErrorUtils');

const writeSpy = jest.spyOn(API, 'write');

const MOCK_POLICY_ID = 'MOCK_POLICY_ID';
const MOCK_ONYX_ERROR = {key: 'error'};

type SageIntacctConfigMerge = NullishDeep<SageIntacctConnectionsConfig>;

function getSageIntacctConfig(update?: OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>): SageIntacctConfigMerge | undefined {
    if (!update || !update.value || typeof update.value !== 'object' || !('connections' in update.value)) {
        return undefined;
    }

    return update.value.connections?.intacct?.config ?? undefined;
}

function getRequiredSageIntacctConfig(update?: OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>): SageIntacctConfigMerge {
    const config = getSageIntacctConfig(update);
    if (!config) {
        throw new Error('Sage Intacct config is missing from the provided Onyx update');
    }
    return config;
}

function getFirstWriteCall(): {command: WriteCommand; onyxData?: AnyOnyxData} {
    const call = writeSpy.mock.calls.at(0);
    if (!call) {
        throw new Error('API.write was not called');
    }
    const [command, , onyxData] = call;
    return {command, onyxData};
}

describe('actions/connections/SageIntacct', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getMicroSecondOnyxErrorWithTranslationKey).mockReturnValue(MOCK_ONYX_ERROR);
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('updateSageIntacctTravelBillingPayableAccount', () => {
        beforeEach(() => {
            writeSpy.mockClear();
        });

        it('writes the UpdateSageIntacctTravelBillingPayableAccount command with creditCardAccountID', () => {
            updateSageIntacctTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_SAGE_INTACCT_TRAVEL_BILLING_PAYABLE_ACCOUNT);

            const call = writeSpy.mock.calls.at(0);
            expect(call?.[1]).toMatchObject({policyID: MOCK_POLICY_ID, creditCardAccountID: 'account-123'});
        });

        it('updates travelInvoicingPayableAccountID optimistically, sets pending field, and clears error field', () => {
            updateSageIntacctTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const optimisticUpdate = onyxData?.optimisticData?.at(0);
            expect(optimisticUpdate?.key).toBe(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`);

            const configUpdate = getRequiredSageIntacctConfig(optimisticUpdate);
            expect(configUpdate.export?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBe('account-123');
            expect(configUpdate.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(configUpdate.errorFields?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBeNull();
        });

        it('reverts to the old value and sets an error in failure data', () => {
            updateSageIntacctTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const failureUpdate = onyxData?.failureData?.at(0);
            const configUpdate = getRequiredSageIntacctConfig(failureUpdate);

            expect(configUpdate.export?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBe('old-account');
            expect(configUpdate.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBeNull();
            expect(configUpdate.errorFields?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBe(MOCK_ONYX_ERROR);
        });

        it('clears pending and error fields on success', () => {
            updateSageIntacctTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const successUpdate = onyxData?.successData?.at(0);
            const configUpdate = getRequiredSageIntacctConfig(successUpdate);

            expect(configUpdate.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBeNull();
            expect(configUpdate.errorFields?.[CONST.SAGE_INTACCT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT]).toBeNull();
        });

        it('uses MERGE operations for each update stage', () => {
            updateSageIntacctTravelBillingPayableAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const updateGroups = [onyxData?.optimisticData, onyxData?.failureData, onyxData?.successData];
            for (const group of updateGroups) {
                if (!group) {
                    continue;
                }
                for (const update of group) {
                    expect(update.onyxMethod).toBe(Onyx.METHOD.MERGE);
                    expect(update.key).toBe(`${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}`);
                }
            }
        });
    });

    describe('updateSageIntacctFxExpenseAccount', () => {
        beforeEach(() => {
            writeSpy.mockClear();
        });

        it('writes the UpdateSageIntacctFxExpenseAccount command with the selected account', () => {
            updateSageIntacctFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {command} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_SAGE_INTACCT_FX_EXPENSE_ACCOUNT);

            const call = writeSpy.mock.calls.at(0);
            expect(call?.[1]).toMatchObject({policyID: MOCK_POLICY_ID, settingValue: JSON.stringify('account-123')});
        });

        it('updates fxExpenseAccount optimistically, sets pending field, and clears error field', () => {
            updateSageIntacctFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const configUpdate = getRequiredSageIntacctConfig(onyxData?.optimisticData?.at(0));

            expect(configUpdate[CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT]).toBe('account-123');
            expect(configUpdate.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT]).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(configUpdate.errorFields?.[CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT]).toBeNull();
        });

        it('reverts to the old account and sets an error in failure data', () => {
            updateSageIntacctFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'old-account');

            const {onyxData} = getFirstWriteCall();
            const configUpdate = getRequiredSageIntacctConfig(onyxData?.failureData?.at(0));

            expect(configUpdate[CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT]).toBe('old-account');
            expect(configUpdate.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT]).toBeNull();
            expect(configUpdate.errorFields?.[CONST.SAGE_INTACCT_CONFIG.FX_EXPENSE_ACCOUNT]).toBe(MOCK_ONYX_ERROR);
        });

        it('does not write when the account did not change', () => {
            updateSageIntacctFxExpenseAccount(MOCK_POLICY_ID, 'account-123', 'account-123');

            expect(writeSpy).not.toHaveBeenCalled();
        });
    });

    describe('updateSageIntacctCanCreateVendors', () => {
        beforeEach(() => {
            writeSpy.mockClear();
        });

        it('writes UpdateSageIntacctCanCreateVendors with optimistic update, pending cleanup, and failure rollback', () => {
            // Given a workspace admin toggling Create Sage Intacct vendors on
            // When updateSageIntacctCanCreateVendors is called
            updateSageIntacctCanCreateVendors(MOCK_POLICY_ID, true);

            // Then API.write sends the command with {policyID, enabled} and updates config.canCreateVendors across optimistic, success, and failure data
            const {command, onyxData} = getFirstWriteCall();
            expect(command).toBe(WRITE_COMMANDS.UPDATE_SAGE_INTACCT_CAN_CREATE_VENDORS);
            expect(writeSpy.mock.calls.at(0)?.[1]).toEqual({policyID: MOCK_POLICY_ID, enabled: true});

            const optimisticConfig = getRequiredSageIntacctConfig(onyxData?.optimisticData?.at(0));
            expect(optimisticConfig[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBe(true);
            expect(optimisticConfig.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
            expect(optimisticConfig.errorFields?.[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBeNull();

            const successConfig = getRequiredSageIntacctConfig(onyxData?.successData?.at(0));
            expect(successConfig.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBeNull();
            expect(successConfig.errorFields?.[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBeNull();

            const failureConfig = getRequiredSageIntacctConfig(onyxData?.failureData?.at(0));
            expect(failureConfig[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBe(false);
            expect(failureConfig.pendingFields?.[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBeNull();
            expect(failureConfig.errorFields?.[CONST.SAGE_INTACCT_CONFIG.CAN_CREATE_VENDORS]).toBe(MOCK_ONYX_ERROR);
        });
    });
});
