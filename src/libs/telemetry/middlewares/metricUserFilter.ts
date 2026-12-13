import type {Metric} from '@sentry/core';

import {isQAEmail} from './emailDomainFilter';

// Skips QA accounts like emailDomainFilter, and drops the user attributes Sentry adds to every metric
const metricUserFilter = (metric: Metric): Metric | null => {
    if (isQAEmail(metric.attributes?.['user.email'])) {
        return null;
    }

    const attributes = Object.fromEntries(Object.entries(metric.attributes ?? {}).filter(([key]) => !key.startsWith('user.')));
    return {...metric, attributes};
};

export default metricUserFilter;
