import type {TabSwipeAreaProps} from '@components/TabSwipeArea/types';

import type {SearchKey} from '@libs/SearchKeyUtils';

import type {ReactNode} from 'react';
import type {SharedValue} from 'react-native-reanimated';

type SearchResultsRenderParams = {
    /** Whether the results the swipe pulled in still cover the page's own results */
    isCovered: boolean;

    /** Has to run when the page's own results of a hash have laid out */
    onResultsReady?: (hash: number) => void;
};

type SearchTabSwipeAreaProps = Pick<TabSwipeAreaProps<SearchKey | undefined>, 'swipeProgress' | 'topInset'> & {
    isEnabled: boolean;

    /** Hash of the search whose results the page shows */
    resultsHash: number;

    /** Whether the page shows a loading skeleton, which never reports that it has laid out */
    isShowingSkeleton: boolean;

    onSwipeStart: () => void;

    /** How far the header is scrolled away. The filter bar of the results a swipe pulls in floats below the header. */
    topBarOffset: SharedValue<number>;

    /** Renders the results area of the search the user is on */
    renderResults: (params: SearchResultsRenderParams) => ReactNode;
};

export type {SearchTabSwipeAreaProps};
