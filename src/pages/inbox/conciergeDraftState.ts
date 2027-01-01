import {buildAccountIDToNameMap, getMentionedAccountIDs} from '@hooks/useAccountIDToNameMap';

import Parser from '@libs/Parser';
import type {ConciergeDraftEvent} from '@libs/Pusher/types';
import {buildMentionedRoomPlaceholderMap} from '@libs/ReportIDToNameMapUtils';
import {getParsedComment} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {PersonalDetailsList, ReportAction} from '@src/types/onyx';

import {Str} from 'expensify-common';

type ConciergeDraft = {
    /** Currently rendered markdown. Pusher pacing may intentionally lag this behind the latest server snapshot. */
    bodyMarkdown?: string;
    /** Current server markdown snapshot held by the Pusher pacer so remounts can resume revealing banked text. */
    pusherTargetBodyMarkdown?: string;
    /** Current server-rendered HTML snapshot held by the Pusher pacer so remounts can resume revealing banked text. */
    pusherTargetFinalRenderedHTML?: string;
    /** Server event sequence for the current Pusher target snapshot. */
    pusherTargetSequence?: number;
    /** Newer server markdown snapshots queued behind the current Pusher target. */
    pusherQueuedTargetEvents?: ConciergeDraftEvent[];
    /** Completion event held while the Pusher pacer is still revealing banked text. */
    pusherPendingCompletionEvent?: ConciergeDraftEvent;
    /** Terminal lifecycle event used to reject stale chunks after a content-free completion. */
    pusherTerminalEvent?: ConciergeDraftEvent;
    /** Number of UTF-16 source units consumed from the current Pusher target. */
    pusherVisibleSourceOffset?: number;
    /** Source markdown prefix consumed from the current Pusher target, used to detect server-side corrections. */
    pusherVisibleSourceMarkdown?: string;
    reportAction: ReportAction;
    sequence: number;
    status: ConciergeDraftEvent['status'];
    streamSessionID: string;
    terminalReason?: string;
};

type BuildConciergeDraftReportActionParams = {
    actorAccountID?: number;
    personalDetailsList?: PersonalDetailsList;
    bodyMarkdown?: string;
    created: string;
    finalRenderedHTML?: string;
    reportActionID: string;
    reportID: string;
    isGroupPolicyReport: boolean;
};

type TextRange = {
    start: number;
    end: number;
};

type MarkdownConstruct = {
    closingDelimiter: string;
    contentEnd: number;
    contentStart: number;
    end: number;
    start: number;
    suffix?: string;
};

type VisibleConciergeDraftMarkdown = {
    bodyMarkdown: string;
    sourceMarkdown: string;
    sourceOffset: number;
};

const CONCIERGE_DRAFT_STATUS = {
    STARTED: 'started',
    UPDATED: 'updated',
    COMPLETED: 'completed',
    FAILED: 'failed',
    CLEARED: 'cleared',
} as const satisfies Record<string, ConciergeDraftEvent['status']>;

const CODE_BLOCK_DELIMITER = '```';
const INLINE_CODE_DELIMITER = '`';
const BOLD_DELIMITER = '**';
const ITALIC_DELIMITER = '*';
const STRIKETHROUGH_DELIMITER = '~~';

function isInAnyRange(position: number, ranges: TextRange[]): boolean {
    return ranges.some((range) => position >= range.start && position < range.end);
}

function isEscaped(text: string, index: number): boolean {
    let slashCount = 0;
    let pos = index - 1;

    while (pos >= 0 && text[pos] === '\\') {
        slashCount++;
        pos--;
    }

    return slashCount % 2 !== 0;
}

function isWhitespace(char: string | undefined): boolean {
    return char !== undefined && /\s/.test(char);
}

