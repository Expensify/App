import type {RenderAPI} from '@testing-library/react-native';
import {renderHook} from '@testing-library/react-native';

import useReportIsArchived from '@hooks/useReportIsArchived';

import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import * as IOUUtils from '@src/libs/IOUUtils';
import * as ReportUtils from '@src/libs/ReportUtils';
import * as TransactionUtils from '@src/libs/TransactionUtils';
import {hasAnyTransactionWithoutRTERViolation} from '@src/libs/TransactionUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy, Report, ReportAction, ReportMetadata, ReportNameValuePairs, Transaction, TransactionViolations} from '@src/types/onyx';
import type {Participant} from '@src/types/onyx/IOU';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import initCurrencyListContext from '../utils/initCurrencyListContext';
import {getCurrencyDecimalsLocal} from '../utils/TestHelper';

const testDate = DateUtils.getDBTime();
const currentUserAccountID = 5;

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    navigationRef: {
        getCurrentRoute: jest.fn(() => undefined),
    },
}));

describe('IOUUtils', () => {
    describe('calculateAmount', () => {
        let currencyListProvider: RenderAPI;

        beforeEach(async () => {
            currencyListProvider = await initCurrencyListContext({keys: ONYXKEYS});
        });

        afterEach(async () => {
            currencyListProvider.unmount();
            await Onyx.clear();
        });

        test('103 JPY split among 3 participants including the default user should be [35, 34, 34]', () => {
            const participantsAccountIDs = [100, 101];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 10300, 'JPY', true, false, getCurrencyDecimalsLocal)).toBe(3500);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 10300, 'JPY', false, false, getCurrencyDecimalsLocal)).toBe(3400);
        });

        test('103 USD split among 3 participants including the default user should be [34.34, 34.33, 34.33]', () => {
            const participantsAccountIDs = [100, 101];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 10300, 'USD', true, false, getCurrencyDecimalsLocal)).toBe(3434);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 10300, 'USD', false, false, getCurrencyDecimalsLocal)).toBe(3433);
        });

        test('10 AFN split among 4 participants including the default user should be [1, 3, 3, 3]', () => {
            const participantsAccountIDs = [100, 101, 102];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 1000, 'AFN', true, false, getCurrencyDecimalsLocal)).toBe(100);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 1000, 'AFN', false, false, getCurrencyDecimalsLocal)).toBe(300);
        });

        test('10.12 USD split among 4 participants including the default user should be [2.53, 2.53, 2.53, 2.53]', () => {
            const participantsAccountIDs = [100, 101, 102];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 1012, 'USD', true, false, getCurrencyDecimalsLocal)).toBe(253);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 1012, 'USD', false, false, getCurrencyDecimalsLocal)).toBe(253);
        });

        test('10.12 USD split among 3 participants including the default user should be [3.38, 3.37, 3.37]', () => {
            const participantsAccountIDs = [100, 102];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 1012, 'USD', true, false, getCurrencyDecimalsLocal)).toBe(338);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 1012, 'USD', false, false, getCurrencyDecimalsLocal)).toBe(337);
        });

        test('0.02 USD split among 4 participants including the default user should be [-0.01, 0.01, 0.01, 0.01]', () => {
            const participantsAccountIDs = [100, 101, 102];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 2, 'USD', true, false, getCurrencyDecimalsLocal)).toBe(-1);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 2, 'USD', false, false, getCurrencyDecimalsLocal)).toBe(1);
        });

        test('1 RSD split among 3 participants including the default user should be [0.34, 0.33, 0.33]', () => {
            // RSD is a special case that we forced to have 2 decimals
            const participantsAccountIDs = [100, 101];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 100, 'RSD', true, false, getCurrencyDecimalsLocal)).toBe(34);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 100, 'RSD', false, false, getCurrencyDecimalsLocal)).toBe(33);
        });

        test('1 BHD split among 3 participants including the default user should be [0.34, 0.33, 0.33]', () => {
            // BHD has 3 decimal places, but it still produces parts with only 2 decimal places because of a backend limitation
            const participantsAccountIDs = [100, 101];
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 100, 'BHD', true, false, getCurrencyDecimalsLocal)).toBe(34);
            expect(IOUUtils.calculateAmount(participantsAccountIDs.length, 100, 'BHD', false, false, getCurrencyDecimalsLocal)).toBe(33);
        });

        describe('calculateAmount - floorToLast rounding', () => {
            test('Positive total: remainder added entirely to default user', () => {
                // $10.00 among 3 -> base 3.33, remainder 0.01 -> default gets 3.34
                const numberOfSplits = 2; // total participants = 3
                expect(IOUUtils.calculateAmount(numberOfSplits, 1000, 'USD', true, true, getCurrencyDecimalsLocal)).toBe(334);
                expect(IOUUtils.calculateAmount(numberOfSplits, 1000, 'USD', false, true, getCurrencyDecimalsLocal)).toBe(333);
            });

            test('Negative total: use ceil to move toward zero and remainder applied to default user', () => {
                // -$10.00 among 3 -> base -3.33 (ceil to -3333 subunits), remainder -0.01 -> default -3.34
                const numberOfSplits = 2;
                expect(IOUUtils.calculateAmount(numberOfSplits, -1000, 'USD', true, true, getCurrencyDecimalsLocal)).toBe(-334);
                expect(IOUUtils.calculateAmount(numberOfSplits, -1000, 'USD', false, true, getCurrencyDecimalsLocal)).toBe(-333);
            });
        });
    });

    describe('calculateSplitAmountFromPercentage', () => {
        test('Basic percentage calculation and rounding', () => {
            expect(IOUUtils.calculateSplitAmountFromPercentage(20000, 25)).toBe(5000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(199, 50)).toBe(100);
        });

        test('Handles decimal percentages', () => {
            expect(IOUUtils.calculateSplitAmountFromPercentage(10000, 7.7)).toBe(770);
            expect(IOUUtils.calculateSplitAmountFromPercentage(10000, 33.3)).toBe(3330);
            expect(IOUUtils.calculateSplitAmountFromPercentage(8900, 7.7)).toBe(685);
        });

        test('Supports negative and over-100 percentages for multi-split scenarios', () => {
            // Negative percentages (person owes money back to the group)
            expect(IOUUtils.calculateSplitAmountFromPercentage(20000, -10)).toBe(-2000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(20000, -25)).toBe(-5000);
            // Over-100 percentages (person pays more than their share)
            expect(IOUUtils.calculateSplitAmountFromPercentage(20000, 150)).toBe(30000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(20000, 125)).toBe(25000);
        });

        test('Preserves negative sign for negative amounts (negative expense splits)', () => {
            // When the original transaction is negative, split amounts should also be negative
            expect(IOUUtils.calculateSplitAmountFromPercentage(-20000, 25)).toBe(-5000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(-20000, 50)).toBe(-10000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(-10000, 33.3)).toBe(-3330);
            // Edge case: 0% results in 0 amount (not -0)
            expect(IOUUtils.calculateSplitAmountFromPercentage(-20000, 0)).toBe(0);
            // Full amount should also be negative
            expect(IOUUtils.calculateSplitAmountFromPercentage(-20000, 100)).toBe(-20000);
        });

        test('Handles negative percentages with negative amounts (double negative)', () => {
            // When both the amount and percentage are negative, the result is positive
            // This represents someone owing money back on a refund
            expect(IOUUtils.calculateSplitAmountFromPercentage(-20000, -25)).toBe(5000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(-10000, -50)).toBe(5000);
            expect(IOUUtils.calculateSplitAmountFromPercentage(-10000, -33.3)).toBe(3330);
        });
    });

    describe('calculateSplitPercentagesFromAmounts', () => {
        test('Equal amounts always have equal percentages', () => {
            // All equal amounts should get equal floored percentages
            const amounts = [33, 33, 35];
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, 101);

            // First two (equal amounts) should have equal percentages
            expect(percentages.at(0)).toBe(percentages.at(1));
            // Last one (larger) should have the remainder
            expect(percentages.at(2)).toBeGreaterThan(percentages.at(0) ?? 0);
            // Sum should be 100
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });

        test('Zero-amount splits stay at 0 percent', () => {
            // Splits with 0 amount should have 0% even when there is a remainder
            const amounts = [33, 33, 35, 0, 0];
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, 101);

            // Zero amounts should be 0%
            expect(percentages.at(3)).toBe(0);
            expect(percentages.at(4)).toBe(0);
            // First two (equal amounts) should have equal percentages
            expect(percentages.at(0)).toBe(percentages.at(1));
            // Sum should be 100
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });

        test('Returns percentages with one decimal place', () => {
            const totalInCents = 2300;
            const amounts = [766, 766, 768];
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, totalInCents);

            // First two equal amounts should have equal percentages
            expect(percentages.at(0)).toBe(percentages.at(1));
            // Percentages should have at most one decimal place
            for (const p of percentages) {
                expect(Math.round(p * 10) / 10).toBe(p);
            }
            // Sum should be 100
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });

        test('Handles zero or empty totals by returning zeros', () => {
            expect(IOUUtils.calculateSplitPercentagesFromAmounts([], 0)).toEqual([]);
            expect(IOUUtils.calculateSplitPercentagesFromAmounts([0, 0], 0)).toEqual([0, 0]);
        });

        test('Preserves sign for negative amounts in multi-split scenario', () => {
            const totalInCents = 10000;
            const amounts = [-2500, 7500, 5000]; // -25% + 75% + 50% = 100%
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, totalInCents);

            // First amount should be negative percentage
            expect(percentages.at(0)).toBe(-25);
            // Second amount should be positive
            expect(percentages.at(1)).toBe(75);
            // Third amount should be positive
            expect(percentages.at(2)).toBe(50);
            // Sum should be 100 (accounting for signs)
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });

        test('Handles all negative amounts with negative total', () => {
            const totalInCents = -2300;
            const amounts = [-766, -766, -768];
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, totalInCents);

            // When both total and amounts are negative (same sign), percentages should be positive
            expect(percentages.at(0)).toBeGreaterThan(0);
            expect(percentages.at(1)).toBeGreaterThan(0);
            expect(percentages.at(2)).toBeGreaterThan(0);

            // Equal amounts should have equal percentages
            expect(percentages.at(0)).toBe(percentages.at(1));
            // Sum should be 100
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });

        test('Returns floored percentages when split totals differ from original total', () => {
            const originalTotalInCents = 20000;
            const amounts = [10000, 10000, 5000]; // totals 25000, larger than original total
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, originalTotalInCents);

            // Each amount is expressed as floored percentage of the original total
            expect(percentages.at(0)).toBe(percentages.at(1)); // Equal amounts have equal percentages
            // The sum can exceed 100 when splits are over the original total
            expect(percentages.reduce((sum, current) => sum + current, 0)).toBe(125);
        });

        test('Produces normalized percentages for 13-way split of $89', () => {
            const totalInCents = 8900;
            const amounts = [684, 684, 684, 684, 684, 685, 685, 685, 685, 685, 685, 685, 685];
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, totalInCents);

            // All 684s (first 5) should have equal percentages
            const first5 = percentages.slice(0, 5);
            expect(new Set(first5).size).toBe(1);

            // All 685s except the last should have equal percentages
            const middle7 = percentages.slice(5, 12);
            expect(new Set(middle7).size).toBe(1);

            // Base percentage should be 7.6 (floored from 7.68-7.69)
            expect(first5.at(0)).toBe(7.6);

            // Sum should be 100
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });

        test('Produces normalized percentages for 12-way split of $22', () => {
            const totalInCents = 2200;
            const amounts = [183, 183, 183, 183, 183, 183, 183, 183, 184, 184, 184, 184];
            const percentages = IOUUtils.calculateSplitPercentagesFromAmounts(amounts, totalInCents);

            // All 183s (first 8) should have equal percentages
            const first8 = percentages.slice(0, 8);
            expect(new Set(first8).size).toBe(1);

            // All 184s except the last should have equal percentages
            const middle3 = percentages.slice(8, 11);
            expect(new Set(middle3).size).toBe(1);

            // Base percentage should be 8.3 (floored from 8.31-8.36)
            expect(first8.at(0)).toBe(8.3);

            // Sum should be 100
            expect(Math.round(percentages.reduce((sum, p) => sum + p, 0) * 10) / 10).toBe(100);
        });
    });

    describe('insertTagIntoTransactionTagsString', () => {
        test('Inserting a tag into tag string should update the tag', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString(':NY:Texas', 'California', 2, true)).toBe(':NY:California');
        });

        test('Inserting a tag into an index with no tags should update the tag', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('::California', 'NY', 1, true)).toBe(':NY:California');
        });

        test('Inserting a tag with colon in name into tag string should keep the colon in tag', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('East:NY:California', 'City \\: \\:', 1, true)).toBe('East:City \\: \\::California');
        });

        test('Remove a tag from tagString', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('East:City \\: \\::California', '', 1, true)).toBe('East::California');
        });

        test('Return single tag directly when hasMultipleTagLists is false', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('East:NY:California', 'NewTag', 1, false)).toBe('NewTag');
        });

        test('Return multiple tags when hasMultipleTagLists is true', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('East:NY:California', 'NewTag', 1, true)).toBe('East:NewTag:California');
        });

        test('Should not produce a leading colon when transactionTags is empty and tagIndex > 0', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('', 'Alpha', 1, true)).toBe(':Alpha');
        });

        test('Should produce correct result when transactionTags is empty and tagIndex is 0', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('', 'Alpha', 0, true)).toBe('Alpha');
        });

        test('Should fill sparse slots when tagIndex exceeds current array length', () => {
            expect(IOUUtils.insertTagIntoTransactionTagsString('First', 'Third', 2, true)).toBe('First::Third');
        });

        test('Should drop values for tag lists the policy no longer has', () => {
            // Given an expense tagged while the policy had 3 tag lists, and the policy now has only 2,
            // so the third value can never be edited and keeps the expense flagged as having an invalid tag
            const transactionTags = '777 Accounting/Finance:150 CCI:150 CCI';
            const tagListCount = 2;

            // When the user edits the second tag
            const result = IOUUtils.insertTagIntoTransactionTagsString(transactionTags, '200 HQ', 1, true, tagListCount);

            // Then only the 2 current tag lists keep a value, which clears the stale third value
            expect(result).toBe('777 Accounting/Finance:200 HQ');
        });

        test('Should drop the last value when a middle tag list was removed, leaving the shifted value editable', () => {
            // Given an expense tagged with lists A:B:C after list B was removed. The tag string is positional,
            // so B's value now sits in C's slot and C's value sits beyond the 2 remaining lists
            const transactionTags = 'a:b:c';
            const tagListCount = 2;

            // When the user edits the first tag
            const result = IOUUtils.insertTagIntoTransactionTagsString(transactionTags, 'a2', 0, true, tagListCount);

            // Then the value beyond the remaining lists is dropped and the shifted value stays in a visible slot,
            // where it shows as invalid and the user can replace it
            expect(result).toBe('a2:b');
        });

        test('Should keep every value when the tag list count is unknown', () => {
            // Given a tag string with 3 values and no reliable tag list count, because the policy's tags have not finished loading
            const transactionTags = 'East:NY:California';

            // When the user edits the second tag without a count, or with a count of 0
            const resultWithoutCount = IOUUtils.insertTagIntoTransactionTagsString(transactionTags, 'NewTag', 1, true);
            const resultWithZeroCount = IOUUtils.insertTagIntoTransactionTagsString(transactionTags, 'NewTag', 1, true, 0);

            // Then no value is dropped, since a partial tag collection must not discard valid tags
            expect(resultWithoutCount).toBe('East:NewTag:California');
            expect(resultWithZeroCount).toBe('East:NewTag:California');
        });

        test('Should keep every value when the tag string fits the tag list count', () => {
            // Given a policy with 3 tag lists and an expense that only has the first 2 set
            const transactionTags = 'East:NY';

            // When the user sets the third tag
            const result = IOUUtils.insertTagIntoTransactionTagsString(transactionTags, 'California', 2, true, 3);

            // Then all 3 values are kept, since truncation only applies to values beyond the policy's tag lists
            expect(result).toBe('East:NY:California');
        });
    });
});

