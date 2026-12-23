/** A deploy names the shared routes of its build, and a list it can't use must not stop the deploy. */
import {afterEach, beforeEach, describe, expect, mock, spyOn, test} from 'bun:test';

import fs from 'fs';
import os from 'os';
import path from 'path';

import devSharedRoutes from '../../config/rsbuild/devSharedRoutes.json';
import getSharedRoutes from '../../config/rsbuild/getSharedRoutes';

// The routes of a build that has every route of the development copy
const ROUTE_FIRST_SEGMENTS = ['r', 'search', ...devSharedRoutes.shared, ...devSharedRoutes.classicPages, ...devSharedRoutes.classicPrefixes];

describe('getSharedRoutes', () => {
    let directory: string;

    // Names a shared routes file for the build, and writes it unless the contents are left out
    function writeSharedRoutesFile(contents: string | undefined) {
        process.env.SHARED_ROUTES_PATH = path.join(directory, 'sharedRoutes.json');
        if (contents !== undefined) {
            fs.writeFileSync(process.env.SHARED_ROUTES_PATH, contents);
        }
    }

    // Collects the build's warnings instead of printing them
    function spyOnWarnings() {
        return spyOn(console, 'error').mockImplementation(() => {});
    }

    beforeEach(() => {
        directory = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-routes-'));
    });

    afterEach(() => {
        delete process.env.SHARED_ROUTES_PATH;
        mock.clearAllMocks();
        mock.restore();
        fs.rmSync(directory, {recursive: true, force: true});
    });

    test('uses the development copy when no file is named', () => {
        // Given a build that names no shared routes file
        const warn = spyOnWarnings();

        // When the build reads the shared routes
        const sharedRoutes = getSharedRoutes(ROUTE_FIRST_SEGMENTS);

        // Then it uses the development copy without a warning
        expect(sharedRoutes).toEqual(devSharedRoutes);
        expect(warn).not.toHaveBeenCalled();
    });

    test('uses only the routes of the named file', () => {
        // Given a deploy that names a shared routes file with a route the development copy lacks, and without most of its routes
        const namedRoutes = {shared: ['inbox', 'search'], classicPages: ['policy'], classicPrefixes: ['u']};
        writeSharedRoutesFile(JSON.stringify(namedRoutes));
        const warn = spyOnWarnings();

        // When the build reads the shared routes
        const sharedRoutes = getSharedRoutes(ROUTE_FIRST_SEGMENTS);

        // Then the named file decides which routes are shared
        expect(sharedRoutes).toEqual(namedRoutes);
        expect(warn).not.toHaveBeenCalled();
    });

    test('warns about a route that only Expensify Classic can serve', () => {
        // Given shared routes in which Classic serves every path under two of the build's routes, one of which has patterns of its own
        writeSharedRoutesFile(JSON.stringify({shared: ['inbox'], classicPages: [], classicPrefixes: ['search', 'u']}));
        const warn = spyOnWarnings();

        // When the build reads the shared routes
        getSharedRoutes(ROUTE_FIRST_SEGMENTS);

        // Then it names the route that can't open on the shared host, and not the one its patterns describe
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls.at(0)?.at(0)).toContain("New Expensify's routes under /search can't open");
    });

    test('leaves out a shared route that is not a route of the build', () => {
        // Given a shared routes file with names that only Expensify Classic serves
        writeSharedRoutesFile(JSON.stringify({shared: ['inbox', 'signin'], classicPages: ['policy'], classicPrefixes: ['api']}));

        // When a build with a few routes reads the shared routes
        const sharedRoutes = getSharedRoutes(['r', 'inbox']);

        // Then only the build's own routes are shared
        expect(sharedRoutes).toEqual({shared: ['inbox'], classicPages: [], classicPrefixes: []});
    });

    test.each([
        ['missing', undefined],
        ['not JSON', 'not json'],
        ['a list', '["inbox"]'],
        ['without one of the lists', '{"shared": ["inbox"], "classicPages": []}'],
        ['three empty lists', '{"shared": [], "classicPages": [], "classicPrefixes": []}'],
        ['a list with a value that is not a path segment', '{"shared": ["inbox", ".*"], "classicPages": [], "classicPrefixes": []}'],
        ['lists with no route of the build', '{"shared": ["signin"], "classicPages": [], "classicPrefixes": ["api"]}'],
    ])('warns and uses the development copy when the named file is %s', (_description, contents) => {
        // Given a deploy that names a shared routes file it can't use
        writeSharedRoutesFile(contents);
        const warn = spyOnWarnings();

        // When the build reads the shared routes
        const sharedRoutes = getSharedRoutes(ROUTE_FIRST_SEGMENTS);

        // Then the build goes on with the development copy and says so
        expect(sharedRoutes).toEqual(devSharedRoutes);
        expect(warn).toHaveBeenCalledTimes(1);
    });

    test('stops the build when none of its routes is in the development copy', () => {
        // Given a build that names no shared routes file and has none of the development copy's routes
        // When the build reads the shared routes
        // Then it stops, because no route would be shared
        expect(() => getSharedRoutes(['r', 'search'])).toThrow();
    });
});
