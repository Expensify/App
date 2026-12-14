import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';

import HomeSectionEmptyState from '@pages/home/HomeSectionEmptyState';

import React from 'react';

type ChartEmptyStateProps = {
    testID?: string;
    title: string;
    description: string;
};

/** Stands in for a chart with too little data to plot. */
function ChartEmptyState({testID, title, description}: ChartEmptyStateProps) {
    const illustrations = useMemoizedLazyIllustrations(['Chart']);

    return (
        <HomeSectionEmptyState
            testID={testID}
            illustration={illustrations.Chart}
            title={title}
            description={description}
        />
    );
}

export default ChartEmptyState;
