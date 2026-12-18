import {fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import useAskConcierge from '@components/Search/SearchRouter/useAskConcierge';

import {makeRequestWithSideEffects} from '@libs/API';

import InsightsExplainButton from '@pages/Insights/ai/InsightsExplainButton';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {InsightsScope} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/Search/SearchRouter/useAskConcierge', () => jest.fn());
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: 1})}));
jest.mock('@libs/API', () => ({makeRequestWithSideEffects: jest.fn()}));

const SCOPE: InsightsScope = {
    searchKey: CONST.INSIGHTS.SEARCH_KEY.SPEND,
    policyIDs: [],
    date: {from: '2026-01-01', to: '2026-01-31'},
    groupCurrency: CONST.CURRENCY.USD,
};
const PROMPT = 'Explain this insight';
const REPORT_ID = '100';
const mockAskConcierge = jest.fn();
let mockIsOffline = false;
jest.mock('@hooks/useNetwork', () => ({__esModule: true, default: () => ({isOffline: mockIsOffline})}));

function renderButton(scope = SCOPE) {
    return (
        <LocaleContextProvider>
            <InsightsExplainButton
                explainPrompt={PROMPT}
                insightsScope={scope}
            />
        </LocaleContextProvider>
    );
}

describe('InsightsExplainButton', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsOffline = false;
        jest.mocked(useAskConcierge).mockReturnValue({
            askConcierge: mockAskConcierge,
            askConciergeWithAttachment: jest.fn(),
            shouldShowAskConcierge: true,
            conciergeTargetReportID: REPORT_ID,
        });
    });

    it('asks only when pressed and uses the current filters', async () => {
        // Given an online card with a loaded Concierge chat
        const {rerender} = render(renderButton());
        await waitForBatchedUpdatesWithAct();

        // When the filters change before the user presses Explain
        const scope = {...SCOPE, policyIDs: ['B']};
        rerender(renderButton(scope));
        await waitForBatchedUpdatesWithAct();

        // Then showing the card needs no explanation request and a double tap sends one scoped question
        expect(makeRequestWithSideEffects).not.toHaveBeenCalled();
        expect(mockAskConcierge).not.toHaveBeenCalled();
        const button = screen.getByRole('button', {name: 'Explain'});
        fireEvent.press(button);
        fireEvent.press(button);
        expect(mockAskConcierge).toHaveBeenCalledTimes(1);
        expect(mockAskConcierge).toHaveBeenCalledWith(PROMPT, {insightsScope: scope});
    });

    it('sends an offline click through the comment flow once', async () => {
        // Given a card opened offline
        mockIsOffline = true;
        const {rerender} = render(renderButton());

        // When the user taps Explain and reconnects
        fireEvent.press(screen.getByRole('button'));
        mockIsOffline = false;
        rerender(renderButton());
        await waitForBatchedUpdatesWithAct();

        // Then the queued question owns the reply and reconnecting requests no background answer
        expect(mockAskConcierge).toHaveBeenCalledTimes(1);
        expect(mockAskConcierge).toHaveBeenCalledWith(PROMPT, {insightsScope: SCOPE});
        expect(makeRequestWithSideEffects).not.toHaveBeenCalled();
    });

    it('hides Explain when Concierge is unavailable', () => {
        // Given a card whose Concierge chat is unavailable
        jest.mocked(useAskConcierge).mockReturnValue({
            askConcierge: mockAskConcierge,
            askConciergeWithAttachment: jest.fn(),
            shouldShowAskConcierge: false,
            conciergeTargetReportID: undefined,
        });

        // When the user opens the card
        render(renderButton());

        // Then there is no Explain action
        expect(screen.queryByRole('button')).toBeNull();
    });
});
