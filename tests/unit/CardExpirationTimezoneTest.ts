/**
 * Verifies card expiration validation west of UTC, where the first of a month read as UTC midnight falls on the previous evening.
 * @jest-environment ./jest/TimezoneEnvironment.ts
 * @jest-environment-options {"timezone": "America/New_York"}
 */
import {isValidExpirationDate} from '@libs/ValidationUtils';

describe('Card expiration validation west of UTC', () => {
    afterEach(() => {
        jest.useRealTimers();
    });

    test.each(['12/26', '01/27'])('accepts %s on December 23, 2026', (expirationDate) => {
        // Given December 23, 2026 in America/New_York, where UTC midnight of the first of a month is still the evening before
        jest.useFakeTimers().setSystemTime(new Date(2026, 11, 23, 10));

        // When validating a card expiring this month or next month
        const isValid = isValidExpirationDate(expirationDate);

        // Then it is accepted
        expect(isValid).toBe(true);
    });
});
