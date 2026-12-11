import {renderHook} from '@testing-library/react-native';

import useShouldUseInsightsMobileChromeNative from '@pages/Insights/useShouldUseInsightsMobileChrome/index.native';

import CONST from '@src/CONST';

let mockEnabledBetas: string[] = [];
let mockShouldUseNarrowLayout = true;

jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: (beta: string) => mockEnabledBetas.includes(beta)}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));

describe('useShouldUseInsightsMobileChrome', () => {
    beforeEach(() => {
        mockEnabledBetas = [CONST.BETAS.FLAT_NAV];
        mockShouldUseNarrowLayout = true;
    });

    it('is on in the native app with the flat navigation beta', () => {
        // Given the native app on a narrow layout with the flat navigation beta, where More leads to Insights
        // When the hook is read
        const {result} = renderHook(() => useShouldUseInsightsMobileChromeNative());

        // Then the dashboard uses the mobile layout
        expect(result.current).toBe(true);
    });

    it('is off in the native app without the flat navigation beta', () => {
        // Given the native app with the old tab bar, where Insights is a tab of its own
        mockEnabledBetas = [];

        // When the hook is read
        const {result} = renderHook(() => useShouldUseInsightsMobileChromeNative());

        // Then the dashboard keeps its tabs and controls
        expect(result.current).toBe(false);
    });

    it('is off when the layout is not narrow', () => {
        // Given a native layout that is not narrow
        mockShouldUseNarrowLayout = false;

        // When the hook is read
        const {result} = renderHook(() => useShouldUseInsightsMobileChromeNative());

        // Then the dashboard does not take the phone layout
        expect(result.current).toBe(false);
    });
});
