import {render, screen} from '@testing-library/react-native';

import useOutstandingReportsByPolicyID from '@hooks/useOutstandingReportsByPolicyID';
import useOutstandingReportsForPolicy from '@hooks/useOutstandingReportsForPolicy';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type CollectionDataSet from '@src/types/utils/CollectionDataSet';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';
import {measureAsyncFunction, measureRenders} from 'reassure';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_COUNT = 5000;
const POLICY_COUNT = 20;
// Every fifth report is an open expense report, so a fifth of the account's reports are outstanding
const OUTSTANDING_REPORT_INTERVAL = 5;
const WRITES_PER_SCENARIO = 10;
const FULL_MAP_CONSUMER_COUNT = 5;
const POLICY_CONSUMER_COUNT = 5;
const WATCHED_POLICY_ID = 'policy_0';
const OTHER_POLICY_ID = 'policy_1';
const CHAT_REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}1` as const;

function getPolicyID(index: number) {
    return `policy_${index % POLICY_COUNT}`;
}

const reports: CollectionDataSet<typeof ONYXKEYS.COLLECTION.REPORT> = {};
let watchedPolicyReportKey: `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` | undefined;
let otherPolicyReportKey: `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` | undefined;
for (let index = 1; index <= REPORT_COUNT; index++) {
    const reportID = String(index);
    const key = `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const isOutstanding = index % OUTSTANDING_REPORT_INTERVAL === 0;
    const policyID = getPolicyID(index / OUTSTANDING_REPORT_INTERVAL);
    const report: Report = isOutstanding
        ? {reportID, policyID, type: CONST.REPORT.TYPE.EXPENSE, stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN, total: 0}
        : {reportID, type: CONST.REPORT.TYPE.CHAT, reportName: `Chat ${reportID}`};
    reports[key] = report;
    if (isOutstanding && policyID === WATCHED_POLICY_ID && !watchedPolicyReportKey) {
        watchedPolicyReportKey = key;
    }
    if (isOutstanding && policyID === OTHER_POLICY_ID && !otherPolicyReportKey) {
        otherPolicyReportKey = key;
    }
}

function FullMapConsumer() {
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    return <View testID={`full-map-consumer-${Object.keys(outstandingReportsByPolicyID).length}`} />;
}

function PolicyConsumer() {
    const outstandingReportsForPolicy = useOutstandingReportsForPolicy(WATCHED_POLICY_ID);
    return <View testID={`policy-consumer-${Object.keys(outstandingReportsForPolicy ?? {}).length}`} />;
}

function OutstandingReportsConsumers() {
    return (
        <View>
            {Array.from({length: FULL_MAP_CONSUMER_COUNT}, (_, index) => (
                <FullMapConsumer key={`full-${index}`} />
            ))}
            {Array.from({length: POLICY_CONSUMER_COUNT}, (_, index) => (
                <PolicyConsumer key={`policy-${index}`} />
            ))}
        </View>
    );
}

async function writeReport(key: `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` | undefined, value: Partial<Report>) {
    if (!key) {
        throw new Error('The seeded reports are missing the report this scenario writes');
    }
    await Onyx.merge(key, value);
    await waitForBatchedUpdates();
}

describe('Outstanding reports consumers on report writes', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        await Onyx.multiSet(reports);
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    test('[OutstandingReports] write loop when a chat report changes', async () => {
        // Given every consumer has rendered the outstanding reports of a large account
        render(<OutstandingReportsConsumers />);
        await waitForBatchedUpdates();

        // When a chat report, which is never outstanding, is written several times
        let run = 0;
        await measureAsyncFunction(async () => {
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await writeReport(CHAT_REPORT_KEY, {lastMessageText: `Message ${run}-${index}`});
            }
            run++;
        });

        // Then reassure measures what each write costs the consumers that do not show that report
    });

    test('[OutstandingReports] write loop when an outstanding report of another policy changes', async () => {
        // Given every consumer has rendered the outstanding reports of a large account
        render(<OutstandingReportsConsumers />);
        await waitForBatchedUpdates();

        // When an outstanding report on a policy the per-policy consumers do not watch changes several times
        let run = 0;
        await measureAsyncFunction(async () => {
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await writeReport(otherPolicyReportKey, {total: run * WRITES_PER_SCENARIO + index + 1});
            }
            run++;
        });

        // Then reassure measures the cost of a write that changes the outstanding reports
    });

    test('[OutstandingReports] renders when a chat report changes', async () => {
        // Reassure runs the scenario several times against one seeded Onyx, so every run writes a message that doesn't exist yet
        let run = 0;
        const scenario = async () => {
            // Given every consumer has rendered the outstanding reports of a large account
            await screen.findAllByTestId(/consumer/);

            // When a chat report, which is never outstanding, is written several times
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await writeReport(CHAT_REPORT_KEY, {lastMessageText: `Message ${run}-${index}`});
            }
            run++;
        };

        // Then reassure counts the consumer renders the writes cause
        await measureRenders(<OutstandingReportsConsumers />, {scenario});
    });

    test('[OutstandingReports] renders when an outstanding report of another policy changes', async () => {
        let run = 0;
        const scenario = async () => {
            // Given every consumer has rendered the outstanding reports of a large account
            await screen.findAllByTestId(/consumer/);

            // When an outstanding report on a policy the per-policy consumers do not watch changes several times
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await writeReport(otherPolicyReportKey, {total: run * WRITES_PER_SCENARIO + index + 1});
            }
            run++;
        };

        // Then reassure counts the renders, where only the consumers of every policy should re-render
        await measureRenders(<OutstandingReportsConsumers />, {scenario});
    });

    test('[OutstandingReports] renders when an outstanding report of the watched policy changes', async () => {
        let run = 0;
        const scenario = async () => {
            // Given every consumer has rendered the outstanding reports of a large account
            await screen.findAllByTestId(/consumer/);

            // When an outstanding report on the policy every per-policy consumer watches changes several times
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                await writeReport(watchedPolicyReportKey, {total: run * WRITES_PER_SCENARIO + index + 1});
            }
            run++;
        };

        // Then reassure counts the renders, where every consumer should re-render
        await measureRenders(<OutstandingReportsConsumers />, {scenario});
    });
});
