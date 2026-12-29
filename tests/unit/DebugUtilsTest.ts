import {renderHook} from '@testing-library/react-native';

import useReportIsArchived from '@hooks/useReportIsArchived';

import DateUtils from '@libs/DateUtils';
import type {ObjectType} from '@libs/DebugUtils';
import DebugUtils from '@libs/DebugUtils';
import {getObjectKeys} from '@libs/ObjectUtils';
import {getAllReportErrors} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, ReportActions, Transaction, TransactionViolation} from '@src/types/onyx';
import type {ReportCollectionDataSet} from '@src/types/onyx/Report';
import type {ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {chatReportR14932} from '../../__mocks__/reportData/reports';
import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const MOCK_REPORT: Report = {
    ...createRandomReport(0, undefined),

    // A random report never holds a Wise refusal, so the validator's wiseQuoteError case only runs with one set here
    wiseQuoteError: {code: CONST.WISE.QUOTE_ERROR_CODE.MAX_AMOUNT, limit: 100000000, limitCurrency: CONST.CURRENCY.GBP, paymentCurrency: CONST.CURRENCY.GBP},
};

const MOCK_REPORT_ACTION: ReportAction = {
    ...createRandomReportAction(0),
    originalMessage: undefined,
};

const MOCK_TRANSACTION: Transaction = {
    ...createRandomTransaction(0),

    // The shared factory leaves this off, so name it here to exercise its branch of the draft property validator.
    commuterExclusionPreview: {policyID: '1', hasExclusion: true, isWholeTripExcluded: false, commuteDistanceMeters: 100},
};

const MOCK_DRAFT_REPORT_ACTION = DebugUtils.onyxDataToString(MOCK_REPORT_ACTION);
const RORY_EMAIL = 'rory@email.com';
const RORY_ACCOUNT_ID = 5;

const MOCK_CONST_ENUM = {
    foo: 'foo',
    bar: 'bar',
};

const TEST_OBJECT = {
    a: 1,
    b: 'a',
    c: [],
    d: {},
    e: true,
    f: false,
};

const TEST_OBJECT_TYPE = {
    a: 'number',
    b: 'string',
    c: 'array',
    d: 'object',
    e: 'boolean',
    f: 'boolean',
} satisfies ObjectType<Record<string, unknown>>;

/** Stores an open expense report owned by Rory whose only expense was auto-rejected, and returns its chat and the violations collection */
async function setUpAutoRejectedOpenReport() {
    const chatReportID = '500';
    const iouReportID = '501';
    const policyID = '502';
    const policy: Policy = {
        ...createRandomPolicy(Number(policyID)),
        id: policyID,
        type: CONST.POLICY.TYPE.TEAM,
        approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        role: CONST.POLICY.ROLE.USER,
        harvesting: {enabled: false},
    };
    const chatReport: Report = {
        reportID: chatReportID,
        reportName: 'Workspace chat',
        type: CONST.REPORT.TYPE.CHAT,
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        policyID,
        isOwnPolicyExpenseChat: true,
        hasOutstandingChildRequest: false,
    };
    const iouReport: Report = {
        reportID: iouReportID,
        chatReportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        ownerAccountID: RORY_ACCOUNT_ID,
        managerID: RORY_ACCOUNT_ID,
    };
    const transaction: Transaction = {
        ...createRandomTransaction(0),
        reportID: iouReportID,
        amount: 100,
        status: CONST.TRANSACTION.STATUS.POSTED,
        bank: '',
        merchant: 'TestMerchant',
        modifiedMerchant: 'TestMerchant',
    };
    const reportPreviewAction = createMock<ReportAction>({
        reportActionID: iouReportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
        created: '2024-08-08 19:00:00.000',
        childReportID: iouReportID,
        message: [{type: 'TEXT', text: 'Report preview', html: 'Report preview'}],
    });
    const transactionViolations = {
        [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`]: [{name: CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE, type: CONST.VIOLATION_TYPES.VIOLATION}],
    };
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, policy);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, chatReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, iouReport);
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`, {[reportPreviewAction.reportActionID]: reportPreviewAction});
    await waitForBatchedUpdates();

    return {chatReport, transactionViolations};
}

describe('DebugUtils', () => {
    describe('onyxDataToString', () => {
        it('returns "undefined" when data is undefined', () => {
            expect(DebugUtils.onyxDataToString(undefined)).toBe('undefined');
        });

        it('returns JSON string when data is an object', () => {
            expect(DebugUtils.onyxDataToString(MOCK_REPORT_ACTION)).toBe(MOCK_DRAFT_REPORT_ACTION);
        });

        it('returns string when data is string', () => {
            expect(DebugUtils.onyxDataToString(2)).toBe('2');
        });
    });

    describe('stringToOnyxData', () => {
        it('returns number when type is number', () => {
            expect(DebugUtils.stringToOnyxData('2', 'number')).toBe(2);
        });

        it('returns object when type is object', () => {
            expect(DebugUtils.stringToOnyxData('{\n      "a": 2\n}', 'object')).toEqual({a: 2});
        });

        it('returns true when type is boolean and data is "true"', () => {
            expect(DebugUtils.stringToOnyxData('true', 'boolean')).toBe(true);
        });

        it('returns false when type is boolean and data is "false"', () => {
            expect(DebugUtils.stringToOnyxData('false', 'boolean')).toBe(false);
        });

        it('returns null when type is undefined', () => {
            expect(DebugUtils.stringToOnyxData('2', 'undefined')).toBe(null);
        });

        it('returns string when type is string', () => {
            expect(DebugUtils.stringToOnyxData('2', 'string')).toBe('2');
        });

        it('returns string when type is not specified', () => {
            expect(DebugUtils.stringToOnyxData('2')).toBe('2');
        });
    });

    describe('compareStringWithOnyxData', () => {
        it('returns true when data is undefined and text is "undefined"', () => {
            expect(DebugUtils.compareStringWithOnyxData('undefined', undefined)).toBe(true);
        });

        it('returns false when data is undefined and text is not "undefined"', () => {
            expect(DebugUtils.compareStringWithOnyxData('A', undefined)).toBe(false);
        });

        it('returns true when data is object and text is data in JSON format', () => {
            expect(DebugUtils.compareStringWithOnyxData(MOCK_DRAFT_REPORT_ACTION, MOCK_REPORT_ACTION)).toBe(true);
        });

        it('returns false when data is object and text is not data in JSON format', () => {
            expect(DebugUtils.compareStringWithOnyxData('{}', MOCK_REPORT_ACTION)).toBe(false);
        });

        it('returns true when data is string and text equals to data', () => {
            expect(DebugUtils.compareStringWithOnyxData('A', 'A')).toBe(true);
        });

        it('returns false when data is string and text is not equal to data', () => {
            expect(DebugUtils.compareStringWithOnyxData('2', 'A')).toBe(false);
        });
    });

    describe('getNumberOfLinesFromString', () => {
        it('returns 1 when string is empty', () => {
            expect(DebugUtils.getNumberOfLinesFromString('')).toBe(1);
        });

        it('returns 1 when no "\\n" are present in the string', () => {
            expect(DebugUtils.getNumberOfLinesFromString('Something something something')).toBe(1);
        });

        it('returns k when there are k - 1 "\\n" present in the string', () => {
            expect(DebugUtils.getNumberOfLinesFromString('Line1\n Line2\nLine3')).toBe(3);
        });
    });

    describe('getFieldValueFromRouteParams', () => {
        it.each([
            ['a single value', {currency: 'USD'}, 'USD'],
            ['an empty value, which clears the field', {currency: ''}, ''],
            ['the first value when the URL repeats the name', {currency: ['USD', 'EUR']}, 'USD'],
            ['an empty first value when the URL repeats the name', {currency: ['', 'USD']}, ''],
            ['undefined when a repeated name starts with a bare key (?currency&currency=USD)', {currency: [null, 'USD']}, undefined],
            ['undefined when the param is missing', {}, undefined],
            ['undefined when the route has no params', undefined, undefined],
        ])('returns %s', (_description, routeParams, expected) => {
            // Given the params of a Debug page route, which hold an array when the URL repeats a name
            // When the selector reads its field from them
            const fieldValue = DebugUtils.getFieldValueFromRouteParams(routeParams, 'currency');

            // Then it gets one text value, so the form never receives an array
            expect(fieldValue).toBe(expected);
        });
    });

    describe('validateNumber', () => {
        it('does not throw SyntaxError when value is "undefined"', () => {
            expect(() => {
                DebugUtils.validateNumber('undefined');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of a number', () => {
            expect(() => {
                DebugUtils.validateNumber('1');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is an empty string', () => {
            expect(() => {
                DebugUtils.validateNumber('');
            }).not.toThrow();
        });

        it('throws SyntaxError when value is not a valid number', () => {
            expect(() => {
                DebugUtils.validateNumber('A');
            }).toThrow();
        });
    });

    describe('validateBoolean', () => {
        it('does not throw SyntaxError when value is "undefined"', () => {
            expect(() => {
                DebugUtils.validateBoolean('undefined');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of true', () => {
            expect(() => {
                DebugUtils.validateBoolean('true');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of false', () => {
            expect(() => {
                DebugUtils.validateBoolean('false');
            }).not.toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a boolean', () => {
            expect(() => {
                DebugUtils.validateBoolean('1');
            }).toThrow();
        });
    });

    describe('validateDate', () => {
        it('does not throw SyntaxError when value is "undefined"', () => {
            expect(() => {
                DebugUtils.validateDate('undefined');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of a date', () => {
            expect(() => {
                DebugUtils.validateDate('2024-08-08 18:20:44.171');
            }).not.toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - number', () => {
            expect(() => {
                DebugUtils.validateDate('1');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid year', () => {
            expect(() => {
                DebugUtils.validateDate('20-08-08 18:20:44.171');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid month', () => {
            expect(() => {
                DebugUtils.validateDate('2024-14-08 18:20:44.171');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid day', () => {
            expect(() => {
                DebugUtils.validateDate('2024-08-40 18:20:44.171');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid hour', () => {
            expect(() => {
                DebugUtils.validateDate('2024-08-08 32:20:44.171');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid minutes', () => {
            expect(() => {
                DebugUtils.validateDate('2024-08-08 18:70:44.171');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid seconds', () => {
            expect(() => {
                DebugUtils.validateDate('2024-08-08 18:20:70.171');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a date - invalid milliseconds', () => {
            expect(() => {
                DebugUtils.validateDate('2024-08-08 18:20:44.1710');
            }).toThrow();
        });
    });

    describe('validateConstantEnum', () => {
        it('does not throw SyntaxError when value is "undefined"', () => {
            expect(() => {
                DebugUtils.validateConstantEnum('undefined', MOCK_CONST_ENUM);
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is an empty string', () => {
            expect(() => {
                DebugUtils.validateConstantEnum('', MOCK_CONST_ENUM);
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of a constant enum', () => {
            expect(() => {
                DebugUtils.validateConstantEnum('foo', MOCK_CONST_ENUM);
            }).not.toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a constant enum', () => {
            expect(() => {
                DebugUtils.validateConstantEnum('1', MOCK_CONST_ENUM);
            }).toThrow();
        });
    });

    describe('validateArray', () => {
        it('does not throw SyntaxError when value is "undefined"', () => {
            expect(() => {
                DebugUtils.validateArray('undefined', 'number');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a string representation of an empty array', () => {
            expect(() => {
                DebugUtils.validateArray('[]', 'number');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of a number array', () => {
            expect(() => {
                DebugUtils.validateArray('[1]', 'number');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of a string array', () => {
            expect(() => {
                DebugUtils.validateArray('["a"]', 'string');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of an object array', () => {
            expect(() => {
                DebugUtils.validateArray(DebugUtils.onyxDataToString([TEST_OBJECT]), TEST_OBJECT_TYPE);
            }).not.toThrow();
        });

        it('throws SyntaxError when value is just a string', () => {
            expect(() => {
                DebugUtils.validateArray('a', 'number');
            }).toThrow();
        });

        it('throws SyntaxError when value is a string representation of an object', () => {
            expect(() => {
                DebugUtils.validateArray('{}', 'number');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a number array', () => {
            expect(() => {
                DebugUtils.validateArray('["a"]', 'number');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a string array', () => {
            expect(() => {
                DebugUtils.validateArray('[1]', 'string');
            }).toThrow();
        });

        it('throws SyntaxError when value is not a valid string representation of a constant enum array', () => {
            expect(() => {
                DebugUtils.validateArray<'constantEnum'>('["a"]', MOCK_CONST_ENUM);
            }).toThrow();
        });

        it('throws SyntaxError when value is a valid string representation of an object array but it has an invalid property type', () => {
            expect(() => {
                DebugUtils.validateArray(
                    DebugUtils.onyxDataToString([
                        {
                            c: 'a',
                        },
                    ]),
                    {
                        c: ['number', 'undefined'],
                    },
                );
            }).toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of an object array and has valid property types', () => {
            expect(() => {
                DebugUtils.validateArray(
                    DebugUtils.onyxDataToString([
                        {
                            c: 2,
                        },
                    ]),
                    {
                        c: ['number', 'undefined'],
                    },
                );
            }).not.toThrow();
        });

        it("throws SyntaxError when value is a valid string representation of an object array but there's a property type which is not an array as expected", () => {
            expect(() => {
                DebugUtils.validateArray(
                    DebugUtils.onyxDataToString([
                        {
                            c: 2,
                        },
                    ]),
                    {
                        c: 'array',
                    },
                );
            }).toThrow();
        });
    });

    describe('validateStringRecord', () => {
        it('does not throw SyntaxError when value is "undefined"', () => {
            expect(() => {
                DebugUtils.validateStringRecord('undefined');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a string representation of an empty object', () => {
            expect(() => {
                DebugUtils.validateStringRecord('{}');
            }).not.toThrow();
        });

        it('does not throw SyntaxError when value is a valid string representation of a string-to-string record', () => {
            expect(() => {
                DebugUtils.validateStringRecord('{"0":"CostCenterB","1":"IndicationZ"}');
            }).not.toThrow();
        });

        it('throws SyntaxError when value is just a string', () => {
            expect(() => {
                DebugUtils.validateStringRecord('a');
            }).toThrow();
        });

        it('throws SyntaxError when value is a string representation of an array', () => {
            expect(() => {
                DebugUtils.validateStringRecord('["a"]');
            }).toThrow();
        });

        it('does not throw SyntaxError when value is "null" (treated as an empty value)', () => {
            expect(() => {
                DebugUtils.validateStringRecord('null');
            }).not.toThrow();
        });

        it('throws SyntaxError when a value in the record is not a string', () => {
            expect(() => {
                DebugUtils.validateStringRecord('{"0":1}');
            }).toThrow();
        });
    });

    describe('validateObject', () => {
        describe('value is undefined', () => {
            it('does not throw SyntaxError', () => {
                expect(() => {
                    DebugUtils.validateObject('undefined', {});
                }).not.toThrow();
            });
        });

        describe('value is null', () => {
            it('does not throw SyntaxError', () => {
                expect(() => {
                    DebugUtils.validateObject('null', {});
                }).not.toThrow();
            });
        });

        describe('value is a JSON representation of an object', () => {
            describe('object is valid', () => {
                it('does not throw SyntaxError', () => {
                    expect(() => {
                        DebugUtils.validateObject(DebugUtils.onyxDataToString(TEST_OBJECT), TEST_OBJECT_TYPE);
                    }).not.toThrow();
                });
            });

            describe('object has an invalid property', () => {
                it('throws SyntaxError', () => {
                    expect(() => {
                        DebugUtils.validateObject(
                            DebugUtils.onyxDataToString({
                                a: 'a',
                                b: 'a',
                                c: [],
                                d: {},
                                e: true,
                                f: false,
                            }),
                            TEST_OBJECT_TYPE,
                        );
                    }).toThrow();
                });
            });

            describe('object is a collection', () => {
                describe('collection index type is invalid', () => {
                    it('throws SyntaxError', () => {
                        expect(() => {
                            DebugUtils.validateObject(
                                DebugUtils.onyxDataToString({
                                    a: {
                                        foo: 'bar',
                                    },
                                }),
                                {
                                    foo: 'string',
                                },
                                'number',
                            );
                        }).toThrow();
                    });
                });

                describe('collection index type is valid', () => {
                    it('throws SyntaxError when a collection value is null', () => {
                        // Given a collection whose only value is null, which used to fail with a TypeError instead of a validation error
                        const collection = DebugUtils.onyxDataToString({a: null});

                        // When the collection is validated
                        // Then it fails like any other value that is not an object, so the Debug page can show the expected type
                        expect(() => {
                            DebugUtils.validateObject(collection, {foo: 'string'}, 'string');
                        }).toThrow(new SyntaxError('debug.invalidValue', {cause: {expectedValues: `${DebugUtils.stringifyJSON({string: {foo: 'string'}})} | undefined | ''`}}));
                    });

                    describe('collection value type is not valid', () => {
                        it('throws SyntaxError', () => {
                            expect(() => {
                                DebugUtils.validateObject(
                                    DebugUtils.onyxDataToString({
                                        a: [1, 2, 3],
                                    }),
                                    {
                                        foo: 'string',
                                    },
                                    'string',
                                );
                            }).toThrow();
                        });
                    });
                });
            });
        });

        describe('value is a JSON representation of an array', () => {
            it('throws SyntaxError', () => {
                expect(() => {
                    DebugUtils.validateObject(DebugUtils.onyxDataToString([TEST_OBJECT]), TEST_OBJECT_TYPE);
                }).toThrow();
            });
        });

        describe('JSON contains an invalid property', () => {
            it('throws SyntaxError', () => {
                expect(() => {
                    DebugUtils.validateObject(
                        DebugUtils.onyxDataToString({
                            a: 'a',
                            b: 'a',
                            c: [],
                            d: {},
                            e: true,
                            f: false,
                        }),
                        TEST_OBJECT_TYPE,
                    );
                }).toThrow();
            });
        });
    });

    describe('validateString', () => {
        describe('value is undefined', () => {
            it('does not throw SyntaxError"', () => {
                expect(() => {
                    DebugUtils.validateString('undefined');
                }).not.toThrow();
            });
        });
    });

    describe('validateReportDraftProperty', () => {
        describe.each(getObjectKeys(MOCK_REPORT))('%s', (key) => {
            describe('is undefined', () => {
                it(`${DebugUtils.REPORT_REQUIRED_PROPERTIES.includes(key) ? 'throws SyntaxError' : 'does not throw SyntaxError'}`, () => {
                    if (DebugUtils.REPORT_REQUIRED_PROPERTIES.includes(key)) {
                        expect(() => {
                            DebugUtils.validateReportDraftProperty(key, 'undefined');
                        }).toThrow();
                    } else {
                        expect(() => {
                            DebugUtils.validateReportDraftProperty(key, 'undefined');
                        }).not.toThrow();
                    }
                });
            });

            describe('is invalid', () => {
                it('throws SyntaxError', () => {
                    const value = MOCK_REPORT[key];
                    let invalidValue: unknown;

                    switch (typeof value) {
                        case 'number':
                            invalidValue = 'a';
                            break;
                        case 'boolean':
                        case 'object':
                            invalidValue = 2;
                            break;
                        default:
                            invalidValue = [];
                    }

                    expect(() => {
                        DebugUtils.validateReportDraftProperty(key, DebugUtils.onyxDataToString(invalidValue));
                    }).toThrow();
                });
            });

            describe('is valid', () => {
                it('does not throw SyntaxError', () => {
                    expect(() => {
                        DebugUtils.validateReportDraftProperty(key, DebugUtils.onyxDataToString(MOCK_REPORT[key]));
                    }).not.toThrow();
                });
            });
        });
    });

    describe('validateReportActionDraftProperty', () => {
        describe.each(getObjectKeys(MOCK_REPORT_ACTION))('%s', (key) => {
            it(`${DebugUtils.REPORT_ACTION_REQUIRED_PROPERTIES.includes(key) ? "throws SyntaxError when 'undefined'" : 'does not throw SyntaxError when "undefined"'}`, () => {
                if (DebugUtils.REPORT_ACTION_REQUIRED_PROPERTIES.includes(key)) {
                    expect(() => {
                        DebugUtils.validateReportActionDraftProperty(key, 'undefined');
                    }).toThrow();
                } else {
                    expect(() => {
                        DebugUtils.validateReportActionDraftProperty(key, 'undefined');
                    }).not.toThrow();
                }
            });

            it('throws SyntaxError when invalid', () => {
                const value = MOCK_REPORT_ACTION[key];
                let invalidValue: unknown;

                switch (typeof value) {
                    case 'number':
                        invalidValue = 'a';
                        break;
                    case 'boolean':
                    case 'object':
                        invalidValue = 2;
                        break;
                    default:
                        invalidValue = [];
                }

                expect(() => {
                    DebugUtils.validateReportActionDraftProperty(key, DebugUtils.onyxDataToString(invalidValue));
                }).toThrow();
            });

            it('does not throw SyntaxError when valid', () => {
                expect(() => {
                    DebugUtils.validateReportActionDraftProperty(key, DebugUtils.onyxDataToString(MOCK_REPORT_ACTION[key]));
                }).not.toThrow();
            });
        });
    });

    describe('validateTransactionDraftProperty', () => {
        it.each([true, false, null, undefined])('accepts a saved company card restriction of %s', (forceReimbursable) => {
            // Given the boolean or absent restriction supplied on an imported expense
            const comment = DebugUtils.onyxDataToString({forceReimbursable});

            // When the transaction comment is validated in Debug mode
            const validate = () => DebugUtils.validateTransactionDraftProperty('comment', comment);

            // Then Debug mode accepts the same representation as the backend
            expect(validate).not.toThrow();
        });

        it('rejects a feed setting string as a transaction restriction', () => {
            // Given a feed setting, which is not the representation saved on a transaction
            const comment = DebugUtils.onyxDataToString({forceReimbursable: CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES});

            // When the transaction comment is validated in Debug mode
            const validate = () => DebugUtils.validateTransactionDraftProperty('comment', comment);

            // Then the invalid transaction metadata is rejected
            expect(validate).toThrow();
        });

        describe.each(getObjectKeys(MOCK_TRANSACTION))('%s', (key) => {
            it(`${DebugUtils.TRANSACTION_REQUIRED_PROPERTIES.includes(key) ? "throws SyntaxError when 'undefined'" : 'does not throw SyntaxError when "undefined"'}`, () => {
                if (DebugUtils.TRANSACTION_REQUIRED_PROPERTIES.includes(key)) {
                    expect(() => {
                        DebugUtils.validateTransactionDraftProperty(key, 'undefined');
                    }).toThrow();
                } else {
                    expect(() => {
                        DebugUtils.validateTransactionDraftProperty(key, 'undefined');
                    }).not.toThrow();
                }
            });

            it('throws SyntaxError when invalid', () => {
                const value = MOCK_TRANSACTION[key];
                let invalidValue: unknown;

                switch (typeof value) {
                    case 'number':
                        invalidValue = 'a';
                        break;
                    case 'boolean':
                    case 'object':
                        invalidValue = 2;
                        break;
                    default:
                        invalidValue = [];
                }

                expect(() => {
                    DebugUtils.validateTransactionDraftProperty(key, DebugUtils.onyxDataToString(invalidValue));
                }).toThrow();
            });

            it('does not throw SyntaxError when valid', () => {
                expect(() => {
                    DebugUtils.validateTransactionDraftProperty(key, DebugUtils.onyxDataToString(MOCK_TRANSACTION[key]));
                }).not.toThrow();
            });
        });
    });

    describe('validateReportActionJSON', () => {
        it('does not throw SyntaxError when valid', () => {
            expect(() => {
                DebugUtils.validateReportActionJSON(MOCK_DRAFT_REPORT_ACTION);
            }).not.toThrow();
        });

        it('throws SyntaxError when property is not a valid number', () => {
            const reportAction = {
                ...MOCK_REPORT_ACTION,
                accountID: '2',
            };
            const draftReportAction = DebugUtils.onyxDataToString(reportAction);
            expect(() => {
                DebugUtils.validateReportActionJSON(draftReportAction);
            }).toThrow(
                new SyntaxError('debug.invalidProperty', {
                    cause: {
                        propertyName: 'accountID',
                        expectedType: 'number | undefined | ""',
                    },
                }),
            );
        });

        it('throws SyntaxError when property is not a valid date', () => {
            const reportAction = {
                ...MOCK_REPORT_ACTION,
                created: 2,
            };
            const draftReportAction = DebugUtils.onyxDataToString(reportAction);
            expect(() => {
                DebugUtils.validateReportActionJSON(draftReportAction);
            }).toThrow(
                new SyntaxError('debug.invalidProperty', {
                    cause: {
                        propertyName: 'created',
                        expectedType: CONST.DATE.FNS_DB_FORMAT_STRING,
                    },
                }),
            );
        });

        it('throws SyntaxError when property is not a valid boolean', () => {
            const reportAction = {
                ...MOCK_REPORT_ACTION,
                isLoading: 2,
            };
            const draftReportAction = DebugUtils.onyxDataToString(reportAction);
            expect(() => {
                DebugUtils.validateReportActionJSON(draftReportAction);
            }).toThrow(
                new SyntaxError('debug.invalidProperty', {
                    cause: {
                        propertyName: 'isLoading',
                        expectedType: 'true | false | undefined',
                    },
                }),
            );
        });

        it('throws SyntaxError naming the first required property when the JSON is null', () => {
            // Given JSON that is null, which used to fail with a TypeError when its properties were read
            // When it is validated
            // Then it is reported as missing the first required property, like any other value that is not an object
            expect(() => {
                DebugUtils.validateReportActionJSON('null');
            }).toThrow(new SyntaxError('debug.missingProperty', {cause: {propertyName: 'reportActionID'}}));
        });

        it('throws SyntaxError naming a required property that is empty', () => {
            // Given a report action whose required created date is empty, which used to fail with a TypeError because that error has no expected values
            const draftReportAction = DebugUtils.onyxDataToString({...MOCK_REPORT_ACTION, created: ''});

            // When it is validated
            // Then the empty required property is reported as missing
            expect(() => {
                DebugUtils.validateReportActionJSON(draftReportAction);
            }).toThrow(new SyntaxError('debug.missingProperty', {cause: {propertyName: 'created'}}));
        });

        it('throws SyntaxError expecting JSON when an object property is plain text', () => {
            // Given a report action whose receipt is text that is not JSON, which used to fail with a TypeError because JSON.parse gives no expected values
            const draftReportAction = DebugUtils.onyxDataToString({...MOCK_REPORT_ACTION, receipt: 'not json'});

            // When it is validated
            // Then the receipt is reported as an invalid property that expects JSON
            expect(() => {
                DebugUtils.validateReportActionJSON(draftReportAction);
            }).toThrow(new SyntaxError('debug.invalidProperty', {cause: {propertyName: 'receipt', expectedType: 'JSON'}}));
        });

        it('throws SyntaxError when property is missing', () => {
            const reportAction = {
                ...MOCK_REPORT_ACTION,
                actionName: undefined,
            };
            const draftReportAction = DebugUtils.onyxDataToString(reportAction);
            expect(() => {
                DebugUtils.validateReportActionJSON(draftReportAction);
            }).toThrow(
                new SyntaxError('debug.missingProperty', {
                    cause: {
                        propertyName: 'actionName',
                    },
                }),
            );
        });
    });
    describe('transaction violation validation', () => {
        const violation = {type: CONST.VIOLATION_TYPES.WARNING, name: CONST.VIOLATIONS.RTER};
        const comparison = {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: 'merchant', right: ['Cafe']};
        const filters = {operator: CONST.SEARCH.SYNTAX_OPERATORS.AND, left: comparison, right: {...comparison, left: 'amount', right: 10}};

        it('accepts server data in both debug editors', () => {
            // Given a violation with a nested rule and the optional fields that can come from the server
            const draft = {
                ...violation,
                showInReview: false,
                data: {
                    type: CONST.MODIFIED_AMOUNT_VIOLATION_DATA.CARD,
                    rterType: CONST.RTER_VIOLATION_TYPES.SEVEN_DAY_HOLD,
                    pendingPattern: true,
                    errorIndexes: [0],
                    duplicates: ['1'],
                    missingFields: ['amount'],
                    prohibitedExpenseRule: ['travel'],
                    filters,
                },
            } satisfies TransactionViolation;

            // When Create parses the draft and Details validates the data field
            const parsed = DebugUtils.validateTransactionViolationJSON(JSON.stringify(draft));
            DebugUtils.validateTransactionViolationDraftProperty('data', JSON.stringify(draft.data));

            // Then both editors can save the original values, including a single rule name or no extra data
            expect(parsed).toEqual(draft);
            expect(DebugUtils.isTransactionViolation(draft)).toBe(true);
            expect(DebugUtils.isTransactionViolation({...violation, data: {prohibitedExpenseRule: 'travel'}})).toBe(true);
            expect(DebugUtils.isTransactionViolation(violation)).toBe(true);
        });

        it.each([
            ['unknown type', {type: 'invalid'}],
            ['missing name', {name: undefined}],
            ['unknown name', {name: 'invalid'}],
            ['text instead of a boolean', {showInReview: 'true'}],
            ['null data', {data: null}],
            ['an array instead of data', {data: []}],
            ['encoded data instead of an object', {data: '{}'}],
        ])('rejects %s before saving a violation', (_, fields) => {
            // Given a draft that can look valid when converted to text
            const draft = {...violation, ...fields};

            // When the editors check the actual value they would write
            const canSave = DebugUtils.isTransactionViolation(draft);

            // Then Details cannot save it and Create reports a validation error
            expect(canSave).toBe(false);
            expect(() => DebugUtils.validateTransactionViolationJSON(JSON.stringify(draft))).toThrow(SyntaxError);
        });

        it.each([
            ['amount', '{"amount":1e400}'],
            ['error index', '{"errorIndexes":[1e400]}'],
            ['filter operand', `{"filters":{"operator":"${CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO}","left":"amount","right":1e400}}`],
        ])('rejects an overflowing %s before storage converts it to null', (_, data) => {
            // Given raw JSON so the number reaches the parser without being rounded or serialized first
            const json = `{"type":"${violation.type}","name":"${violation.name}","data":${data}}`;

            // When Details converts the draft before saving
            const parsed = DebugUtils.stringToOnyxData(json, 'object');

            // Then both editors reject the number instead of saving a null field
            expect(DebugUtils.isTransactionViolation(parsed)).toBe(false);
            expect(() => DebugUtils.validateTransactionViolationDraftProperty('data', data)).toThrow('debug.invalidValue');
            expect(() => DebugUtils.validateTransactionViolationJSON(json)).toThrow('debug.invalidProperty');
        });

        it.each([
            ['null property', {amount: null}],
            ['wrong scalar type', {amount: '10'}],
            ['unknown data type', {type: 'invalid'}],
            ['unknown RTER type', {rterType: 'invalid'}],
            ['string pendingPattern', {pendingPattern: 'true'}],
            ['non-array duplicates', {duplicates: '1'}],
            ['non-numeric error index', {errorIndexes: [0, '1']}],
            ['non-string duplicate', {duplicates: [1]}],
            ['non-string missing field', {missingFields: [false]}],
            ['non-string rule name', {prohibitedExpenseRule: ['travel', null]}],
            ['missing filter operands', {filters: {}}],
            ['invalid operator', {filters: {...comparison, operator: 'invalid'}}],
            ['logical operator with a field', {filters: {...comparison, operator: CONST.SEARCH.SYNTAX_OPERATORS.AND}}],
            ['logical operator with a literal', {filters: {...filters, operator: CONST.SEARCH.SYNTAX_OPERATORS.OR, right: 'Cafe'}}],
            ['comparison operator with child filters', {filters: {...filters, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO}}],
            ['empty comparison field', {filters: {...comparison, left: ''}}],
            ['invalid comparison value', {filters: {...comparison, right: [1]}}],
            ['invalid nested operand', {filters: {...filters, right: {...filters, left: null}}}],
        ])('reports a field error for %s', (_, data) => {
            // Given a malformed data field in an otherwise valid violation
            const draft = {...violation, data};

            // When the form checks the record after converting the fields
            const canSave = DebugUtils.isTransactionViolation(draft);

            // Then the record fails the guard and both editors report the invalid field
            expect(canSave).toBe(false);
            expect(() => DebugUtils.validateTransactionViolationDraftProperty('data', JSON.stringify(data))).toThrow('debug.invalidValue');
            expect(() => DebugUtils.validateTransactionViolationJSON(JSON.stringify(draft))).toThrow('debug.invalidProperty');
        });
    });
    describe('getValidationErrorMessage', () => {
        beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

        it.each([
            ['a missing required property', () => DebugUtils.validateTransactionViolationJSON('{}'), 'Missing type'],
            [
                'a property of the wrong kind',
                () => DebugUtils.validateReportActionJSON(DebugUtils.onyxDataToString({...MOCK_REPORT_ACTION, isLoading: 2})),
                'Invalid property: isLoading - Expected: true | false | undefined',
            ],
        ])('shows the translated text for %s in the JSON of a Create page', (_, validate, expectedMessage) => {
            // Given the error a Create page JSON validator throws, which names the property in its cause
            let error: unknown;
            try {
                validate();
            } catch (e) {
                error = e;
            }

            // When it is turned into the message shown under the JSON
            const message = DebugUtils.getValidationErrorMessage(error, translateLocal);

            // Then the property and the expected type are filled into the translated text, not shown as a translation key
            expect(message).toBe(expectedMessage);
        });
    });
    describe('getReasonForShowingRowInLHN', () => {
        const baseReport: Report = {
            reportID: '1',
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
            reportName: 'My first chat',
            lastMessageText: 'Hello World!',
        };
        beforeAll(() => {
            Onyx.init({
                keys: ONYXKEYS,
            });
        });
        beforeEach(() => {
            Onyx.clear();
        });
        it('returns null when report is not defined', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: undefined,
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBeNull();
        });
        it('returns correct reason when report has a valid draft comment', async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}1`, 'Hello world!');
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: baseReport,
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: 'Hello world!',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.hasDraftComment');
        });
        it('returns correct reason when report has GBR', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: {
                    ...baseReport,
                    lastMentionedTime: '2024-08-10 18:70:44.171',
                    lastReadTime: '2024-08-08 18:70:44.171',
                },
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.hasGBR');
        });
        it('returns correct reason when report is pinned', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: {
                    ...baseReport,
                    isPinned: true,
                },
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.pinnedByUser');
        });
        it('returns correct reason when report has add workspace room errors', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: {
                    ...baseReport,
                    errorFields: {
                        addWorkspaceRoom: {
                            error: 'Something happened',
                        },
                    },
                },
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.hasAddWorkspaceRoomErrors');
        });
        it('returns correct reason when report is unread', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {
                accountID: 1234,
            });
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: 1234,
                report: {
                    ...baseReport,
                    participants: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        1234: {
                            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                        },
                    },
                    lastVisibleActionCreated: '2024-08-10 18:70:44.171',
                    lastReadTime: '2024-08-08 18:70:44.171',
                    lastMessageText: 'Hello world!',
                },
                chatReport: chatReportR14932,
                isInFocusMode: true,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.isUnread');
        });
        it('returns correct reason when report is archived', async () => {
            const reportNameValuePairs = {
                private_isArchived: DateUtils.getDBTime(),
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${baseReport.reportID}`, reportNameValuePairs);
            const {result: isReportArchived} = renderHook(() => useReportIsArchived(baseReport?.reportID));
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: {
                    ...baseReport,
                },
                chatReport: chatReportR14932,
                hasRBR: false,
                isReportArchived: isReportArchived.current,
                doesReportHaveViolations: false,
                draftComment: '',
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.isArchived');
        });
        it('returns correct reason when report is self DM', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: {
                    ...baseReport,
                    chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                },
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.isSelfDM');
        });
        it('returns correct reason when report is temporarily focused', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: baseReport,
                chatReport: chatReportR14932,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.isFocused');
        });
        it('returns correct reason when report has one transaction thread with violations', async () => {
            const MOCK_TRANSACTION_REPORT: Report = {
                reportID: '1',
                ownerAccountID: 12345,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const MOCK_REPORTS: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: MOCK_TRANSACTION_REPORT,
                [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: {
                    reportID: '2',
                    type: CONST.REPORT.TYPE.CHAT,
                    parentReportID: '1',
                    parentReportActionID: '1',
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                },
            };
            const MOCK_REPORT_ACTIONS: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const]: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '1': {
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: 12345,
                        created: '2024-08-08 18:20:44.171',
                        childReportID: '2',
                        reportID: '1',
                        message: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            amount: 10,
                            currency: CONST.CURRENCY.USD,
                            text: 'Vacation expense',
                            IOUTransactionID: '1',
                        },
                    },
                },
            };
            await Onyx.multiSet({
                ...MOCK_REPORTS,
                ...MOCK_REPORT_ACTIONS,
                [ONYXKEYS.SESSION]: {
                    accountID: 12345,
                },
                [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                    transactionID: '1',
                    amount: 10,
                    modifiedAmount: 10,
                    reportID: '1',
                },
            });
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: 12345,
                report: MOCK_TRANSACTION_REPORT,
                chatReport: chatReportR14932,
                hasRBR: true,
                doesReportHaveViolations: true,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.hasRBR');
        });
        it('returns correct reason when report has violations', async () => {
            const MOCK_EXPENSE_REPORT: Report = {
                reportID: '1',
                chatReportID: '2',
                parentReportID: '2',
                parentReportActionID: '1',
                ownerAccountID: 12345,
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                type: CONST.REPORT.TYPE.EXPENSE,
            };
            const MOCK_REPORTS: ReportCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: MOCK_EXPENSE_REPORT,
                [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: {
                    reportID: '2',
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                },
            };
            const MOCK_REPORT_ACTIONS: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}2` as const]: {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '1': {
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: 12345,
                        created: '2024-08-08 18:20:44.171',
                        reportID: '1',
                        message: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            amount: 10,
                            currency: CONST.CURRENCY.USD,
                            text: 'Vacation expense',
                            IOUTransactionID: '1',
                        },
                    },
                },
            };
            await Onyx.multiSet({
                ...MOCK_REPORTS,
                ...MOCK_REPORT_ACTIONS,
                [ONYXKEYS.SESSION]: {
                    accountID: 12345,
                },
                [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                    transactionID: '1',
                    amount: 10,
                    modifiedAmount: 10,
                    reportID: '1',
                },
            });
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: 12345,
                report: MOCK_EXPENSE_REPORT,
                chatReport: chatReportR14932,
                hasRBR: true,
                doesReportHaveViolations: true,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.hasRBR');
        });
        it('returns correct reason when report has errors', () => {
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                currentUserAccountID: CONST.DEFAULT_NUMBER_ID,
                report: baseReport,
                chatReport: chatReportR14932,
                hasRBR: true,
                doesReportHaveViolations: false,
                draftComment: '',
                isReportArchived: undefined,
                hasGuidesEmails: false,
                conciergeReportID: undefined,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                isOffline: false,
            });
            expect(reason).toBe('debug.reasonVisibleInLHN.hasRBR');
        });
        it('does not return hasGBR when every expense of the open report was auto-rejected', async () => {
            // Given an open expense report owned by the current user whose only expense carries an auto-rejected violation
            const {chatReport, transactionViolations} = await setUpAutoRejectedOpenReport();

            // When the debug page asks why the chat is visible in the LHN, passing the violations like the LHN derived value does
            const reason = DebugUtils.getReasonForShowingRowInLHN({
                report: chatReport,
                chatReport: undefined,
                doesReportHaveViolations: false,
                isReportArchived: false,
                draftComment: undefined,
                currentUserLogin: RORY_EMAIL,
                currentUserAccountID: RORY_ACCOUNT_ID,
                conciergeReportID: undefined,
                hasGuidesEmails: false,
                derivedIsEmptyReport: undefined,
                pendingExpenseActionMetadata: undefined,
                transactionViolations,
                isOffline: false,
            });

            // Then the reason is not hasGBR, because the SUBMIT badge is suppressed when nothing is submittable, matching the LHN row
            expect(reason).not.toBe('debug.reasonVisibleInLHN.hasGBR');
        });
    });
    describe('getReasonAndReportActionForGBRInLHNRow', () => {
        beforeAll(() => {
            Onyx.init({
                keys: ONYXKEYS,
            });
        });
        beforeEach(() => {
            Onyx.clear();
        });
        it('returns undefined reason when report is not defined', () => {
            const {reason} = DebugUtils.getReasonAndReportActionForGBRInLHNRow(undefined, RORY_EMAIL, RORY_ACCOUNT_ID, undefined) ?? {};
            expect(reason).toBeUndefined();
        });
        it('returns correct reason when report has a join request', async () => {
            const MOCK_REPORT_ACTIONS = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '0': createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST>>({
                    reportActionID: '0',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST,
                    created: '2024-08-08 19:70:44.171',
                    message: {
                        choice: '',
                        policyID: '0',
                    },
                }),
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`, MOCK_REPORT_ACTIONS);
            const {reason} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reason).toBe('debug.reasonGBR.hasJoinRequest');
        });
        it('returns correct reason when report is unread with mention', () => {
            const {reason} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                        lastMentionedTime: '2024-08-10 18:70:44.171',
                        lastReadTime: '2024-08-08 18:70:44.171',
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reason).toBe('debug.reasonGBR.isUnreadWithMention');
        });
        it('returns correct reason when report has a task which is waiting for assignee to complete it', async () => {
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 12345});
            const {reason} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                        type: CONST.REPORT.TYPE.TASK,
                        hasParentAccess: false,
                        managerID: 12345,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reason).toBe('debug.reasonGBR.isWaitingForAssigneeToCompleteAction');
        });
        it('returns correct reason when report has a child report awaiting action from the user', () => {
            const {reason} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                        hasOutstandingChildRequest: true,
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reason).toBe('debug.reasonGBR.hasChildReportAwaitingAction');
        });
        it('returns undefined reason when report has no GBR', () => {
            const {reason} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reason).toBeUndefined();
        });
        it('returns undefined reportAction when report is not defined', () => {
            const {reportAction} = DebugUtils.getReasonAndReportActionForGBRInLHNRow(undefined, RORY_EMAIL, RORY_ACCOUNT_ID, undefined) ?? {};
            expect(reportAction).toBeUndefined();
        });
        it('returns the report action which is a join request', async () => {
            const MOCK_REPORT_ACTIONS = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '0': createMock<ReportAction<'CREATED'>>({
                    reportActionID: '0',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    created: '2024-08-08 18:70:44.171',
                }),
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '1': createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST>>({
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST,
                    created: '2024-08-08 19:70:44.171',
                    message: {
                        choice: '',
                        policyID: '0',
                    },
                }),
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`, MOCK_REPORT_ACTIONS);
            const {reportAction} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reportAction).toMatchObject(MOCK_REPORT_ACTIONS['1']);
        });
        it('returns the report action which is awaiting action', async () => {
            const MOCK_REPORTS: ReportCollectionDataSet = {
                // Chat report
                [`${ONYXKEYS.COLLECTION.REPORT}1`]: {
                    reportID: '1',
                    policyID: '1',
                    hasOutstandingChildRequest: true,
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                },
                // IOU report
                [`${ONYXKEYS.COLLECTION.REPORT}2`]: {
                    reportID: '2',
                    policyID: '1',
                    managerID: 12345,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                    statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                },
            };
            const MOCK_REPORT_ACTIONS: ReportActions = {
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '0': {
                    reportActionID: '0',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    created: '2024-08-08 18:70:44.171',
                    message: [
                        {
                            type: 'TEXT',
                            text: 'Hello world!',
                        },
                    ],
                },
                // eslint-disable-next-line @typescript-eslint/naming-convention
                '1': {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    created: '2024-08-08 19:70:44.171',
                    childReportID: '2',
                    message: [
                        {
                            type: 'TEXT',
                            text: 'Hello world!',
                        },
                    ],
                },
            };
            await Onyx.multiSet({
                ...MOCK_REPORTS,
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const]: MOCK_REPORT_ACTIONS,
                [`${ONYXKEYS.COLLECTION.POLICY}1` as const]: {
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    type: CONST.POLICY.TYPE.CORPORATE,
                },
                [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                    amount: -100,
                    currency: CONST.CURRENCY.USD,
                    reportID: '2',
                    merchant: 'test merchant',
                },
                [ONYXKEYS.SESSION]: {
                    accountID: 12345,
                    email: RORY_EMAIL,
                },
            });
            const report = MOCK_REPORTS[`${ONYXKEYS.COLLECTION.REPORT}1`];
            if (!report) {
                throw new Error('Expected the report fixture to be present');
            }
            const {reportAction} = DebugUtils.getReasonAndReportActionForGBRInLHNRow(report, RORY_EMAIL, 12345, undefined) ?? {};
            expect(reportAction).toMatchObject(MOCK_REPORT_ACTIONS['1']);
        });
        it('returns undefined report action when report has no GBR', () => {
            const {reportAction} =
                DebugUtils.getReasonAndReportActionForGBRInLHNRow(
                    {
                        reportID: '1',
                    },
                    RORY_EMAIL,
                    RORY_ACCOUNT_ID,
                    undefined,
                ) ?? {};
            expect(reportAction).toBeUndefined();
        });
        it('returns undefined reason when every expense of the open report was auto-rejected', async () => {
            // Given an open expense report owned by the current user whose only expense carries an auto-rejected violation
            const {chatReport, transactionViolations} = await setUpAutoRejectedOpenReport();

            // When the debug page asks why the chat shows a GBR, passing the violations like the LHN derived value does
            const {reason} = DebugUtils.getReasonAndReportActionForGBRInLHNRow(chatReport, RORY_EMAIL, RORY_ACCOUNT_ID, undefined, false, transactionViolations) ?? {};

            // Then no GBR reason is reported, because the SUBMIT badge is suppressed when nothing is submittable, matching the LHN row
            expect(reason).toBeUndefined();
        });
    });
    describe('getReasonAndReportActionForRBRInLHNRow', () => {
        const sharedTransaction = createRandomTransaction(77777);
        const sharedAllTransactions: OnyxCollection<Transaction> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}${sharedTransaction.transactionID}`]: sharedTransaction,
        };
        beforeAll(() => {
            Onyx.init({
                keys: ONYXKEYS,
            });
        });
        describe('reportAction', () => {
            beforeEach(() => {
                Onyx.clear();
            });
            it('returns undefined when report has no RBR', () => {
                const {reportAction} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report: {
                            reportID: '1',
                        },
                        chatReport: chatReportR14932,
                        reportActions: undefined,
                        transactions: sharedAllTransactions,
                        transactionViolations: undefined,
                        hasViolations: false,
                        reportErrors: {},
                        isOffline: false,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        policy: undefined,
                    }) ?? {};
                expect(reportAction).toBeUndefined();
            });
            it('returns undefined if it is a transaction thread, the transaction is missing smart scan fields and the report is not settled', async () => {
                const MOCK_REPORTS: ReportCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: {
                        reportID: '1',
                        parentReportID: '2',
                        parentReportActionID: '1',
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: {
                        reportID: '2',
                    },
                };
                const MOCK_REPORT_ACTIONS: ReportActionsCollectionDataSet = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}2` as const]: {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '1': {
                            reportActionID: '1',
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            actorAccountID: 12345,
                            created: '2024-08-08 18:20:44.171',
                            message: {
                                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                                amount: 10,
                                currency: CONST.CURRENCY.USD,
                                expenseReportID: '1',
                                text: 'Vacation expense',
                                IOUTransactionID: '1',
                            },
                        },
                    },
                };
                await Onyx.multiSet({
                    ...MOCK_REPORTS,
                    ...MOCK_REPORT_ACTIONS,
                    [ONYXKEYS.SESSION]: {
                        accountID: 12345,
                    },
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                        amount: 100,
                        created: '',
                        modifiedCreated: '',
                    },
                });
                const transactionForTest: OnyxCollection<Transaction> = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: createMock<Transaction>({
                        amount: 100,
                        created: '',
                        modifiedCreated: '',
                    }),
                };
                const report = MOCK_REPORTS[`${ONYXKEYS.COLLECTION.REPORT}1`];
                if (!report) {
                    throw new Error('Expected the report fixture to be present');
                }
                const {reportAction} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report,
                        chatReport: chatReportR14932,
                        reportActions: undefined,
                        transactions: transactionForTest,
                        transactionViolations: undefined,
                        hasViolations: false,
                        reportErrors: {},
                        isOffline: false,
                        currentUserAccountID: 12345,
                        policy: undefined,
                    }) ?? {};
                expect(reportAction).toBe(undefined);
            });
            describe('There is a report action with smart scan errors', () => {
                it('returns correct report action which is a report preview and has an error', async () => {
                    const MOCK_CHAT_REPORT: Report = {
                        reportID: '1',
                        type: CONST.REPORT.TYPE.CHAT,
                        ownerAccountID: RORY_ACCOUNT_ID,
                    };
                    const MOCK_IOU_REPORT: Report = {
                        reportID: '2',
                        type: CONST.REPORT.TYPE.IOU,
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                        ownerAccountID: RORY_ACCOUNT_ID,
                    };
                    const MOCK_CHAT_REPORT_ACTIONS: ReportActions = {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '0': createMock<ReportAction<'CREATED'>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                            reportActionID: '0',
                            created: '2024-08-08 18:20:44.171',
                        }),
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '1': createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                            reportActionID: '3',
                            message: {
                                linkedReportID: '2',
                            },
                            actorAccountID: 1,
                        }),
                    };
                    const MOCK_IOU_REPORT_ACTIONS = {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '1': createMock<ReportAction<'IOU'>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            reportActionID: '1',
                            message: {
                                IOUTransactionID: '1',
                            },
                            actorAccountID: RORY_ACCOUNT_ID,
                        }),
                    };
                    await Onyx.multiSet({
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                            amount: 100,
                            created: '',
                            modifiedCreated: '',
                        },
                        [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: MOCK_CHAT_REPORT,
                        [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: MOCK_IOU_REPORT,
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const]: MOCK_CHAT_REPORT_ACTIONS,
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}2` as const]: MOCK_IOU_REPORT_ACTIONS,
                        [ONYXKEYS.SESSION]: {
                            accountID: RORY_ACCOUNT_ID,
                        },
                    });
                    const mockTransactions: OnyxCollection<Transaction> = {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: createMock<Transaction>({
                            amount: 100,
                            created: '',
                            modifiedCreated: '',
                        }),
                    };
                    const reportErrors = getAllReportErrors(MOCK_CHAT_REPORT, MOCK_CHAT_REPORT_ACTIONS, mockTransactions, RORY_ACCOUNT_ID, undefined);
                    const {reportAction} =
                        DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                            report: MOCK_CHAT_REPORT,
                            chatReport: chatReportR14932,
                            reportActions: MOCK_CHAT_REPORT_ACTIONS,
                            transactions: mockTransactions,
                            transactionViolations: undefined,
                            hasViolations: false,
                            reportErrors,
                            isOffline: false,
                            currentUserAccountID: RORY_ACCOUNT_ID,
                            policy: undefined,
                        }) ?? {};
                    expect(reportAction).toMatchObject(MOCK_CHAT_REPORT_ACTIONS['1']);
                });
                it('returns correct report action which is a split bill and has an error', async () => {
                    const MOCK_CHAT_REPORT: Report = {
                        reportID: '1',
                        type: CONST.REPORT.TYPE.CHAT,
                        ownerAccountID: 1,
                    };
                    const MOCK_IOU_REPORT: Report = {
                        reportID: '2',
                        type: CONST.REPORT.TYPE.IOU,
                        ownerAccountID: 1,
                    };
                    const MOCK_REPORT_ACTIONS: ReportActions = {
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '0': createMock<ReportAction<'CREATED'>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                            reportActionID: '0',
                            created: '2024-08-08 18:20:44.171',
                        }),
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '1': createMock<ReportAction<'IOU'>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            reportActionID: '1',
                            message: {
                                IOUTransactionID: '2',
                            },
                            actorAccountID: 1,
                        }),
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '2': createMock<ReportAction<'IOU'>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            reportActionID: '2',
                            message: {
                                IOUTransactionID: '1',
                            },
                            actorAccountID: 1,
                        }),
                        // eslint-disable-next-line @typescript-eslint/naming-convention
                        '3': createMock<ReportAction<'IOU'>>({
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            reportActionID: '3',
                            message: {
                                IOUTransactionID: '1',
                                type: CONST.IOU.REPORT_ACTION_TYPE.SPLIT,
                            },
                            actorAccountID: 1,
                        }),
                    };
                    await Onyx.multiSet({
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                            amount: 100,
                            created: '',
                            modifiedCreated: '',
                        },
                        [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: MOCK_CHAT_REPORT,
                        [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: MOCK_IOU_REPORT,
                        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1` as const]: MOCK_REPORT_ACTIONS,
                        [ONYXKEYS.SESSION]: {
                            accountID: 12345,
                        },
                    });
                    const mockTransactions: OnyxCollection<Transaction> = {
                        [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: createMock<Transaction>({
                            amount: 100,
                            created: '',
                            modifiedCreated: '',
                        }),
                    };
                    const reportErrors = getAllReportErrors(MOCK_CHAT_REPORT, MOCK_REPORT_ACTIONS, mockTransactions, RORY_ACCOUNT_ID, undefined);
                    const {reportAction} =
                        DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                            report: MOCK_CHAT_REPORT,
                            chatReport: chatReportR14932,
                            reportActions: MOCK_REPORT_ACTIONS,
                            transactions: mockTransactions,
                            transactionViolations: undefined,
                            hasViolations: false,
                            reportErrors,
                            isOffline: false,
                            currentUserAccountID: 12345,
                            policy: undefined,
                        }) ?? {};
                    expect(reportAction).toMatchObject(MOCK_REPORT_ACTIONS['3']);
                });
            });
            it('returns report action that contains errors', () => {
                const MOCK_REPORT_ACTIONS: ReportActions = {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '0': {
                        reportActionID: '0',
                        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                        created: '2024-08-08 18:40:44.171',
                        message: [
                            {
                                type: 'TEXT',
                                text: 'Hello world!',
                            },
                        ],
                    },
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '1': {
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        created: '2024-08-08 18:42:44.171',
                        message: [
                            {
                                type: 'TEXT',
                                text: 'Hello world!',
                            },
                        ],
                        errors: {
                            randomError: 'Random error',
                        },
                    },
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '2': {
                        reportActionID: '2',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        created: '2024-08-08 18:44:44.171',
                        message: [
                            {
                                type: 'TEXT',
                                text: 'Hello world!',
                            },
                        ],
                    },
                };
                const reportErrors = getAllReportErrors(MOCK_REPORT, MOCK_REPORT_ACTIONS, sharedAllTransactions, RORY_ACCOUNT_ID, undefined);
                const {reportAction} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report: {
                            reportID: '1',
                        },
                        chatReport: chatReportR14932,
                        reportActions: MOCK_REPORT_ACTIONS,
                        transactions: sharedAllTransactions,
                        transactionViolations: undefined,
                        hasViolations: false,
                        reportErrors,
                        isOffline: false,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        policy: undefined,
                    }) ?? {};
                expect(reportAction).toMatchObject(MOCK_REPORT_ACTIONS['1']);
            });
        });
        describe('reason', () => {
            it('returns correct reason when there are errors', () => {
                const mockedReport = {
                    reportID: '1',
                };
                const mockedReportActions = {
                    [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`]: {
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                        created: '2024-09-20 13:11:11.122',
                        message: [
                            {
                                type: 'TEXT',
                                text: 'Hello world!',
                            },
                        ],
                        errors: {
                            randomError: 'Something went wrong',
                        },
                    },
                };

                const reportErrors = getAllReportErrors(mockedReport, mockedReportActions, sharedAllTransactions, RORY_ACCOUNT_ID, undefined);
                const {reason} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report: mockedReport,
                        chatReport: chatReportR14932,
                        reportActions: mockedReportActions,
                        transactions: sharedAllTransactions,
                        transactionViolations: undefined,
                        hasViolations: false,
                        reportErrors,
                        isOffline: false,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        policy: undefined,
                    }) ?? {};
                expect(reason).toBe('debug.reasonRBR.hasErrors');
            });
            it('returns correct reason when there are violations', () => {
                const {reason} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report: {
                            reportID: '1',
                        },
                        chatReport: chatReportR14932,
                        reportActions: undefined,
                        transactions: sharedAllTransactions,
                        transactionViolations: undefined,
                        hasViolations: true,
                        reportErrors: {},
                        isOffline: false,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        policy: undefined,
                    }) ?? {};
                expect(reason).toBe('debug.reasonRBR.hasViolations');
            });
            it('returns an undefined reason when the report is archived', () => {
                const {reason} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report: {
                            reportID: '1',
                        },
                        chatReport: chatReportR14932,
                        reportActions: undefined,
                        transactions: sharedAllTransactions,
                        transactionViolations: undefined,
                        hasViolations: true,
                        reportErrors: {},
                        isOffline: false,
                        currentUserAccountID: RORY_ACCOUNT_ID,
                        policy: undefined,
                        isArchivedReport: true,
                    }) ?? {};
                expect(reason).toBe(undefined);
            });
            it('returns correct reason when there are reports on the expense chat with violations', async () => {
                const report: Report = {
                    reportID: '0',
                    type: CONST.REPORT.TYPE.CHAT,
                    ownerAccountID: 1234,
                    policyID: '1',
                    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                };
                const transactionViolations = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1` as const]: [
                        {
                            type: CONST.VIOLATION_TYPES.VIOLATION,
                            name: CONST.VIOLATIONS.MISSING_CATEGORY,
                            showInReview: true,
                        },
                    ],
                };
                await Onyx.multiSet({
                    [ONYXKEYS.SESSION]: {
                        accountID: 1234,
                    },
                    [`${ONYXKEYS.COLLECTION.REPORT}0` as const]: report,
                    [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: {
                        reportID: '1',
                        parentReportActionID: '0',
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        ownerAccountID: 1234,
                        policyID: '1',
                    },
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1` as const]: {
                        transactionID: '1',
                        amount: 10,
                        modifiedAmount: 10,
                        reportID: '1',
                    },
                    [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}1` as const]: [
                        {
                            type: CONST.VIOLATION_TYPES.VIOLATION,
                            name: CONST.VIOLATIONS.MISSING_CATEGORY,
                            showInReview: true,
                        },
                    ],
                });
                const violationTransactions: OnyxCollection<Transaction> = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: createMock<Transaction>({
                        transactionID: '1',
                        amount: 10,
                        modifiedAmount: 10,
                        reportID: '1',
                    }),
                };
                const {reason} =
                    DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                        report,
                        chatReport: chatReportR14932,
                        reportActions: {},
                        transactions: violationTransactions,
                        transactionViolations,
                        hasViolations: false,
                        reportErrors: {},
                        isOffline: false,
                        currentUserAccountID: 1234,
                        policy: undefined,
                    }) ?? {};
                expect(reason).toBe('debug.reasonRBR.hasTransactionThreadViolations');
            });
            it('forwards isOffline through to SidebarUtils so the live IOU transaction-thread receipt error surfaces only when isOffline=false excludes the deleted pending-delete action', () => {
                // Given: an expense report with two IOU actions — one live (with a receipt-errored transaction) and one deleted-with-pending-delete.
                const OFFLINE_EXPENSE_REPORT: Report = {
                    reportID: '1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    chatReportID: '2',
                };
                const OFFLINE_CHAT_REPORT: Report = {
                    reportID: '2',
                };
                const liveTransactionID = 'tx-debug-live';
                const deletedTransactionID = 'tx-debug-deleted';
                const OFFLINE_REPORT_ACTIONS: OnyxEntry<ReportActions> = {
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '1': createMock<ReportAction>({
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: 12345,
                        created: '2024-08-08 18:20:44.171',
                        message: [{type: 'TEXT', text: 'live'}],
                        originalMessage: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: liveTransactionID,
                            amount: 10,
                            currency: CONST.CURRENCY.USD,
                        },
                    }),
                    // eslint-disable-next-line @typescript-eslint/naming-convention
                    '2': createMock<ReportAction>({
                        reportActionID: '2',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        actorAccountID: 12345,
                        created: '2024-08-08 18:25:44.171',
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                        message: [{type: 'TEXT', text: '', html: ''}],
                        originalMessage: {
                            type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                            IOUTransactionID: deletedTransactionID,
                            amount: 20,
                            currency: CONST.CURRENCY.USD,
                        },
                    }),
                };
                const OFFLINE_TRANSACTIONS: OnyxCollection<Transaction> = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${liveTransactionID}`]: createMock<Transaction>({
                        transactionID: liveTransactionID,
                        amount: 10,
                        errors: {
                            someErrorKey: {error: CONST.IOU.RECEIPT_ERROR},
                        },
                    }),
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${deletedTransactionID}`]: createMock<Transaction>({
                        transactionID: deletedTransactionID,
                        amount: 20,
                    }),
                };

                const offline = DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                    report: OFFLINE_EXPENSE_REPORT,
                    chatReport: OFFLINE_CHAT_REPORT,
                    reportActions: OFFLINE_REPORT_ACTIONS,
                    transactions: OFFLINE_TRANSACTIONS,
                    transactionViolations: {},
                    hasViolations: false,
                    reportErrors: {},
                    isOffline: true,
                    currentUserAccountID: 12345,
                    policy: undefined,
                });
                const online = DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                    report: OFFLINE_EXPENSE_REPORT,
                    chatReport: OFFLINE_CHAT_REPORT,
                    reportActions: OFFLINE_REPORT_ACTIONS,
                    transactions: OFFLINE_TRANSACTIONS,
                    transactionViolations: {},
                    hasViolations: false,
                    reportErrors: {},
                    isOffline: false,
                    currentUserAccountID: 12345,
                    policy: undefined,
                });

                // Online: deleted pending-delete is skipped → 1 IOU thread → receipt error surfaces.
                expect(online?.reason).toBe('debug.reasonRBR.hasErrors');
                // Offline: deleted pending-delete is counted → 2 IOU actions → no single thread → no receipt error via that path.
                expect(offline).toBeNull();
            });
        });
    });
});
