import {readFileSync} from 'node:fs';
import path from 'node:path';

describe('Help site Content Security Policy', () => {
    test('allows the GTM vendor scripts without allowing 6sense', () => {
        // Given the shared help site layout, which controls the CSP on every page
        const layout = readFileSync(path.resolve(__dirname, '../../docs/_layouts/default.html'), 'utf8');

        // When the CSP is parsed so hosts in other directives cannot satisfy this check
        const policy = layout.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.at(1);
        const scriptSources =
            policy
                ?.split(';')
                .find((directive) => directive.trim().startsWith('script-src '))
                ?.trim()
                .split(/\s+/) ?? [];

        // Then each active GTM vendor is allowed without adding the retired 6sense host
        expect(scriptSources).toEqual(
            expect.arrayContaining([
                'https://js.hs-scripts.com',
                'https://js.hs-analytics.net',
                'https://js.hs-banner.com',
                'https://js.hscollectedforms.net',
                'https://js.usemessages.com',
                'https://www.clarity.ms',
                'https://tag.clearbitscripts.com',
                'https://bat.bing.com',
                'https://googleads.g.doubleclick.net',
                'https://www.googleadservices.com',
            ]),
        );
        expect(scriptSources).not.toContain('https://j.6sc.co');
    });
});
