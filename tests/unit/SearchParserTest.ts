import {isRecord} from '@libs/ObjectUtils';
import {parse} from '@libs/SearchParser/searchParser';

import CONST from '@src/CONST';

import parserCommonTests from '../utils/fixtures/searchParsersCommonQueries';

const tests = [
    {
        query: parserCommonTests.simple,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: null,
        },
    },
    {
        query: parserCommonTests.userFriendlyNames,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {
                            operator: 'eq',
                            left: 'taxRate',
                            right: 'rate1',
                        },
                        right: {
                            operator: 'eq',
                            left: 'expenseType',
                            right: 'card',
                        },
                    },
                    right: {
                        operator: 'eq',
                        left: 'cardID',
                        right: 'Big Bank',
                    },
                },
                right: {
                    operator: 'eq',
                    left: 'reportID',
                    right: '1234',
                },
            },
        },
    },
    {
        query: parserCommonTests.oldNames,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {
                            operator: 'eq',
                            left: 'taxRate',
                            right: 'rate1',
                        },
                        right: {
                            operator: 'eq',
                            left: 'expenseType',
                            right: 'card',
                        },
                    },
                    right: {
                        operator: 'eq',
                        left: 'cardID',
                        right: 'Big Bank',
                    },
                },
                right: {
                    operator: 'eq',
                    left: 'reportID',
                    right: '1234',
                },
            },
        },
    },
    {
        // cspell:disable-next-line
        query: 'type:expense reportid:1234',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {operator: 'eq', left: 'reportID', right: '1234'},
        },
    },
    {
        query: parserCommonTests.complex,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {
                            operator: 'and',
                            left: {
                                operator: 'gt',
                                left: 'amount',
                                right: '200',
                            },
                            right: {
                                operator: 'eq',
                                left: 'expenseType',
                                right: ['cash', 'card'],
                            },
                        },
                        right: {
                            operator: 'eq',
                            left: 'description',
                            right: 'Las Vegas party',
                        },
                    },
                    right: {
                        operator: 'eq',
                        left: 'date',
                        right: '2024-06-01',
                    },
                },
                right: {
                    operator: 'eq',
                    left: 'category',
                    right: ['travel', 'hotel', 'meal & entertainment'],
                },
            },
        },
    },
    {
        query: parserCommonTests.quotesIOS,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'category',
                right: 'a b',
            },
        },
    },
    {
        query: ',',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: [','],
            },
        },
    },
    {
        query: 'currency:,',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['currency:,'],
            },
        },
    },
    {
        query: 'tag:,,travel,',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'tag',
                right: 'travel',
            },
        },
    },
    {
        query: 'category:',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['category:'],
            },
        },
    },
    {
        query: 'in:123333 currency:USD merchant:marriott',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'eq',
                        left: 'in',
                        right: '123333',
                    },
                    right: {
                        operator: 'eq',
                        left: 'currency',
                        right: 'USD',
                    },
                },
                right: {
                    operator: 'contains',
                    left: 'merchant',
                    right: 'marriott',
                },
            },
        },
    },
    {
        query: 'date>2024-01-01 date<2024-06-01 merchant:"McDonald\'s"',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'gt',
                        left: 'date',
                        right: '2024-01-01',
                    },
                    right: {
                        operator: 'lt',
                        left: 'date',
                        right: '2024-06-01',
                    },
                },
                right: {
                    operator: 'contains',
                    left: 'merchant',
                    right: "McDonald's",
                },
            },
        },
    },
    {
        query: 'from:usera@user.com to:userb@user.com date>2024-01-01',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'eq',
                        left: 'from',
                        right: 'usera@user.com',
                    },
                    right: {
                        operator: 'eq',
                        left: 'to',
                        right: 'userb@user.com',
                    },
                },
                right: {
                    operator: 'gt',
                    left: 'date',
                    right: '2024-01-01',
                },
            },
        },
    },
    {
        query: 'amount>100 amount<200 from:usera@user.com tax-rate:1234 card:1234 report-id:12345 tag:ecx date>2023-01-01',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {
                            operator: 'and',
                            left: {
                                operator: 'and',
                                left: {
                                    operator: 'and',
                                    left: {
                                        operator: 'and',
                                        left: {
                                            operator: 'gt',
                                            left: 'amount',
                                            right: '100',
                                        },
                                        right: {
                                            operator: 'lt',
                                            left: 'amount',
                                            right: '200',
                                        },
                                    },
                                    right: {
                                        operator: 'eq',
                                        left: 'from',
                                        right: 'usera@user.com',
                                    },
                                },
                                right: {
                                    operator: 'eq',
                                    left: 'taxRate',
                                    right: '1234',
                                },
                            },
                            right: {
                                operator: 'eq',
                                left: 'cardID',
                                right: '1234',
                            },
                        },
                        right: {
                            operator: 'eq',
                            left: 'reportID',
                            right: '12345',
                        },
                    },
                    right: {
                        operator: 'eq',
                        left: 'tag',
                        right: 'ecx',
                    },
                },
                right: {
                    operator: 'gt',
                    left: 'date',
                    right: '2023-01-01',
                },
            },
        },
    },
    {
        query: 'amount>200 las vegas',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'gt',
                    left: 'amount',
                    right: '200',
                },
                right: {
                    operator: 'eq',
                    left: 'keyword',
                    right: ['las', 'vegas'],
                },
            },
        },
    },
    {
        query: 'status:all',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'status',
                right: 'all',
            },
        },
    },
    {
        query: '-status:all',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                right: 'all',
            },
        },
    },
    {
        query: 'status:drafts,outstanding',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                right: ['drafts', 'outstanding'],
            },
        },
    },
    {
        query: '-status:drafts,outstanding',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS,
                right: ['drafts', 'outstanding'],
            },
        },
    },
    {
        query: 'policyID:123',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                right: '123',
            },
        },
    },
    {
        query: '-policyID:123',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                right: '123',
            },
        },
    },
    {
        query: 'policyID:123,456',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                right: ['123', '456'],
            },
        },
    },
    {
        query: '-policyID:123,456',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                right: ['123', '456'],
            },
        },
    },
    {
        // The "workspace" keyword is an alias that resolves to the policyID filter key
        query: 'workspace:123',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                right: '123',
            },
        },
    },
    {
        query: '-workspace:123',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                right: '123',
            },
        },
    },
    {
        query: 'amount>200 las vegas category:"Hotel : Marriott"',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'gt',
                        left: 'amount',
                        right: '200',
                    },
                    right: {
                        operator: 'eq',
                        left: 'category',
                        right: 'Hotel : Marriott',
                    },
                },
                right: {
                    operator: 'eq',
                    left: 'keyword',
                    right: ['las', 'vegas'],
                },
            },
        },
    },
    {
        query: 'amount>200 las vegas category:"Hotel : Marriott" date:2024-01-01,2024-02-01 merchant:"Expensify, Inc." tag:hotel,travel,"meals & entertainment"',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'and',
                        left: {
                            operator: 'and',
                            left: {
                                operator: 'and',
                                left: {
                                    operator: 'gt',
                                    left: 'amount',
                                    right: '200',
                                },
                                right: {
                                    operator: 'eq',
                                    left: 'category',
                                    right: 'Hotel : Marriott',
                                },
                            },
                            right: {
                                operator: 'eq',
                                left: 'date',
                                right: ['2024-01-01', '2024-02-01'],
                            },
                        },
                        right: {
                            operator: 'contains',
                            left: 'merchant',
                            right: 'Expensify, Inc.',
                        },
                    },
                    right: {
                        operator: 'eq',
                        left: 'tag',
                        right: ['hotel', 'travel', 'meals & entertainment'],
                    },
                },
                right: {
                    operator: 'eq',
                    left: 'keyword',
                    right: ['las', 'vegas'],
                },
            },
        },
    },
    {
        query: 'type:expense withdrawal-type:expensify-card',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE,
                right: CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD,
            },
        },
    },
    {
        query: 'type:expense withdrawal-id:1234567890',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_ID,
                right: '1234567890',
            },
        },
    },
    {
        query: 'type:expense transaction-id:4611686018427387905',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_ID,
                right: '4611686018427387905',
            },
        },
    },
    {
        query: 'type:expense withdrawal-status:pending',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
                right: CONST.SEARCH.SETTLEMENT_STATUS.PENDING,
            },
        },
    },
    {
        query: 'type:expense withdrawal-status:pending,cleared,failed',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
                right: [CONST.SEARCH.SETTLEMENT_STATUS.PENDING, CONST.SEARCH.SETTLEMENT_STATUS.CLEARED, CONST.SEARCH.SETTLEMENT_STATUS.FAILED],
            },
        },
    },
    {
        query: 'type:expense -withdrawal-status:failed',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS,
                right: CONST.SEARCH.SETTLEMENT_STATUS.FAILED,
            },
        },
    },
    {
        query: 'type:expense-report paid-status:markedAsPaid',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS,
                right: CONST.SEARCH.PAID_STATUS.MARKED_AS_PAID,
            },
        },
    },
    {
        query: 'type:expense-report paid-status:markedAsPaid,withdrawing,confirmed',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS,
                right: [CONST.SEARCH.PAID_STATUS.MARKED_AS_PAID, CONST.SEARCH.PAID_STATUS.WITHDRAWING, CONST.SEARCH.PAID_STATUS.CONFIRMED],
            },
        },
    },
    {
        query: 'type:expense-report approval-change:add,reassign',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE,
                right: [CONST.SEARCH.APPROVAL_CHANGE.ADD, CONST.SEARCH.APPROVAL_CHANGE.REASSIGN],
            },
        },
    },
    {
        query: 'type:expense-report approvalChange:none',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE,
                right: CONST.SEARCH.APPROVAL_CHANGE.NONE,
            },
        },
    },
    {
        query: 'type:expense-report ApprovalChange:none',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE,
                right: CONST.SEARCH.APPROVAL_CHANGE.NONE,
            },
        },
    },
    {
        query: 'type:expense-report approval-type:self,automatic',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE,
                right: [CONST.SEARCH.APPROVAL_TYPE.SELF, CONST.SEARCH.APPROVAL_TYPE.AUTOMATIC],
            },
        },
    },
    {
        query: 'type:expense-report approvalType:none',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE,
                right: CONST.SEARCH.APPROVAL_TYPE.NONE,
            },
        },
    },
    {
        query: 'type:expense-report ApprovalType:none',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE,
                right: CONST.SEARCH.APPROVAL_TYPE.NONE,
            },
        },
    },
    {
        query: 'type:expense withdrawn:last-month',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWN,
                right: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            },
        },
    },
    {
        query: 'type:expense anyApproval:last-month',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                right: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            },
        },
    },
    {
        query: 'type:expense any-approval:last-month',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                right: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            },
        },
    },
    {
        query: 'type:expense any-approval:never',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                right: CONST.SEARCH.DATE_PRESETS.NEVER,
            },
        },
    },
    {
        query: 'type:expense anyApproval>2026-04-01',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                right: '2026-04-01',
            },
        },
    },
    {
        query: 'type:expense anyApproval<2026-04-30',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                right: '2026-04-30',
            },
        },
    },
    {
        query: 'type:expense anyApproval>=2026-04-01 anyApproval<=2026-04-30',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                    right: '2026-04-01',
                },
                right: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.LOWER_THAN_OR_EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                    right: '2026-04-30',
                },
            },
        },
    },
    {
        query: 'type:expense -anyApproval:last-month',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.ANY_APPROVAL,
                right: CONST.SEARCH.DATE_PRESETS.LAST_MONTH,
            },
        },
    },
    {
        query: 'type:expense-report export-failed>=2026-11-08',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
                right: '2026-11-08',
            },
        },
    },
    {
        query: 'type:expense-report -exportFailed:never',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
                right: CONST.SEARCH.DATE_PRESETS.NEVER,
            },
        },
    },
    {
        query: 'type:expense-report policyID:ABC123 export-failed>=2026-11-08',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID,
                    right: 'ABC123',
                },
                right: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.GREATER_THAN_OR_EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORT_FAILED,
                    right: '2026-11-08',
                },
            },
        },
    },
    {
        query: 'type:expense group-by:from',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.FROM,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:card',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.CARD,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:withdrawal-id',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:category',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:tag',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.TAG,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:merchant',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.MERCHANT,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:day',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.DAY,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:month',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.MONTH,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:week',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.WEEK,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:year',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.YEAR,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:quarter',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.QUARTER,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:approver',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.APPROVER,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:approver columns:group-approver,group-expenses,group-total',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.APPROVER,
            columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_APPROVER, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL],
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:violation',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.VIOLATION,
            filters: null,
        },
    },
    {
        query: 'type:expense group-by:violation columns:group-violation,group-expenses,group-total',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.VIOLATION,
            columns: [CONST.SEARCH.TABLE_COLUMNS.GROUP_VIOLATION, CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES, CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL],
            filters: null,
        },
    },
    {
        query: 'type:expense has:approved-violation approver:22982540',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.AND,
                left: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
                    right: CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION,
                },
                right: {
                    operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                    left: CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER,
                    right: '22982540',
                },
            },
        },
    },
    {
        query: 'type:chat is:read',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
                right: CONST.SEARCH.IS_VALUES.READ,
            },
        },
    },
    {
        query: 'type:chat is:unread',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
                right: CONST.SEARCH.IS_VALUES.UNREAD,
            },
        },
    },
    {
        query: 'type:chat is:pinned',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
                right: CONST.SEARCH.IS_VALUES.PINNED,
            },
        },
    },
    {
        query: 'type:chat is:pinned,read,unread',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
                right: [CONST.SEARCH.IS_VALUES.PINNED, CONST.SEARCH.IS_VALUES.READ, CONST.SEARCH.IS_VALUES.UNREAD],
            },
        },
    },
    {
        query: 'type:chat has:attachment',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
                right: CONST.SEARCH.HAS_VALUES.ATTACHMENT,
            },
        },
    },
    {
        query: 'type:chat has:link',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
                right: CONST.SEARCH.HAS_VALUES.LINK,
            },
        },
    },
    {
        query: 'type:chat has:link,attachment',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
                right: [CONST.SEARCH.HAS_VALUES.LINK, CONST.SEARCH.HAS_VALUES.ATTACHMENT],
            },
        },
    },
    {
        query: 'type:expense has:approved-violation',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
                right: CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION,
            },
        },
    },
    {
        query: 'type:expense -has:approved-violation',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS,
                right: CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION,
            },
        },
    },
    {
        query: 'type:chat is:READ',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
                right: 'READ', // Case is preserved as-is
            },
        },
    },
    {
        query: 'type:chat is:PINNED',
        expected: {
            type: CONST.SEARCH.DATA_TYPES.CHAT,
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.IS,
                right: 'PINNED', // Case is preserved as-is
            },
        },
    },
    {
        query: 'bankAccount:42',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
                right: '42',
            },
        },
    },
    {
        query: 'bankAccount:42,99',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE,
            sortOrder: CONST.SEARCH.SORT_ORDER.DESC,
            view: 'table',
            filters: {
                operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO,
                left: CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT,
                right: ['42', '99'],
            },
        },
    },
];

