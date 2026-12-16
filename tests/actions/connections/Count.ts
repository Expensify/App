import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import {
    clearCountErrorField,
    getCountSetupLink,
    updateCountCardHasFeed,
    updateCountCreditCardAccount,
    updateCountDefaultVendor,
    updateCountEnableNewCategories,
    updateCountExportDate,
    updateCountExporter,
    updateCountFieldMapping,
} from '@src/libs/actions/connections/Count';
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
const MOCK_TAG_GROUP_ID = 'tag-group-1';
const TAG_GROUP_FEEDBACK_KEY = `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}${MOCK_TAG_GROUP_ID}`;

// Asymmetric matchers are typed `any`; bind them to `unknown` so they can be nested inside `toMatchObject` payloads without tripping `no-unsafe-assignment`.
const ANY_VALUE: unknown = expect.anything();

/** Returns the `onyxData` argument (third param) passed to the first `API.write` call. */
function getFirstWriteOnyxData() {
    return writeSpy.mock.calls.at(0)?.[2];
}

describe('actions/connections/Count', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        jest.clearAllMocks();
        return Onyx.clear().then(waitForBatchedUpdates);
    });

    describe('getCountSetupLink', () => {
        it('points at the COUNT connect command for the workspace', () => {
            // Given a workspace an admin wants to connect to COUNT
            // When the COUNT sign-in link is built
            const url = new URL(getCountSetupLink(MOCK_POLICY_ID));

            // Then it opens the connect command directly, since COUNT's OAuth sign-in runs in the browser rather than through a write request
            expect(url.pathname).toMatch(/\/api\/ConnectPolicyToCount$/);
            expect(url.searchParams.get('policyID')).toBe(MOCK_POLICY_ID);
        });
    });

    describe('clearCountErrorField', () => {
        it('clears the error stored for the given field without calling API.write', async () => {
            // Given a workspace whose COUNT config has a stored error on the new categories setting
            await Onyx.merge(POLICY_KEY, {
                connections: {
                    count: {
                        config: {errorFields: {[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]: {someTimestamp: 'some error'}}},
                    },
                },
            });
            await waitForBatchedUpdates();

            // When the admin dismisses that error
            clearCountErrorField(MOCK_POLICY_ID, CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES);
            await waitForBatchedUpdates();

            // Then the error is removed locally and no API call is made, because dismissing an error is a client-only concern
            const policy = await getOnyxValue(POLICY_KEY);
            expect(policy?.connections?.count?.config?.errorFields?.[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]).toBeUndefined();
            expect(writeSpy).not.toHaveBeenCalled();
        });
    });

    describe('updateCountEnableNewCategories', () => {
        it('writes the setting and rolls it back with an error when the server rejects it', () => {
            // Given a workspace where newly imported COUNT accounts are disabled
            // When the admin turns the setting on
            updateCountEnableNewCategories(MOCK_POLICY_ID, true, false);

            // Then the backend gets the new value, so accounts added in COUNT later are enabled as categories
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_COUNT_ENABLE_NEW_CATEGORIES, {policyID: MOCK_POLICY_ID, enabled: true}, expect.anything());

            // Then the toggle flips right away with a pending indicator, and a failure turns it back off with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        enableNewCategories: true,
                                        pendingFields: {[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [{key: POLICY_KEY, value: {connections: {count: {config: {pendingFields: {[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]: null}}}}}}],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        enableNewCategories: false,
                                        pendingFields: {[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]: null},
                                        errorFields: {[CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });
    });

    describe('updateCountFieldMapping', () => {
        it('writes the tag group mapping and rolls it back with an error when the server rejects it', () => {
            // Given a COUNT tag group that isn't imported
            // When the admin imports it as tags
            updateCountFieldMapping(MOCK_POLICY_ID, MOCK_TAG_GROUP_ID, CONST.COUNT_MAPPING_VALUE.TAG, CONST.COUNT_MAPPING_VALUE.NONE);

            // Then the backend gets the tag group ID and the new mapping, so it imports that group's tags on the next sync
            expect(writeSpy).toHaveBeenCalledWith(
                WRITE_COMMANDS.UPDATE_COUNT_FIELD_MAPPING,
                {policyID: MOCK_POLICY_ID, fieldID: MOCK_TAG_GROUP_ID, mapping: CONST.COUNT_MAPPING_VALUE.TAG},
                expect.anything(),
            );

            // Then only that tag group's row shows as pending, and a failure puts back its old mapping with an error on that row
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        coding: {fieldMappings: {[MOCK_TAG_GROUP_ID]: CONST.COUNT_MAPPING_VALUE.TAG}},
                                        pendingFields: {[TAG_GROUP_FEEDBACK_KEY]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[TAG_GROUP_FEEDBACK_KEY]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [{key: POLICY_KEY, value: {connections: {count: {config: {pendingFields: {[TAG_GROUP_FEEDBACK_KEY]: null}}}}}}],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        coding: {fieldMappings: {[MOCK_TAG_GROUP_ID]: CONST.COUNT_MAPPING_VALUE.NONE}},
                                        pendingFields: {[TAG_GROUP_FEEDBACK_KEY]: null},
                                        errorFields: {[TAG_GROUP_FEEDBACK_KEY]: ANY_VALUE},
                                    },
                                },
                            },
                        },
                    },
                ],
            });
        });
    });
    describe('export settings', () => {
        it.each([
            {
                name: 'updateCountExporter',
                update: () => updateCountExporter(MOCK_POLICY_ID, 'new@example.com', 'old@example.com'),
                command: WRITE_COMMANDS.UPDATE_COUNT_EXPORTER,
                parameters: {policyID: MOCK_POLICY_ID, email: 'new@example.com'},
                settingName: CONST.COUNT_CONFIG.EXPORTER,
                newValue: 'new@example.com',
                oldValue: 'old@example.com',
            },
            {
                name: 'updateCountExportDate',
                update: () => updateCountExportDate(MOCK_POLICY_ID, CONST.COUNT_EXPORT_DATE.REPORT_SUBMITTED, CONST.COUNT_EXPORT_DATE.LAST_EXPENSE),
                command: WRITE_COMMANDS.UPDATE_COUNT_EXPORT_DATE,
                parameters: {policyID: MOCK_POLICY_ID, value: CONST.COUNT_EXPORT_DATE.REPORT_SUBMITTED},
                settingName: CONST.COUNT_CONFIG.EXPORT_DATE,
                newValue: CONST.COUNT_EXPORT_DATE.REPORT_SUBMITTED,
                oldValue: CONST.COUNT_EXPORT_DATE.LAST_EXPENSE,
            },
            {
                name: 'updateCountDefaultVendor',
                update: () => updateCountDefaultVendor(MOCK_POLICY_ID, 'vendor-2', 'vendor-1'),
                command: WRITE_COMMANDS.UPDATE_COUNT_DEFAULT_VENDOR,
                parameters: {policyID: MOCK_POLICY_ID, vendorID: 'vendor-2'},
                settingName: CONST.COUNT_CONFIG.DEFAULT_VENDORID,
                newValue: 'vendor-2',
                oldValue: 'vendor-1',
            },
            {
                name: 'updateCountCreditCardAccount',
                update: () => updateCountCreditCardAccount(MOCK_POLICY_ID, 'account-2', 'account-1'),
                command: WRITE_COMMANDS.UPDATE_COUNT_CREDIT_CARD_ACCOUNT,
                parameters: {policyID: MOCK_POLICY_ID, creditCardAccountID: 'account-2'},
                settingName: CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID,
                newValue: 'account-2',
                oldValue: 'account-1',
            },
        ])('$name writes the export setting and rolls it back with an error when the server rejects it', ({update, command, parameters, settingName, newValue, oldValue}) => {
            // Given an export setting that already has a value
            // When the admin picks a new one on the COUNT Export page
            update();

            // Then the backend gets the new value
            expect(writeSpy).toHaveBeenCalledWith(command, parameters, expect.anything());

            // Then the row shows the new value right away with a pending indicator, and a failure puts the old value back with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        export: {[settingName]: newValue},
                                        pendingFields: {[settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                                        errorFields: {[settingName]: null},
                                    },
                                },
                            },
                        },
                    },
                ],
                successData: [{key: POLICY_KEY, value: {connections: {count: {config: {pendingFields: {[settingName]: null}}}}}}],
                failureData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        export: {[settingName]: oldValue},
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

        it('saves whether a company card feed has a bank feed in COUNT, and turns it back off when the server rejects the first change', () => {
            // Given a company card feed whose bank feed toggle was never changed
            const feedKey = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
            const feedbackKey = `${CONST.COUNT_CONFIG.CARD_HAS_FEED_PREFIX}${feedKey}`;

            // When the admin marks it as having a bank feed in COUNT
            updateCountCardHasFeed(MOCK_POLICY_ID, feedKey, true);

            // Then the backend gets the feed and the new value, so its expenses export as expense receipts
            expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.UPDATE_COUNT_CARD_HAS_FEED, {policyID: MOCK_POLICY_ID, feedKey, enabled: true}, expect.anything());

            // Then the toggle turns on right away with a pending indicator, and a failure clears it back to off with an error
            expect(getFirstWriteOnyxData()).toMatchObject({
                optimisticData: [
                    {
                        key: POLICY_KEY,
                        value: {
                            connections: {
                                count: {
                                    config: {
                                        export: {cardHasFeed: {[feedKey]: true}},
                                        pendingFields: {[feedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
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
                                count: {
                                    config: {
                                        export: {cardHasFeed: {[feedKey]: null}},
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

        it('clears a setting that had no value when the server rejects the first change', () => {
            // Given a COUNT connection whose default vendor was never set
            // When the admin picks one and the server rejects it
            updateCountDefaultVendor(MOCK_POLICY_ID, 'vendor-1');

            // Then the failure clears the optimistic value instead of keeping a vendor the server never saved
            expect(getFirstWriteOnyxData()?.failureData).toMatchObject([{key: POLICY_KEY, value: {connections: {count: {config: {export: {[CONST.COUNT_CONFIG.DEFAULT_VENDORID]: null}}}}}}]);
        });
    });
});
