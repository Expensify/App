import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {updateRilletAutoCreateVendor, updateRilletFxExpenseAccount, updateRilletSettlementStreamBankAccount, updateRilletSettlementStreamEnabled} from '@src/libs/actions/connections/Rillet';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/API');
jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(),
    },
}));

const writeSpy = jest.spyOn(API, 'write');

const MOCK_POLICY_ID = 'MOCK_POLICY_ID';
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}` as const;

// Asymmetric matchers are typed `any`. Bind them to `unknown` so they can be nested inside `toMatchObject` payloads without tripping `no-unsafe-assignment`.
const ANY_VALUE: unknown = expect.anything();

/** Returns the `onyxData` argument (third param) passed to the first `API.write` call. */
function getFirstWriteOnyxData() {
    return writeSpy.mock.calls.at(0)?.[2];
}

describe('actions/connections/Rillet', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('updateRilletFxExpenseAccount', () => {
        it('writes the command with the selected expense account code', () => {
            // Given an admin picking the account the company-paid currency conversion cost is booked to

            // When the account is saved
            updateRilletFxExpenseAccount(MOCK_POLICY_ID, '6100', '6000');

            // Then the backend receives the account code so the bill payment sync can post the cost to it
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_RILLET_FX_EXPENSE_ACCOUNT, {policyID: MOCK_POLICY_ID, fxExpenseAccountCode: '6100'}, expect.anything());
        });

        it('shows the new account optimistically and restores the previous one on failure', () => {
            // Given a workspace whose FX expense account was already set

            // When the admin picks a different account
            updateRilletFxExpenseAccount(MOCK_POLICY_ID, '6100', '6000');

            // Then the new account shows as pending right away, and a failed save puts the previous account back with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        sync: {[CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE]: '6100'},
                                        pendingFields: {[CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                    },
                                },
                            },
                        },
                    },
                ],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        sync: {[CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE]: '6000'},
                                        errorFields: {[CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });

        it('clears the setting on failure when no account was set before', () => {
            // Given a workspace that never had an FX expense account

            // When the first save fails
            updateRilletFxExpenseAccount(MOCK_POLICY_ID, '6100');

            // Then the failure clears the optimistic value instead of leaving an account that was never saved
            expect(getFirstWriteOnyxData()).toMatchObject({
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {connections: {rillet: {config: {sync: {[CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE]: null}}}}},
                    },
                ],
            });
        });
    });

    describe('updateRilletAutoCreateVendor', () => {
        it('writes the command with the selected toggle state', () => {
            // Given an admin enabling automatic vendor creation in Rillet Advanced settings

            // When the toggle is turned on
            updateRilletAutoCreateVendor(MOCK_POLICY_ID, true, false);

            // Then the backend receives the enabled flag
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_RILLET_AUTO_CREATE_VENDOR, {policyID: MOCK_POLICY_ID, enabled: true}, expect.anything());
        });

        it('updates export.autoCreateVendor optimistically and rolls back on failure', () => {
            // Given Auto-create vendors is currently disabled

            // When the admin enables the toggle
            updateRilletAutoCreateVendor(MOCK_POLICY_ID, true, false);

            // Then the new value is written optimistically and failure restores false with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        export: {[CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR]: true},
                                        pendingFields: {[CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                    },
                                },
                            },
                        },
                    },
                ],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        export: {[CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR]: false},
                                        errorFields: {[CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });
    });

    describe('updateRilletSettlementStreamEnabled', () => {
        it('sends UpdateRilletSettlementStreamEnabled with stream-scoped optimistic, success, and failure Onyx updates', () => {
            // Given a Rillet GBP settlement stream that is currently disabled
            const streamKey = CONST.RILLET_SETTLEMENT_STREAM.GBP;
            const feedbackKey = `${CONST.RILLET_CONFIG.SETTLEMENT_STREAM_PREFIX}${streamKey}_${CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED}`;

            // When the admin turns the GBP settlement stream on
            updateRilletSettlementStreamEnabled(MOCK_POLICY_ID, streamKey, true, false);

            // Then API.write sends the stream key and enabled flag, and rolls back to false with an error on failure
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_RILLET_SETTLEMENT_STREAM_ENABLED,
                {
                    policyID: MOCK_POLICY_ID,
                    settlementStream: streamKey,
                    enabled: true,
                },
                expect.anything(),
            );
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        sync: {settlementStreams: {[streamKey]: {enabled: true}}},
                                        pendingFields: {[feedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[feedbackKey]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        pendingFields: {[feedbackKey]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        sync: {settlementStreams: {[streamKey]: {enabled: false}}},
                                        pendingFields: {[feedbackKey]: null},
                                        errorFields: {[feedbackKey]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });
    });

    describe('updateRilletSettlementStreamBankAccount', () => {
        it('sends UpdateRilletSettlementStreamBankAccount with stream-scoped optimistic, success, and failure Onyx updates', () => {
            // Given a Rillet EUR settlement stream changing from an old bank account to a new one
            const streamKey = CONST.RILLET_SETTLEMENT_STREAM.EUR;
            const feedbackKey = `${CONST.RILLET_CONFIG.SETTLEMENT_STREAM_PREFIX}${streamKey}_${CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID}`;

            // When the admin picks the new EUR bank account
            updateRilletSettlementStreamBankAccount(MOCK_POLICY_ID, streamKey, 'bank-eur-new', 'bank-eur-old');

            // Then API.write sends the stream key and bank account ID, and restores the old ID on failure
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_RILLET_SETTLEMENT_STREAM_BANK_ACCOUNT,
                {
                    policyID: MOCK_POLICY_ID,
                    settlementStream: streamKey,
                    settlementsBankAccountID: 'bank-eur-new',
                },
                expect.anything(),
            );
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        sync: {settlementStreams: {[streamKey]: {bankAccountID: 'bank-eur-new'}}},
                                        pendingFields: {[feedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[feedbackKey]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                rillet: {
                                    config: {
                                        sync: {settlementStreams: {[streamKey]: {bankAccountID: 'bank-eur-old'}}},
                                        pendingFields: {[feedbackKey]: null},
                                        errorFields: {[feedbackKey]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });
    });
});
