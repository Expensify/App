import {renderHook} from '@testing-library/react-native';

import useIsSpendTabHidden from '@components/Navigation/FlatNavigationBar/useIsSpendTabHidden';

import CONST from '@src/CONST';

const mockIsBetaEnabled = jest.fn();
const mockUseResponsiveLayout = jest.fn<{shouldUseNarrowLayout: boolean}, []>();

jest.mock('@hooks/usePermissions', () => () => ({
    isBetaEnabled: mockIsBetaEnabled,
}));
jest.mock('@hooks/useResponsiveLayout', () => () => mockUseResponsiveLayout());

describe('useIsSpendTabHidden', () => {
    it.each([
        {layout: 'narrow', shouldUseNarrowLayout: true},
        {layout: 'wide', shouldUseNarrowLayout: false},
    ])('is true with the flat nav beta on a $layout layout', ({shouldUseNarrowLayout}) => {
        // Given the flat nav beta, which replaces the Spend tab in the bars of both layouts
        mockIsBetaEnabled.mockImplementation((beta: string) => beta === CONST.BETAS.FLAT_NAV);
        mockUseResponsiveLayout.mockReturnValue({shouldUseNarrowLayout});

        // When the hook runs
        const {result} = renderHook(() => useIsSpendTabHidden());

        // Then the Spend tab counts as hidden, so copy does not send the user to a tab that is not there
        expect(result.current).toBe(true);
    });

    it('is false without the flat nav beta', () => {
        // Given every beta but flat nav, which keeps the Spend tab
        mockIsBetaEnabled.mockImplementation((beta: string) => beta !== CONST.BETAS.FLAT_NAV);
        mockUseResponsiveLayout.mockReturnValue({shouldUseNarrowLayout: false});

        // When the hook runs
        const {result} = renderHook(() => useIsSpendTabHidden());

        // Then copy keeps pointing to Spend
        expect(result.current).toBe(false);
    });
});
