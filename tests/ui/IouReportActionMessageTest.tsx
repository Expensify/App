import {act, render} from '@testing-library/react-native';

import IouReportActionMessage from '@pages/inbox/report/actionContents/IouReportActionMessage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import {createExpenseReport} from '../utils/collections/reports';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@pages/inbox/report/actionContents/ReportActionMessageContent', () => () => null);

const report = {...createExpenseReport(1), policyID: 'policy1'};
const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}` as const;

const action: ReportAction = {
    reportActionID: '1',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2026-01-01 10:00:00.000',
    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, amount: 1000, currency: CONST.CURRENCY.USD},
};

describe('IouReportActionMessage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(reportKey, report);
        await waitForBatchedUpdates();
    });

    async function renderMessage() {
        const onRender = jest.fn();
        render(
            <Profiler
                id="IouReportActionMessage"
                onRender={onRender}
            >
                <IouReportActionMessage
                    action={action}
                    displayAsGroup={false}
                    reportID={report.reportID}
                />
            </Profiler>,
        );
        await waitForBatchedUpdates();
        onRender.mockClear();
        return onRender;
    }

    it('does not render again when the report changes in a way it does not read', async () => {
        // Given the message of an expense is on screen
        const onRender = await renderMessage();

        // When the report gets a new read time, as it does on every message in the chat
        await act(async () => {
            await Onyx.merge(reportKey, {lastReadTime: '2026-01-02 10:00:00.000'});
            await waitForBatchedUpdates();
        });

        // Then the message does not render again, because it only reads the workspace of the report
        expect(onRender).not.toHaveBeenCalled();
    });

    it('renders again when the report moves to another workspace', async () => {
        // Given the message of an expense is on screen
        const onRender = await renderMessage();

        // When the report moves to another workspace
        await act(async () => {
            await Onyx.merge(reportKey, {policyID: 'policy2'});
            await waitForBatchedUpdates();
        });

        // Then the message renders again, so it can use the payment details of the new workspace
        expect(onRender).toHaveBeenCalled();
    });
});