function isBasicDelimiterCandidate(text: string, pos: number, delimiter: string, ignoredRanges: TextRange[] = []): boolean {
    if (!text.startsWith(delimiter, pos) || isEscaped(text, pos) || isInAnyRange(pos, ignoredRanges)) {
        return false;
    }

    if (delimiter === ITALIC_DELIMITER) {
        return text[pos - 1] !== ITALIC_DELIMITER && text[pos + 1] !== ITALIC_DELIMITER;
    }

    return true;
}

function isOpeningDelimiterCandidate(text: string, pos: number, delimiter: string, ignoredRanges: TextRange[] = []): boolean {
    if (!isBasicDelimiterCandidate(text, pos, delimiter, ignoredRanges)) {
        return false;
    }

    return delimiter !== ITALIC_DELIMITER || !isWhitespace(text[pos + 1]);
}

function isClosingDelimiterCandidate(text: string, pos: number, delimiter: string, ignoredRanges: TextRange[] = []): boolean {
    if (!isBasicDelimiterCandidate(text, pos, delimiter, ignoredRanges)) {
        return false;
    }

    return delimiter !== ITALIC_DELIMITER || (text[pos - 1] !== undefined && !isWhitespace(text[pos - 1]));
}

function getCodeRanges(text: string): {ranges: TextRange[]; unclosedCodeBlockStart: number | null} {
    const ranges: TextRange[] = [];
    let unclosedCodeBlockStart: number | null = null;

    for (let pos = 0; pos <= text.length - CODE_BLOCK_DELIMITER.length; pos++) {
        if (!text.startsWith(CODE_BLOCK_DELIMITER, pos) || isEscaped(text, pos)) {
            continue;
        }

        if (unclosedCodeBlockStart === null) {
            unclosedCodeBlockStart = pos;
        } else {
            ranges.push({start: unclosedCodeBlockStart, end: pos + CODE_BLOCK_DELIMITER.length});
            unclosedCodeBlockStart = null;
        }
        pos += CODE_BLOCK_DELIMITER.length - 1;
    }

    let lineStart = 0;

    while (lineStart <= text.length) {
        const nextNewline = text.indexOf('\n', lineStart);
        const lineEnd = nextNewline === -1 ? text.length : nextNewline;
        let openingDelimiterIndex: number | null = null;

        for (let pos = lineStart; pos < lineEnd; pos++) {
            if (text[pos] !== INLINE_CODE_DELIMITER || isEscaped(text, pos) || isInAnyRange(pos, ranges)) {
                continue;
            }

            if (openingDelimiterIndex === null) {
                openingDelimiterIndex = pos;
            } else {
                ranges.push({start: openingDelimiterIndex, end: pos + INLINE_CODE_DELIMITER.length});
                openingDelimiterIndex = null;
            }
        }

        if (nextNewline === -1) {
            break;
        }
        lineStart = nextNewline + 1;
    }

    return {ranges, unclosedCodeBlockStart};
}

function getCodePointEnd(text: string, start: number): number {
    if (start >= text.length) {
        return text.length;
    }

    const codePoint = text.codePointAt(start);
    return Math.min(text.length, start + (codePoint && codePoint > 0xffff ? 2 : 1));
}

function getCodeBlockConstructs(text: string): MarkdownConstruct[] {
    const constructs: MarkdownConstruct[] = [];

    for (let pos = 0; pos <= text.length - CODE_BLOCK_DELIMITER.length; pos++) {
        if (!text.startsWith(CODE_BLOCK_DELIMITER, pos) || isEscaped(text, pos)) {
            continue;
        }

        const closingDelimiterIndex = text.indexOf(CODE_BLOCK_DELIMITER, pos + CODE_BLOCK_DELIMITER.length);
        if (closingDelimiterIndex === -1) {
            return constructs;
        }

        const end = closingDelimiterIndex + CODE_BLOCK_DELIMITER.length;
        constructs.push({
            closingDelimiter: CODE_BLOCK_DELIMITER,
            contentEnd: closingDelimiterIndex,
            contentStart: pos + CODE_BLOCK_DELIMITER.length,
            end,
            start: pos,
        });
        pos = end - 1;
    }

    return constructs;
}

