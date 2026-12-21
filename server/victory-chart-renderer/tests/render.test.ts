import {afterAll, beforeAll, describe, expect, test} from 'bun:test';

import {spawnSync} from 'node:child_process';
import {chmodSync, copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PNG} from 'pngjs';

import {comparePng, FIXTURE_EXPECTED_SIZES, FIXTURE_NAMES, fixturesDir, getLocalCompileTarget, goldenDir, packageRoot} from './testUtils';

const SHOULD_UPDATE_GOLDEN = process.env.UPDATE_GOLDEN === '1';
const isolatedRunDir = mkdtempSync(join(tmpdir(), 'vcr-standalone-run-'));
const binaryPath = join(isolatedRunDir, 'victory-chart-renderer');

function runBinary(chartXML: string, outPath: string) {
    return spawnSync(binaryPath, ['--chart-xml', chartXML, '--out', outPath], {
        cwd: isolatedRunDir,
        encoding: 'utf8',
    });
}

describe('victory-chart-renderer CLI', () => {
    beforeAll(() => {
        const compileTarget = getLocalCompileTarget();
        const buildResult = spawnSync('bun', ['run', 'scripts/build.ts', '--target', compileTarget, '--outfile', binaryPath], {
            cwd: packageRoot,
            encoding: 'utf8',
        });

        if (buildResult.status !== 0) {
            throw new Error(`Failed to compile standalone binary:\n${buildResult.stderr}\n${buildResult.stdout}`);
        }

        if (!existsSync(binaryPath)) {
            throw new Error(`Compiled binary is missing at ${binaryPath}`);
        }

        chmodSync(binaryPath, 0o755);
    }, 120_000);

    afterAll(() => {
        rmSync(isolatedRunDir, {recursive: true, force: true});
    });

    describe('golden PNG renders', () => {
        test('fixture suite includes all expected charts', () => {
            expect(FIXTURE_NAMES.length).toBe(8);
        });

        for (const fixtureName of FIXTURE_NAMES) {
            test(`renders ${fixtureName} matching golden PNG`, () => {
                const xmlPath = join(fixturesDir, `${fixtureName}.xml`);
                const goldenPath = join(goldenDir, `${fixtureName}.png`);
                const actualPath = join(isolatedRunDir, `${fixtureName}.png`);
                const chartXML = readFileSync(xmlPath, 'utf8');

                const result = runBinary(chartXML, actualPath);

                expect(result.status).toBe(0);
                expect(existsSync(actualPath)).toBe(true);

                if (SHOULD_UPDATE_GOLDEN) {
                    copyFileSync(actualPath, goldenPath);
                }

                comparePng(actualPath, goldenPath, FIXTURE_EXPECTED_SIZES.get(fixtureName), fixtureName);
            });
        }
    });

    test.each(['2026年6月5日 11:47 時点', '截至 2026年6月5日 上午 11:47', '截至 2026年6月5日 下午 11:47'])('renders mixed-script timestamp through real web Skia: %s', (timestamp) => {
        // Given a chart with a localized timestamp requiring both brand and supplemental fonts
        const chartXML = readFileSync(join(fixturesDir, 'monthly-spend.xml'), 'utf8').replace('As of: May 6, 12:49 PM PT', timestamp);
        const actualPath = join(isolatedRunDir, `${timestamp}.png`);

        // When the compiled renderer draws the label using the real web Skia implementation
        const result = runBinary(chartXML, actualPath);

        // Then glyph fallback renders successfully without unsupported font-manager lookups
        expect(result.stderr).toBe('');
        expect(result.status).toBe(0);
        expect(existsSync(actualPath)).toBe(true);
    });

    test('keeps valid timestamps visible without a locale provider', () => {
        // Given identical charts with either a valid server timestamp or an empty label
        const template = readFileSync(join(fixturesDir, 'monthly-spend.xml'), 'utf8');
        const originalTimestamp = 'As of: May 6, 12:49 PM PT';
        const timestampPath = join(isolatedRunDir, 'timestamp-fallback.png');
        const emptyPath = join(isolatedRunDir, 'timestamp-empty.png');

        // When the standalone binary renders both without an app locale provider
        const timestampResult = runBinary(template.replace(originalTimestamp, 'As of: Jun 5, 2026 at 06:47 PM'), timestampPath);
        const emptyResult = runBinary(template.replace(originalTimestamp, ''), emptyPath);

        // Then the timestamp adds visible pixels rather than matching an empty label
        expect(timestampResult.status).toBe(0);
        expect(emptyResult.status).toBe(0);
        const timestamp = PNG.sync.read(readFileSync(timestampPath));
        const empty = PNG.sync.read(readFileSync(emptyPath));
        expect(timestamp.data.equals(empty.data)).toBe(false);
    });

    describe('validation errors', () => {
        test('rejects missing dimensions overlay', () => {
            const xmlPath = join(fixturesDir, 'missing-dimensions-overlay.xml');
            const actualPath = join(isolatedRunDir, 'negative.png');
            const chartXML = readFileSync(xmlPath, 'utf8');

            const result = runBinary(chartXML, actualPath);

            expect(result.status).toBe(1);
            expect(result.stderr).toContain('require explicit width and height');
            expect(existsSync(actualPath)).toBe(false);
        });
    });
});
