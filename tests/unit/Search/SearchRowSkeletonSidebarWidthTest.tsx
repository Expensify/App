import {render} from '@testing-library/react-native';

import SearchRowSkeleton from '@components/Skeletons/SearchRowSkeleton';

import variables from '@styles/variables';

import type {ReactNode} from 'react';

type CapturedRect = {x?: number; y?: number; height?: number};

let mockShouldUseFlatNavigationBar = false;
let mockCapturedRects: CapturedRect[] = [];

jest.mock('@libs/getPlatform', () => () => 'web');
jest.mock('@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar', () => () => mockShouldUseFlatNavigationBar);
jest.mock('@components/Navigation/FlatNavigationBar/useNavigationBarWidth', () => () => 72);
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: false, isLargeScreenWidth: true}));
jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: 1600, windowHeight: 900}));
jest.mock(
    '@components/Skeletons/ItemListSkeletonView',
    () =>
        ({renderSkeletonItem}: {renderSkeletonItem: () => ReactNode}) =>
            renderSkeletonItem(),
);
jest.mock('@components/Skeleton', () => ({
    __esModule: true,
    default: Object.assign(() => null, {
        Rect: (props: CapturedRect) => {
            mockCapturedRects.push(props);
            return null;
        },
        Circle: () => null,
    }),
}));

/** The pill at the end of a row, which is aligned to the right edge of the page. It is the only 28px tall rect, matching the pill's height in SearchRowSkeleton. */
function getTrailingPillOffset() {
    const pill = mockCapturedRects.find((rect) => rect.y === 14 && rect.height === 28);
    return pill?.x;
}

describe('SearchRowSkeleton', () => {
    beforeEach(() => {
        mockShouldUseFlatNavigationBar = false;
        mockCapturedRects = [];
    });

    it('makes room for the Spend column outside the flat nav beta', () => {
        // Given a skeleton on the wide layout without the flat navigation bar
        const {unmount} = render(<SearchRowSkeleton />);
        const offsetWithColumn = getTrailingPillOffset();
        unmount();

        // When the same skeleton renders with the flat navigation bar
        mockCapturedRects = [];
        mockShouldUseFlatNavigationBar = true;
        render(<SearchRowSkeleton />);
        const offsetWithoutColumn = getTrailingPillOffset();

        // Then the page is wider by the column that is gone, so the pill moves right by exactly its width and not by a pixel more
        expect(offsetWithColumn).toBeDefined();
        expect(offsetWithoutColumn).toBe((offsetWithColumn ?? 0) + variables.sideBarWithLHBWidth);
    });

    it('lets the caller say how wide the column beside the page is', () => {
        // Given the flat navigation bar, which removes the Spend column
        mockShouldUseFlatNavigationBar = true;
        const {unmount} = render(<SearchRowSkeleton />);
        const offsetWithoutColumn = getTrailingPillOffset();
        unmount();

        // When a caller that sits beside another column, such as the Inbox sidebar, passes its width
        mockCapturedRects = [];
        render(<SearchRowSkeleton sidebarWidth={variables.sideBarWithLHBWidth} />);
        const offsetWithPinnedColumn = getTrailingPillOffset();

        // Then that width wins over the default, because the flat navigation bar does not replace that column
        expect(offsetWithoutColumn).toBeDefined();
        expect(offsetWithPinnedColumn).toBeDefined();
        expect(offsetWithPinnedColumn).toBe((offsetWithoutColumn ?? 0) - variables.sideBarWithLHBWidth);
    });
});
