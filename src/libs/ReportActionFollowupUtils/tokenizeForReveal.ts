import CONST from '@src/CONST';

import type {AnyNode, Document} from 'domhandler';

import render from 'dom-serializer';
import {ElementType} from 'domelementtype';
import {Str} from 'expensify-common';
import {parseDocument} from 'htmlparser2';

/**
 * Tags whose content can't be split mid-element without looking broken
 * (half mention, partial emoji codepoint, anchor without its URL, table row with empty cells).
 */
const ATOMIC_TAGS = new Set(['mention-user', 'mention-report', 'emoji', 'a', 'code', 'img', 'tr']);

// Emoji in the server's HTML aren't wrapped in <emoji>, and many take several UTF-16 units.
// Hermes doesn't implement Intl.Segmenter (https://hermesengine.dev/docs/intl/), so there each code point is one character, which still keeps an emoji's halves together.
const graphemeSegmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(CONST.LOCALES.EN, {granularity: 'grapheme'}) : undefined;

function splitIntoCharacters(text: string): string[] {
    return graphemeSegmenter ? Array.from(graphemeSegmenter.segment(text), ({segment}) => segment) : Array.from(text);
}

/**
 * One reveal point. `path` is the index path from the doc root to the anchor
 * node; `textEndIdx` (when present) is the character offset to truncate that
 * node's text data to.
 */
type Anchor = {
    path: number[];
    textEndIdx?: number;
};

/**
 * Emits one anchor per character inside text nodes and one per atomic-tag
 * subtree. Formatting elements (<strong>, <em>, ...) recurse so bold appears
 * progressively rather than in one jump.
 */
function collectAnchors(doc: Document): Anchor[] {
    const anchors: Anchor[] = [];
    const visit = (node: AnyNode, path: number[]): void => {
        if (node.type === ElementType.Text) {
            const text = node.data;
            if (text.length === 0) {
                return;
            }
            // One anchor per character — atomic tags below emit a single anchor
            // per subtree, so mentions/emoji/anchors/code stay whole.
            let textEndIdx = 0;
            for (const character of splitIntoCharacters(text)) {
                textEndIdx += character.length;
                anchors.push({path: path.slice(), textEndIdx});
            }
            return;
        }
        if (node.type !== ElementType.Tag) {
            return;
        }
        const elem = node;
        const tagName = elem.name.toLowerCase();
        if (ATOMIC_TAGS.has(tagName)) {
            anchors.push({path: path.slice()});
            return;
        }
        if (!elem.children || elem.children.length === 0) {
            anchors.push({path: path.slice()});
            return;
        }
        for (const [i, child] of elem.children.entries()) {
            visit(child, [...path, i]);
        }
    };
    for (const [i, child] of doc.children.entries()) {
        visit(child, [i]);
    }
    return anchors;
}

/**
 * Builds a partial node forest up to `anchor`. Only the path branch is
 * shallow-cloned; siblings stay referentially equal for dom-serializer.
 */
function buildClippedNodes(doc: Document, anchor: Anchor): AnyNode[] {
    const clip = (siblings: readonly AnyNode[], depth: number): AnyNode[] => {
        const idx = anchor.path.at(depth) ?? 0;
        const isLeaf = depth === anchor.path.length - 1;
        const before = siblings.slice(0, idx);
        const stopNode = siblings.at(idx);
        if (!stopNode) {
            return [...before];
        }
        if (isLeaf) {
            if (stopNode.type === ElementType.Text && anchor.textEndIdx !== undefined) {
                const truncated = stopNode.cloneNode(false);
                // dom-serializer uses the parent to preserve raw text escaping.
                truncated.parent = stopNode.parent;
                truncated.data = stopNode.data.slice(0, anchor.textEndIdx);
                return [...before, truncated];
            }
            return [...before, stopNode];
        }
        if (stopNode.type !== ElementType.Tag) {
            return [...before, stopNode];
        }
        const innerChildren = clip(stopNode.children, depth + 1);
        const partialElem = stopNode.cloneNode(false);
        // dom-serializer uses the parent to preserve HTML inside MathML and SVG.
        partialElem.parent = stopNode.parent;
        partialElem.children = innerChildren;
        return [...before, partialElem];
    };
    return clip(doc.children, 0);
}

/**
 * Progressive HTML stages of a reveal. Stage 0 is empty, and each next stage
 * adds one character or one atomic tag. `at` works like `Array.prototype.at`.
 */
type RevealStages = {
    length: number;
    at: (index: number) => string | undefined;
};

/**
 * Splits HTML into progressive stages at character granularity. Atomic
 * primitives (mentions, emoji, links, code, images) stay whole.
 */
function tokenizeForReveal(html: string): RevealStages {
    // `recognizeSelfClosing` defaults to false in HTML mode, which makes the parser ignore the trailing slash on
    // custom tags like `<victorypie … />` and nest each following sibling inside the previous one.
    const doc = parseDocument(html, {recognizeSelfClosing: true});
    const anchors = collectAnchors(doc);
    const length = anchors.length + 1;

    // A long reply has thousands of stages and its reveal shows a few hundred, so a stage is serialized only when asked for.
    const at = (index: number): string | undefined => {
        const truncated = Math.trunc(index);
        const stageIndex = truncated < 0 ? length + truncated : truncated;
        if (stageIndex === 0) {
            return '';
        }
        const anchor = stageIndex > 0 ? anchors.at(stageIndex - 1) : undefined;
        if (!anchor) {
            return undefined;
        }
        // `decodeEntities` keeps `&amp;`, `&lt;` and `&gt;` escaped on the way back out, so escaped markup in a
        // comment stays text instead of being re-serialized as live markup.
        return render(buildClippedNodes(doc, anchor), {decodeEntities: true});
    };

    return {length, at};
}

/**
 * Index of the first stage whose `measure` is at least `target`, or the last stage when none is. Each stage
 * only adds to the one before it, so its measure never shrinks and a binary search finds it.
 */
function findFirstStageAtLeast(stages: RevealStages, measure: (stage: string) => number, target: number): number {
    let low = 0;
    let high = stages.length - 1;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (measure(stages.at(middle) ?? '') < target) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low;
}

/**
 * Index of the stage whose HTML is `html`, or -1 when no stage matches. Every stage is longer than the
 * one before it, so the first stage at least as long as `html` is the only one that can match.
 */
function findRevealStage(stages: RevealStages, html: string): number {
    const index = findFirstStageAtLeast(stages, (stage) => stage.length, html.length);
    return stages.at(index) === html ? index : -1;
}

function getVisibleTextLength(html: string): number {
    return Str.htmlDecode(Str.stripHTML(html)).length;
}

/**
 * Index of the first stage that shows at least as much text as `html`. Use it when `html` comes from another
 * renderer, like a draft rendered from Markdown, whose markup can't match a stage exactly.
 */
function findRevealStageByText(stages: RevealStages, html: string): number {
    return findFirstStageAtLeast(stages, getVisibleTextLength, getVisibleTextLength(html));
}

/** Stages of an empty reply, where the empty stage 0 is the only one. */
const EMPTY_REVEAL_STAGES = tokenizeForReveal('');

export default tokenizeForReveal;
export {EMPTY_REVEAL_STAGES, findRevealStage, findRevealStageByText};
export type {RevealStages};
