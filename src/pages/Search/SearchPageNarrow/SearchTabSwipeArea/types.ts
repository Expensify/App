import type {TabSwipeAreaProps} from '@components/TabSwipeArea/types';

import type {SearchKey} from '@libs/SearchKeyUtils';

import type {ReactNode} from 'react';

type SearchResultsRenderParams = {
    /** Whether the results the swipe pulled in still cover the page's own results */
    isCovered: boolean;

    /** Has to run when the page's own results of a hash have laid out */
    onResultsReady?: (hash: number) => void;
};

type SearchTabSwipeAreaProps = Pick<TabSwipeAreaProps<SearchKey | undefined>, 'swipeProgress'> & {
    isEnabled: boolean;

    /** Hash of the search whose results the page shows */
    resultsHash: number;

    /** Whether the page shows a loading skeleton, which never reports that it has laid out */
    isShowingSkeleton: boolean;

    onSwipeStart: () => void;

    /** Renders the results area of the search the user is on */
    renderResults: (params: SearchResultsRenderParams) => ReactNode;
};

export type {SearchResultsRenderParams, SearchTabSwipeAreaProps};
