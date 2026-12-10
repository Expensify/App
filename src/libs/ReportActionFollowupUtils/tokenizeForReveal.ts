import type {AnyNode, Document} from 'domhandler';

import render from 'dom-serializer';
import {ElementType} from 'domelementtype';
import {DomUtils, parseDocument} from 'htmlparser2';
import sortedLastIndex from 'lodash/sortedLastIndex';

/**
 * Tags whose content can't be split mid-element without looking broken
 * (half mention, partial emoji codepoint, anchor without its URL).
 */
const ATOMIC_TAGS = new Set(['mention-user', 'mention-report', 'emoji', 'a', 'code', 'img']);

/**
 * One reveal point. `path` is the index path from the doc root to the anchor
 * node; `textEndIdx` (when present) is the character offset to truncate that
 * node's text data to. `textLength` is how many text characters the anchor adds.
 */
type Anchor = {
    path: number[];
    textEndIdx?: number;
    textLength: number;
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
            for (let i = 1; i <= text.length; i += 1) {
                anchors.push({path: path.slice(), textEndIdx: i, textLength: 1});
            }
            return;
        }
        if (node.type !== ElementType.Tag) {
            return;
        }
        const elem = node;
        const tagName = elem.name.toLowerCase();
        if (ATOMIC_TAGS.has(tagName)) {
            anchors.push({path: path.slice(), textLength: DomUtils.textContent(elem).length});
            return;
        }
        if (!elem.children || elem.children.length === 0) {
            anchors.push({path: path.slice(), textLength: 0});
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
 * `textLengths` has, for each stage, how many text characters it shows, without its tags.
 */
type RevealStages = {
    length: number;
    at: (index: number) => string | undefined;
    textLengths: number[];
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
    const textLengths = [0];
    for (const anchor of anchors) {
        textLengths.push((textLengths.at(-1) ?? 0) + anchor.textLength);
    }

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

    return {length, at, textLengths};
}

/**
 * Index of the stage whose HTML is `html`, or -1 when no stage matches. Every stage is longer than the
 * one before it, so a binary search on length finds the only stage that can match.
 */
function findRevealStage(stages: RevealStages, html: string): number {
    let low = 0;
    let high = stages.length - 1;
    while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        const stage = stages.at(middle) ?? '';
        if (stage.length === html.length) {
            return stage === html ? middle : -1;
        }
        if (stage.length < html.length) {
            low = middle + 1;
        } else {
            high = middle - 1;
        }
    }
    return -1;
}

/**
 * Index of the last stage that shows no more text than `textLength`. It finds where a reveal should continue
 * when the HTML on screen came from another renderer, so `findRevealStage` has no stage with the same HTML.
 */
function findRevealStageByTextLength(stages: RevealStages, textLength: number): number {
    return Math.max(0, sortedLastIndex(stages.textLengths, textLength) - 1);
}

/** Number of text characters in the HTML, without its tags. */
function getHtmlTextLength(html: string): number {
    return DomUtils.textContent(parseDocument(html, {recognizeSelfClosing: true})).length;
}

/** Stages of an empty reply, where the empty stage 0 is the only one. */
const EMPTY_REVEAL_STAGES = tokenizeForReveal('');

export default tokenizeForReveal;
export {EMPTY_REVEAL_STAGES, findRevealStage, findRevealStageByTextLength, getHtmlTextLength};
export type {RevealStages};
