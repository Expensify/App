/**
 * Measures what the index from report IDs to transactions and violations costs its consumers: their mount, and the
 * transaction and violation writes that change it. It uses only the hooks the rows call, so it runs unchanged on a leg
 * that reads the index from the derived value and on one that builds it through useOnyxState.
 */
import {render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';
import Text from '@components/Text';

import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction, TransactionViolations} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';
import {measureAsyncFunction, measureRenders} from 'reassure';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const WRITES_PER_SCENARIO = 10;
const TRANSACTION_COUNT = 10000;
const REPORT_COUNT = 1000;
const VIOLATION_COUNT = 2000;
const ROW_COUNT = 100;

const reportIDOf = (index: number) => String(1000 + (index % REPORT_COUNT));
const transactionKey = (transactionID: string) => `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}` as const;
const violationsKey = (transactionID: string) => `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}` as const;

const MOUNTED_REPORT_IDS = Array.from({length: ROW_COUNT}, (_, index) => reportIDOf(index));
// The last reports have no row, so a write to them only changes the index
const UNMOUNTED_TRANSACTION_ID = String(TRANSACTION_COUNT - 1);
const MOUNTED_TRANSACTION_ID = '0';
const missingCategory: TransactionViolations = [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION}];

function buildTransaction(index: number): Transaction {
    const transactionID = String(index);
    return {
        transactionID,
        reportID: reportIDOf(index),
        amount: 100 + index,
        currency: 'USD',
        created: '2026-01-01',
        merchant: 'Merchant',
        comment: {},
    };
}

function buildDataSet(): OnyxMultiSetInput {
    const dataSet: OnyxMultiSetInput = {};
    for (let index = 0; index < TRANSACTION_COUNT; index++) {
        const transaction = buildTransaction(index);
        dataSet[transactionKey(transaction.transactionID)] = transaction;
        if (index % (TRANSACTION_COUNT / VIOLATION_COUNT) === 0) {
            dataSet[violationsKey(transaction.transactionID)] = missingCategory;
        }
    }
    return dataSet;
}

function Row({reportID}: {reportID: string}) {
    const {transactions, violations} = useTransactionsAndViolationsForReport(reportID);
    const reportTransactions = useReportTransactionsCollection(reportID);
    return (
        <Text>
            {Object.keys(transactions).length}/{Object.keys(violations).length}/{Object.keys(reportTransactions).length}
        </Text>
    );
}

function Rows() {
    return (
        <OnyxListItemProvider>
            <View testID="rows">
                {MOUNTED_REPORT_IDS.map((reportID) => (
                    <Row
                        key={reportID}
                        reportID={reportID}
                    />
                ))}
            </View>
        </OnyxListItemProvider>
    );
}

async function editTransaction(transactionID: string, run: number) {
    for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
        await Onyx.merge(transactionKey(transactionID), {amount: run * 100 + index});
        await waitForBatchedUpdates();
    }
}

describe('Report transactions and violations index', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access -- required lazily, like the other perf tests that start the derived engine
        require('@userActions/OnyxDerived').default();
        await waitForBatchedUpdates();
    });

    beforeEach(async () => {
        // Given 10k expenses spread over 1k reports, 2k of them with a violation
        await Onyx.multiSet(buildDataSet());
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    test('should mount 100 rows', async () => {
        // When 100 rows that read their report's expenses mount
        const scenario = async () => {
            await screen.findByTestId('rows');
        };

        // Then reassure measures the mount
        await measureRenders(<Rows />, {scenario});
    });

    test('should count row renders when an expense of a report without a row changes', async () => {
        let run = 0;
        const scenario = async () => {
            await screen.findByTestId('rows');

            // When an expense no row shows is edited
            await editTransaction(UNMOUNTED_TRANSACTION_ID, run++);
        };

        // Then reassure counts how often the rows render for writes that don't concern them
        await measureRenders(<Rows />, {scenario});
    });

    test('should count row renders when an expense of a row changes', async () => {
        let run = 0;
        const scenario = async () => {
            await screen.findByTestId('rows');

            // When an expense one row shows is edited
            await editTransaction(MOUNTED_TRANSACTION_ID, run++);
        };

        // Then reassure counts the renders, which only that row needs
        await measureRenders(<Rows />, {scenario});
    });

    test('should count row renders when a violation of a report without a row changes', async () => {
        let write = 0;
        const scenario = async () => {
            await screen.findByTestId('rows');

            // When a violation lands on an expense no row shows
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await Onyx.set(violationsKey(UNMOUNTED_TRANSACTION_ID), [{...missingCategory[0], showInReview: write++ % 2 === 0}]);
                await waitForBatchedUpdates();
            }
        };

        // Then reassure counts how often the rows render for writes that don't concern them
        await measureRenders(<Rows />, {scenario});
    });

    test('should take wall time to edit an expense of a report without a row', async () => {
        render(<Rows />);
        await screen.findByTestId('rows');
        let run = 0;

        // When an expense no row shows is edited
        // Then reassure measures the wall time of the writes
        await measureAsyncFunction(async () => {
            await editTransaction(UNMOUNTED_TRANSACTION_ID, run++);
        });
    });

    test('should take wall time to edit an expense of a row', async () => {
        render(<Rows />);
        await screen.findByTestId('rows');
        let run = 0;

        // When an expense one row shows is edited
        // Then reassure measures the wall time of the writes
        await measureAsyncFunction(async () => {
            await editTransaction(MOUNTED_TRANSACTION_ID, run++);
        });
    });

    test('should take wall time to edit an expense with no rows mounted', async () => {
        let run = 0;

        // When an expense is edited while nothing reads the index
        // Then reassure measures the wall time of the writes
        await measureAsyncFunction(async () => {
            await editTransaction(UNMOUNTED_TRANSACTION_ID, run++);
        });
    });

    test('should take wall time to move an expense between two rows', async () => {
        render(<Rows />);
        await screen.findByTestId('rows');
        let write = 0;

        // When an expense moves back and forth between two reports that have rows
        // Then reassure measures the wall time of the writes
        await measureAsyncFunction(async () => {
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await Onyx.merge(transactionKey(MOUNTED_TRANSACTION_ID), {reportID: write++ % 2 === 0 ? MOUNTED_REPORT_IDS[1] : MOUNTED_REPORT_IDS[0]});
                await waitForBatchedUpdates();
            }
        });
    });
});
