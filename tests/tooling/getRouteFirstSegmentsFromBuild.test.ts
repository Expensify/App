/** The web build runs the linking config in Node, so a module that needs a browser when it loads would stop every build. */
import {describe, expect, test} from 'bun:test';

import devSharedRoutes from '../../config/rsbuild/devSharedRoutes.json';
import getRouteFirstSegmentsFromBuild, {getRouteSegmentsFromBuild} from '../../config/rsbuild/getRouteFirstSegmentsFromBuild';
import {getSharedConfiguration} from '../../config/rsbuild/rsbuild.common';
import {createAppOnlyNavigationPaths} from '../../src/libs/NavigationPaths';
import navigationPathsFixture from '../unit/navigationPaths.fixture.json';

describe('route first segments from the build', () => {
    test('reads the segments from the linking config', async () => {
        // Given the web build's shared configuration
        // When the build reads the first path segments of New Expensify's routes
        const segments = await getRouteFirstSegmentsFromBuild(getSharedConfiguration({}));

        // Then they include the report route, so they come from the real linking config and not from an empty or a stubbed one
        expect(segments).toContain('r');
    });

    test('tells the routes with a one-segment path from the ones with only deeper paths', async () => {
        // Given the web build's shared configuration
        // When the build reads the route segments
        const {routeFirstSegments, topLevelRoutes} = await getRouteSegmentsFromBuild(getSharedConfiguration({}));

        // Then the settings route is a whole path, and the workspace route is only the start of one
        expect(topLevelRoutes).toContain('settings');
        expect(routeFirstSegments).toContain('workspace');
        expect(topLevelRoutes).not.toContain('workspace');
    });

    test('gives every tested path the owner the app gives it', async () => {
        // Given the paths with a known owner, which the app's tests classify with the segments the app reads at runtime
        // When they are classified with the segments the build gives the service worker
        const appOnlyPaths = createAppOnlyNavigationPaths(await getRouteFirstSegmentsFromBuild(getSharedConfiguration({})), devSharedRoutes);
        const misclassified = Object.entries(navigationPathsFixture.paths)
            .filter(([path, owner]) => appOnlyPaths.some((pattern) => pattern.test(path)) !== (owner === 'app'))
            .map(([path]) => path);

        // Then only New Expensify's paths are app-only, so the service worker and the app agree on every one of them
        expect(misclassified).toEqual([]);
    });
});
