/** A deploy adds the shared routes it names to the development copy, and a list it can't use must not stop the deploy. */
import {afterEach, beforeEach, describe, expect, mock, spyOn, test} from 'bun:test';

import fs from 'fs';
import os from 'os';
import path from 'path';

import devSharedRoutes from '../../config/rsbuild/devSharedRoutes.json';
import getSharedRoutes from '../../config/rsbuild/getSharedRoutes';

// The routes of a build that has every route of the development copy
const ROUTE_FIRST_SEGMENTS = ['r', 'search', ...devSharedRoutes];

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

    test('adds the routes of the named file to the development copy', () => {
        // Given a deploy that names a shared routes file with a route the development copy lacks, and without most of its routes
        writeSharedRoutesFile(JSON.stringify(['inbox', 'search']));
        const warn = spyOnWarnings();

        // When the build reads the shared routes
        const sharedRoutes = getSharedRoutes(ROUTE_FIRST_SEGMENTS);

        // Then the new route is shared and no route of the development copy is lost
        expect(sharedRoutes).toEqual([...devSharedRoutes, 'search']);
        expect(warn).not.toHaveBeenCalled();
    });

    test('leaves out a shared route that is not a route of the build', () => {
        // Given a shared routes file with a name that only Expensify Classic serves
        writeSharedRoutesFile(JSON.stringify(['signin']));

        // When a build with a few routes reads the shared routes
        const sharedRoutes = getSharedRoutes(['r', 'inbox']);

        // Then only the build's own routes are shared
        expect(sharedRoutes).toEqual(['inbox']);
    });

    test.each([
        ['missing', undefined],
        ['not JSON', 'not json'],
        ['an empty list', '[]'],
        ['a list with a value that is not a path segment', '["inbox", ".*"]'],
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
});
