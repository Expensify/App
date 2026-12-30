import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import ChatMessageContent from '@pages/inbox/report/actionContents/ChatMessageContent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

// The message, the actionable buttons and the feedback prompt have their own tests, so here they only report that they rendered
jest.mock('@pages/inbox/report/ReportActionItemMessage', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: () => <Text>message with any charts</Text>};
});
jest.mock('@pages/inbox/report/actionContents/ChatActionableButtons', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: () => <Text>actionable buttons</Text>};
});
jest.mock('@pages/inbox/report/actionContents/ConciergeFeedbackPrompt', () => {
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return {__esModule: true, default: () => <Text>feedback prompt</Text>};
});

const REPORT_ID = 'concierge-report-1';
const FOLLOWUP_HTML = 'Anything else?<followup-list><followup><followup-text>Show my trips</followup-text></followup></followup-list>';

const outcomeCard = {version: 1, type: 'outcome', status: 'confirmed', confirmationNumber: 'ABC123', price: {fees: [], total: 46700, currency: 'USD'}};

function buildConciergeComment(html: string, flightBooking?: unknown): ReportAction {
    return {
        reportActionID: 'concierge-action-1',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
        created: '2027-01-10 10:02:00.000',
        message: [{type: 'COMMENT', html, text: html}],
        originalMessage: {html, whisperedTo: [], ...(flightBooking === undefined ? {} : {flightBooking})},
    };
}

function renderContent(action: ReportAction, isHidden = false) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <ChatMessageContent
                action={action}
                policyID={undefined}
                reportID={REPORT_ID}
                displayAsGroup={false}
                draftMessage={undefined}
                isHidden={isHidden}
                updateHiddenState={() => {}}
                isOnSearch={false}
                isLatestConciergeFeedbackAction
            />
        </ComposeProviders>,
    );
}

describe('ChatMessageContent with the flight booking beta on', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await act(async () => {
            await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.CONCIERGE_FLIGHT_BOOKING]);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('still renders the message, follow-ups and feedback prompt of a reply without flight data', async () => {
        // Given a Concierge reply with follow-ups and no flight data
        renderContent(buildConciergeComment(FOLLOWUP_HTML));
        await waitForBatchedUpdatesWithAct();

        // Then everything Concierge shows today is still there
        expect(screen.getByText('message with any charts')).toBeOnTheScreen();
        expect(screen.getByText('actionable buttons')).toBeOnTheScreen();
        expect(screen.getByText('feedback prompt')).toBeOnTheScreen();
    });

    it('still renders category options', async () => {
        // Given Concierge's category options
        const action = {
            ...buildConciergeComment('Pick a category'),
            actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_CATEGORY_OPTIONS,
            originalMessage: {options: ['Travel', 'Meals']},
        } as ReportAction;

        // When they render
        renderContent(action);
        await waitForBatchedUpdatesWithAct();

        // Then the options still render
        expect(screen.getByText('actionable buttons')).toBeOnTheScreen();
    });

    it('shows a hidden reply as hidden, without its card', async () => {
        // Given a Concierge reply with a card that moderation has hidden
        renderContent(buildConciergeComment(FOLLOWUP_HTML, outcomeCard), true);
        await waitForBatchedUpdatesWithAct();

        // Then it renders the way a hidden message does today, and nothing from the card shows
        expect(screen.getByText('message with any charts')).toBeOnTheScreen();
        expect(screen.queryByText('ABC123')).not.toBeOnTheScreen();
    });

    it('keeps the follow-ups and feedback prompt of a reply that shows a card', async () => {
        // Given a Concierge reply that carries a card and follow-ups
        renderContent(buildConciergeComment(FOLLOWUP_HTML, outcomeCard));
        await waitForBatchedUpdatesWithAct();

        // Then the card takes the message's place, and the follow-ups and feedback prompt still show
        expect(screen.getByText('ABC123')).toBeOnTheScreen();
        expect(screen.queryByText('message with any charts')).not.toBeOnTheScreen();
        expect(screen.getByText('actionable buttons')).toBeOnTheScreen();
        expect(screen.getByText('feedback prompt')).toBeOnTheScreen();
    });
});
