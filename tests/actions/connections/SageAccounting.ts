import * as API from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {clearSageAccountingErrorField, getSageAccountingSetupLink, updateSageAccountingBusiness} from '@src/libs/actions/connections/SageAccounting';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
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

// Asymmetric matchers are typed `any`; bind them to `unknown` so they can be nested inside `toMatchObject` payloads without tripping `no-unsafe-assignment`.
const ANY_VALUE: unknown = expect.anything();

/** Returns the `onyxData` argument (third param) passed to the first `API.write` call. */
function getFirstWriteOnyxData() {
    return writeSpy.mock.calls.at(0)?.[2];
}

describe('actions/connections/SageAccounting', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('getSageAccountingSetupLink', () => {
        it('points to the connect command for the workspace', () => {
            // Given a workspace that the admin wants to connect to Sage Accounting
            // When the OAuth link is built
            const link = getSageAccountingSetupLink(MOCK_POLICY_ID);

            // Then it opens the connect command for that workspace, which redirects to Sage's sign-in page
            expect(link).toContain(`api/${READ_COMMANDS.CONNECT_POLICY_TO_SAGE_ACCOUNTING}?policyID=${MOCK_POLICY_ID}`);
        });
    });

    describe('clearSageAccountingErrorField', () => {
        it('clears the error stored for the given field without calling API.write', async () => {
            // Given a policy whose Sage Accounting config has a stored error on the business field
            await Onyx.merge(POLICY_KEY, {
                connections: {
                    sageAccounting: {
                        config: {errorFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: {someTimestamp: 'some error'}}},
                    },
                },
            });
            await waitForBatchedUpdates();

            // When the user dismisses that error
            clearSageAccountingErrorField(MOCK_POLICY_ID, CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID);
            await waitForBatchedUpdates();

            // Then the error is removed locally and no API call is made, because dismissing an error is a client-only concern
            const policy = await getOnyxValue(POLICY_KEY);
            expect(policy?.connections?.sageAccounting?.config?.errorFields?.[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]).toBeUndefined();
            expect(writeSpy).not.toHaveBeenCalled();
        });
    });

    describe('updateSageAccountingBusiness', () => {
        it('writes the business command and optimistically updates the config', () => {
            // Given a policy whose Sage Accounting business is being changed from an old value
            // When the business is updated to a new one
            updateSageAccountingBusiness(MOCK_POLICY_ID, 'business-2', 'business-1');

            // Then the update command is sent so the backend records the new business and re-syncs its data
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_SAGE_ACCOUNTING_BUSINESS, {policyID: MOCK_POLICY_ID, businessID: 'business-2'}, expect.anything());

            // Then the new business shows right away with a pending indicator, and a failure restores the old business with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                sageAccounting: {
                                    config: {
                                        businessID: 'business-2',
                                        pendingFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [{key: POLICY_KEY, value: {connections: {sageAccounting: {config: {pendingFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: null}}}}}}],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                sageAccounting: {
                                    config: {
                                        businessID: 'business-1',
                                        pendingFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: null},
                                        errorFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: ANY_VALUE},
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
