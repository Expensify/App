/** Regression coverage for the beta gate on a previously saved report view. */
import {renderHook} from '@testing-library/react-native';

import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';

let mockStoredView: string | undefined;
let mockBetaEnabled = false;
let mockPreferenceStatus = 'loaded';
let mockBetaEnabledOrUnknown: boolean | undefined = false;

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: () => [mockStoredView, {status: mockPreferenceStatus}],
}));

jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => mockBetaEnabled, isBetaEnabledOrUnknown: () => mockBetaEnabledOrUnknown}),
}));

describe('useSingleExpenseReportView', () => {
    beforeEach(() => {
        mockStoredView = undefined;
        mockBetaEnabled = false;
        mockBetaEnabledOrUnknown = false;
        mockPreferenceStatus = 'loaded';
    });

    it.each([undefined, 'expense', 'table'])('waits for the saved preference to hydrate to %s', (storedView) => {
        // Given beta access is ready before the saved preference
        mockBetaEnabled = true;
        mockBetaEnabledOrUnknown = true;
        mockPreferenceStatus = 'loading';
        const {result, rerender} = renderHook(useSingleExpenseReportView);
        expect(result.current.isLoading).toBe(true);

        // When storage finishes loading, including when no preference was saved
        mockStoredView = storedView;
        mockPreferenceStatus = 'loaded';
        rerender({});

        // Then redirects can use the resolved preference instead of a temporary default
        expect(result.current.isLoading).toBe(false);
        expect(result.current.shouldUseSingleExpenseTableView).toBe(storedView === 'table');
    });

    it('waits for beta access even after the preference has loaded', () => {
        // Given the saved preference is ready but beta access is not
        mockStoredView = 'table';
        mockBetaEnabledOrUnknown = undefined;

        // When the effective view is read
        const {result} = renderHook(useSingleExpenseReportView);

        // Then navigation must still wait for the rollout gate
        expect(result.current.isLoading).toBe(true);
    });

    it('ignores a saved table preference after the beta is disabled', () => {
        // Given a table preference selected while the beta was enabled
        mockStoredView = 'table';
        mockBetaEnabled = true;
        const {result, rerender} = renderHook(useSingleExpenseReportView);
        expect(result.current.shouldUseSingleExpenseTableView).toBe(true);

        // When access to the beta is removed without clearing the preference
        mockBetaEnabled = false;
        rerender({});

        // Then the saved value cannot affect rendering or expose the menu toggle
        expect(result.current.singleExpenseReportView).toBe('table');
        expect(result.current.shouldUseSingleExpenseTableView).toBe(false);
        expect(result.current.isSingleExpenseTableViewEnabled).toBe(false);
    });

    it.each([undefined, 'expense', 'unknown'])('defaults to expense view for the stored value %s', (storedView) => {
        // Given beta access without a table preference
        mockBetaEnabled = true;
        mockStoredView = storedView;

        // When the effective view is read
        const {result} = renderHook(useSingleExpenseReportView);

        // Then expense view remains the default
        expect(result.current.shouldUseSingleExpenseTableView).toBe(false);
    });
});
