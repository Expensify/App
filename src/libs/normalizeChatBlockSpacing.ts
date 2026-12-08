/**
 * Gives chat message HTML one consistent gap between blocks of text.
 *
 * Markdown turns a blank line into two `<br />` tags, which leaves a full empty line between paragraphs. A line that is
 * only bold text reads as a heading, but it is followed by a single `<br />`, so it sits tight against the text below.
 * This replaces both with a `<block-gap />` element, which renders as the same fixed space that sits above lists.
 */
import {BREAK_PATTERN, SPACED_BLOCK_TAGS, transformOutsideCodeBlocks} from './ChatHtmlPatterns';

const GAP = '<block-gap />';
const BLOCK_TAGS = SPACED_BLOCK_TAGS.join('|');

const BLANK_LINES = new RegExp(`(?:${BREAK_PATTERN}\\s*){2,}`, 'gi');
const BOLD_LINE = new RegExp(`(^|${BREAK_PATTERN}|${GAP}|</(?:${BLOCK_TAGS})>)(\\s*<strong>(?:(?!</?strong>|${BREAK_PATTERN})[\\s\\S])+</strong>\\s*)${BREAK_PATTERN}`, 'gi');
const SPACER_BEFORE_BLOCK = new RegExp(`(?:${GAP}|${BREAK_PATTERN})\\s*(?=<(?:${BLOCK_TAGS})[\\s/>])`, 'gi');
const SPACER_AFTER_BLOCK = new RegExp(`(</(?:${BLOCK_TAGS})>)\\s*(?:${GAP}|${BREAK_PATTERN})`, 'gi');
const EDGE_GAPS = new RegExp(`^(?:\\s*${GAP})+|(?:${GAP}\\s*)+$`, 'g');

/**
 * Each bold line's match uses up the break that the next line needs as its anchor, so back-to-back bold lines are
 * handled one per pass until nothing changes.
 */
function addGapsBelowBoldLines(html: string): string {
    let previous = '';
    let result = html;
    while (result !== previous) {
        previous = result;
        result = result.replaceAll(BOLD_LINE, `$1$2${GAP}`);
    }
    return result;
}

function normalizeChatBlockSpacing(html: string): string {
    return transformOutsideCodeBlocks(html, (outsideCode) =>
        addGapsBelowBoldLines(outsideCode.replaceAll(BLANK_LINES, GAP)).replaceAll(SPACER_BEFORE_BLOCK, '').replaceAll(SPACER_AFTER_BLOCK, '$1').replaceAll(EDGE_GAPS, ''),
    );
}

export default normalizeChatBlockSpacing;
