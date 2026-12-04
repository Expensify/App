import formatBiggestChangePercentage from '@pages/Insights/details/formatBiggestChangePercentage';

import CONST from '@src/CONST';

const LOCALE = CONST.LOCALES.EN;

describe('formatBiggestChangePercentage', () => {
    it('shows a change under 100% with one decimal', () => {
        // Given spend of 112.34 against an average of 100
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(11234, 10000, LOCALE);

        // Then the decimal stays, since it matters at this size
        expect(percentage).toBe('+12.3%');
    });

    it('shows a change from 100% up as a whole number', () => {
        // Given spend of 947.30 against an average of 100
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(94730, 10000, LOCALE);

        // Then the decimal is dropped as noise
        expect(percentage).toBe('+847%');
    });

    it('shows -100% when the period has no spend against a positive average', () => {
        // Given no spend against an average of 100
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(0, 10000, LOCALE);

        // Then the drop is the whole average
        expect(percentage).toBe('-100%');
    });

    it('shows -99.9% when some spend is left but the drop rounds to -100%', () => {
        // Given 0.01 of spend against an average of 100, a drop of 99.99%
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(1, 10000, LOCALE);

        // Then it stops short of -100%, which means no spend
        expect(percentage).toBe('-99.9%');
    });

    it('shows -101% when a small refund makes the drop round to -100%', () => {
        // Given -0.02 of spend against an average of 100, a drop of 100.02%
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(-2, 10000, LOCALE);

        // Then it moves past -100%, which means no spend
        expect(percentage).toBe('-101%');
    });

    it('shows -100% for a drop that rounds to it from a negative average', () => {
        // Given -200.02 of spend against an average of -100, where -100% doesn't mean no spend
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(-20002, -10000, LOCALE);

        // Then it's rounded as usual
        expect(percentage).toBe('-100%');
    });

    it('shows a drop below -100% when refunds make the spend negative', () => {
        // Given -10 of spend against an average of 100
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(-1000, 10000, LOCALE);

        // Then the drop is shown as it is
        expect(percentage).toBe('-110%');
    });

    it('hides an increase of 1,000% or more', () => {
        // Given spend of 2,000 against an average of 100, a change of 1,900%
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(200000, 10000, LOCALE);

        // Then nothing is shown, since a percentage that large isn't useful
        expect(percentage).toBeUndefined();
    });

    it('hides a drop of 1,000% or more', () => {
        // Given refunds of 1,000 against an average of 100, a change of -1,100%
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(-100000, 10000, LOCALE);

        // Then nothing is shown, the same as for increases
        expect(percentage).toBeUndefined();
    });

    it('hides a change that rounds to 1,000%', () => {
        // Given spend of 1,099.60 against an average of 100, a change of 999.6%
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(109960, 10000, LOCALE);

        // Then nothing is shown, the same as for larger changes
        expect(percentage).toBeUndefined();
    });

    it('shows a change just under the cutoff', () => {
        // Given spend of 1,099.40 against an average of 100, a change of 999.4%
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(109940, 10000, LOCALE);

        // Then it rounds to a whole number below the cutoff
        expect(percentage).toBe('+999%');
    });

    it('hides a change from a zero average', () => {
        // Given spend against an average of 0
        // When the change is formatted
        const percentage = formatBiggestChangePercentage(10000, 0, LOCALE);

        // Then nothing is shown, since there's no average to compare against
        expect(percentage).toBeUndefined();
    });
});
