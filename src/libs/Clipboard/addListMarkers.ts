/**
 * Writes list numbers and bullets into list HTML as text.
 * The chat draws them from the list tags, so they are not part of the message text, and both the plain-text and
 * the Markdown conversion would copy a list without them.
 */
import CONST from '@src/CONST';

// Attributes of a tag. A quoted value can contain `>`, which must not end the tag early.
const TAG_ATTRIBUTES = String.raw`(?:"[^"]*"|'[^']*'|[^'">])*`;

// A list tag, plus any paragraph or div that opens right after it. Web pages often wrap the text of an item in one,
// and the marker has to go inside that wrapper to stay on the same line as the text. The whitespace after the tag is
// captured for the same reason: formatted HTML puts a line break between `<li>` and its text.
const LIST_TAG = new RegExp(String.raw`<(\/?)(ol|ul|li)\b(${TAG_ATTRIBUTES})>((?:\s*<(?:p|div)\b${TAG_ATTRIBUTES}>)*)(\s*)`, 'gi');
const LIST_ITEM_TAG = /<li\b/i;

// Code is copied as written. Some pages number the lines of a code block with list tags, and those are not list items.
const CODE_BLOCK = /(<pre\b[\s\S]*?<\/pre>)/gi;

// The space in front keeps attributes that only end in "start", such as `data-start`, from setting the first number.
const START_ATTRIBUTE = /\sstart\s*=\s*["']?(\d+)/i;

// An item can set its own number, and the items after it continue from there.
const VALUE_ATTRIBUTE = /\svalue\s*=\s*["']?(-?\d+)/i;

type OpenList = {isOrdered: boolean; nextNumber: number};

function addListMarkers(html: string): string {
    if (!LIST_ITEM_TAG.test(html)) {
        return html;
    }

    // Lists can be nested, and each ordered list keeps its own count.
    const openLists: OpenList[] = [];

    const writeMarker = (match: string, closingSlash: string, name: string, attributes: string, wrappers: string, whitespace: string) => {
        const isClosingTag = !!closingSlash;

        // The list tags themselves are removed and each item becomes a div. The Markdown conversion indents every
        // `<li>` by two spaces, and a div is the line boundary that the plain-text and the Markdown conversion share.
        if (name.toLowerCase() !== 'li') {
            if (isClosingTag) {
                openLists.pop();
            } else {
                openLists.push({isOrdered: name.toLowerCase() === 'ol', nextNumber: Number(START_ATTRIBUTE.exec(attributes)?.[1] ?? 1)});
            }
            return `${wrappers}${whitespace}`;
        }

        if (isClosingTag) {
            return `</div>${wrappers}${whitespace}`;
        }

        // An item outside any list is drawn with a bullet, the same as an item of an unordered list.
        const list = openLists.at(-1);
        if (!list?.isOrdered) {
            return `<div>${wrappers}${CONST.DOT_SEPARATOR} `;
        }

        const itemNumber = Number(VALUE_ATTRIBUTE.exec(attributes)?.[1] ?? list.nextNumber);
        list.nextNumber = itemNumber + 1;
        return `<div>${wrappers}${itemNumber}. `;
    };

    // Splitting on a pattern with one capture group puts every code block at an odd index.
    return html
        .split(CODE_BLOCK)
        .map((part, index) => (index % 2 === 1 ? part : part.replaceAll(LIST_TAG, writeMarker)))
        .join('');
}

export default addListMarkers;