/*
 * Test keywords with special characters and wrapped in quotes
 */

const keywordTests = [
    {
        query: '-merchant*:Uber',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['-merchant*:Uber'],
            },
        },
    },
    {
        // The "contains" operator is only supported for the merchant field
        query: 'category*:travel',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['category*:travel'],
            },
        },
    },
    {
        // The "contains" operator is not supported for default keys
        query: 'type*:expense',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['type*:expense'],
            },
        },
    },
    {
        query: '" " "  "', // Multiple whitespaces wrapped in quotes
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: [' ', '  '],
            },
        },
    },
    {
        query: '"https://expensify.com" "https://new.expensify.com"',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['https://expensify.com', 'https://new.expensify.com'],
            },
        },
    },
    {
        query: '""https://expensify.com"" to ""https://new.expensify.com""', // Nested quotes with a colon
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['"https://expensify.com"', 'to', '"https://new.expensify.com"'],
            },
        },
    },
    {
        query: '"""https://expensify.com" to "https://new.expensify.com"""', // Mismatched quotes
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'keyword',
                right: ['""https://expensify.com', 'to', 'https://new.expensify.com""'],
            },
        },
    },
    {
        query: 'date>2024-01-01 from:usera@user.com "https://expensify.com" "https://new.expensify.com"',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'and',
                    left: {
                        operator: 'gt',
                        left: 'date',
                        right: '2024-01-01',
                    },
                    right: {
                        operator: 'eq',
                        left: 'from',
                        right: 'usera@user.com',
                    },
                },
                right: {
                    operator: 'eq',
                    left: 'keyword',
                    right: ['https://expensify.com', 'https://new.expensify.com'],
                },
            },
        },
    },
    {
        query: 'from:““Rag” Dog”,"Bag ”Dog“",email@gmail.com,1605423 to:"""Unruly"" “““Glad””” """Dog"""',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'eq',
                    left: 'from',
                    right: ['“Rag” Dog', 'Bag ”Dog“', 'email@gmail.com', '1605423'],
                },
                right: {
                    operator: 'eq',
                    left: 'to',
                    right: '""Unruly"" “““Glad””” """Dog""',
                },
            },
        },
    },
    {
        query: 'expense-type:per-diem',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'expenseType',
                right: 'perDiem',
            },
        },
    },
    {
        query: 'receipt-type:ereceipt',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'receiptType',
                right: 'ereceipt',
            },
        },
    },
    {
        query: 'receipt-type:hotel,itemized',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'receiptType',
                right: ['hotel', 'itemized'],
            },
        },
    },
    {
        query: 'violation:missingCategory,overLimit',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'violationName',
                right: ['missingCategory', 'overLimit'],
            },
        },
    },
    {
        query: '-violation:missingCategory,overLimit',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'neq',
                left: 'violationName',
                right: ['missingCategory', 'overLimit'],
            },
        },
    },
    {
        query: 'violationName:overLimit',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'violationName',
                right: 'overLimit',
            },
        },
    },
    {
        query: 'transaction-status:pending',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'transactionStatus',
                right: 'pending',
            },
        },
    },
    {
        query: 'transactionStatus:pending,posted',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'transactionStatus',
                right: ['pending', 'posted'],
            },
        },
    },
    {
        query: '-transactionStatus:pending',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'neq',
                left: 'transactionStatus',
                right: 'pending',
            },
        },
    },
    {
        query: 'declinedUnresolved:yes',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'declinedUnresolved',
                right: 'yes',
            },
        },
    },
    {
        query: 'declined:yes',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'declined',
                right: 'yes',
            },
        },
    },
    {
        query: 'type:expense-report -declined:no',
        expected: {
            type: 'expense-report',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'neq',
                left: 'declined',
                right: 'no',
            },
        },
    },
    {
        query: 'held:yes',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'held',
                right: 'yes',
            },
        },
    },
    {
        query: '-held:no',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'neq',
                left: 'held',
                right: 'no',
            },
        },
    },
    {
        query: 'columns:per-diem,drafts,draft,tax-rate,policy-name,withdrawal-id,bank-account',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [
                'per-diem',
                'drafts',
                'draft',
                CONST.SEARCH.TABLE_COLUMNS.TAX_RATE,
                CONST.SEARCH.TABLE_COLUMNS.POLICY_NAME,
                CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID,
                CONST.SEARCH.TABLE_COLUMNS.BANK_ACCOUNT,
            ],
            filters: null,
        },
    },
    {
        query: 'columns:long-report-id,exported-to,exchange-rate,reimbursable-total,non-reimbursable-total',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [
                CONST.SEARCH.TABLE_COLUMNS.REPORT_ID,
                CONST.SEARCH.TABLE_COLUMNS.EXPORTED_TO,
                CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE,
                CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE_TOTAL,
                CONST.SEARCH.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL,
            ],
            filters: null,
        },
    },
    {
        query: 'columns:report-id,transaction-id',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID, CONST.SEARCH.TABLE_COLUMNS.TRANSACTION_ID],
            filters: null,
        },
    },
    {
        query: 'columns:purchase-amount,tax,report-id',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.BASE_62_REPORT_ID],
            filters: null,
        },
    },
    {
        query: 'columns:converted-amount,purchase-amount converted-amount>1250',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [CONST.SEARCH.TABLE_COLUMNS.CONVERTED_AMOUNT, CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT],
            filters: {
                operator: 'gt',
                left: 'convertedAmount',
                right: '1250',
            },
        },
    },
    {
        query: 'ConvertedAMOUNT>1250',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'gt',
                left: 'convertedAmount',
                right: '1250',
            },
        },
    },
    {
        query: 'columns:group-from,group-expenses,group-total,group-card,group-feed,group-bank-account,group-withdrawn,group-withdrawal-id',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [
                CONST.SEARCH.TABLE_COLUMNS.GROUP_FROM,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_EXPENSES,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_TOTAL,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_CARD,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_FEED,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_BANK_ACCOUNT,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID,
            ],
            filters: null,
        },
    },
    {
        query: 'columns:group-category,group-tag,group-merchant,group-day,group-month,group-week,group-year,group-quarter',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: [
                CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_TAG,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_MERCHANT,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_YEAR,
                CONST.SEARCH.TABLE_COLUMNS.GROUP_QUARTER,
            ],
            filters: null,
        },
    },
    {
        query: 'columns:tax',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: 'taxAmount',
            filters: null,
        },
    },
    {
        query: 'merchant:tax',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'contains',
                left: 'merchant',
                right: 'tax',
            },
        },
    },
    {
        query: 'merchant=tax',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'merchant',
                right: 'tax',
            },
        },
    },
    {
        query: 'type:expense action:submit columns:group-bank-account,group-from',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            columns: ['groupBankAccount', 'groupFrom'],
            filters: {
                left: 'action',
                operator: 'eq',
                right: 'submit',
            },
        },
    },
];

