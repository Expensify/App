import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {
    clearOdooErrorField,
    connectToOdoo,
    updateOdooCreditCardAccount,
    updateOdooDefaultVendor,
    updateOdooEnableNewCategories,
    updateOdooExportDate,
    updateOdooExporter,
    updateOdooFieldMapping,
    updateOdooSubsidiary,
    updateOdooSyncTaxRates,
} from '@src/libs/actions/connections/Odoo';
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
const MOCK_ODOO_URL = 'https://acme.odoo.com';
const MOCK_API_KEY = 'api-key-1';

// Asymmetric matchers are typed `any`; bind them to `unknown` so they can be nested inside `toMatchObject` payloads without tripping `no-unsafe-assignment`.
const ANY_STRING: unknown = expect.any(String);
const ANY_VALUE: unknown = expect.anything();

/** Returns the `onyxData` argument (third param) passed to the first `API.write` call. */
function getFirstWriteOnyxData() {
    return writeSpy.mock.calls.at(0)?.[2];
}

describe('actions/connections/Odoo', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('connectToOdoo', () => {
        it('writes the connect command with the policyID, the Odoo URL and the API key', () => {
            // Given a policy that the admin wants to link to their Odoo database
            // When the connection is initiated
            connectToOdoo(MOCK_POLICY_ID, MOCK_ODOO_URL, MOCK_API_KEY);

            // Then the connect command carries the URL as well as the key, since an API key alone can't reach an Odoo database
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.CONNECT_POLICY_TO_ODOO, {policyID: MOCK_POLICY_ID, odooURL: MOCK_ODOO_URL, apiKey: MOCK_API_KEY}, expect.anything());
        });

        it('optimistically marks the connection sync as in progress and clears it when the request is rejected', () => {
            // Given a policy being linked to Odoo
            // When the connection is initiated
            connectToOdoo(MOCK_POLICY_ID, MOCK_ODOO_URL, MOCK_API_KEY);

            // Then the Accounting page shows the sync spinner right away, and a rejected URL doesn't leave it spinning
            const syncProgressKey = `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${MOCK_POLICY_ID}`;
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: syncProgressKey,
                        value: {
                            stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ODOO_SYNC_CONNECTION,
                            connectionName: CONST.POLICY.CONNECTIONS.NAME.ODOO,
                            timestamp: ANY_STRING,
                        },
                    },
                ],
                failureData: [{onyxMethod: Onyx.METHOD.SET, key: syncProgressKey, value: null}],
            });
        });
    });

    describe('clearOdooErrorField', () => {
        it('clears the error stored for the given field without calling API.write', async () => {
            // Given a policy whose Odoo config has a stored error on the company field
            await Onyx.merge(POLICY_KEY, {
                connections: {
                    odoo: {
                        config: {errorFields: {[CONST.ODOO_CONFIG.SUBSIDIARY_ID]: {someTimestamp: 'some error'}}},
                    },
                },
            });
            await waitForBatchedUpdates();

            // When the user dismisses that error
            clearOdooErrorField(MOCK_POLICY_ID, CONST.ODOO_CONFIG.SUBSIDIARY_ID);
            await waitForBatchedUpdates();

            // Then the error is removed locally and no API call is made, because dismissing an error is a client-only concern
            const policy = await getOnyxValue(POLICY_KEY);
            expect(policy?.connections?.odoo?.config?.errorFields?.[CONST.ODOO_CONFIG.SUBSIDIARY_ID]).toBeUndefined();
            expect(writeSpy).not.toHaveBeenCalled();
        });
    });

    describe('updateOdooSubsidiary', () => {
        it('writes the company command and optimistically updates the config', () => {
            // Given a policy whose Odoo company is being changed from an old value
            // When the company is updated to a new one
            updateOdooSubsidiary(MOCK_POLICY_ID, 'company-2', 'company-1');

            // Then the update command is sent so the backend records the new company and re-syncs its data
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_ODOO_SUBSIDIARY, {policyID: MOCK_POLICY_ID, subsidiaryID: 'company-2'}, expect.anything());

            // Then the new company shows right away with a pending indicator, and a failure restores the old company with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                odoo: {
                                    config: {
                                        subsidiaryID: 'company-2',
                                        pendingFields: {[CONST.ODOO_CONFIG.SUBSIDIARY_ID]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[CONST.ODOO_CONFIG.SUBSIDIARY_ID]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {pendingFields: {[CONST.ODOO_CONFIG.SUBSIDIARY_ID]: null}}}}}}],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                odoo: {
                                    config: {
                                        subsidiaryID: 'company-1',
                                        pendingFields: {[CONST.ODOO_CONFIG.SUBSIDIARY_ID]: null},
                                        errorFields: {[CONST.ODOO_CONFIG.SUBSIDIARY_ID]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });
    });

    describe('updateOdooEnableNewCategories', () => {
        it('writes the setting and restores the old value with an error when the request fails', () => {
            // Given a policy whose newly imported Odoo accounts are disabled
            // When the admin turns on enabling newly imported accounts
            updateOdooEnableNewCategories(MOCK_POLICY_ID, true, false);

            // Then the command carries the new value, the toggle shows it right away, and a failure turns it back off with an error
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_ODOO_ENABLE_NEW_CATEGORIES, {policyID: MOCK_POLICY_ID, enabled: true}, expect.anything());
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {key: POLICY_KEY, value: {connections: {odoo: {config: {enableNewCategories: true, pendingFields: {[CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES]: ANY_VALUE}}}}}},
                ],
                failureData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {enableNewCategories: false, errorFields: {[CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES]: ANY_VALUE}}}}}}],
            });
        });
    });

    describe('updateOdooSyncTaxRates', () => {
        it('writes the setting under coding, where the backend stores it', () => {
            // Given a policy that doesn't import Odoo taxes
            // When the admin turns taxes on
            updateOdooSyncTaxRates(MOCK_POLICY_ID, true, false);

            // Then the command carries the new value, and the optimistic value lands in config.coding with its own pending field
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_ODOO_SYNC_TAX_RATES, {policyID: MOCK_POLICY_ID, enabled: true}, expect.anything());
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {coding: {syncTaxRates: true}, pendingFields: {[CONST.ODOO_CONFIG.SYNC_TAX_RATES]: ANY_VALUE}}}}}}],
                failureData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {coding: {syncTaxRates: false}}}}}}],
            });
        });
    });

    describe('updateOdooFieldMapping', () => {
        it('maps only the given analytic plan and tracks it under its own pending field', () => {
            // Given a policy with an analytic plan that isn't imported yet
            const analyticPlanID = 'plan-1';
            const offlineFeedbackKey = `${CONST.ODOO_CONFIG.FIELD_MAPPING_PREFIX}${analyticPlanID}`;

            // When the admin imports that plan as tags
            updateOdooFieldMapping(MOCK_POLICY_ID, analyticPlanID, CONST.ODOO_MAPPING_VALUE.TAG);

            // Then only that plan's mapping changes, so a pending or failed update shows on its own row, and a failure clears the mapping it never had
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_ODOO_FIELD_MAPPING,
                {policyID: MOCK_POLICY_ID, fieldID: analyticPlanID, mapping: CONST.ODOO_MAPPING_VALUE.TAG},
                expect.anything(),
            );
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {connections: {odoo: {config: {coding: {fieldMappings: {[analyticPlanID]: CONST.ODOO_MAPPING_VALUE.TAG}}, pendingFields: {[offlineFeedbackKey]: ANY_VALUE}}}}},
                    },
                ],
                failureData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {coding: {fieldMappings: {[analyticPlanID]: null}}, errorFields: {[offlineFeedbackKey]: ANY_VALUE}}}}}}],
            });
        });
    });

    describe('export settings', () => {
        it.each([
            {
                name: 'preferred exporter',
                update: () => updateOdooExporter(MOCK_POLICY_ID, 'admin@acme.com', 'owner@acme.com'),
                command: WRITE_COMMANDS.UPDATE_ODOO_EXPORTER,
                parameters: {policyID: MOCK_POLICY_ID, email: 'admin@acme.com'},
                settingName: CONST.ODOO_CONFIG.EXPORTER,
                value: 'admin@acme.com',
                oldValue: 'owner@acme.com',
            },
            {
                name: 'vendor bill date',
                update: () => updateOdooExportDate(MOCK_POLICY_ID, CONST.ODOO_EXPORT_DATE.REPORT_SUBMITTED, CONST.ODOO_EXPORT_DATE.LAST_EXPENSE),
                command: WRITE_COMMANDS.UPDATE_ODOO_EXPORT_DATE,
                parameters: {policyID: MOCK_POLICY_ID, value: CONST.ODOO_EXPORT_DATE.REPORT_SUBMITTED},
                settingName: CONST.ODOO_CONFIG.EXPORT_DATE,
                value: CONST.ODOO_EXPORT_DATE.REPORT_SUBMITTED,
                oldValue: CONST.ODOO_EXPORT_DATE.LAST_EXPENSE,
            },
            {
                name: 'default company card vendor',
                update: () => updateOdooDefaultVendor(MOCK_POLICY_ID, '11', '12'),
                command: WRITE_COMMANDS.UPDATE_ODOO_DEFAULT_VENDOR,
                parameters: {policyID: MOCK_POLICY_ID, vendorID: '11'},
                settingName: CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID,
                value: '11',
                oldValue: '12',
            },
            {
                name: 'company card account',
                update: () => updateOdooCreditCardAccount(MOCK_POLICY_ID, '51', '52'),
                command: WRITE_COMMANDS.UPDATE_ODOO_CREDIT_CARD_ACCOUNT,
                parameters: {policyID: MOCK_POLICY_ID, creditCardAccountID: '51'},
                settingName: CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                value: '51',
                oldValue: '52',
            },
        ])('writes the $name under config.export and restores it when the request fails', ({update, command, parameters, settingName, value, oldValue}) => {
            // Given a policy whose Odoo export setting has an old value
            // When the admin changes the setting
            update();

            // Then the command carries the new value, the export page shows it right away under config.export where the backend stores it, and a failure restores the old value with an error
            expect(writeSpy).toHaveBeenCalledWith(command, parameters, expect.anything());
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {export: {[settingName]: value}, pendingFields: {[settingName]: ANY_VALUE}}}}}}],
                failureData: [{key: POLICY_KEY, value: {connections: {odoo: {config: {export: {[settingName]: oldValue}, errorFields: {[settingName]: ANY_VALUE}}}}}}],
            });
        });
    });
});