function getInlineCodeConstructs(text: string, ignoredRanges: TextRange[]): MarkdownConstruct[] {
    const constructs: MarkdownConstruct[] = [];
    let lineStart = 0;

    while (lineStart <= text.length) {
        const nextNewline = text.indexOf('\n', lineStart);
        const lineEnd = nextNewline === -1 ? text.length : nextNewline;
        let openingDelimiterIndex: number | null = null;

        for (let pos = lineStart; pos < lineEnd; pos++) {
            if (text[pos] !== INLINE_CODE_DELIMITER || text.startsWith(CODE_BLOCK_DELIMITER, pos) || isEscaped(text, pos) || isInAnyRange(pos, ignoredRanges)) {
                continue;
            }

            if (openingDelimiterIndex === null) {
                openingDelimiterIndex = pos;
                continue;
            }

            constructs.push({
                closingDelimiter: INLINE_CODE_DELIMITER,
                contentEnd: pos,
                contentStart: openingDelimiterIndex + INLINE_CODE_DELIMITER.length,
                end: pos + INLINE_CODE_DELIMITER.length,
                start: openingDelimiterIndex,
            });
            openingDelimiterIndex = null;
        }

        if (nextNewline === -1) {
            break;
        }
        lineStart = nextNewline + 1;
    }

    return constructs;
}

function getLinkConstructs(text: string, ignoredRanges: TextRange[]): MarkdownConstruct[] {
    const constructs: MarkdownConstruct[] = [];

    for (let pos = 0; pos < text.length; pos++) {
        if (text[pos] !== '[' || isEscaped(text, pos) || isInAnyRange(pos, ignoredRanges)) {
            continue;
        }

        const closeBracketIndex = text.indexOf(']', pos + 1);
        if (closeBracketIndex === -1 || text[closeBracketIndex + 1] !== '(') {
            continue;
        }

        const closeParenIndex = text.indexOf(')', closeBracketIndex + 2);
        if (closeParenIndex === -1) {
            continue;
        }

        const start = pos > 0 && text[pos - 1] === '!' && !isEscaped(text, pos - 1) ? pos - 1 : pos;
        const end = closeParenIndex + 1;
        constructs.push({
            closingDelimiter: '',
            contentEnd: closeBracketIndex,
            contentStart: pos + 1,
            end,
            start,
            suffix: text.slice(closeBracketIndex, end),
        });
        pos = end - 1;
    }

    return constructs;
}

function getDelimitedConstructs(text: string, delimiter: string, ignoredRanges: TextRange[]): MarkdownConstruct[] {
    const constructs: MarkdownConstruct[] = [];
    let openingDelimiterIndex: number | null = null;

    for (let pos = 0; pos <= text.length - delimiter.length; pos++) {
        if (openingDelimiterIndex === null) {
            if (!isOpeningDelimiterCandidate(text, pos, delimiter, ignoredRanges)) {
                continue;
            }
            openingDelimiterIndex = pos;
            pos += delimiter.length - 1;
            continue;
        }

        if (!isClosingDelimiterCandidate(text, pos, delimiter, ignoredRanges)) {
            continue;
        }

        constructs.push({
            closingDelimiter: delimiter,
            contentEnd: pos,
            contentStart: openingDelimiterIndex + delimiter.length,
            end: pos + delimiter.length,
            start: openingDelimiterIndex,
        });
        openingDelimiterIndex = null;
        pos += delimiter.length - 1;
    }

    return constructs;
}

/** Finds the construct that contains the offset, in a list sorted by start that has no overlaps. */
function findConstructAtOffset(constructs: MarkdownConstruct[], offset: number): MarkdownConstruct | null {
    let low = 0;
    let high = constructs.length - 1;

    while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        const construct = constructs.at(middle);
        if (!construct) {
            return null;
        }
        if (offset < construct.start) {
            high = middle - 1;
        } else if (offset >= construct.end) {
            low = middle + 1;
        } else {
            return construct;
        }
    }

    return null;
}