const viewAndGroupByTests = [
    // Chart view defaults
    {
        query: 'type:expense view:bar',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: 'asc',
            view: 'bar',
            groupBy: 'category',
            filters: null,
        },
    },
    {
        query: 'type:expense view:table',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: null,
        },
    },
    {
        query: 'type:expense status:all',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'status',
                right: 'all',
            },
        },
    },
    // view:line defaults to groupBy:month, sortOrder:asc
    {
        query: 'type:expense view:line',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
            sortOrder: 'asc',
            view: 'line',
            groupBy: 'month',
            filters: null,
        },
    },

    // groupBy in table view uses its natural default sortOrder
    {
        query: 'type:expense groupBy:week',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK,
            sortOrder: 'desc',
            view: 'table',
            groupBy: 'week',
            filters: null,
        },
    },
    {
        query: 'type:expense groupBy:category',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: 'asc',
            view: 'table',
            groupBy: 'category',
            filters: null,
        },
    },

    // view:line + groupBy:week
    {
        query: 'type:expense view:line groupBy:week',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK,
            sortOrder: 'asc',
            view: 'line',
            groupBy: 'week',
            filters: null,
        },
    },

    // Non-time groupBy in chart views keeps its natural sortOrder
    {
        query: 'type:expense view:line groupBy:category',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: 'asc',
            view: 'line',
            groupBy: 'category',
            filters: null,
        },
    },
    {
        query: 'type:expense view:line groupBy:withdrawal-id',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WITHDRAWN,
            sortOrder: 'desc',
            view: 'line',
            groupBy: 'withdrawal-id',
            filters: null,
        },
    },

    // Time-based groupBy + view:bar defaults to sortOrder:asc
    {
        query: 'type:expense view:bar groupBy:day',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_DAY,
            sortOrder: 'asc',
            view: 'bar',
            groupBy: CONST.SEARCH.GROUP_BY.DAY,
            filters: null,
        },
    },
    {
        query: 'type:expense view:bar groupBy:week',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_WEEK,
            sortOrder: 'asc',
            view: 'bar',
            groupBy: 'week',
            filters: null,
        },
    },

    // Explicit sortOrder:desc is respected even with chart views
    {
        query: 'type:expense view:line sortOrder:desc',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
            sortOrder: 'desc',
            view: 'line',
            groupBy: 'month',
            filters: null,
        },
    },

    // sortOrder is derived even when sortBy already matches groupBy default (UI loop)
    {
        query: 'sortBy:groupCategory type:expense groupBy:category view:line',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: 'asc',
            view: 'line',
            groupBy: 'category',
            filters: null,
        },
    },
    {
        query: 'sortBy:groupmonth type:expense groupBy:month view:bar',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
            sortOrder: 'asc',
            view: 'bar',
            groupBy: 'month',
            filters: null,
        },
    },
    {
        query: 'sortBy:groupCategory type:expense groupBy:category view:table',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: 'asc',
            view: 'table',
            groupBy: 'category',
            filters: null,
        },
    },
    {
        query: 'sortBy:groupmonth type:expense groupBy:month view:table',
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_MONTH,
            sortOrder: 'desc',
            view: 'table',
            groupBy: 'month',
            filters: null,
        },
    },
];

