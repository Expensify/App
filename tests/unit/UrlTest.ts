import * as Url from '@src/libs/Url';

describe('Url', () => {
    describe('getPathFromURL()', () => {
        it('It should work correctly', () => {
            expect(Url.getPathFromURL('http://www.foo.com')).toEqual('');
            expect(Url.getPathFromURL('http://foo.com/blah_blah')).toEqual('blah_blah');
            expect(Url.getPathFromURL('http://foo.com/blah_blah_(wikipedia)')).toEqual('blah_blah_(wikipedia)');
            expect(Url.getPathFromURL('http://www.example.com/wpstyle/?p=364')).toEqual('wpstyle/?p=364');
            expect(Url.getPathFromURL('https://www.example.com/foo/?bar=baz&inga=42&quux')).toEqual('foo/?bar=baz&inga=42&quux');
            expect(Url.getPathFromURL('http://foo.com/(something)?after=parens')).toEqual('(something)?after=parens');
            expect(Url.getPathFromURL('http://code.google.com/events/#&product=browser')).toEqual('events/#&product=browser');
            expect(Url.getPathFromURL('http://foo.bar/?q=Test%20URL-encoded%20stuff')).toEqual('?q=Test%20URL-encoded%20stuff');
            expect(Url.getPathFromURL('http://www.test.com/path?param=123#123')).toEqual('path?param=123#123');
            expect(Url.getPathFromURL('http://1337.net')).toEqual('');
            expect(Url.getPathFromURL('http://a.b-c.de/')).toEqual('');
            expect(Url.getPathFromURL('https://sd1.sd2.docs.google.com/')).toEqual('');
            expect(Url.getPathFromURL('https://expensify.cash/#/r/1234')).toEqual('#/r/1234');
            expect(Url.getPathFromURL('https://github.com/Expensify/ReactNativeChat/pull/6.45')).toEqual('Expensify/ReactNativeChat/pull/6.45');
            expect(Url.getPathFromURL('https://github.com/Expensify/Expensify/issues/143,231')).toEqual('Expensify/Expensify/issues/143,231');
            expect(Url.getPathFromURL('testRareTLDs.beer')).toEqual('');
            expect(Url.getPathFromURL('test@expensify.com')).toEqual('');
            expect(Url.getPathFromURL('test.completelyFakeTLD')).toEqual('');
            expect(
                Url.getPathFromURL(
                    'https://www.expensify.com/_devportal/tools/logSearch/#query=request_id:(%22Ufjjim%22)+AND+timestamp:[2021-01-08T03:48:10.389Z+TO+2021-01-08T05:48:10.389Z]&index=logs_expensify-008878)',
                ),
                // cspell:disable-next-line
            ).toEqual('_devportal/tools/logSearch/#query=request_id:(%22Ufjjim%22)+AND+timestamp:[2021-01-08T03:48:10.389Z+TO+2021-01-08T05:48:10.389Z]&index=logs_expensify-008878)');
            expect(Url.getPathFromURL('http://necolas.github.io/react-native-web/docs/?path=/docs/components-pressable--disabled ')).toEqual(
                'react-native-web/docs/?path=/docs/components-pressable--disabled',
            );
            expect(Url.getPathFromURL('https://github.com/Expensify/Expensify.cash/issues/123#:~:text=Please%20work/Expensify.cash ')).toEqual(
                'Expensify/Expensify.cash/issues/123#:~:text=Please%20work/Expensify.cash',
            );
            expect(Url.getPathFromURL('mm..food ')).toEqual('');
            expect(Url.getPathFromURL('https://upwork.com/jobs/~016781e062ce860b84 ')).toEqual('jobs/~016781e062ce860b84');
            expect(
                Url.getPathFromURL(
                    "https://bastion1.sjc/logs/app/kibana#/discover?_g=()&_a=(columns:!(_source),index:'2125cbe0-28a9-11e9-a79c-3de0157ed580',interval:auto,query:(language:lucene,query:''),sort:!(timestamp,desc))",
                ),
            ).toEqual(
                "logs/app/kibana#/discover?_g=()&_a=(columns:!(_source),index:'2125cbe0-28a9-11e9-a79c-3de0157ed580',interval:auto,query:(language:lucene,query:''),sort:!(timestamp,desc))",
            );
            expect(
                Url.getPathFromURL("https://google.com/maps/place/The+Flying'+Saucer/@42.4043314,-86.2742418,15z/data=!4m5!3m4!1s0x0:0xe28f6108670216bc!8m2!3d42.4043316!4d-86.2742121"),
            ).toEqual("maps/place/The+Flying'+Saucer/@42.4043314,-86.2742418,15z/data=!4m5!3m4!1s0x0:0xe28f6108670216bc!8m2!3d42.4043316!4d-86.2742121");
            expect(
                Url.getPathFromURL(
                    'https://google.com/maps/place/%E9%9D%92%E5%B3%B6%E9%80%A3%E7%B5%A1%E8%88%B9%E4%B9%97%E5%A0%B4/@33.7363156,132.4877213,17.78z/data=!4m5!3m4!1s0x3545615c8c65bf7f:0xb89272c1a705a33f!8m2!3d33.7366776!4d132.4878843 ',
                ),
            ).toEqual(
                'maps/place/%E9%9D%92%E5%B3%B6%E9%80%A3%E7%B5%A1%E8%88%B9%E4%B9%97%E5%A0%B4/@33.7363156,132.4877213,17.78z/data=!4m5!3m4!1s0x3545615c8c65bf7f:0xb89272c1a705a33f!8m2!3d33.7366776!4d132.4878843',
            );
            expect(
                Url.getPathFromURL(
                    'https://www.google.com/maps/place/Taj+Mahal+@is~"Awesome"/@27.1751496,78.0399535,17z/data=!4m12!1m6!3m5!1s0x39747121d702ff6d:0xdd2ae4803f767dde!2sTaj+Mahal!8m2!3d27.1751448!4d78.0421422!3m4!1s0x39747121d702ff6d:0xdd2ae4803f767dde!8m2!3d27.1751448!4d78.0421422',
                ),
            ).toEqual(
                'maps/place/Taj+Mahal+@is~%22Awesome%22/@27.1751496,78.0399535,17z/data=!4m12!1m6!3m5!1s0x39747121d702ff6d:0xdd2ae4803f767dde!2sTaj+Mahal!8m2!3d27.1751448!4d78.0421422!3m4!1s0x39747121d702ff6d:0xdd2ae4803f767dde!8m2!3d27.1751448!4d78.0421422',
            );
            expect(
                Url.getPathFromURL(
                    'https://new.expensify.com/r/443044983936732/attachment?source=https://www.expensify.com/chat-attachments/3915228701265930556/w_a758d3c8444a64f98d37205b17141388064d458e.jpg',
                ),
            ).toEqual('r/443044983936732/attachment?source=https://www.expensify.com/chat-attachments/3915228701265930556/w_a758d3c8444a64f98d37205b17141388064d458e.jpg');
        });
    });
    describe('hasSameExpensifyOrigin()', () => {
        describe('happy path', () => {
            it('It should work correctly', () => {
                expect(Url.hasSameExpensifyOrigin('https://new.expensify.com/inbox/124', 'https://new.expensify.com/inbox/123')).toBe(true);
            });
            it('It should work correctly with www in both urls', () => {
                expect(Url.hasSameExpensifyOrigin('https://www.new.expensify.com/inbox/124', 'https://www.new.expensify.com/action/123')).toBe(true);
            });
            it('It should work correctly with www in one of two urls', () => {
                expect(Url.hasSameExpensifyOrigin('https://new.expensify.com/action/1234', 'https://www.new.expensify.com/action/123')).toBe(true);
            });
            it('It should work correctly with old dot', () => {
                expect(Url.hasSameExpensifyOrigin('https://expensify.com/action/123', 'https://www.expensify.com/action/123')).toBe(true);
            });
            it('It should work correctly with local urls', () => {
                expect(Url.hasSameExpensifyOrigin('https://www.expensify.com.dev/inbox/123', 'https://expensify.com.dev/inbox/123')).toBe(true);
            });
        });
        describe('failure path', () => {
            it('It should work correctly with two origin urls', () => {
                expect(Url.hasSameExpensifyOrigin('https://new.expensify.com/inbox/124', 'https://expensify.com/inbox/123')).toBe(false);
            });
            it('It should work correctly with www', () => {
                expect(Url.hasSameExpensifyOrigin('https://www.expensify.com/inbox/124', 'https://www.new.expensify.com/action/123')).toBe(false);
            });
            it('It should work correctly with  www', () => {
                expect(Url.hasSameExpensifyOrigin('https://expensify.com/action/1234', 'https://www.new.expensify.com/action/123')).toBe(false);
            });
        });
    });
    describe('isURLOnOrigin()', () => {
        it.each(['https://expensify.com/r/123', 'https://expensify.com', 'https://expensify.com:443/r/123?tab=1#top'])('finds %s on its origin', (url) => {
            // Given a URL on the origin, with or without a path or the default port
            // When it is compared with that origin
            const isOnOrigin = Url.isURLOnOrigin(url, 'https://expensify.com');

            // Then it is on the origin
            expect(isOnOrigin).toBe(true);
        });

        it.each([
            'https://expensify.com.au/r/123',
            'https://expensify.community/r/123',
            'https://expensify.com@example.com/r/123',
            'https://expensify.com:8443/r/123',
            'https://www.expensify.com/r/123',
            'http://expensify.com/r/123',
            'r/123',
        ])('does not find %s on another origin', (url) => {
            // Given a URL that only starts like the origin, differs from it by port, subdomain or scheme, or isn't absolute
            // When it is compared with that origin
            const isOnOrigin = Url.isURLOnOrigin(url, 'https://expensify.com');

            // Then it isn't on the origin, because the whole parsed origin has to match
            expect(isOnOrigin).toBe(false);
        });
    });
    describe('getUrlWithParams', () => {
        it.each([
            ['adds params to URL without existing query', '/search', {q: 'hello world', page: 2}, '/search?q=hello+world&page=2'],
            ['merges with existing query params', '/search?q=old', {page: 2, q: 'new'}, '/search?q=new&page=2'],
            ['works with absolute URL', 'https://example.com/items?sort=asc', {page: 5}, 'https://example.com/items?sort=asc&page=5'],
            ['encodes special characters', '/search', {q: 'hello & world'}, '/search?q=hello+%26+world'],
            ['returns same URL if no params', '/search', {}, '/search'],
            ['returns same URL if params are undefined', '/search', {q: undefined}, '/search'],
        ])('%s', (_, baseUrl, params, expected) => {
            expect(Url.getUrlWithParams(baseUrl, params)).toBe(expected);
        });
    });
    describe('getSearchParamFromPath', () => {
        it.each([
            ['returns null when no query string', 'search/hold/search', 'q', null],
            // cspell:disable-next-line
            ['reads query param from path', 'search/hold/search?q=type%3aexpense&name=Expenses', 'q', 'type:expense'],
            ['returns null for missing param', 'search/hold/search?name=Expenses', 'q', null],
            // cspell:disable-next-line
            ['handles hash fragments', 'search/hold/search?q=type%3aexpense#section', 'q', 'type:expense'],
            ['decodes ampersand', 'search/hold/search?q=AT%26T', 'q', 'AT&T'],
            // cspell:disable-next-line
            ['decodes slash', 'search/hold/search?q=foo%2fbar', 'q', 'foo/bar'],
            ['decodes encoded percent', 'search/hold/search?q=100%25', 'q', '100%'],
            ['returns raw value when decoding fails', 'search/hold/search?q=100%', 'q', '100%'],
            // cspell:disable-next-line
            ['double decodes encoded percent', 'search/hold/search?q=foo%252fbar', 'q', 'foo/bar'],
            [
                'reads query from encoded backTo segment',
                // cspell:disable-next-line
                'create/split-expense/overview/4936432564974252/324399768798079300/0/search/%2Fsearch%3Fq=type%253Aexpense-report%2520sortBy%253Adate%2520sortOrder%253Adesc%2520action%253Asubmit%2520from%253A21227763/amount',
                'q',
                'type:expense-report sortBy:date sortOrder:desc action:submit from:21227763',
            ],
        ])('%s', (_, path, param, expected) => {
            expect(Url.getSearchParamFromPath(path, param)).toBe(expected);
        });
    });
    describe('decodeURIComponentSafely', () => {
        it('decodes valid percent-encoding', () => {
            // Given a value with valid escapes, including a multi-byte one
            const value = 'bank%20statement%E2%82%AC.pdf';

            // When it is decoded
            const decoded = Url.decodeURIComponentSafely(value);

            // Then it matches what decodeURIComponent returns
            expect(decoded).toBe('bank statement€.pdf');
        });

        it.each([
            ['a lone percent sign', '100%.png'],
            ['an invalid escape', 'image%zz.png'],
            ['a truncated multi-byte escape', 'price%E2%82.png'],
        ])('returns the raw value for %s', (_, value) => {
            // Given a value from untrusted content whose percent-encoding makes decodeURIComponent throw
            expect(() => decodeURIComponent(value)).toThrow(URIError);

            // When it is decoded safely
            const decoded = Url.decodeURIComponentSafely(value);

            // Then the raw value is returned instead of an exception
            expect(decoded).toBe(value);
        });
    });

    describe('hasSecureLinkKey', () => {
        it.each([
            '/r/123?secureKey=abc',
            'r/123?x=1&secureKey=abc',
            'https://new.expensify.com/r/123?secureKey=abc#top',
            '/r/123?secureKe%79=abc',
            '/r/123?x=1&secure%4Bey=abc',
            '/r/123?x=1#&secureKe%79=abc',
        ])('finds the key in %s', (url) => {
            // Given a link whose query has the secure key param, with its name written literally or with percent-encoding
            // When the link is checked
            // Then the key is found, since navigation decodes the name either way
            expect(Url.hasSecureLinkKey(url)).toBe(true);
        });

        it.each(['/r/123', '/r/123?x=1', '/r/123?key=secureKey', '/r/123?secureKe%2579=abc', '', null, undefined])('finds no key in %s', (url) => {
            // Given a link without the param, or one whose name only decodes to it when decoded twice
            // When the link is checked
            // Then no key is found
            expect(Url.hasSecureLinkKey(url)).toBe(false);
        });
    });
});
