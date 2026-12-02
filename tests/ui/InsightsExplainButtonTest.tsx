import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import useAskConcierge from '@components/Search/SearchRouter/useAskConcierge';

import {makeRequestWithSideEffects, waitForWrites} from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';

import InsightsExplainButton from '@pages/Insights/ai/InsightsExplainButton';

import CONST from '@src/CONST';
import type {InsightsScope} from '@src/types/onyx';

import React from 'react';

jest.mock('@components/Search/SearchRouter/useAskConcierge', () => jest.fn());
jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({__esModule: true, default: () => ({accountID: 1})}));
jest.mock('@libs/API', () => ({
    makeRequestWithSideEffects: jest.fn(),
    waitForWrites: jest.fn(() => Promise.resolve()),
}));

const SCOPE: InsightsScope = {
    searchKey: CONST.INSIGHTS.SEARCH_KEY.SPEND,
    policyIDs: [],
    date: {from: '2026-01-01', to: '2026-01-31'},
    groupCurrency: CONST.CURRENCY.USD,
};
const PROMPT = 'Explain this insight';
const mockAskConcierge = jest.fn();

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
    beforeEach(() => {
        jest.mocked(useAskConcierge).mockReturnValue({
            askConcierge: mockAskConcierge,
            askConciergeWithAttachment: jest.fn(),
            shouldShowAskConcierge: true,
            conciergeTargetReportID: '100',
        });
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.useRealTimers();
    });

    it('asks once on press with the current filters and never preloads', async () => {
        // Given a dashboard with an available Concierge chat.
        jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
        const {rerender} = render(renderButton());
        const scope = {...SCOPE, policyIDs: ['ABC123'], groupCurrency: CONST.CURRENCY.GBP};

        // When the filters change and the user leaves the dashboard open for six minutes.
        rerender(renderButton(scope));
        await act(async () => jest.advanceTimersByTimeAsync(6 * 60 * 1000));

        // Then the button is available and no explanation has started.
        const button = screen.getByRole('button', {name: 'Explain'});
        expect(button).toBeVisible();
        expect(mockAskConcierge).not.toHaveBeenCalled();
        expect(waitForWrites).not.toHaveBeenCalledWith(READ_COMMANDS.GET_INSIGHTS_EXPLANATION);
        expect(jest.mocked(makeRequestWithSideEffects).mock.calls.map(([command]) => command)).not.toContain(READ_COMMANDS.GET_INSIGHTS_EXPLANATION);

        // When the user double taps, then send one live question with the filters on screen.
        fireEvent.press(button);
        fireEvent.press(button);
        expect(mockAskConcierge).toHaveBeenCalledTimes(1);
        expect(mockAskConcierge).toHaveBeenCalledWith(PROMPT, {insightsScope: scope});
    });

    it('hides Explain when Concierge is unavailable', () => {
        // Given a user without a Concierge chat.
        jest.mocked(useAskConcierge).mockReturnValue({
            askConcierge: mockAskConcierge,
            askConciergeWithAttachment: jest.fn(),
            shouldShowAskConcierge: false,
            conciergeTargetReportID: undefined,
        });

        // When the dashboard opens, then Explain is unavailable.
        render(renderButton());
        expect(screen.queryByRole('button')).toBeNull();
        expect(mockAskConcierge).not.toHaveBeenCalled();
    });
});