const limitTests = [
    {
        description: 'basic limit filter',
        query: 'type:expense limit:10',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            limit: '10',
            filters: null,
        },
    },
    {
        description: 'limit filter combined with other filters',
        query: 'type:expense limit:50 merchant:Amazon',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            limit: '50',
            filters: {
                operator: 'contains',
                left: 'merchant',
                right: 'Amazon',
            },
        },
    },
    {
        description: 'limit filter is case-insensitive',
        query: 'type:expense LIMIT:25',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            limit: '25',
            filters: null,
        },
    },
    {
        description: 'limit filter at the beginning of query',
        query: 'limit:100 category:travel,hotel',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            limit: '100',
            filters: {
                operator: 'eq',
                left: 'category',
                right: ['travel', 'hotel'],
            },
        },
    },
];

// The footer's selections parse as filters, since that is where the backend reads them from.
const footerSelectionTests = [
    {
        description: 'every footer selection in its canonical spelling',
        query: 'type:expense-report footerCount:reports footerTotal:non-reimbursable',
        expected: {
            type: 'expense-report',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'eq',
                    left: 'footerCount',
                    right: 'reports',
                },
                right: {
                    operator: 'eq',
                    left: 'footerTotal',
                    right: 'non-reimbursable',
                },
            },
        },
    },
    {
        description: 'every footer selection in its user-friendly spelling, alongside a filter',
        query: 'type:expense footer-currency:USD merchant:Amazon',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'and',
                left: {
                    operator: 'eq',
                    left: 'footerCurrency',
                    right: 'USD',
                },
                right: {
                    operator: 'contains',
                    left: 'merchant',
                    right: 'Amazon',
                },
            },
        },
    },
    {
        description: 'footer selections are case-insensitive',
        query: 'type:expense FOOTER-TOTAL:reimbursable',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: {
                operator: 'eq',
                left: 'footerTotal',
                right: 'reimbursable',
            },
        },
    },
];

