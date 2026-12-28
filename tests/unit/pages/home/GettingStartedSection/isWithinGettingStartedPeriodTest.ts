import DateUtils from '@libs/DateUtils';

import isWithinGettingStartedPeriod from '@pages/home/GettingStartedSection/utils/isWithinGettingStartedPeriod';

import CONST from '@src/CONST';

const NOW = new Date('2026-12-01T17:00:00.000Z').getTime();
const MINUTE_MS = CONST.DATE.SECONDS_PER_MINUTE * CONST.MILLISECONDS_PER_SECOND;
const SIXTY_DAYS_MS = 60 * CONST.DATE.SECONDS_PER_DAY * CONST.MILLISECONDS_PER_SECOND;

describe('isWithinGettingStartedPeriod', () => {
    beforeEach(() => {
        jest.spyOn(Date, 'now').mockReturnValue(NOW);
    });

    afterEach(() => {
        jest.mocked(Date.now).mockRestore();
    });

    it.each([
        {description: 'has just started while the device clock is behind', start: NOW + MINUTE_MS, expected: true},
        {description: 'started exactly 60 days ago', start: NOW - SIXTY_DAYS_MS, expected: true},
        {description: 'started more than 60 days ago', start: NOW - SIXTY_DAYS_MS - MINUTE_MS, expected: false},
    ])('should return $expected when the period $description', ({start, expected}) => {
        // Given a start date in the format the server stores, at a known distance from the device clock
        const startDate = DateUtils.getDBTime(start);

        // When the period is checked
        const isWithinPeriod = isWithinGettingStartedPeriod(startDate);

        // Then only the 60-day end matters, because the server sets the start when the trial or workspace is created
        expect(isWithinPeriod).toBe(expected);
    });

    it.each([undefined, '', 'not a date'])('should return false when the start date is %p', (startDate) => {
        // Given an account without a usable start date
        // When the period is checked
        // Then it is over, because there is nothing to count the 60 days from
        expect(isWithinGettingStartedPeriod(startDate)).toBe(false);
    });
});
