import {getDefaultCardFeed} from '@hooks/useCardFeedsForDisplay';

import type {CardFeedForDisplay} from '@libs/CardFeedUtils';

import CONST from '@src/CONST';

const amex: CardFeedForDisplay = {id: '42_gl1025', feed: 'gl1025', name: 'Amex cards', fundID: '42'};
const visa: CardFeedForDisplay = {id: '42_vcf', feed: 'vcf', name: 'Visa cards', fundID: '42'};
const expensify: CardFeedForDisplay = {id: '72_Expensify Card', feed: CONST.EXPENSIFY_CARD.BANK, name: 'Expensify Card', fundID: '72'};
const localeCompare = (a: string, b: string) => a.localeCompare(b);

describe('getDefaultCardFeed', () => {
    it('prefers the active workspace’s Expensify Card feed even when it has no active cards', () => {
        // Given both feeds belong to the active workspace, but only Amex has active cards
        const activeWorkspaceFeedIDs = new Set([amex.id, expensify.id]);
        const counts = {[amex.id]: 60};

        // When choosing the default
        const feed = getDefaultCardFeed([amex, expensify], activeWorkspaceFeedIDs, counts, localeCompare);

        // Then the workspace’s Expensify Card feed wins
        expect(feed).toBe(expensify);
    });

    it('ranks visible workspace company feeds ahead of a busier feed elsewhere', () => {
        // Given two active workspace feeds with different counts and a larger Expensify Card feed elsewhere
        const activeWorkspaceFeedIDs = new Set([amex.id, visa.id]);
        const counts = {[amex.id]: 1, [visa.id]: 3, [expensify.id]: 40};

        // When choosing the default
        const feed = getDefaultCardFeed([amex, visa, expensify], activeWorkspaceFeedIDs, counts, localeCompare);

        // Then the busiest active workspace feed wins
        expect(feed).toBe(visa);
    });

    it('ranks globally when none of the active workspace feeds are visible', () => {
        // Given the active workspace’s feed does not appear in the filter
        const activeWorkspaceFeedIDs = new Set([visa.id]);
        const counts = {[amex.id]: 90, [visa.id]: 500, [expensify.id]: 80};

        // When choosing from visible feeds
        const feed = getDefaultCardFeed([amex, expensify], activeWorkspaceFeedIDs, counts, localeCompare);

        // Then the most active visible feed wins
        expect(feed).toBe(amex);
    });

    it.each([0, 12])('prefers Expensify Card on a global tie at %i active cards', (count) => {
        // Given equally active feeds and no active workspace
        const counts = {[amex.id]: count, [expensify.id]: count};

        // When choosing the default
        const feed = getDefaultCardFeed([amex, expensify], new Set(), counts, localeCompare);

        // Then Expensify Card wins even if Amex sorts earlier
        expect(feed).toBe(expensify);
    });

    it('sorts ties between company feeds by their displayed names', () => {
        // Given the shared count has no active company cards
        const counts = {};

        // When choosing the default
        const feed = getDefaultCardFeed([visa, amex], new Set(), counts, localeCompare);

        // Then the first company feed alphabetically wins
        expect(feed).toBe(amex);
    });

    it('does not choose a feed when the filter has no options', () => {
        // Given a feed count with no matching option
        const counts = {[amex.id]: 3};

        // When choosing the default
        const feed = getDefaultCardFeed([], new Set(), counts, localeCompare);

        // Then the search stays without a Feed filter
        expect(feed).toBeUndefined();
    });
});
