/**
 * Shared pieces for the steps that reshape chat message HTML before it renders (convertDashLinesToLists and
 * normalizeChatBlockSpacing), so both read line breaks, block elements and code blocks the same way.
 */

/** Matches a line break tag in any of the forms markdown and email HTML use */
const BREAK_PATTERN = '<br\\s*/?>';

/** Block elements that render with their own vertical margins */
const SPACED_BLOCK_TAGS = ['ul', 'ol', 'blockquote', 'pre', 'h1', 'table', 'bullet-list'];

const CODE_BLOCK = /<pre(?:\s[^>]*)?>[\s\S]*?<\/pre>/gi;
const CODE_BLOCK_PLACEHOLDER = /<pre data-code-block="(\d+)"><\/pre>/g;

/**
 * Runs a transform on everything except code blocks. Code must render exactly as typed, so each `<pre>` is swapped for
 * an empty placeholder `<pre>` while the transform runs, which still reads as a block element, then restored.
 */
function transformOutsideCodeBlocks(html: string, transform: (html: string) => string): string {
    const codeBlocks: string[] = [];
    const htmlWithPlaceholders = html.replaceAll(CODE_BLOCK, (codeBlock) => {
        codeBlocks.push(codeBlock);
        return `<pre data-code-block="${codeBlocks.length - 1}"></pre>`;
    });
    if (codeBlocks.length === 0) {
        return transform(html);
    }
    return transform(htmlWithPlaceholders).replaceAll(CODE_BLOCK_PLACEHOLDER, (placeholder, index: string) => codeBlocks.at(Number(index)) ?? placeholder);
}

export {BREAK_PATTERN, SPACED_BLOCK_TAGS, transformOutsideCodeBlocks};
