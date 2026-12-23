import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import Icon from '@components/Icon';
import WiseSandboxPanel from '@components/MoneyReportHeaderActions/WiseSandboxPanel';

import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OriginalMessageIOU} from '@src/types/onyx/OriginalMessage';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '4242';

jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

type WriteSpy = jest.SpiedFunction<typeof API.write>;

async function applyLatestWrite(writeSpy: WriteSpy, data: 'optimisticData' | 'finallyData') {
    await act(() => Onyx.update(writeSpy.mock.calls.at(-1)?.[2]?.[data] ?? []));
}

function buildPayAction(reportActionID: string, created: string, payment: Partial<OriginalMessageIOU>) {
    return {
        reportActionID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        created,
        originalMessage: {
            type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            fee: 129,
            rate: 0.7743,
            debitedAmount: 13044,
            creditedAmount: 10000,
            currency: CONST.CURRENCY.USD,
            creditedCurrency: CONST.CURRENCY.GBP,
            ...payment,
        },
    };
}

async function renderPanel(transferState: string) {
    render(
        <WiseSandboxPanel
            reportID={REPORT_ID}
            transferState={transferState}
        />,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('WiseSandboxPanel', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    let writeSpy: WriteSpy;

    beforeEach(async () => {
        jest.restoreAllMocks();
        writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
        await Onyx.clear();
    });

    it.each([
        ['iou.wiseSandboxPanel.startProcessing', CONST.WISE.SIMULATION_EVENT.PROCESSING],
        ['iou.wiseSandboxPanel.directDebitSettled', CONST.WISE.SIMULATION_EVENT.DIRECT_DEBIT_SETTLED],
        ['iou.wiseSandboxPanel.directDebitFailed', CONST.WISE.SIMULATION_EVENT.DIRECT_DEBIT_FAILED],
    ])('asks the Wise sandbox for the event behind %s while Wise waits for the money', async (rowTitle, simulationEvent) => {
        // Given a sandbox payment Wise hasn't collected yet, which shows the compact panel
        await renderPanel(CONST.WISE.TRANSFER_STATE.INCOMING_PAYMENT_WAITING);
        expect(screen.queryByText('iou.wiseSandboxPanel.processingStep')).not.toBeOnTheScreen();

        // When the tester presses one of its rows
        fireEvent.press(screen.getByText(rowTitle), {nativeEvent: {}});

        // Then the server asks the sandbox for that event, and the payment's new state arrives later from Wise's webhooks
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SIMULATE_WISE_EVENT, {reportID: REPORT_ID, simulationEvent}, expect.anything());
    });

    it('marks a converted payment sent from the timeline', async () => {
        // Given a sandbox payment whose funds Wise converted, which shows the full panel with its raw state on the current step
        await renderPanel(CONST.WISE.TRANSFER_STATE.FUNDS_CONVERTED);
        expect(screen.getByText(CONST.WISE.TRANSFER_STATE.FUNDS_CONVERTED)).toBeOnTheScreen();

        // When the tester presses the Sent step's button
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.markSent'));

        // Then the server asks the sandbox to send the money to the employee
        expect(writeSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.SIMULATE_WISE_EVENT,
            {reportID: REPORT_ID, simulationEvent: CONST.WISE.SIMULATION_EVENT.OUTGOING_PAYMENT_SENT},
            expect.anything(),
        );
    });

    it('does nothing when the tester presses a failure Wise does not accept yet', async () => {
        // Given a sandbox payment whose funds Wise converted, where every failure is still locked
        await renderPanel(CONST.WISE.TRANSFER_STATE.FUNDS_CONVERTED);

        // When the tester presses each locked failure
        for (const rowTitle of ['iou.wiseSandboxPanel.directDebitFailed', 'iou.wiseSandboxPanel.bouncedBack', 'iou.wiseSandboxPanel.payoutFailure', 'iou.wiseSandboxPanel.fundsRefunded']) {
            fireEvent.press(screen.getByText(rowTitle), {nativeEvent: {}});
        }

        // Then nothing reaches the server, since Wise would reject those events from where the payment is
        expect(writeSpy).not.toHaveBeenCalled();
        expect(screen.getByText('iou.wiseSandboxPanel.afterSent')).toBeOnTheScreen();
    });

    it('lets the tester bounce a sent payment, and hides the Mark sent button', async () => {
        // Given a sandbox payment Wise sent to the employee
        await renderPanel(CONST.WISE.TRANSFER_STATE.OUTGOING_PAYMENT_SENT);
        expect(screen.queryByText('iou.wiseSandboxPanel.markSent')).not.toBeOnTheScreen();

        // When the tester makes the employee's bank return the deposit
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.bouncedBack'), {nativeEvent: {}});

        // Then the server asks the sandbox to bounce the payment, the only failure Wise accepts after sending
        expect(writeSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SIMULATE_WISE_EVENT, {reportID: REPORT_ID, simulationEvent: CONST.WISE.SIMULATION_EVENT.BOUNCED_BACK}, expect.anything());
    });

    it('loads the pressed row and takes no other press until the server answers', async () => {
        // Given a sandbox payment Wise hasn't collected yet
        await renderPanel(CONST.WISE.TRANSFER_STATE.INCOMING_PAYMENT_WAITING);

        // When the tester presses a row, then presses it again and another one while the server hasn't answered
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.startProcessing'), {nativeEvent: {}});
        await applyLatestWrite(writeSpy, 'optimisticData');
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.startProcessing'), {nativeEvent: {}});
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.directDebitSettled'), {nativeEvent: {}});

        // Then the tester sees it is working, and Wise is asked only once
        expect(screen.UNSAFE_getAllByType(ActivityIndicator)).toHaveLength(1);
        expect(writeSpy).toHaveBeenCalledTimes(1);

        // When the server answers
        await applyLatestWrite(writeSpy, 'finallyData');

        // Then the spinner is gone and the panel takes presses again
        expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.directDebitSettled'), {nativeEvent: {}});
        expect(writeSpy).toHaveBeenCalledTimes(2);
    });

    it('asks for Mark sent only once while the server has not answered', async () => {
        // Given a sandbox payment whose funds Wise converted
        await renderPanel(CONST.WISE.TRANSFER_STATE.FUNDS_CONVERTED);

        // When the tester presses Mark sent twice before the server answers
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.markSent'));
        await applyLatestWrite(writeSpy, 'optimisticData');
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.markSent'));

        // Then Wise is asked only once
        expect(writeSpy).toHaveBeenCalledTimes(1);
    });

    it.each([
        ['the current payment has a reason', {entryID: 2, reason: 'WRONG_ACCOUNT_NUMBER'}, 0],
        ['only an earlier payment has a reason', {entryID: 1, reason: 'WRONG_ACCOUNT_NUMBER'}, 1],
        ['the reason of the current payment is empty', {entryID: 2, reason: ''}, 1],
    ])('asks for the failure reason unless %s', async (_label, failedDeposit, requestCount) => {
        // Given a report paid twice, with a deposit failed message
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: buildPayAction('action1', '2026-11-04 10:00:00.000', {entryID: 1}),
            action2: buildPayAction('action2', '2026-11-05 10:00:00.000', {entryID: 2}),
            action3: {
                reportActionID: 'action3',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
                created: '2026-11-05 11:00:00.000',
                originalMessage: failedDeposit,
            },
        });
        await renderPanel(CONST.WISE.TRANSFER_STATE.BOUNCED_BACK);

        // When the tester presses the failure reason row
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.payoutFailure'), {nativeEvent: {}});

        // Then Wise is asked only if it has not given the reason of the payment that bounced
        expect(writeSpy).toHaveBeenCalledTimes(requestCount);
    });

    it.each([
        ['never sent', false, 2],
        ['sent', true, 3],
    ])('checks off the steps of a bounced payment Wise %s', async (_label, isWiseReceiptAvailable, checkedStepCount) => {
        // Given a bounced sandbox payment, which has a receipt only if Wise sent the money before the bounce
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
            action1: buildPayAction('action1', '2026-11-05 10:00:00.000', {isWiseReceiptAvailable}),
        });

        // When the panel shows it
        await renderPanel(CONST.WISE.TRANSFER_STATE.BOUNCED_BACK);

        // Then Sent is checked off only for the payment that was sent, since Wise can bounce one straight from converting
        expect(screen.UNSAFE_queryAllByType(Icon)).toHaveLength(checkedStepCount);
    });

    it('shows the tester why nothing happened when Wise refuses the event, until they dismiss it', async () => {
        // Given a sandbox payment Wise hasn't collected yet
        await renderPanel(CONST.WISE.TRANSFER_STATE.INCOMING_PAYMENT_WAITING);

        // When the tester presses a row and the server refuses it, as when Wise is still busy with the last event
        fireEvent.press(screen.getByText('iou.wiseSandboxPanel.startProcessing'), {nativeEvent: {}});
        await act(() => Onyx.update(writeSpy.mock.calls.at(-1)?.[2]?.failureData ?? []));

        // Then the panel tells them Wise didn't take the step, since the report itself would never change
        expect(screen.getByText('iou.wiseSandboxPanel.simulationError')).toBeOnTheScreen();

        // When the tester dismisses the error
        fireEvent.press(screen.getByLabelText('common.dismiss'));
        await waitForBatchedUpdatesWithAct();

        // Then the error is gone, so the next refusal is not mistaken for an old one
        expect(screen.queryByText('iou.wiseSandboxPanel.simulationError')).not.toBeOnTheScreen();
    });
});