type MarkdownConstructs = {
    text: string;
    safeSourceLength: number;
    constructsByPriority: MarkdownConstruct[][];
};

// The pacer asks about the same target text on every step, so its constructs are found once per target.
let lastMarkdownConstructs: MarkdownConstructs | null = null;

function getMarkdownConstructs(text: string): MarkdownConstructs {
    if (lastMarkdownConstructs?.text === text) {
        return lastMarkdownConstructs;
    }

    const codeRanges = getCodeRanges(text).ranges;
    const codeBlockConstructs = getCodeBlockConstructs(text);
    lastMarkdownConstructs = {
        text,
        safeSourceLength: getSafeMarkdownSourceLength(text),
        constructsByPriority: [
            codeBlockConstructs,
            getInlineCodeConstructs(text, codeBlockConstructs),
            getLinkConstructs(text, codeRanges),
            getDelimitedConstructs(text, BOLD_DELIMITER, codeRanges),
            getDelimitedConstructs(text, ITALIC_DELIMITER, codeRanges),
            getDelimitedConstructs(text, STRIKETHROUGH_DELIMITER, codeRanges),
        ],
    };
    return lastMarkdownConstructs;
}

function findCompleteMarkdownConstructAtOffset(text: string, offset: number): MarkdownConstruct | null {
    for (const constructs of getMarkdownConstructs(text).constructsByPriority) {
        const construct = findConstructAtOffset(constructs, offset);
        if (construct) {
            return construct;
        }
    }

    return null;
}

function getNextVisibleSourceOffset(targetBodyMarkdown: string, currentSourceOffset: number): number {
    if (currentSourceOffset >= targetBodyMarkdown.length) {
        return currentSourceOffset;
    }

    const construct = findCompleteMarkdownConstructAtOffset(targetBodyMarkdown, currentSourceOffset);
    if (!construct) {
        return getCodePointEnd(targetBodyMarkdown, currentSourceOffset);
    }

    if (currentSourceOffset < construct.contentStart) {
        return construct.contentStart >= construct.contentEnd ? construct.end : getCodePointEnd(targetBodyMarkdown, construct.contentStart);
    }

    if (currentSourceOffset < construct.contentEnd) {
        const nextSourceOffset = getCodePointEnd(targetBodyMarkdown, currentSourceOffset);
        return nextSourceOffset >= construct.contentEnd ? construct.end : nextSourceOffset;
    }

    return construct.end;
}

function buildVisibleMarkdownAtSourceOffset(targetBodyMarkdown: string, sourceOffset: number): string {
    if (sourceOffset >= targetBodyMarkdown.length) {
        return targetBodyMarkdown;
    }

    const construct = findCompleteMarkdownConstructAtOffset(targetBodyMarkdown, sourceOffset);
    if (!construct) {
        return targetBodyMarkdown.slice(0, sourceOffset);
    }

    if (sourceOffset >= construct.contentEnd) {
        return targetBodyMarkdown.slice(0, construct.end);
    }

    const visibleContentEnd = Math.max(construct.contentStart, sourceOffset);
    const suffix = construct.suffix ?? construct.closingDelimiter;
    if ([BOLD_DELIMITER, ITALIC_DELIMITER, STRIKETHROUGH_DELIMITER].includes(construct.closingDelimiter)) {
        let visibleContentWithoutTrailingWhitespaceEnd = visibleContentEnd;

        while (visibleContentWithoutTrailingWhitespaceEnd > construct.contentStart && isWhitespace(targetBodyMarkdown[visibleContentWithoutTrailingWhitespaceEnd - 1])) {
            visibleContentWithoutTrailingWhitespaceEnd--;
        }

        if (visibleContentWithoutTrailingWhitespaceEnd < visibleContentEnd) {
            return `${targetBodyMarkdown.slice(0, visibleContentWithoutTrailingWhitespaceEnd)}${suffix}${targetBodyMarkdown.slice(visibleContentWithoutTrailingWhitespaceEnd, visibleContentEnd)}`;
        }
    }

    return `${targetBodyMarkdown.slice(0, visibleContentEnd)}${suffix}`;
}