describe('isValidMoneyRequestType', () => {
    test('Return true for valid iou type', () => {
        for (const iouType of Object.values(CONST.IOU.TYPE)) {
            expect(IOUUtils.isValidMoneyRequestType(iouType)).toBe(true);
        }
    });

    test('Return false for invalid iou type', () => {
        expect(IOUUtils.isValidMoneyRequestType('money')).toBe(false);
    });
});

describe('getNonDeprecatedIOUType', () => {
    test('Resolves the deprecated OldDot aliases', () => {
        expect(IOUUtils.getNonDeprecatedIOUType(CONST.IOU.TYPE.REQUEST)).toBe(CONST.IOU.TYPE.SUBMIT);
        expect(IOUUtils.getNonDeprecatedIOUType(CONST.IOU.TYPE.SEND)).toBe(CONST.IOU.TYPE.PAY);
    });

    test('Leaves every other iou type untouched', () => {
        for (const iouType of Object.values(CONST.IOU.TYPE)) {
            if (iouType === CONST.IOU.TYPE.REQUEST || iouType === CONST.IOU.TYPE.SEND) {
                continue;
            }
            expect(IOUUtils.getNonDeprecatedIOUType(iouType)).toBe(iouType);
        }
    });
});

describe('hasRTERWithoutViolation', () => {
    test('Return true if there is at least one rter without violation in transactionViolations with given transactionIDs.', async () => {
        const transactionIDWithViolation = 1;
        const transactionIDWithoutViolation = 2;
        const currentReportId = '';
        const transactionWithViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: currentReportId,
        };
        const transactionWithoutViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithoutViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: currentReportId,
        };
        const transactionViolations = `transactionViolations_${transactionIDWithViolation}`;
        const violations: OnyxCollection<TransactionViolations> = {
            [transactionViolations]: [
                {
                    type: 'warning',
                    name: 'rter',
                    data: {
                        tooltip: "Personal Cards: Fix your card from Account Settings. Corporate Cards: ask your Expensify admin to fix your company's card connection.",
                        rterType: 'brokenCardConnection',
                    },
                    showInReview: true,
                },
            ],
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithViolation}`, transactionWithViolation);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithoutViolation}`, transactionWithoutViolation);
        expect(hasAnyTransactionWithoutRTERViolation([transactionWithoutViolation, transactionWithViolation], violations, '', CONST.DEFAULT_NUMBER_ID, undefined, undefined, undefined)).toBe(
            true,
        );
    });

    test('Return false if there is no rter without violation in all transactionViolations with given transactionIDs.', async () => {
        const transactionIDWithViolation = 1;
        const currentReportId = '';
        const transactionWithViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: currentReportId,
        };
        const transactionViolations = `transactionViolations_${transactionIDWithViolation}`;
        const violations: OnyxCollection<TransactionViolations> = {
            [transactionViolations]: [
                {
                    type: 'warning',
                    name: 'rter',
                    data: {
                        tooltip: "Personal Cards: Fix your card from Account Settings. Corporate Cards: ask your Expensify admin to fix your company's card connection.",
                        rterType: 'brokenCardConnection',
                    },
                    showInReview: true,
                },
            ],
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithViolation}`, transactionWithViolation);
        expect(hasAnyTransactionWithoutRTERViolation([transactionWithViolation], violations, '', CONST.DEFAULT_NUMBER_ID, undefined, undefined, undefined)).toBe(false);
    });
});

describe('canSubmitReport', () => {
    test('Return true if report can be submitted', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        const fakePolicy: Policy = {
            ...createRandomPolicy(6),
            ownerAccountID: currentUserAccountID,
            areRulesEnabled: true,
            preventSelfApproval: false,
            autoReportingFrequency: 'immediate',
            harvesting: {
                enabled: false,
            },
        };
        const expenseReport: Report = {
            ...createRandomReport(6, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            policyID: fakePolicy.id,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const transactionIDWithViolation = 1;
        const transactionIDWithoutViolation = 2;
        const transactionWithViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: expenseReport?.reportID,
        };
        const transactionWithoutViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithoutViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: expenseReport?.reportID,
        };
        const transactionViolations = `transactionViolations_${transactionIDWithViolation}`;
        const violations: OnyxCollection<TransactionViolations> = {
            [transactionViolations]: [
                {
                    type: 'warning',
                    name: 'rter',
                    data: {
                        tooltip: "Personal Cards: Fix your card from Account Settings. Corporate Cards: ask your Expensify admin to fix your company's card connection.",
                        rterType: 'brokenCardConnection',
                    },
                    showInReview: true,
                },
            ],
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithViolation}`, transactionWithViolation);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithoutViolation}`, transactionWithoutViolation);
        expect(ReportUtils.canSubmitReport(expenseReport, undefined, fakePolicy, [transactionWithViolation, transactionWithoutViolation], violations, false, '', currentUserAccountID)).toBe(
            true,
        );
    });

    test('Return true if report can be submitted after being reopened', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        const fakePolicy: Policy = {
            ...createRandomPolicy(6),
            ownerAccountID: currentUserAccountID,
            areRulesEnabled: true,
            preventSelfApproval: false,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT,
            harvesting: {
                enabled: false,
            },
        };
        const expenseReport: Report = {
            ...createRandomReport(6, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            policyID: fakePolicy.id,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReport.reportID}`, {
            [expenseReport.reportID]: {
                actionName: CONST.REPORT.ACTIONS.TYPE.REOPENED,
            },
        });

        const transactionIDWithViolation = 1;
        const transactionIDWithoutViolation = 2;
        const transactionWithViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: expenseReport?.reportID,
        };
        const transactionWithoutViolation: Transaction = {
            ...createRandomTransaction(transactionIDWithoutViolation),
            category: '',
            tag: '',
            created: testDate,
            reportID: expenseReport?.reportID,
        };
        const transactionViolations = `transactionViolations_${transactionIDWithViolation}`;
        const violations: OnyxCollection<TransactionViolations> = {
            [transactionViolations]: [
                {
                    type: 'warning',
                    name: 'rter',
                    data: {
                        tooltip: "Personal Cards: Fix your card from Account Settings. Corporate Cards: ask your Expensify admin to fix your company's card connection.",
                        rterType: 'brokenCardConnection',
                    },
                    showInReview: true,
                },
            ],
        };

        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithViolation}`, transactionWithViolation);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionIDWithoutViolation}`, transactionWithoutViolation);
        expect(ReportUtils.canSubmitReport(expenseReport, undefined, fakePolicy, [transactionWithViolation, transactionWithoutViolation], violations, false, '', currentUserAccountID)).toBe(
            true,
        );
    });

    test('Return false if report can not be submitted', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        const fakePolicy: Policy = {
            ...createRandomPolicy(6),
            ownerAccountID: currentUserAccountID,
            areRulesEnabled: true,
            preventSelfApproval: false,
        };
        const expenseReport: Report = {
            ...createRandomReport(6, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            policyID: fakePolicy.id,
        };

        expect(ReportUtils.canSubmitReport(expenseReport, undefined, fakePolicy, [], undefined, false, '', currentUserAccountID)).toBe(false);
    });

    it('returns false if the report is archived', async () => {
        const policy: Policy = {
            ...createRandomPolicy(7),
            ownerAccountID: currentUserAccountID,
            areRulesEnabled: true,
            preventSelfApproval: false,
        };
        const report: Report = {
            ...createRandomReport(7, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            policyID: policy.id,
        };

        // This is what indicates that a report is archived (see ReportUtils.isArchivedReport())
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`, {
            private_isArchived: new Date().toString(),
        });

        // Simulate how components call canModifyTask() by using the hook useReportIsArchived() to see if the report is archived
        const {result: isReportArchived} = renderHook(() => useReportIsArchived(report?.reportID));
        expect(ReportUtils.canSubmitReport(report, undefined, policy, [], undefined, isReportArchived.current, '', currentUserAccountID)).toBe(false);
    });

    it('returns false when SmartScan failed with missing fields before violation is written', async () => {
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID});
        const policy: Policy = {
            ...createRandomPolicy(8),
            ownerAccountID: currentUserAccountID,
            areRulesEnabled: true,
            preventSelfApproval: false,
            autoReportingFrequency: CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE,
            harvesting: {enabled: false},
        };
        const report: Report = {
            ...createRandomReport(8, undefined),
            type: CONST.REPORT.TYPE.EXPENSE,
            managerID: currentUserAccountID,
            ownerAccountID: currentUserAccountID,
            policyID: policy.id,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };

        const transaction: Transaction = {
            ...createRandomTransaction(1),
            reportID: report.reportID,
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            merchant: 'Coffee',
            created: '',
            amount: 100,
        };

        expect(ReportUtils.canSubmitReport(report, undefined, policy, [transaction], undefined, false, '', currentUserAccountID)).toBe(false);
    });
});

describe('Check valid amount for IOU/Expense request', () => {
    test('IOU amount should be positive', () => {
        const iouReport = ReportUtils.buildOptimisticIOUReport(1, 2, 100, '1', 'USD', getCurrencyDecimalsLocal);
        const iouTransaction = TransactionUtils.buildOptimisticTransaction({
            transactionParams: {
                amount: 100,
                currency: 'USD',
                reportID: iouReport.reportID,
            },
        });
        const iouAmount = TransactionUtils.getAmount(iouTransaction, false, false);
        expect(iouAmount).toBeGreaterThan(0);
    });

    test('Expense amount should be negative', () => {
        const expenseReport = ReportUtils.buildOptimisticExpenseReport({
            personalDetailsByLogins: {},
            rules: undefined,
            getCurrencyDecimals: getCurrencyDecimalsLocal,
            chatReportID: '212',
            policyID: '123',
            payeeAccountID: 100,
            total: 122,
            currency: 'USD',
            isASAPSubmitBetaEnabled: true,
        });
        const expenseTransaction = TransactionUtils.buildOptimisticTransaction({
            transactionParams: {
                amount: 100,
                currency: 'USD',
                reportID: expenseReport.reportID,
            },
        });
        const expenseAmount = TransactionUtils.getAmount(expenseTransaction, true, false);
        expect(expenseAmount).toBeLessThan(0);
    });

    test('Unreported expense amount should retain negative sign', () => {
        const unreportedTransaction = TransactionUtils.buildOptimisticTransaction({
            transactionParams: {
                amount: 100,
                currency: 'USD',
                reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            },
        });
        const unreportedAmount = TransactionUtils.getAmount(unreportedTransaction, true, false);
        expect(unreportedAmount).toBeLessThan(0);
    });
});

describe('navigateToConfirmationPage', () => {
    const transactionID = '123';
    const reportID = '444';

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should navigate to confirmation step with SUBMIT iouType when iouType is REQUEST', () => {
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.REQUEST, transactionID, reportID, undefined);

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, transactionID, reportID, undefined));
    });

    it('should navigate to confirmation step with SEND iouType when iouType is SEND and from ManualDistanceRequest', () => {
        const backToReport = '111';
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.SEND, transactionID, reportID, backToReport, false, undefined, true);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SEND, transactionID, reportID, backToReport),
        );
    });

    it('should navigate to confirmation step with PAY iouType when iouType is SEND and not from ManualDistanceRequest', () => {
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.SEND, transactionID, reportID, undefined, false, undefined, false);

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.PAY, transactionID, reportID));
    });

    it('should navigate to confirmation step with reportIDParam if provided in default case', () => {
        const reportIDParam = '555';
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.TRACK, transactionID, reportID, undefined, false, reportIDParam);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.TRACK, transactionID, reportIDParam, undefined),
        );
    });

    it('should navigate to confirmation step with SUBMIT iouType when iouType is CREATE', () => {
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.CREATE, transactionID, reportID, undefined);

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, transactionID, reportID, undefined));
    });

    it('should use reportIDParam when iouType is CREATE and reportIDParam is provided', () => {
        const reportIDParam = '555';
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.CREATE, transactionID, reportID, undefined, false, reportIDParam);

        expect(Navigation.navigate).toHaveBeenCalledWith(
            ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, transactionID, reportIDParam, undefined),
        );
    });

    it('should navigate to confirmation step with provided iouType directly when shouldNavigateToSubmit = false in default case', () => {
        IOUUtils.navigateToConfirmationPage(CONST.IOU.TYPE.TRACK, transactionID, reportID, undefined, false);

        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.TRACK, transactionID, reportID, undefined));
    });
});

describe('canApproveIOU', () => {
    const REPORT_ID = '1';
    const CURRENT_USER_EMAIL = 'test@email.com';

    beforeEach(async () => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: CURRENT_USER_EMAIL});
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    it('should return true for DEW policy report without pending approval', async () => {
        // Given a submitted expense report on a DEW policy without any pending approval action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: currentUserAccountID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });

        const reportMetadata: ReportMetadata = {};

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            transactionID: '123',
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When checking if approve action is available
        // Then it should return true because DEW approval is not in progress
        expect(ReportUtils.canApproveIOU(report, policy, reportMetadata, currentUserAccountID, [transaction])).toBe(true);
    });

    it('should return false for DEW policy report with pending approval', async () => {
        // Given a submitted expense report on a DEW policy with a pending approval action
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: currentUserAccountID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
        });

        const reportMetadata: ReportMetadata = {
            pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
        };

        const transaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            transactionID: '123',
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When checking if approve action is available while DEW approval is pending
        // Then it should return false because DEW is already processing an approval
        expect(ReportUtils.canApproveIOU(report, policy, reportMetadata, currentUserAccountID, [transaction])).toBe(false);
    });

    it('only blocks failed-scan approval while the amount is missing, not the merchant', async () => {
        // Given a submitted expense report whose only expense failed SmartScan and has no amount
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: currentUserAccountID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        const scanFailedTransaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            transactionID: '123',
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {source: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            amount: 0,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When checking if approve action is available
        // Then it should return false because there is nothing the approver can approve until the missing fields are filled in
        expect(ReportUtils.canApproveIOU(report, policy, {}, currentUserAccountID, [scanFailedTransaction])).toBe(false);
        expect(ReportUtils.canApproveExpenseReport(report, [scanFailedTransaction], currentUserAccountID, {}, policy)).toBe(false);

        // When the amount is entered but the merchant is cleared, the receipt can remain failed
        for (const amountFields of [{amount: -1000}, {amount: 0, modifiedAmount: -1000}]) {
            const corrected = {...scanFailedTransaction, ...amountFields, merchant: ''};

            // Then both approval entry points allow the known-value expense
            expect(ReportUtils.canApproveIOU(report, policy, {}, currentUserAccountID, [corrected])).toBe(true);
            expect(ReportUtils.canApproveExpenseReport(report, [corrected], currentUserAccountID, {}, policy)).toBe(true);
        }
    });

    it('should return true when a report mixes a complete expense with an expense that failed SmartScan', async () => {
        // Given a submitted expense report with one complete expense and one expense that failed SmartScan
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: currentUserAccountID,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: currentUserAccountID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            approver: CURRENT_USER_EMAIL,
            approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
        });

        const completeTransaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            transactionID: '123',
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
        });
        const scanFailedTransaction = createMock<Transaction>({
            reportID: `${REPORT_ID}`,
            transactionID: '456',
            iouRequestType: CONST.IOU.REQUEST_TYPE.SCAN,
            receipt: {source: 'receipt.jpg', state: CONST.IOU.RECEIPT_STATE.SCAN_FAILED},
            amount: 0,
            merchant: 'Merchant',
            created: '2025-01-01',
        });

        // When checking if approve action is available
        // Then it should return true because one expense that still needs fixing shouldn't block approving the complete one
        expect(ReportUtils.canApproveIOU(report, policy, {}, currentUserAccountID, [completeTransaction, scanFailedTransaction])).toBe(true);
    });

    it('should return true for Submit workspace report when user is manager', async () => {
        const report: Report = {
            ...createRandomReport(Number(REPORT_ID), undefined),
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 999,
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            managerID: currentUserAccountID,
        };
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);

        const policy: Policy = {
            ...createRandomPolicy(1, CONST.POLICY.TYPE.SUBMIT),
            approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
        };

        const transaction: Transaction = {
            ...createRandomTransaction(123),
            reportID: REPORT_ID,
            amount: 10,
            merchant: 'Merchant',
            created: '2025-01-01',
            status: undefined,
        };

        expect(ReportUtils.canApproveIOU(report, policy, {}, currentUserAccountID, [transaction])).toBe(true);
    });

    it('should return false for non-expense report', async () => {
        // Given a non-expense report
        const report = createMock<Report>({
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            ownerAccountID: currentUserAccountID,
        });

        const policy = createMock<Policy>({
            type: CONST.POLICY.TYPE.TEAM,
            approver: CURRENT_USER_EMAIL,
        });

        const reportMetadata: ReportMetadata = {};

        // Then canApproveIOU should return false
        expect(ReportUtils.canApproveIOU(report, policy, reportMetadata, currentUserAccountID, [])).toBe(false);
    });
});

describe('getExistingTransactionID', () => {
    test('should return undefined when linkedTrackedExpenseReportAction is undefined', () => {
        expect(IOUUtils.getExistingTransactionID(undefined)).toBeUndefined();
    });

    test('should return undefined when reportAction is not a money request action', () => {
        const nonMoneyRequestAction = createMock<ReportAction>({
            reportActionID: 'action1',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '',
            message: [],
        });

        expect(IOUUtils.getExistingTransactionID(nonMoneyRequestAction)).toBeUndefined();
    });

    test('should return IOUTransactionID from a valid money request action', () => {
        const moneyRequestAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>({
            reportActionID: 'action1',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            created: '',
            reportID: 'report456',
            originalMessage: {
                IOUTransactionID: 'txn123',
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
        });

        expect(IOUUtils.getExistingTransactionID(moneyRequestAction)).toBe('txn123');
    });

    describe('resolveOptimisticChatReportID', () => {
        it('should return existing report ID when report has a reportID', () => {
            const existingReport = {reportID: 'existing-123'} as Report;
            const result = IOUUtils.resolveOptimisticChatReportID([1, 2], existingReport);

            expect(result.chatReportID).toBe('existing-123');
            expect(result.optimisticChatReportID).toBeUndefined();
        });

        it('should generate optimistic ID when no existing report is provided', () => {
            const result = IOUUtils.resolveOptimisticChatReportID([1, 2]);

            expect(result.optimisticChatReportID).toBeDefined();
            expect(result.chatReportID).toBe(result.optimisticChatReportID);
        });

        it('should generate optimistic ID when existing report has no reportID', () => {
            const emptyReport = createMock<Report>({});
            const result = IOUUtils.resolveOptimisticChatReportID([1, 2], emptyReport);

            expect(result.optimisticChatReportID).toBeDefined();
            expect(result.chatReportID).toBe(result.optimisticChatReportID);
        });

        it('should return consistent chatReportID that is always defined', () => {
            const result1 = IOUUtils.resolveOptimisticChatReportID([1, 2], {reportID: 'report-1'} as Report);
            const result2 = IOUUtils.resolveOptimisticChatReportID([1, 2]);

            expect(result1.chatReportID).toBeDefined();
            expect(result2.chatReportID).toBeDefined();
        });

        it('should use the preferred optimistic ID when no existing report is found', () => {
            // Given a new chat whose caller already reserved an optimistic report ID
            // When chat resolution cannot find an existing report
            const result = IOUUtils.resolveOptimisticChatReportID([100001, 100002], undefined, 'preferred-123');

            // Then the reserved ID is reused so related optimistic data stays aligned
            expect(result.chatReportID).toBe('preferred-123');
            expect(result.optimisticChatReportID).toBe('preferred-123');
        });

        it('should prefer an existing report over the preferred optimistic ID', () => {
            // Given both an existing chat and a caller-reserved optimistic ID
            const existingReport = {reportID: 'existing-123'} as Report;
            // When chat resolution chooses the report identity
            const result = IOUUtils.resolveOptimisticChatReportID([1, 2], existingReport, 'preferred-123');

            // Then the persisted chat wins because no optimistic replacement is needed
            expect(result.chatReportID).toBe('existing-123');
            expect(result.optimisticChatReportID).toBeUndefined();
        });
    });

    describe('resolveReportForMoneyRequest', () => {
        const policyForResolve: Policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM, 'Resolve Test Policy'), id: 'resolve-policy'};
        const nonArchivedReportNameValuePair: ReportNameValuePairs = {};

        afterEach(() => {
            jest.restoreAllMocks();
        });

        const makeOutstandingReport = (reportID: string): Report => ({
            ...createRandomReport(Number(reportID), undefined),
            reportID,
            policyID: policyForResolve.id,
            type: CONST.REPORT.TYPE.EXPENSE,
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        });

        const makeRouteReport = (reportID: string): Report => ({
            ...createRandomReport(Number(reportID), undefined),
            reportID,
            policyID: policyForResolve.id,
            type: CONST.REPORT.TYPE.CHAT,
        });

        const makeTransaction = (reportID: string): Transaction => ({...createRandomTransaction(Number(reportID)), reportID});

        it('returns undefined when the transaction is unreported', () => {
            const transaction = makeTransaction(CONST.REPORT.UNREPORTED_REPORT_ID);
            const transactionReport = makeOutstandingReport('500');
            const routeReport = makeRouteReport('100');
            expect(
                IOUUtils.resolveReportForMoneyRequest({
                    transaction,
                    transactionReport,
                    routeReport,
                    reportNameValuePair: nonArchivedReportNameValuePair,
                    rules: undefined,
                }),
            ).toBeUndefined();
        });

        it('returns the picked report when canAddTransaction allows it (user-selected report wins)', () => {
            const transaction = makeTransaction('500');
            const transactionReport = makeOutstandingReport('500');
            const routeReport = makeRouteReport('100');
            jest.spyOn(ReportUtils, 'canAddTransaction').mockReturnValue(true);
            expect(
                IOUUtils.resolveReportForMoneyRequest({
                    transaction,
                    transactionReport,
                    routeReport,
                    reportNameValuePair: nonArchivedReportNameValuePair,
                    rules: undefined,
                })?.reportID,
            ).toBe('500');
        });

        it('returns undefined when canAddTransaction rejects the picked report (e.g. archived)', () => {
            const transaction = makeTransaction('500');
            const transactionReport = makeOutstandingReport('500');
            const routeReport = makeRouteReport('100');
            const reportNameValuePair: ReportNameValuePairs = {private_isArchived: testDate};
            jest.spyOn(ReportUtils, 'canAddTransaction').mockReturnValue(false);

            expect(IOUUtils.resolveReportForMoneyRequest({transaction, transactionReport, routeReport, reportNameValuePair, rules: undefined})).toBeUndefined();
        });

        it('returns undefined when canAddTransaction rejects the picked report and it differs from the route (forces a new optimistic IOU)', () => {
            const transaction = makeTransaction('500');
            const nonOutstandingPick: Report = {
                ...makeOutstandingReport('500'),
                policyID: 'someOtherPolicy',
            };
            const routeReport = makeRouteReport('100');
            jest.spyOn(ReportUtils, 'canAddTransaction').mockReturnValue(false);
            expect(
                IOUUtils.resolveReportForMoneyRequest({
                    transaction,
                    transactionReport: nonOutstandingPick,
                    routeReport,
                    reportNameValuePair: nonArchivedReportNameValuePair,
                    rules: undefined,
                }),
            ).toBeUndefined();
        });

        it('returns the route report when no different transaction report has been picked', () => {
            const transaction = makeTransaction('100');
            const transactionReport = makeRouteReport('100');
            const routeReport = makeRouteReport('100');
            expect(
                IOUUtils.resolveReportForMoneyRequest({
                    transaction,
                    transactionReport,
                    routeReport,
                    reportNameValuePair: nonArchivedReportNameValuePair,
                    rules: undefined,
                })?.reportID,
            ).toBe('100');
        });

        it('falls back to the transaction report when no route report exists (the !routeReport branch)', () => {
            const transaction = makeTransaction('500');
            const transactionReport = makeOutstandingReport('500');
            jest.spyOn(ReportUtils, 'canAddTransaction').mockReturnValue(true);
            expect(
                IOUUtils.resolveReportForMoneyRequest({
                    transaction,
                    transactionReport,
                    routeReport: undefined,
                    reportNameValuePair: nonArchivedReportNameValuePair,
                    rules: undefined,
                })?.reportID,
            ).toBe('500');
        });

        it('returns the picked submitted report when canAddTransaction allows it (harvesting disabled no longer blocks)', () => {
            const transaction = makeTransaction('500');
            const processingPick: Report = {
                ...makeOutstandingReport('500'),
                stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
            };
            const routeReport = makeRouteReport('100');
            jest.spyOn(ReportUtils, 'canAddTransaction').mockReturnValue(true);

            expect(
                IOUUtils.resolveReportForMoneyRequest({
                    transaction,
                    transactionReport: processingPick,
                    routeReport,
                    reportNameValuePair: nonArchivedReportNameValuePair,
                    rules: undefined,
                })?.reportID,
            ).toBe('500');
        });
    });

    describe('updateIOUOwnerAndTotal', () => {
        const baseIOUReport = {
            reportID: '1',
            currency: 'USD',
            ownerAccountID: 1,
            managerID: 2,
            total: 5000,
            unheldTotal: 5000,
            reimbursableTotal: 5000,
            unheldReimbursableTotal: 5000,
            chatReportID: '0',
            stateNum: 1,
            statusNum: 1,
        } as Report;

        test('mirrors total update onto reimbursableTotal when actor is the owner adding amount', () => {
            const updated = IOUUtils.updateIOUOwnerAndTotal(baseIOUReport, 1, 2000, 'USD');
            expect(updated?.total).toBe(7000);
            expect(updated?.reimbursableTotal).toBe(7000);
            expect(updated?.unheldTotal).toBe(7000);
            expect(updated?.unheldReimbursableTotal).toBe(7000);
        });

        test('mirrors total update onto reimbursableTotal when actor is the manager (subtracts)', () => {
            const updated = IOUUtils.updateIOUOwnerAndTotal(baseIOUReport, 2, 2000, 'USD');
            expect(updated?.total).toBe(3000);
            expect(updated?.reimbursableTotal).toBe(3000);
            expect(updated?.unheldTotal).toBe(3000);
            expect(updated?.unheldReimbursableTotal).toBe(3000);
        });

        test('mirrors total update onto reimbursableTotal when deleting an expense by the owner', () => {
            const updated = IOUUtils.updateIOUOwnerAndTotal(baseIOUReport, 1, 1500, 'USD', true);
            expect(updated?.total).toBe(3500);
            expect(updated?.reimbursableTotal).toBe(3500);
        });

        test('flips reimbursableTotal sign when total goes negative and owner/manager swap', () => {
            const smallReport = {...baseIOUReport, total: 1000, reimbursableTotal: 1000, unheldTotal: 1000, unheldReimbursableTotal: 1000};
            // Manager subtracts a larger amount than the report total, flipping the sign
            const updated = IOUUtils.updateIOUOwnerAndTotal(smallReport, 2, 2500, 'USD');
            expect(updated?.ownerAccountID).toBe(2);
            expect(updated?.managerID).toBe(1);
            expect(updated?.total).toBe(1500);
            expect(updated?.reimbursableTotal).toBe(1500);
            expect(updated?.unheldTotal).toBe(1500);
            expect(updated?.unheldReimbursableTotal).toBe(1500);
        });

        test('seeds reimbursableTotal from total when the freshly tracked field is missing', () => {
            // Older locally cached IOU reports will not have reimbursableTotal yet, so the helper should
            // start from total and apply the diff there.
            const legacyReport = {...baseIOUReport, reimbursableTotal: undefined, unheldReimbursableTotal: undefined} as Report;
            const updated = IOUUtils.updateIOUOwnerAndTotal(legacyReport, 1, 1000, 'USD');
            expect(updated?.total).toBe(6000);
            expect(updated?.reimbursableTotal).toBe(6000);
            expect(updated?.unheldReimbursableTotal).toBe(6000);
        });

        test('skips the unheld mirror when the transaction is on hold', () => {
            const updated = IOUUtils.updateIOUOwnerAndTotal(baseIOUReport, 1, 2000, 'USD', false, false, true);
            expect(updated?.total).toBe(7000);
            expect(updated?.reimbursableTotal).toBe(7000);
            // unheld values should not change because the transaction is on hold
            expect(updated?.unheldTotal).toBe(5000);
            expect(updated?.unheldReimbursableTotal).toBe(5000);
        });
    });
});

describe('isP2PRecipient', () => {
    const CURRENT_USER_ACCOUNT_ID = 1;

    it('returns true for another user', () => {
        // Given a participant that is another user
        const participant = {accountID: 2, isPolicyExpenseChat: false};

        // When checking whether the expense goes 1:1 to that user
        // Then it does, so the expense can't hold a negative amount
        expect(IOUUtils.isP2PRecipient(participant, CURRENT_USER_ACCOUNT_ID)).toBe(true);
    });
});

describe('isParticipantP2P', () => {
    it('should return true for P2P participant with accountID and isPolicyExpenseChat false', () => {
        const participant = {
            accountID: 123,
            isPolicyExpenseChat: false,
        };

        expect(IOUUtils.isParticipantP2P(participant)).toBe(true);
    });

    it('should return false when participant is undefined', () => {
        expect(IOUUtils.isParticipantP2P(undefined)).toBe(false);
    });

    it('should return false when participant has no accountID', () => {
        const participant = {
            isPolicyExpenseChat: false,
        };

        expect(IOUUtils.isParticipantP2P(participant)).toBe(false);
    });

    it('should return false when participant is a policy expense chat', () => {
        const participant = {
            accountID: 123,
            isPolicyExpenseChat: true,
        };

        expect(IOUUtils.isParticipantP2P(participant)).toBe(false);
    });

    it('should return false when accountID is 0', () => {
        const participant = {
            accountID: 0,
            isPolicyExpenseChat: false,
        };

        expect(IOUUtils.isParticipantP2P(participant)).toBe(false);
    });

    it('should return true for P2P participant without isPolicyExpenseChat property', () => {
        const participant = {
            accountID: 456,
        };

        expect(IOUUtils.isParticipantP2P(participant)).toBe(true);
    });

    it('should return false for self-DM participant', () => {
        const participant = {
            accountID: 123,
            isPolicyExpenseChat: false,
            isSelfDM: true,
        };

        expect(IOUUtils.isParticipantP2P(participant)).toBe(false);
    });
});

describe('getReusableP2PReportID', () => {
    it('returns the transaction report ID for a brand-new P2P recipient', () => {
        // Given a new P2P recipient without an existing chat
        // When selecting an ID for its optimistic chat
        // Then the transaction ID is reused so both optimistic records share an identity
        expect(IOUUtils.getReusableP2PReportID({} as Participant, '123')).toBe('123');
    });

    it('does not return the transaction report ID for an existing P2P chat', () => {
        // Given a P2P recipient already linked to a persisted chat
        // When selecting an ID for request creation
        // Then no reusable ID is supplied because the existing chat remains authoritative
        expect(IOUUtils.getReusableP2PReportID({reportID: '456'} as Participant, '123')).toBeUndefined();
    });

    it('does not return the transaction report ID for a workspace chat', () => {
        // Given a workspace recipient whose chat identity follows policy routing
        // When selecting an optimistic P2P report ID
        // Then reuse is rejected because workspace chats are not P2P destinations
        expect(IOUUtils.getReusableP2PReportID({isPolicyExpenseChat: true} as Participant, '123')).toBeUndefined();
    });

    it('does not return the unreported report ID', () => {
        // Given a new recipient whose transaction still uses the unreported sentinel
        // When selecting an optimistic chat identity
        // Then the sentinel is rejected because it cannot identify a real chat
        expect(IOUUtils.getReusableP2PReportID({} as Participant, CONST.REPORT.UNREPORTED_REPORT_ID)).toBeUndefined();
    });
});

describe('reportHasRealPolicy', () => {
    it('should return false for the placeholder self-DM policy', () => {
        expect(IOUUtils.reportHasRealPolicy({...createRandomReport(1), policyID: CONST.POLICY.ID_FAKE})).toBe(false);
    });

    it('should return false when the report has no policyID', () => {
        expect(IOUUtils.reportHasRealPolicy({...createRandomReport(2), policyID: undefined})).toBe(false);
    });

    it('should return false when the report is undefined', () => {
        expect(IOUUtils.reportHasRealPolicy(undefined)).toBe(false);
    });

    it('should return true for a real workspace policy', () => {
        expect(IOUUtils.reportHasRealPolicy({...createRandomReport(3), policyID: 'ABC123'})).toBe(true);
    });
});

describe('pickReportForPolicy', () => {
    const selfDMReport = {...createRandomReport(1), policyID: CONST.POLICY.ID_FAKE};
    const reportWithoutPolicy = {...createRandomReport(2), policyID: undefined};
    const workspaceReport = {...createRandomReport(3), policyID: 'ABC123'};
    const otherWorkspaceReport = {...createRandomReport(4), policyID: 'DEF456'};

    it('should return the first candidate when it has a real policy', () => {
        expect(IOUUtils.pickReportForPolicy(workspaceReport, otherWorkspaceReport)).toBe(workspaceReport);
    });

    it('should skip the placeholder self-DM policy in favor of a real one', () => {
        expect(IOUUtils.pickReportForPolicy(selfDMReport, workspaceReport)).toBe(workspaceReport);
    });

    it('should skip candidates without a policyID in favor of a real one', () => {
        expect(IOUUtils.pickReportForPolicy(selfDMReport, reportWithoutPolicy, workspaceReport)).toBe(workspaceReport);
    });

    it('should skip undefined candidates', () => {
        expect(IOUUtils.pickReportForPolicy(undefined, workspaceReport)).toBe(workspaceReport);
    });

    it('should fall back to the first defined candidate when none has a real policy', () => {
        expect(IOUUtils.pickReportForPolicy(selfDMReport, reportWithoutPolicy)).toBe(selfDMReport);
        expect(IOUUtils.pickReportForPolicy(undefined, reportWithoutPolicy)).toBe(reportWithoutPolicy);
    });

    it('should return undefined when there is no candidate at all', () => {
        expect(IOUUtils.pickReportForPolicy(undefined, undefined)).toBeUndefined();
    });
});

describe('getSelectedWorkspacePolicyID', () => {
    const workspaceParticipant = {accountID: 0, isPolicyExpenseChat: true, selected: true, policyID: 'ABC123'};
    const senderParticipant = {isSender: true, selected: false, policyID: 'DEF456'};
    const p2pParticipant = {accountID: 1, selected: true};

    it('should return the policy of the selected workspace chat', () => {
        expect(IOUUtils.getSelectedWorkspacePolicyID({...createRandomTransaction(1), participants: [workspaceParticipant]}, CONST.IOU.ACTION.CREATE)).toBe('ABC123');
    });

    it('should prefer the invoice sender workspace over the workspace chat', () => {
        expect(IOUUtils.getSelectedWorkspacePolicyID({...createRandomTransaction(2), participants: [workspaceParticipant, senderParticipant]}, CONST.IOU.ACTION.CREATE)).toBe('DEF456');
    });

    it('should return undefined for a P2P participant, so the report keeps driving the policy', () => {
        expect(IOUUtils.getSelectedWorkspacePolicyID({...createRandomTransaction(3), participants: [p2pParticipant]}, CONST.IOU.ACTION.CREATE)).toBeUndefined();
    });

    it('should return undefined when the transaction has no participants', () => {
        expect(IOUUtils.getSelectedWorkspacePolicyID({...createRandomTransaction(4), participants: undefined}, CONST.IOU.ACTION.CREATE)).toBeUndefined();
        expect(IOUUtils.getSelectedWorkspacePolicyID(undefined, CONST.IOU.ACTION.CREATE)).toBeUndefined();
    });

    it('should return undefined when editing, because an existing expense is authoritative about its report', () => {
        expect(IOUUtils.getSelectedWorkspacePolicyID({...createRandomTransaction(5), participants: [workspaceParticipant]}, CONST.IOU.ACTION.EDIT)).toBeUndefined();
    });
});

describe('shouldShowPerDiemTabOption', () => {
    it('never shows for a split, even when a per diem policy exists', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.SPLIT, true, true, true)).toBe(false);
    });

    it('shows from an existing chat when the current policy has per diem enabled', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.SUBMIT, false, true, false)).toBe(true);
    });

    it('hides from an existing chat when the current policy does not have per diem enabled', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.SUBMIT, false, false, false)).toBe(false);
    });

    it('shows from global create when any per diem policy exists, even if the current policy is not enabled and rates are not loaded yet', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.CREATE, true, false, true)).toBe(true);
    });

    it('hides from global create when no per diem policy exists', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.CREATE, true, false, false)).toBe(false);
    });

    it('shows for a track expense from an existing chat when any per diem policy exists', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.TRACK, false, false, true)).toBe(true);
    });

    it('hides for a track expense when no per diem policy exists', () => {
        expect(IOUUtils.shouldShowPerDiemTabOption(CONST.IOU.TYPE.TRACK, false, false, false)).toBe(false);
    });
});

describe('isLookingAroundSearchRoutingActive', () => {
    // This is the single source of truth for the LOOKING_AROUND "route the self-DM create to Spend > Expenses" gate,
    // shared by the confirmation step and every skip-confirmation flow. The critical property is that it is FALSE while
    // offline (Search can't load its server snapshot offline, so those users fall back to the self-DM landing), which is
    // the routing flag the PR must keep in sync across all create paths.
    it('routes to Search when a LOOKING_AROUND user is online', () => {
        expect(IOUUtils.isLookingAroundSearchRoutingActive(true, false)).toBe(true);
    });

    it('is suppressed while offline for a LOOKING_AROUND user (falls back to the self-DM landing)', () => {
        expect(IOUUtils.isLookingAroundSearchRoutingActive(true, true)).toBe(false);
    });

    it('is inactive for a non-LOOKING_AROUND user, online or offline', () => {
        expect(IOUUtils.isLookingAroundSearchRoutingActive(false, false)).toBe(false);
        expect(IOUUtils.isLookingAroundSearchRoutingActive(false, true)).toBe(false);
    });
});

describe('getDefaultReimbursableForPolicy', () => {
    // These cases pin down what an ABSENT `defaultReimbursable` means at expense creation time. It has to
    // agree with getCashExpenseReimbursableMode on the Rules page, otherwise the page claims a rule is
    // enforced while newly created expenses quietly ignore it.
    it('treats an absent defaultReimbursable as reimbursable', () => {
        // Given a group policy that has no stored defaultReimbursable
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: undefined};

        // When a new expense is created in its policy expense chat
        const result = IOUUtils.getDefaultReimbursableForPolicy({policy, isPolicyExpenseChat: true, isCreatingTrackExpense: false});

        // Then it defaults to reimbursable, which is what the backend assumes for an absent value
        expect(result).toBe(true);
    });

    it('honors a locked non-reimbursable policy in its policy expense chat', () => {
        // Given a workspace locked to "cash expenses are always non-reimbursable"
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: false, disabledFields: {reimbursable: true}};

        // When a new expense is created in its policy expense chat
        const result = IOUUtils.getDefaultReimbursableForPolicy({policy, isPolicyExpenseChat: true, isCreatingTrackExpense: false});

        // Then the lock applies, because the expense goes to that workspace
        expect(result).toBe(false);
    });

    it('ignores a locked non-reimbursable policy when the expense does not go to that workspace', () => {
        // Given a workspace locked to "cash expenses are always non-reimbursable"
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: false, disabledFields: {reimbursable: true}};

        // When a new expense is created outside its policy expense chat, such as a P2P expense
        const result = IOUUtils.getDefaultReimbursableForPolicy({policy, isPolicyExpenseChat: false, isCreatingTrackExpense: false});

        // Then it stays reimbursable, because that workspace's rules do not apply to the expense
        expect(result).toBe(true);
    });

    it('still reports reimbursable for a locked policy whose defaultReimbursable is absent', () => {
        // Given a workspace with a locked reimbursable field but no stored default
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: undefined, disabledFields: {reimbursable: true}};

        // When a new expense is created in its policy expense chat
        const result = IOUUtils.getDefaultReimbursableForPolicy({policy, isPolicyExpenseChat: true, isCreatingTrackExpense: false});

        // Then it is reimbursable - the same answer the Rules page now shows, instead of the two disagreeing
        expect(result).toBe(true);
    });

    it('uses the stored default for an unlocked policy', () => {
        // Given a workspace defaulting to non-reimbursable without locking the field
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: false, disabledFields: {reimbursable: false}};

        // When a new expense is created in its policy expense chat
        const result = IOUUtils.getDefaultReimbursableForPolicy({policy, isPolicyExpenseChat: true, isCreatingTrackExpense: false});

        // Then the stored default applies
        expect(result).toBe(false);
    });

    it('stays reimbursable for a P2P expense with no policy', () => {
        // Given no policy at all, which is the P2P case
        // When a new expense is created
        const result = IOUUtils.getDefaultReimbursableForPolicy({policy: undefined, isPolicyExpenseChat: false, isCreatingTrackExpense: false});

        // Then it is reimbursable, the long-standing behavior for P2P
        expect(result).toBe(true);
    });
});

describe('calculateDefaultReimbursable', () => {
    it('applies a locked non-reimbursable workspace rule to a submitted expense', () => {
        // Given a workspace locked to "cash expenses are always non-reimbursable"
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: false, disabledFields: {reimbursable: true}};

        // When submitting a new expense to its policy expense chat
        const result = IOUUtils.calculateDefaultReimbursable({
            iouType: CONST.IOU.TYPE.SUBMIT,
            policy,
            participant: {isPolicyExpenseChat: true},
        });

        // Then the expense is created non-reimbursable
        expect(result).toBe(false);
    });

    it('defaults to reimbursable when the workspace has no stored defaultReimbursable', () => {
        // Given a workspace whose policy blob is missing defaultReimbursable
        const policy: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: undefined};

        // When submitting a new expense to its policy expense chat
        const result = IOUUtils.calculateDefaultReimbursable({
            iouType: CONST.IOU.TYPE.SUBMIT,
            policy,
            participant: {isPolicyExpenseChat: true},
        });

        // Then the expense is reimbursable
        expect(result).toBe(true);
    });

    it('does not apply a locked workspace rule when an unreported expense is submitted to a P2P participant', () => {
        // Given the policy for moving expenses is locked to "cash expenses are always non-reimbursable"
        const policyForMovingExpenses: Policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.TEAM), defaultReimbursable: false, disabledFields: {reimbursable: true}};

        // When an unreported expense is submitted to a P2P participant
        const result = IOUUtils.calculateDefaultReimbursable({
            iouType: CONST.IOU.TYPE.SUBMIT,
            policyForMovingExpenses,
            participant: {isPolicyExpenseChat: false},
            transactionReportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        });

        // Then the expense stays reimbursable, because the unrelated workspace's lock does not reach P2P expenses
        expect(result).toBe(true);
    });
});

describe('canLeaveExpenseUnreported', () => {
    it.each([CONST.IOU.TYPE.SUBMIT, CONST.IOU.TYPE.CREATE, CONST.IOU.TYPE.TRACK])('offers None while creating a %s expense', (iouType) => {
        // Given an expense being created, which can start without a report
        // When the report list asks whether to offer None
        const canLeaveUnreported = IOUUtils.canLeaveExpenseUnreported(CONST.IOU.ACTION.CREATE, iouType, false, false);

        // Then it is offered
        expect(canLeaveUnreported).toBe(true);
    });

    it.each([
        ['an expense being edited', CONST.IOU.ACTION.EDIT, CONST.IOU.TYPE.SUBMIT, false, false],
        ['a tracked expense being submitted', CONST.IOU.ACTION.SUBMIT, CONST.IOU.TYPE.SUBMIT, false, false],
        ['a split', CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SPLIT, false, false],
        ['an invoice', CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.INVOICE, false, false],
        ['a per diem expense', CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, true, false],
        ['a time expense', CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.SUBMIT, false, true],
    ] as const)('does not offer None for %s', (_label, action, iouType, isPerDiemRequest, isTimeRequest) => {
        // Given an expense that can't be left off a report: it already exists, needs a report or only lives on a workspace
        // When the report list asks whether to offer None
        const canLeaveUnreported = IOUUtils.canLeaveExpenseUnreported(action, iouType, isPerDiemRequest, isTimeRequest);

        // Then it isn't offered, so the list never shows a choice that would fail
        expect(canLeaveUnreported).toBe(false);
    });
});

describe('canCreateReportForExpense', () => {
    const noWorkspace = {policyForMovingExpensesID: undefined, shouldSelectPolicy: false, isPerDiemRequest: false, isUnreportedManagedCardTransaction: false};

    it('offers no new report without a workspace to make it on', () => {
        // Given someone with no workspace the expense could go to
        // When the report list asks whether to offer a new report
        const canCreateReport = IOUUtils.canCreateReportForExpense(noWorkspace);

        // Then it isn't offered, since there is nowhere to make it
        expect(canCreateReport).toBe(false);
    });

    it.each([
        ['a workspace to make it on', {policyForMovingExpensesID: 'policy1'}],
        ['several workspaces to pick from', {shouldSelectPolicy: true}],
        ['a per diem expense, which uses its own workspace', {isPerDiemRequest: true}],
        ['a managed card expense, whose workspace the server picks', {isUnreportedManagedCardTransaction: true}],
    ])('offers a new report with %s', (_label, overrides) => {
        // Given a workspace for the new report, or one that is found later
        // When the report list asks whether to offer a new report
        const canCreateReport = IOUUtils.canCreateReportForExpense({...noWorkspace, ...overrides});

        // Then it is offered
        expect(canCreateReport).toBe(true);
    });
});
