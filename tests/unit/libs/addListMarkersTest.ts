import addListMarkers from '@libs/Clipboard/addListMarkers';
import getClipboardText from '@libs/Clipboard/getClipboardText';
import resolveComposerPaste from '@libs/Clipboard/resolveComposerPaste';
import Parser from '@libs/Parser';

describe('addListMarkers', () => {
    it('numbers each ordered list from one and marks unordered items with a bullet', () => {
        // Given two ordered lists around an unordered one
        const html = '<ol><li>a</li><li>b</li></ol><ul><li>c</li></ul><ol><li>d</li></ol>';

        // When the markers are written out
        const result = addListMarkers(html);

        // Then the second ordered list starts again at one, because each list keeps its own count
        expect(result).toBe('<div>1. a</div><div>2. b</div><div>• c</div><div>1. d</div>');
    });

    it('continues the outer numbering after a nested list', () => {
        // Given an ordered list whose first item holds a nested bullet list
        const html = '<ol><li>a<ul><li>a1</li></ul></li><li>b</li></ol>';

        // When the markers are written out
        const result = addListMarkers(html);

        // Then the nested item gets a bullet and the next outer item is still number two
        expect(result).toBe('<div>1. a<div>• a1</div></div><div>2. b</div>');
    });

    it('starts an ordered list at its start attribute', () => {
        // Given a list that continues a count from earlier in the message, and one whose data attribute only ends in "start"
        const html = '<ol start="3"><li>c</li><li>d</li></ol><ol data-start="9"><li>e</li></ol>';

        // When the markers are written out, so the numbers have to come from the tag
        const result = addListMarkers(html);

        // Then the first list matches what the reader saw, and the unrelated attribute does not change the second
        expect(result).toBe('<div>3. c</div><div>4. d</div><div>1. e</div>');
    });

    it('numbers an item from its value attribute and continues from there', () => {
        // Given a list that skips ahead at its second item, and one whose data attribute only ends in "value"
        const html = '<ol><li>a</li><li value="5">b</li><li>c</li></ol><ol><li data-value="9">d</li></ol>';

        // When the markers are written out, so a skipped number has to come from the item
        const result = addListMarkers(html);

        // Then the numbers match what the reader saw, and the unrelated attribute does not change the second list
        expect(result).toBe('<div>1. a</div><div>5. b</div><div>6. c</div><div>1. d</div>');
    });

    it('keeps the outer numbering when a nested item sets its own number', () => {
        // Given an outer list that skips ahead, holding a nested list that skips somewhere else
        const html = '<ol><li value="3">a<ol><li value="8">a1</li><li>a2</li></ol></li><li>b</li></ol>';

        // When the markers are written out
        const result = addListMarkers(html);

        // Then each list continues from its own number, because the lists are counted separately
        expect(result).toBe('<div>3. a<div>8. a1</div><div>9. a2</div></div><div>4. b</div>');
    });

    it('puts the marker inside a paragraph that wraps the item text', () => {
        // Given list HTML from a web page, where each item wraps its text in a paragraph
        const html = '<ul><li><p>a</p></li></ul>';

        // When the markers are written out, where a marker before the paragraph would land on its own line
        const result = addListMarkers(html);

        // Then the marker sits inside the paragraph, next to the text
        expect(result).toBe('<div><p>• a</p></div>');
    });

    it('keeps the marker next to the text of an item in formatted HTML', () => {
        // Given list HTML that another app wrote with a line break and indentation after each tag
        const html = '<ol>\n  <li>\n    First\n  </li>\n</ol>';

        // When the markers are written out, where keeping that line break would separate the marker from its text
        const result = addListMarkers(html);

        // Then the text follows the marker directly, and the whitespace between tags stays where it was
        expect(result).toBe('\n  <div>1. First\n  </div>\n');
    });

    it('reads a tag to its real end when an attribute value contains a closing bracket', () => {
        // Given an item whose attribute value holds the character that normally ends a tag
        const html = '<ul><li title="a>b">x</li></ul>';

        // When the markers are written out, where stopping at that character would leak the rest of the attribute into the text
        const result = addListMarkers(html);

        // Then only the item text remains
        expect(result).toBe('<div>• x</div>');
    });

    it('does not number the lines of a code block', () => {
        // Given a list item that holds a code block whose lines a page numbered with list tags
        const html = '<ol><li>Run this<pre><ol><li>npm install</li><li>npm test</li></ol></pre></li><li>Done</li></ol>';

        // When the markers are written out, where code has to stay exactly as it was written
        const result = addListMarkers(html);

        // Then the code block is untouched and the list around it keeps counting
        expect(result).toBe('<div>1. Run this<pre><ol><li>npm install</li><li>npm test</li></ol></pre></div><div>2. Done</div>');
    });

    it('does not count a list item written inside a comment', () => {
        // Given a list with a commented-out item between two real ones
        const html = '<ol><li>a</li><!-- <li>hidden</li> --><li>b</li></ol>';

        // When it is converted to both clipboard formats, where the reader never saw the hidden item
        const plainText = getClipboardText(html);
        const paste = resolveComposerPaste(html, (value) => Parser.htmlToMarkdown(value));

        // Then the comment leaves no text behind and the second visible item is number two
        expect(plainText).toBe('1. a\n2. b');
        expect(paste).toEqual({kind: 'html', markdown: '1. a\n2. b'});
    });

    it('does not count a list tag written inside a link address', () => {
        // Given a list item with a link whose address contains an unescaped list tag
        const html = '<ol><li><a href="https://example.com/?q=<li>x">link</a></li><li>b</li></ol>';

        // When it is converted to both clipboard formats, where splitting the address would break the link
        const plainText = getClipboardText(html);
        const paste = resolveComposerPaste(html, (value) => Parser.htmlToMarkdown(value));

        // Then the link stays whole and the next item is number two
        expect(plainText).toBe('1. link\n2. b');
        expect(paste).toEqual({kind: 'html', markdown: '1. [link](https://example.com/?q=<li>x)\n2. b'});
    });

    it('escapes a list tag inside an attribute of the paragraph that wraps the item text', () => {
        // Given an item whose paragraph has a title containing an unescaped list tag
        const html = '<ul><li><p title="<li>">a</p></li></ul>';

        // When the markers are written out, where the later conversions would read that title as a tag
        const result = addListMarkers(html);

        // Then there is one marker and the title is escaped
        expect(result).toBe('<div><p title="&lt;li&gt;">• a</p></div>');
    });

    it('leaves HTML without a list unchanged', () => {
        // Given a message whose text looks like a list but has no list tags
        const html = '<div>1. typed by hand</div><strong>bold</strong>';

        // When the markers are written out, where the markers are already part of the text
        const result = addListMarkers(html);

        // Then nothing changes
        expect(result).toBe(html);
    });
});
