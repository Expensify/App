import {renderHook} from '@testing-library/react-native';

import useIsSpendTabHiddenNative from '@components/Navigation/FlatNavigationBar/useIsSpendTabHidden/index.native';

import CONST from '@src/CONST';

// Jest resolves native files for bare paths, so the web files are loaded by their full names.
const useIsSpendTabHiddenWeb = jest.requireActual<{default: () => boolean}>('@components/Navigation/FlatNavigationBar/useIsSpendTabHidden/index.ts').default;

const mockIsBetaEnabled = jest.fn();
const mockUseResponsiveLayout = jest.fn<{shouldUseNarrowLayout: boolean}, []>();

jest.mock('@hooks/usePermissions', () => () => ({
    isBetaEnabled: mockIsBetaEnabled,
}));
jest.mock('@hooks/useResponsiveLayout', () => () => mockUseResponsiveLayout());
jest.mock('@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar', () =>
    jest.requireActual<{default: () => boolean}>('@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar/index.ts'),
);

function setFlatNavBeta(isEnabled: boolean) {
    mockIsBetaEnabled.mockImplementation((beta: string) => isEnabled && beta === CONST.BETAS.FLAT_NAV);
}

function setNarrowLayout(shouldUseNarrowLayout: boolean) {
    mockUseResponsiveLayout.mockReturnValue({shouldUseNarrowLayout});
}

describe('useIsSpendTabHidden', () => {
    describe('web', () => {
        it('is active on a wide layout with the flat nav beta', () => {
            // Given a wide web layout with the flat nav beta, where the flat navigation bar replaces Spend
            setFlatNavBeta(true);
            setNarrowLayout(false);

            // When the hook runs
            const {result} = renderHook(() => useIsSpendTabHiddenWeb());

            // Then flat navigation is active
            expect(result.current).toBe(true);
        });

        it('is inactive on a narrow layout even with the flat nav beta', () => {
            // Given a narrow web layout, which keeps the old tab bar with Spend despite the beta
            setFlatNavBeta(true);
            setNarrowLayout(true);

            // When the hook runs
            const {result} = renderHook(() => useIsSpendTabHiddenWeb());

            // Then flat navigation is not active, so copy keeps pointing to Spend
            expect(result.current).toBe(false);
        });

        it('is inactive without the flat nav beta', () => {
            // Given a wide web layout without the beta
            setFlatNavBeta(false);
            setNarrowLayout(false);

            // When the hook runs
            const {result} = renderHook(() => useIsSpendTabHiddenWeb());

            // Then flat navigation is not active
            expect(result.current).toBe(false);
        });
    });

    describe('native', () => {
        it('is active with the flat nav beta on a narrow layout', () => {
            // Given the native app with the beta, where the tab bar switches to flat navigation whatever the layout
            setFlatNavBeta(true);
            setNarrowLayout(true);

            // When the hook runs
            const {result} = renderHook(() => useIsSpendTabHiddenNative());

            // Then flat navigation is active
            expect(result.current).toBe(true);
        });

        it('is inactive without the flat nav beta', () => {
            // Given the native app without the beta, which keeps the Spend tab
            setFlatNavBeta(false);
            setNarrowLayout(true);

            // When the hook runs
            const {result} = renderHook(() => useIsSpendTabHiddenNative());

            // Then flat navigation is not active
            expect(result.current).toBe(false);
        });
    });
});
