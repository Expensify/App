/** The web build runs the linking config in Node, so a module that needs a browser when it loads would stop every build. */
import {describe, expect, test} from 'bun:test';

import getRouteFirstSegmentsFromBuild from '../../config/rsbuild/getRouteFirstSegmentsFromBuild';
import {getSharedConfiguration} from '../../config/rsbuild/rsbuild.common';

describe('route first segments from the build', () => {
    test('reads the segments from the linking config', async () => {
        // Given the web build's shared configuration
        // When the build reads the first path segments of New Expensify's routes
        const segments = await getRouteFirstSegmentsFromBuild(getSharedConfiguration({}));

        // Then they include the report route
        expect(segments).toContain('r');
    });
});
