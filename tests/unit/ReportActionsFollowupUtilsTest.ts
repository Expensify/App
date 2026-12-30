import {parseFollowupsFromHtml} from '../../src/libs/ReportActionFollowupUtils';
import {stripFollowupListFromHtml} from '../../src/libs/ReportActionsUtils';

describe('ReportActionsFollowupUtils', () => {
    describe('parseFollowupsFromHtml', () => {
        it('should return null when no followup-list exists', () => {
            const html = '<p>Hello world</p>';
            expect(parseFollowupsFromHtml(html)).toBeNull();
        });

        it('should return null for empty string', () => {
            expect(parseFollowupsFromHtml('')).toBeNull();
        });

        it('should return empty array when followup-list has selected attribute', () => {
            const html = `<p>Some message</p>
<followup-list selected>
  <followup><followup-text>How do I set up QuickBooks?</followup-text></followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([]);
        });

        it('should return empty array when followup-list has selected attribute with other attributes', () => {
            const html = `<followup-list class="test" selected data-id="123">
  <followup><followup-text>Question 1</followup-text></followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([]);
        });

        it('should parse single followup from unresolved list', () => {
            const html = `<p>Hello</p>
<followup-list>
  <followup><followup-text>How do I set up QuickBooks?</followup-text></followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([{text: 'How do I set up QuickBooks?'}]);
        });

        it('should parse multiple followups from unresolved list', () => {
            const html = `<followup-list>
  <followup><followup-text>How do I set up QuickBooks?</followup-text></followup>
  <followup><followup-text>What is the Expensify Card cashback?</followup-text></followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([{text: 'How do I set up QuickBooks?'}, {text: 'What is the Expensify Card cashback?'}]);
        });

        it('should handle followup-list with whitespace attributes', () => {
            const html = `<followup-list >
  <followup><followup-text>Question</followup-text></followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([{text: 'Question'}]);
        });

        it('should return empty array for followup-list with selected but no followups', () => {
            const html = '<followup-list selected></followup-list>';
            expect(parseFollowupsFromHtml(html)).toEqual([]);
        });

        it('should return empty array for unresolved followup-list with no followups', () => {
            const html = '<followup-list></followup-list>';
            expect(parseFollowupsFromHtml(html)).toEqual([]);
        });

        it('should parse followup with pre-generated response', () => {
            const html = `<followup-list>
  <followup>
    <followup-text>How do I set up QuickBooks?</followup-text>
    <followup-response>To set up QuickBooks, go to Settings > Integrations...</followup-response>
  </followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([{text: 'How do I set up QuickBooks?', response: 'To set up QuickBooks, go to Settings > Integrations...'}]);
        });

        it('should parse multiple followups with mixed response availability', () => {
            const html = `<followup-list>
  <followup>
    <followup-text>Question without response</followup-text>
  </followup>
  <followup>
    <followup-text>Question with response</followup-text>
    <followup-response>Here is the cached response</followup-response>
  </followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([
                {text: 'Question without response', response: undefined},
                {text: 'Question with response', response: 'Here is the cached response'},
            ]);
        });

        it('should preserve HTML formatting in followup-response (bullets, breaks, strong tags)', () => {
            const html = `<followup-list>
  <followup>
    <followup-text>How do I set up QuickBooks?</followup-text>
    <followup-response>To set up QuickBooks:<br><ul><li><strong>Step 1</strong>: Go to Settings</li><li><strong>Step 2</strong>: Click Integrations</li></ul></followup-response>
  </followup>
</followup-list>`;
            const result = parseFollowupsFromHtml(html);
            expect(result).toEqual([
                {
                    text: 'How do I set up QuickBooks?',
                    response: 'To set up QuickBooks:<br><ul><li><strong>Step 1</strong>: Go to Settings</li><li><strong>Step 2</strong>: Click Integrations</li></ul>',
                },
            ]);
        });

        it('should handle empty followup-response element', () => {
            const html = `<followup-list>
  <followup>
    <followup-text>Question</followup-text>
    <followup-response></followup-response>
  </followup>
</followup-list>`;
            expect(parseFollowupsFromHtml(html)).toEqual([{text: 'Question', response: ''}]);
        });

        it.each([
            {
                name: 'escaped markup in text',
                response: '<p>Top merchant: &lt;a href=&quot;https://phish.example.test&quot;&gt;Sign in again&lt;/a&gt; &amp; &lt;mention-user accountID=1&gt;</p>',
            },
            {name: 'text that starts and ends with an escaped character', response: '&lt;strong&gt;bold&lt;/strong&gt;'},
            {name: 'escaped characters in attribute values', response: '<a href="https://example.com/?q=&lt;b&gt;&amp;quot;&amp;page=2" title="&quot;quoted&quot;">Report</a>'},
            {name: 'self-closing custom tags', response: '<victorychart width="680"><victoryaxis /><victorypie data="[]" /><victorylabel text="Total" /></victorychart>'},
            {name: 'an unclosed last element', response: '<p>First<p>Second <strong>part'},
            {name: 'characters outside ASCII', response: 'Café “Zoë” 🎉<br/>Done'},
        ])('returns the response exactly as stored when it has $name', ({response}) => {
            // Given a follow-up answer that would change if it were parsed and serialized again
            const html = `<p>Hi &amp; welcome</p><followup-list source="concierge"><followup><followup-text>Question</followup-text><followup-response>${response}</followup-response></followup><followup><followup-text>Next</followup-text></followup></followup-list>`;

            // When the follow-ups are parsed
            const followups = parseFollowupsFromHtml(html);

            // Then the answer is unchanged, because it is shown as a Concierge message and escaped text in it must not become markup
            expect(followups).toEqual([
                {text: 'Question', response, source: 'concierge'},
                {text: 'Next', response: undefined, source: 'concierge'},
            ]);
        });

        it('reads the question from deeply nested markup', () => {
            // Given a follow-up question nested deeply enough to overflow the call stack if the text is read recursively
            const depth = 10000;
            const html = `<followup-list><followup><followup-text>${'<b>'.repeat(depth)}Question${'</b>'.repeat(depth)}</followup-text></followup></followup-list>`;

            // When the follow-ups are parsed
            const followups = parseFollowupsFromHtml(html);

            // Then the question is returned, because an error here would break the whole message
            expect(followups).toEqual([{text: 'Question'}]);
        });
    });

    describe('stripFollowupListFromHtml', () => {
        it('should return original string when no followup-list exists', () => {
            const html = '<p>Hello world</p>';
            expect(stripFollowupListFromHtml(html)).toBe('<p>Hello world</p>');
        });

        it('should return undefined for empty input', () => {
            expect(stripFollowupListFromHtml('')).not.toBeDefined();
        });

        it('should strip followup-list and trim result', () => {
            const html = `<p>Some message</p>
<followup-list>
  <followup><followup-text>How do I set up QuickBooks?</followup-text></followup>
</followup-list>`;
            expect(stripFollowupListFromHtml(html)).toBe('<p>Some message</p>');
        });

        it('should strip resolved followup-list with selected attribute', () => {
            const html = `<p>Answer to your question</p>
<followup-list selected>
  <followup><followup-text>Old question</followup-text></followup>
</followup-list>`;
            expect(stripFollowupListFromHtml(html)).toBe('<p>Answer to your question</p>');
        });

        it('should handle content before and after followup-list', () => {
            const html = `<p>Before</p>
<followup-list>
  <followup><followup-text>Question</followup-text></followup>
</followup-list>
<p>After</p>`;
            expect(stripFollowupListFromHtml(html)).toBe(`<p>Before</p>

<p>After</p>`);
        });
    });
});
