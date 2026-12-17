import getSuggestionStatus from '@pages/home/SuggestedSection/getSuggestionStatus';

import {addDays} from 'date-fns';

const START = new Date('2026-12-01T10:00:00.000Z');

function daysLater(days: number) {
    return addDays(START, days);
}

describe('getSuggestionStatus', () => {
    it('treats a suggestion that never showed as new', () => {
        // Given no saved state
        // When the status is read
        // Then the suggestion can show and start its period
        expect(getSuggestionStatus(undefined, START)).toBe('new');
    });

    it('keeps a suggestion active for 30 days, then hides it', () => {
        // Given a suggestion shown once without interaction
        const state = {shownAt: START.toISOString(), timesShown: 1};

        // When the status is read inside and after its 30 days
        // Then it shows only inside them
        expect(getSuggestionStatus(state, daysLater(29))).toBe('active');
        expect(getSuggestionStatus(state, daysLater(30))).toBe('hidden');
    });

    it('hides a dismissed suggestion right away', () => {
        // Given a suggestion dismissed during its first period
        const state = {shownAt: START.toISOString(), dismissedAt: daysLater(2).toISOString(), timesShown: 1};

        // When the status is read the same day
        // Then it is hidden
        expect(getSuggestionStatus(state, daysLater(2))).toBe('hidden');
    });

    it('lets a dismissed suggestion show again 30 days after the dismissal', () => {
        // Given a suggestion dismissed during its first period
        const state = {shownAt: START.toISOString(), dismissedAt: daysLater(2).toISOString(), timesShown: 1};

        // When the status is read before and after 30 days from the dismissal
        // Then it can show again only after them
        expect(getSuggestionStatus(state, daysLater(31))).toBe('hidden');
        expect(getSuggestionStatus(state, daysLater(32))).toBe('new');
    });

    it('lets an expired suggestion show again 30 days after it expired', () => {
        // Given a suggestion that expired after its first period
        const state = {shownAt: START.toISOString(), timesShown: 1};

        // When the status is read 60 days after it showed
        // Then it can show again
        expect(getSuggestionStatus(state, daysLater(59))).toBe('hidden');
        expect(getSuggestionStatus(state, daysLater(60))).toBe('new');
    });

    it('keeps a suggestion that resurfaced active, even with a dismissal from its first period', () => {
        // Given a suggestion dismissed once and shown again
        const state = {shownAt: daysLater(40).toISOString(), dismissedAt: daysLater(2).toISOString(), timesShown: 2};

        // When the status is read during its second period
        // Then it shows
        expect(getSuggestionStatus(state, daysLater(41))).toBe('active');
    });

    it.each([
        ['dismissed again', {shownAt: daysLater(40).toISOString(), dismissedAt: daysLater(45).toISOString(), timesShown: 2}],
        ['expired again', {shownAt: daysLater(40).toISOString(), timesShown: 2}],
    ])('never shows a suggestion again once it is %s', (_label, state) => {
        // Given a suggestion that ended its second period
        // When the status is read long after
        // Then it stays hidden for good
        expect(getSuggestionStatus(state, daysLater(400))).toBe('hidden');
    });
});
