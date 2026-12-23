import {renderHook} from '@testing-library/react-native';

import useMoneyRequestReportColumns from '@components/MoneyRequestReportView/useMoneyRequestReportColumns';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';

let mockSavedColumns: string[] | undefined;
let mockShouldUseNarrowLayout = false;

jest.mock('@hooks/useOnyx', () => () => [mockSavedColumns]);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => ({
    __esModule: true,
    default: () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}),
}));

// Wide enough for every default column, so the table never has to scroll horizontally
const AVAILABLE_WIDTH_WITHOUT_OVERFLOW = 5000;

const buildReport = (type: Report['type']): Report => ({...createRandomReport(1), type});

const renderColumns = (type: Report['type']) =>
    renderHook(() =>
        useMoneyRequestReportColumns({
            report: buildReport(type),
            policy: undefined,
            transactions: [createRandomTransaction(1), createRandomTransaction(2)],
            reportActions: [],
            availableWidth: AVAILABLE_WIDTH_WITHOUT_OVERFLOW,
        }),
    );

describe('useMoneyRequestReportColumns', () => {
    beforeEach(() => {
        mockSavedColumns = undefined;
        mockShouldUseNarrowLayout = false;
    });

    it('should show the table at medium width when the Columns button shows, even with no saved columns', () => {
        // Given an expense report that fits without scrolling, and a user who never saved columns
        // When the columns are derived
        const {result} = renderColumns(CONST.REPORT.TYPE.EXPENSE);

        // Then the Columns button shows and the rows render as the table, because the cards ignore the selected columns
        expect(result.current.shouldScrollHorizontally).toBe(false);
        expect(result.current.shouldShowColumnsButton).toBe(true);
        expect(result.current.shouldShowTableAtMediumWidth).toBe(true);
    });

    it('should keep the table at medium width after the saved columns are reset', () => {
        // Given a user who saved columns and then reset them, which clears the saved list
        mockSavedColumns = [];

        // When the columns are derived
        const {result} = renderColumns(CONST.REPORT.TYPE.EXPENSE);

        // Then the rows stay a table, so resetting does not bring back the cards under a visible Columns button
        expect(result.current.shouldShowColumnsButton).toBe(true);
        expect(result.current.shouldShowTableAtMediumWidth).toBe(true);
    });

    it('should show neither the Columns button nor the table at medium width on an IOU report that fits', () => {
        // Given an IOU report, which always uses the default columns, that fits without scrolling
        // When the columns are derived
        const {result} = renderColumns(CONST.REPORT.TYPE.IOU);

        // Then there is nothing to customize, so the rows keep the cards at medium width
        expect(result.current.shouldShowColumnsButton).toBe(false);
        expect(result.current.shouldShowTableAtMediumWidth).toBe(false);
    });

    it('should hide the Columns button in the narrow layout', () => {
        // Given the narrow layout, where the rows always render as cards
        mockShouldUseNarrowLayout = true;

        // When the columns are derived for an expense report
        const {result} = renderColumns(CONST.REPORT.TYPE.EXPENSE);

        // Then the Columns button hides, so it never shows next to the cards
        expect(result.current.shouldShowColumnsButton).toBe(false);
    });
});
