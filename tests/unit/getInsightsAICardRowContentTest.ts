import getInsightsAICardRowContent from '@pages/Insights/ai/getInsightsAICardRowContent';

import CONST from '@src/CONST';
import type {AIInsight} from '@src/types/onyx';

import createMock from '../utils/createMock';

const INSIGHT: AIInsight = {
    id: 'spike',
    signal: CONST.INSIGHTS.AI_INSIGHT.SIGNAL.SPIKE,
    title: 'IT Site Hosting',
    chip: {type: CONST.INSIGHTS.AI_INSIGHT.CHIP_TYPE.CHANGE, direction: CONST.INSIGHTS.AI_INSIGHT.CHIP_DIRECTION.INCREASE, unit: CONST.INSIGHTS.AI_INSIGHT.CHIP_UNIT.PERCENT, value: 10},
    summary: 'Above its average this month.',
    explainPrompt: 'Why is IT Site Hosting spend above its average this month?',
};

describe('getInsightsAICardRowContent', () => {
    it('returns undefined while the insights can still arrive', () => {
        // Given no insights yet, no failure and a connection
        // When the row content is resolved
        const content = getInsightsAICardRowContent(undefined, false, false);

        // Then it reports loading, so the dashboard keeps the row for the loader
        expect(content).toBeUndefined();
    });

    it.each([
        ['the request failed', true, false],
        ['the device is offline', false, true],
    ])('returns no cards when %s', (_reason, hasFailedToLoad, isOffline) => {
        // Given the insights can't arrive
        // When the row content is resolved
        const content = getInsightsAICardRowContent(undefined, hasFailedToLoad, isOffline);

        // Then it is empty, so the dashboard drops the row instead of loading forever
        expect(content).toEqual([]);
    });

    it('drops insights without a chip', () => {
        // Given an insight persisted from an older response that has only text
        const legacyInsight = createMock<AIInsight>({...INSIGHT, id: 'legacy', chip: undefined});

        // When the row content is resolved
        const content = getInsightsAICardRowContent([INSIGHT, legacyInsight], false, false);

        // Then only the card that can render is kept
        expect(content).toEqual([INSIGHT]);
    });
});