function stripUnpairedLastLineDelimiter(text: string, delimiter: string, ignoredRanges: TextRange[] = []): string {
    const unpairedDelimiterIndex = getUnpairedLastLineDelimiterIndex(text, delimiter, ignoredRanges);
    return unpairedDelimiterIndex === null ? text : text.substring(0, unpairedDelimiterIndex);
}

function getUnpairedLastLineDelimiterIndex(text: string, delimiter: string, ignoredRanges: TextRange[] = []): number | null {
    const lastNewline = text.lastIndexOf('\n');
    const lastLineStart = lastNewline + 1;
    let openingDelimiterIndex: number | null = null;

    for (let pos = lastLineStart; pos <= text.length - delimiter.length; pos++) {
        if (openingDelimiterIndex === null) {
            if (!isOpeningDelimiterCandidate(text, pos, delimiter, ignoredRanges)) {
                continue;
            }

            openingDelimiterIndex = pos;
            pos += delimiter.length - 1;
            continue;
        }

        if (isClosingDelimiterCandidate(text, pos, delimiter, ignoredRanges)) {
            openingDelimiterIndex = null;
            pos += delimiter.length - 1;
        }
    }

    return openingDelimiterIndex;
}

function getIncompleteLinkStartIndex(text: string, ignoredRanges: TextRange[]): number | null {
    for (let openBracketIndex = text.length - 1; openBracketIndex >= 0; openBracketIndex--) {
        if (text[openBracketIndex] !== '[' || isEscaped(text, openBracketIndex) || isInAnyRange(openBracketIndex, ignoredRanges)) {
            continue;
        }

        const closeBracketIndex = text.indexOf(']', openBracketIndex + 1);
        const stripFrom = openBracketIndex > 0 && text[openBracketIndex - 1] === '!' && !isEscaped(text, openBracketIndex - 1) ? openBracketIndex - 1 : openBracketIndex;

        if (closeBracketIndex === -1 || (text[closeBracketIndex + 1] === '(' && text.indexOf(')', closeBracketIndex + 2) === -1)) {
            return stripFrom;
        }
        break;
    }

    return null;
}

function getSafeMarkdownSourceLength(markdown: string): number {
    if (!markdown) {
        return markdown.length;
    }

    const initialCodeState = getCodeRanges(markdown);
    let codeRanges = initialCodeState.ranges;
    let safeLength = initialCodeState.unclosedCodeBlockStart ?? markdown.length;
    let safeMarkdown = markdown.slice(0, safeLength);

    codeRanges = codeRanges.filter((range) => range.end <= safeLength);
    const incompleteInlineCodeStart = getUnpairedLastLineDelimiterIndex(safeMarkdown, INLINE_CODE_DELIMITER, codeRanges);
    if (incompleteInlineCodeStart !== null) {
        safeLength = incompleteInlineCodeStart;
        safeMarkdown = markdown.slice(0, safeLength);
    }

    codeRanges = getCodeRanges(safeMarkdown).ranges;
    const incompleteLinkStart = getIncompleteLinkStartIndex(safeMarkdown, codeRanges);
    if (incompleteLinkStart !== null) {
        safeLength = incompleteLinkStart;
        safeMarkdown = markdown.slice(0, safeLength);
    }

    codeRanges = getCodeRanges(safeMarkdown).ranges;
    const incompleteBoldStart = getUnpairedLastLineDelimiterIndex(safeMarkdown, BOLD_DELIMITER, codeRanges);
    if (incompleteBoldStart !== null) {
        safeLength = incompleteBoldStart;
        safeMarkdown = markdown.slice(0, safeLength);
    }

    codeRanges = getCodeRanges(safeMarkdown).ranges;
    const incompleteItalicStart = getUnpairedLastLineDelimiterIndex(safeMarkdown, ITALIC_DELIMITER, codeRanges);
    if (incompleteItalicStart !== null) {
        safeLength = incompleteItalicStart;
        safeMarkdown = markdown.slice(0, safeLength);
    }

    codeRanges = getCodeRanges(safeMarkdown).ranges;
    const incompleteStrikethroughStart = getUnpairedLastLineDelimiterIndex(safeMarkdown, STRIKETHROUGH_DELIMITER, codeRanges);
    if (incompleteStrikethroughStart !== null) {
        safeLength = incompleteStrikethroughStart;
    }

    return safeLength;
}