const compareTests = [
    {
        // Given the previous-period compare mode
        description: 'previousPeriod compare mode',
        query: `type:expense compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD,
            filters: null,
        },
    },
    {
        // Given the average compare mode
        description: 'average compare mode',
        query: `type:expense compare:${CONST.SEARCH.COMPARE.AVERAGE}`,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            compare: CONST.SEARCH.COMPARE.AVERAGE,
            filters: null,
        },
    },
    {
        // Given compare alongside another root key and a filter, it stays a distinct root key
        description: 'compare combined with groupBy and a filter',
        query: `type:expense groupBy:category compare:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD} merchant:Amazon`,
        expected: {
            type: 'expense',
            sortBy: CONST.SEARCH.TABLE_COLUMNS.GROUP_CATEGORY,
            sortOrder: CONST.SEARCH.SORT_ORDER.ASC,
            view: 'table',
            groupBy: CONST.SEARCH.GROUP_BY.CATEGORY,
            compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD,
            filters: {
                operator: 'contains',
                left: 'merchant',
                right: 'Amazon',
            },
        },
    },
    {
        // Given the key is typed in mixed case, it is matched case-insensitively
        description: 'compare key is case-insensitive',
        query: `type:expense COMPARE:${CONST.SEARCH.COMPARE.PREVIOUS_PERIOD}`,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            compare: CONST.SEARCH.COMPARE.PREVIOUS_PERIOD,
            filters: null,
        },
    },
    {
        // Given compare at the start of the query, it is still parsed as a root key
        description: 'compare at the beginning of query',
        query: `compare:${CONST.SEARCH.COMPARE.AVERAGE} category:travel`,
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            compare: CONST.SEARCH.COMPARE.AVERAGE,
            filters: {
                operator: 'eq',
                left: 'category',
                right: 'travel',
            },
        },
    },
    {
        // Given no compare key, the parsed result omits compare entirely
        description: 'no compare key leaves compare undefined',
        query: 'type:expense',
        expected: {
            type: 'expense',
            sortBy: 'date',
            sortOrder: 'desc',
            view: 'table',
            filters: null,
        },
    },
];

function parseSearchQueryWithoutRawFilters(query: string): Record<string, unknown> {
    const parsed: unknown = parse(query);
    if (!isRecord(parsed)) {
        throw new Error('Expected search parser to return a record');
    }
    const {rawFilterList, ...resultWithoutRawFilters} = parsed;
    return resultWithoutRawFilters;
}

describe('search parser', () => {
    test.each(tests)(`parsing: $query`, ({query, expected}) => {
        // Given a raw search query string typed by the user (including filter aliases such as any-approval)

        // When the query is parsed into its structured representation
        const result = parseSearchQueryWithoutRawFilters(query);

        // Then the parsed type, sort, view and filter tree match what the search API expects for that query
        expect(result).toEqual(expected);
    });
});

describe('Testing search parser with special characters and wrapped in quotes.', () => {
    test.each(keywordTests)(`parsing: $query`, ({query, expected}) => {
        expect(parseSearchQueryWithoutRawFilters(query)).toEqual(expected);
    });
});

describe('search parser - view and groupBy defaults', () => {
    test.each(viewAndGroupByTests)(`parsing: $query`, ({query, expected}) => {
        expect(parseSearchQueryWithoutRawFilters(query)).toEqual(expected);
    });
});

describe('search parser - limit filter', () => {
    test.each(limitTests)('$description: $query', ({query, expected}) => {
        expect(parseSearchQueryWithoutRawFilters(query)).toEqual(expected);
    });
});

describe('search parser - Spend footer selections', () => {
    test.each(footerSelectionTests)('$description: $query', ({query, expected}) => {
        expect(parseSearchQueryWithoutRawFilters(query)).toEqual(expected);
    });
});

describe('search parser - compare root key', () => {
    test.each(compareTests)('$description: $query', ({query, expected}) => {
        expect(parseSearchQueryWithoutRawFilters(query)).toEqual(expected);
    });
});

describe('search parser - keyword values', () => {
    test.each([
        {query: 'expense-type:Per-Diem,cash', expected: {filters: {operator: 'eq', left: 'expenseType', right: ['perDiem', 'cash']}}},
        {query: 'status:Draft', expected: {filters: {operator: 'eq', left: 'status', right: 'drafts'}}},
        {query: 'category:Per-Diem', expected: {filters: {operator: 'eq', left: 'category', right: 'Per-Diem'}}},
        {query: 'merchant=Draft', expected: {filters: {operator: 'eq', left: 'merchant', right: 'Draft'}}},
        {query: 'tag:A tagLevel:2 tagParent:Per-Diem', expected: {tagParent: 'Per-Diem'}},
    ])('parses $query', ({query, expected}) => {
        // Given a value spelled like the per diem or drafts keyword
        // When the query is parsed
        const result: unknown = parse(`type:expense ${query}`);

        // Then only expense type and status read the value as the keyword, so every other key keeps the exact name
        expect(result).toMatchObject(expected);
    });
});

describe('search parser - sortBy list', () => {
    test.each([
        {query: 'type:expense-report sortBy:total,date', expected: {sortBy: 'date', sortOrder: 'desc'}},
        {query: 'type:expense-report sortBy:reportField-a,-b', expected: {sortBy: 'date', sortOrder: 'desc'}},
        {query: 'type:expense groupBy:merchant sortBy:total,date', expected: {sortBy: 'groupMerchant', sortOrder: 'asc'}},
    ])('keeps the default sort for $query', ({query, expected}) => {
        // Given a sortBy typed as a list, as an unquoted report field name with a comma reads
        // When the query is parsed
        const result: unknown = parse(query);

        // Then the search keeps its default sort, since a sort needs one column
        expect(result).toMatchObject(expected);
    });
});

describe('search parser - bare short report references', () => {
    test.each([
        {query: 'R00321AGdhZN', expectedReportIDs: 'R00321AGdhZN', expectedOtherFilter: undefined},
        {query: 'type:expense R00321AGdhZN R00XfZH8CO33', expectedReportIDs: ['R00321AGdhZN', 'R00XfZH8CO33'], expectedOtherFilter: undefined},
        {query: 'R00321AGdhZN type:expense', expectedReportIDs: 'R00321AGdhZN', expectedOtherFilter: undefined},
        {query: 'type:expense category:Travel R00321AGdhZN', expectedReportIDs: 'R00321AGdhZN', expectedOtherFilter: {operator: 'eq', left: 'category', right: 'Travel'}},
    ])('reads $query as a report filter', ({query, expectedReportIDs, expectedOtherFilter}) => {
        // Given an expense search whose bare words are all short report references
        // When the query is parsed
        const result: unknown = parse(query);

        // Then they become one reportID filter matching any of them, since Auth finds those through the report's index
        const reportIDFilter = {operator: 'eq', left: 'reportID', right: expectedReportIDs};
        expect(result).toHaveProperty('filters', expectedOtherFilter ? {operator: 'and', left: expectedOtherFilter, right: reportIDFilter} : reportIDFilter);
        expect(result).toHaveProperty('rawFilterList', expect.arrayContaining([{key: 'reportID', operator: 'eq', value: expectedReportIDs, isDefault: false}]));
    });

    test.each([
        {description: 'a keyword: value', query: 'type:expense keyword:R00321AGdhZN', expectedKeywords: ['R00321AGdhZN']},
        {description: 'a quoted word', query: 'type:expense "R00321AGdhZN"', expectedKeywords: ['R00321AGdhZN']},
        {description: 'a reference next to other words', query: 'type:expense lunch R00321AGdhZN', expectedKeywords: ['lunch', 'R00321AGdhZN']},
        {description: 'another search type', query: 'type:expense-report R00321AGdhZN', expectedKeywords: ['R00321AGdhZN']},
        {description: 'the unreported reference', query: 'type:expense R00000000000', expectedKeywords: ['R00000000000']},
        {description: 'a lowercase prefix', query: 'type:expense r00321AGdhZN', expectedKeywords: ['r00321AGdhZN']},
        {description: 'a reference of the wrong length', query: 'type:expense R00321AGdhZ', expectedKeywords: ['R00321AGdhZ']},
    ])('keeps $description as a keyword search', ({query, expectedKeywords}) => {
        // Given a reference the user marked as text, mixed with other words, or outside an expense search
        // When the query is parsed
        const result: unknown = parse(query);

        // Then it stays a keyword search, which also matches the reference in names and descriptions
        expect(result).toHaveProperty('filters', {operator: 'eq', left: 'keyword', right: expectedKeywords});
    });

    test.each([
        {query: 'in:123456 R00321AGdhZN', expectedKey: 'keyword'},
        {query: 'type:expense in:123456 R00321AGdhZN', expectedKey: 'reportID'},
    ])('reads $query with an in: filter as a $expectedKey filter', ({query, expectedKey}) => {
        // Given a reference next to an `in:` filter, which makes a search without `type:` a chat search
        // When the query is parsed
        const result: unknown = parse(query);

        // Then the reference stays message text in that chat search, and becomes a report filter only when `type:expense` is explicit
        expect(result).toHaveProperty('rawFilterList', expect.arrayContaining([{key: expectedKey, operator: 'eq', value: 'R00321AGdhZN', isDefault: false}]));
    });
});
