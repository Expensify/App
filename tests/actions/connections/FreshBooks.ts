import * as API from '@libs/API';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {syncConnection} from '@src/libs/actions/connections';
import {
    clearFreshBooksErrorField,
    getFreshBooksSetupLink,
    updateFreshBooksEnableNewCategories,
    updateFreshBooksSubsidiary,
    updateFreshBooksSyncTaxRates,
} from '@src/libs/actions/connections/FreshBooks';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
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
const readSpy = jest.spyOn(API, 'read');

const MOCK_POLICY_ID = 'MOCK_POLICY_ID';
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${MOCK_POLICY_ID}` as const;

// Asymmetric matchers are typed `any`; bind them to `unknown` so they can be nested inside `toMatchObject` payloads without tripping `no-unsafe-assignment`.
const ANY_VALUE: unknown = expect.anything();

/** Returns the `onyxData` argument (third param) passed to the first `API.write` call. */
function getFirstWriteOnyxData() {
    return writeSpy.mock.calls.at(0)?.[2];
}

describe('actions/connections/FreshBooks', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('getFreshBooksSetupLink', () => {
        it('points at the FreshBooks connect command for the workspace', () => {
            // Given a workspace an admin wants to connect to FreshBooks
            // When the FreshBooks sign-in link is built
            const url = new URL(getFreshBooksSetupLink(MOCK_POLICY_ID));

            // Then it opens the connect command directly, since FreshBooks' OAuth sign-in runs in the browser rather than through a write request
            expect(url.pathname).toMatch(/\/api\/ConnectPolicyToFreshBooks$/);
            expect(url.searchParams.get('policyID')).toBe(MOCK_POLICY_ID);
        });
    });

    describe('syncConnection', () => {
        it('syncs FreshBooks with its own command and progress stage', () => {
            // Given a workspace connected to FreshBooks
            const policy = createRandomPolicy(1);

            // When the admin syncs the connection
            syncConnection(policy, CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS);

            // Then SyncPolicyToFreshBooks runs and the FreshBooks connection stage shows while it does
            expect(readSpy).toHaveBeenCalledWith(READ_COMMANDS.SYNC_POLICY_TO_FRESHBOOKS, {policyID: policy.id, idempotencyKey: policy.id}, expect.anything());
            expect(readSpy.mock.calls.at(0)?.[2]).toMatchObject({
                optimisticData: [
                    {
                        value: {
                            stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.FRESHBOOKS_SYNC_CONNECTION,
                            connectionName: CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS,
                        },
                    },
                ],
            });
        });
    });

    describe('clearFreshBooksErrorField', () => {
        it('clears the error stored for the given field without calling API.write', async () => {
            // Given a workspace whose FreshBooks config has a stored error on the new categories setting
            await Onyx.merge(POLICY_KEY, {
                connections: {
                    freshbooks: {
                        config: {errorFields: {[CONST.FRESHBOOKS_CONFIG.ENABLE_NEW_CATEGORIES]: {someTimestamp: 'some error'}}},
                    },
                },
            });
            await waitForBatchedUpdates();

            // When the admin dismisses that error
            clearFreshBooksErrorField(MOCK_POLICY_ID, CONST.FRESHBOOKS_CONFIG.ENABLE_NEW_CATEGORIES);
            await waitForBatchedUpdates();

            // Then the error is removed locally and no API call is made, because dismissing an error is a client-only concern
            const policy = await getOnyxValue(POLICY_KEY);
            expect(policy?.connections?.freshbooks?.config?.errorFields?.[CONST.FRESHBOOKS_CONFIG.ENABLE_NEW_CATEGORIES]).toBeUndefined();
            expect(writeSpy).not.toHaveBeenCalled();
        });
    });

    describe('settings', () => {
        it.each([
            {
                name: 'updateFreshBooksSubsidiary',
                update: () => updateFreshBooksSubsidiary(MOCK_POLICY_ID, 'business-2', 'business-1'),
                command: WRITE_COMMANDS.UPDATE_FRESHBOOKS_SUBSIDIARY,
                parameters: {policyID: MOCK_POLICY_ID, subsidiaryID: 'business-2'},
                settingName: CONST.FRESHBOOKS_CONFIG.SUBSIDIARY_ID,
                newConfig: {subsidiaryID: 'business-2'},
                oldConfig: {subsidiaryID: 'business-1'},
            },
            {
                name: 'updateFreshBooksEnableNewCategories',
                update: () => updateFreshBooksEnableNewCategories(MOCK_POLICY_ID, true, false),
                command: WRITE_COMMANDS.UPDATE_FRESHBOOKS_ENABLE_NEW_CATEGORIES,
                parameters: {policyID: MOCK_POLICY_ID, enabled: true},
                settingName: CONST.FRESHBOOKS_CONFIG.ENABLE_NEW_CATEGORIES,
                newConfig: {enableNewCategories: true},
                oldConfig: {enableNewCategories: false},
            },
            {
                name: 'updateFreshBooksSyncTaxRates',
                update: () => updateFreshBooksSyncTaxRates(MOCK_POLICY_ID, true, false),
                command: WRITE_COMMANDS.UPDATE_FRESHBOOKS_SYNC_TAX_RATES,
                parameters: {policyID: MOCK_POLICY_ID, enabled: true},
                settingName: CONST.FRESHBOOKS_CONFIG.SYNC_TAX_RATES,
                newConfig: {coding: {syncTaxRates: true}},
                oldConfig: {coding: {syncTaxRates: false}},
            },
        ])('$name writes the setting and rolls it back with an error when the server rejects it', ({update, command, parameters, settingName, newConfig, oldConfig}) => {
            // Given a workspace connected to FreshBooks with a saved value for the setting
            // When the admin changes it
            update();

            // Then the backend gets the new value
            expect(writeSpy).toHaveBeenCalledWith(command, parameters, expect.anything());

            // Then the setting changes right away with a pending indicator, and a failure restores the old value with an error on that setting
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                freshbooks: {
                                    config: {
                                        ...newConfig,
                                        pendingFields: {[settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[settingName]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [{key: POLICY_KEY, value: {connections: {freshbooks: {config: {pendingFields: {[settingName]: null}}}}}}],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                freshbooks: {
                                    config: {
                                        ...oldConfig,
                                        pendingFields: {[settingName]: null},
                                        errorFields: {[settingName]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });

        it('clears a setting that was never saved when the server rejects the first change', () => {
            // Given a workspace that never changed the tax import setting, so FreshBooks has no saved value for it
            // When the admin turns it on
            updateFreshBooksSyncTaxRates(MOCK_POLICY_ID, true);

            // Then a failure clears the value instead of leaving the rejected one, so the toggle goes back to its default
            expect(getFirstWriteOnyxData()).toMatchObject({
                failureData: [{key: POLICY_KEY, value: {connections: {freshbooks: {config: {coding: {syncTaxRates: null}}}}}}],
            });
        });
    });
});