function normalizeDelimiterForExpensiMark(text: string, delimiter: string, replacement: string, ignoredRanges: TextRange[] = []): string {
    let result = '';
    let hasOpeningDelimiter = false;

    for (let pos = 0; pos < text.length; pos++) {
        const isDelimiter = hasOpeningDelimiter ? isClosingDelimiterCandidate(text, pos, delimiter, ignoredRanges) : isOpeningDelimiterCandidate(text, pos, delimiter, ignoredRanges);
        if (isDelimiter) {
            result += replacement;
            hasOpeningDelimiter = !hasOpeningDelimiter;
            pos += delimiter.length - 1;
            continue;
        }

        result += text[pos];
    }

    return result;
}

/**
 * Strips incomplete markdown constructs from the tail of a streaming markdown
 * string so that ExpensiMark doesn't render raw syntax for half-finished
 * links, emphasis, strikethrough, or code blocks. Completed Markdown emphasis
 * is normalized to ExpensiMark syntax so the text stays styled without leaking
 * raw delimiters while the server-rendered HTML is still pending.
 */
function stripIncompleteMarkdown(markdown: string): string {
    if (!markdown) {
        return markdown;
    }

    const initialCodeState = getCodeRanges(markdown);
    let codeRanges = initialCodeState.ranges;
    let result = initialCodeState.unclosedCodeBlockStart === null ? markdown : markdown.substring(0, initialCodeState.unclosedCodeBlockStart);

    // Strip incomplete inline code before looking for other markdown so code
    // contents don't look like unfinished links or emphasis.
    codeRanges = codeRanges.filter((range) => range.end <= result.length);
    result = stripUnpairedLastLineDelimiter(result, INLINE_CODE_DELIMITER, codeRanges);

    codeRanges = getCodeRanges(result).ranges;
    for (let openBracketIndex = result.length - 1; openBracketIndex >= 0; openBracketIndex--) {
        if (result[openBracketIndex] !== '[' || isEscaped(result, openBracketIndex) || isInAnyRange(openBracketIndex, codeRanges)) {
            continue;
        }

        const closeBracketIndex = result.indexOf(']', openBracketIndex + 1);
        const stripFrom = openBracketIndex > 0 && result[openBracketIndex - 1] === '!' && !isEscaped(result, openBracketIndex - 1) ? openBracketIndex - 1 : openBracketIndex;

        if (closeBracketIndex === -1) {
            result = result.substring(0, stripFrom);
        } else if (result[closeBracketIndex + 1] === '(' && result.indexOf(')', closeBracketIndex + 2) === -1) {
            result = result.substring(0, stripFrom);
        }
        break;
    }

    codeRanges = getCodeRanges(result).ranges;
    result = stripUnpairedLastLineDelimiter(result, BOLD_DELIMITER, codeRanges);
    codeRanges = getCodeRanges(result).ranges;
    result = stripUnpairedLastLineDelimiter(result, ITALIC_DELIMITER, codeRanges);

    codeRanges = getCodeRanges(result).ranges;
    result = normalizeDelimiterForExpensiMark(result, ITALIC_DELIMITER, '_', codeRanges);
    codeRanges = getCodeRanges(result).ranges;
    result = normalizeDelimiterForExpensiMark(result, BOLD_DELIMITER, '*', codeRanges);

    codeRanges = getCodeRanges(result).ranges;
    result = stripUnpairedLastLineDelimiter(result, STRIKETHROUGH_DELIMITER, codeRanges);
    codeRanges = getCodeRanges(result).ranges;
    result = normalizeDelimiterForExpensiMark(result, STRIKETHROUGH_DELIMITER, '~', codeRanges);

    return result;
}

function buildConciergeDraftReportAction({
    actorAccountID,
    personalDetailsList,
    bodyMarkdown,
    created,
    finalRenderedHTML,
    reportActionID,
    reportID,
    isGroupPolicyReport,
}: BuildConciergeDraftReportActionParams): ReportAction | null {
    // ExpensiMark escapes entities that the server renders as literal text, so recognized entities wait for final HTML.
    // Match named/numeric candidates with an optional semicolon, or a bare trailing '&'.
    // Hold unfinished candidates at the snapshot boundary; the decoder lets completed literals such as '&D;' stream.
    let ampersandIndex = -1;
    for (const match of bodyMarkdown?.matchAll(/&(?:[A-Za-z#][A-Za-z0-9#]*;?|$)/g) ?? []) {
        const candidate = match[0];
        const isUnfinishedCandidate = !candidate.endsWith(';') && match.index + candidate.length === bodyMarkdown?.length;
        if (isUnfinishedCandidate || Str.htmlDecode(candidate) !== candidate) {
            ampersandIndex = match.index;
            break;
        }
    }
    const visibleBodyMarkdown = ampersandIndex === -1 ? bodyMarkdown : bodyMarkdown?.slice(0, ampersandIndex);
    const html = finalRenderedHTML ?? (visibleBodyMarkdown ? getParsedComment(stripIncompleteMarkdown(visibleBodyMarkdown), {reportID}, undefined, undefined, isGroupPolicyReport) : '');

    if (!html) {
        return null;
    }

    const accountIDToName = personalDetailsList ? buildAccountIDToNameMap(personalDetailsList, getMentionedAccountIDs(html)) : undefined;

    // Default to Concierge so existing call sites that don't pass an actor stay byte-identical.
    const resolvedActorAccountID = actorAccountID ?? CONST.ACCOUNT_ID.CONCIERGE;

    // The draft renders from its HTML, and its text is never shown, so mentioned rooms get a placeholder name
    // instead of making the draft subscribe to every report.
    const text = Parser.htmlToText(html, {accountIDToName, reportIDToName: buildMentionedRoomPlaceholderMap(html)});

    return {
        reportActionID,
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: resolvedActorAccountID,
        person: [{style: 'strong', text: CONST.CONCIERGE_DISPLAY_NAME, type: 'TEXT'}],
        created,
        message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html, text}],
        originalMessage: {html, whisperedTo: []},
        shouldShow: true,
    } as ReportAction;
}

function getNextVisibleConciergeDraftMarkdown(
    currentBodyMarkdown: string,
    targetBodyMarkdown: string,
    currentSourceOffset = currentBodyMarkdown.length,
    currentSourceMarkdown = currentBodyMarkdown,
): VisibleConciergeDraftMarkdown {
    const safeSourceLength = targetBodyMarkdown ? getMarkdownConstructs(targetBodyMarkdown).safeSourceLength : 0;
    const normalizedCurrentSourceOffset = Math.min(currentSourceOffset, safeSourceLength);

    if (!targetBodyMarkdown || normalizedCurrentSourceOffset >= safeSourceLength) {
        if (currentSourceMarkdown && !targetBodyMarkdown.startsWith(currentSourceMarkdown)) {
            return {
                bodyMarkdown: targetBodyMarkdown,
                sourceMarkdown: targetBodyMarkdown,
                sourceOffset: targetBodyMarkdown.length,
            };
        }

        if (normalizedCurrentSourceOffset !== currentSourceOffset) {
            return {
                bodyMarkdown: buildVisibleMarkdownAtSourceOffset(targetBodyMarkdown, normalizedCurrentSourceOffset),
                sourceMarkdown: targetBodyMarkdown.slice(0, normalizedCurrentSourceOffset),
                sourceOffset: normalizedCurrentSourceOffset,
            };
        }

        return {
            bodyMarkdown: currentBodyMarkdown,
            sourceMarkdown: currentSourceMarkdown,
            sourceOffset: currentSourceOffset,
        };
    }

    if (currentSourceMarkdown && !targetBodyMarkdown.startsWith(currentSourceMarkdown)) {
        return {
            bodyMarkdown: targetBodyMarkdown,
            sourceMarkdown: targetBodyMarkdown,
            sourceOffset: targetBodyMarkdown.length,
        };
    }

    const nextSourceOffset = Math.min(getNextVisibleSourceOffset(targetBodyMarkdown, normalizedCurrentSourceOffset), safeSourceLength);
    return {
        bodyMarkdown: buildVisibleMarkdownAtSourceOffset(targetBodyMarkdown, nextSourceOffset),
        sourceMarkdown: targetBodyMarkdown.slice(0, nextSourceOffset),
        sourceOffset: nextSourceOffset,
    };
}

// Module-level cache so a chat re-mount (ReportScreen unmount/remount on chat
// switch) preserves the in-progress draft. Without this the gate's local state
// resets to null on every revisit and the synthetic bubble disappears for the
// remount + Onyx-hydration window. Keyed by reportID; entries are evicted by
// `setCachedDraft(reportID, null)` when the reducer returns null
// (completed/failed/cleared).
const draftCache = new Map<string, ConciergeDraft>();

function getCachedDraft(reportID: string): ConciergeDraft | null {
    return draftCache.get(reportID) ?? null;
}

function setCachedDraft(reportID: string, draft: ConciergeDraft | null): void {
    if (draft) {
        draftCache.set(reportID, draft);
    } else {
        draftCache.delete(reportID);
    }
}

function applyConciergeDraftEvent(
    currentDraft: ConciergeDraft | null,
    event: ConciergeDraftEvent,
    reportID: string,
    isGroupPolicyReport: boolean,
    personalDetailsList?: PersonalDetailsList,
): ConciergeDraft | null {
    if (event.reportID !== reportID) {
        return currentDraft;
    }

    const isSameStreamSession = currentDraft?.streamSessionID === event.streamSessionID;

    if (isSameStreamSession && event.sequence <= currentDraft.sequence) {
        return currentDraft;
    }

    if (!isSameStreamSession && currentDraft && event.status !== CONCIERGE_DRAFT_STATUS.STARTED && event.status !== CONCIERGE_DRAFT_STATUS.UPDATED) {
        return currentDraft;
    }

    if (event.status === CONCIERGE_DRAFT_STATUS.FAILED || event.status === CONCIERGE_DRAFT_STATUS.CLEARED) {
        return isSameStreamSession ? null : currentDraft;
    }

    const nextReportAction =
        buildConciergeDraftReportAction({
            actorAccountID: event.actorAccountID,
            personalDetailsList,
            bodyMarkdown: event.bodyMarkdown,
            created: event.created,
            finalRenderedHTML: event.finalRenderedHTML,
            reportActionID: event.reportActionID,
            reportID: event.reportID,
            isGroupPolicyReport,
        }) ?? currentDraft?.reportAction;

    if (!nextReportAction) {
        return currentDraft;
    }

    return {
        bodyMarkdown: event.bodyMarkdown ?? currentDraft?.bodyMarkdown,
        reportAction: nextReportAction,
        sequence: event.sequence,
        status: event.status,
        streamSessionID: event.streamSessionID,
        terminalReason: event.terminalReason,
    };
}

export {applyConciergeDraftEvent, CONCIERGE_DRAFT_STATUS, getCachedDraft, getNextVisibleConciergeDraftMarkdown, setCachedDraft, stripIncompleteMarkdown};
export type {ConciergeDraft};
