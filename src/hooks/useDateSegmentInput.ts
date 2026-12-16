/**
 * Drives the guided date input, where the year, month and day are edited in one input each. Every keystroke is handled
 * here and the raw keystroke is prevented, so a segment can only ever hold digits it is allowed to hold.
 */
import type {AnimatedTextInputRef} from '@components/RNTextInput';

import Clipboard from '@libs/Clipboard';
import {
    clearSegmentsUpTo,
    completeZeroSegments,
    DATE_SEGMENT_NAMES,
    EMPTY_SEGMENTS,
    getAdjacentSegmentName,
    getClipboardTextFromSegments,
    getFirstUnfilledSegmentName,
    getISODateFromSegments,
    getPastedText,
    getSegmentDisplay,
    getSegmentLength,
    getTypedDigitPosition,
    getSegmentsFromISODate,
    getSegmentsFromText,
    getViewDateFromSegments,
    hasAnySegment,
    hasUnfinishedSegment,
    typeDigitIntoSegments,
} from '@libs/DateInputMaskUtils';
import type {DateSegmentName, DateSegments} from '@libs/DateInputMaskUtils';
import {isNumeric} from '@libs/ValidationUtils';

import CONST from '@src/CONST';

import type {TextInputKeyPressEvent} from 'react-native';

import {useLayoutEffect, useRef, useState} from 'react';

const [FIRST_SEGMENT_NAME, , LAST_SEGMENT_NAME] = DATE_SEGMENT_NAMES;

const SELECT_ALL_KEY = 'a';
const COPY_KEY = 'c';
const CUT_KEY = 'x';
const UNDO_KEY = 'z';
const REDO_KEY = 'y';
const MOVE_KEYS = {
    [CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey]: -1,
    [CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey]: 1,
} as const;

/** The characters a locale uses between segments, any of which means the user is finished with the one they are on */
const SEPARATOR_KEYS = new Set(['-', '/', '.', ' ']);

/**
 * A segment's own input, as much of it as the field uses. Only a browser gives a text input a caret, so every part of
 * one is optional and a platform without it is left behaving the way the field did before a caret could be read.
 */
type SegmentCaretElement = {
    focus: () => void;
    value?: string;
    selectionStart?: number | null;
    selectionEnd?: number | null;
    setSelectionRange?: (start: number, end: number) => void;
};

type UseDateSegmentInputParams = {
    /** The committed date in the format the app stores, shown whenever the field is not being edited */
    value: string;

    /** Whether this platform lets the user type a date at all */
    isEnabled: boolean;

    /** The oldest date the calendar can show, so it is not moved somewhere with nothing to select */
    minDate: Date;

    /** The newest date the calendar can show */
    maxDate: Date;

    /** Called with a stored format date whenever the segments produce one, and with an empty string whenever they do not */
    onCommit: (isoDate: string) => void;

    /** Called as a keystroke carries focus out of the field, which no press anywhere reports */
    onLeaveByKeyboard: () => void;
};

/** Everything one segment's input needs. The segment itself is stateless and reports back through these */
type DateSegmentProps = {
    value: string;
    onKeyPress: (event: TextInputKeyPressEvent) => void;
    onChangeText: (text: string) => void;
    onFocus: () => void;

    /** Puts the caret back where the user pressed, which is what collapses a whole field selection */
    onPointerDown: () => void;
};

type UseDateSegmentInputResult = {
    /** Hands over each segment's input, so a keystroke can move focus as it is handled */
    setSegmentRef: (name: DateSegmentName, element: AnimatedTextInputRef | null) => void;

    /** Where a press on the field rather than on a segment lands */
    focusFirstUnfilledSegment: () => void;

    /** Selects the last segment's own digits, which is the word a double click on the field lands nearest to */
    selectLastSegment: () => void;

    /** Selects the whole date, which is what a triple click on the field asks for */
    selectAllSegments: () => void;

    /** Hands focus back to the segment a modal took it from, rather than to wherever the date now stops short */
    restoreFocus: () => void;

    /** Whether focus is going to another segment, which is moving within the field rather than leaving it */
    isSegmentElement: (target: unknown) => boolean;

    /** The month the calendar should show, so it follows the date being typed. Undefined leaves the calendar alone */
    viewDate: Date | undefined;

    /** Counts how many times the input has asked the calendar to follow it, so asking twice for the same month counts twice */
    viewDateVersion: number;

    /** Whether any digit has been typed, so the field is showing more than an untouched mask */
    hasTypedDigits: boolean;

    /** Whether the whole date is selected, so the field draws it as one selection and the next keystroke replaces it */
    isAllSelected: boolean;

    /** Whether a date is being entered right now, so the segments rather than the committed value are what the field shows */
    isEditing: boolean;

    /** Whether the field was left holding digits that do not add up to a date, which reads as no date at all */
    hasInvalidEntry: boolean;

    /** Whether the segments hold digits that do not add up to a date, so there is no date to hand over yet */
    hasIncompleteEntry: boolean;

    getSegmentProps: (name: DateSegmentName) => DateSegmentProps;

    /** Called once focus has left the field altogether rather than moved between segments. Reports whether it was
     * left holding digits that do not add up to a date, so a consumer saving outside a form knows not to save. */
    onFieldBlur: () => boolean;

    /** Called when a submit is attempted from inside the field, which settles the entry without ending it. Reports
     * whether the digits on screen do not add up to a date, so the submit knows to stop. */
    onSubmitAttempt: () => boolean;

    /** Called when a date is picked from the calendar, which the segments follow whether or not it changes the date */
    onDateSelected: (isoDate: string) => void;

    /** Called when the field's clear button empties it, so the segments start again rather than being left behind */
    onClear: () => void;
};

function isMoveKey(key: string): key is keyof typeof MOVE_KEYS {
    return key in MOVE_KEYS;
}

/**
 * On web this event is raised from a key down, so the browser reports its modifiers on an event React Native types
 * without them.
 */
function getKeyModifiers(event: TextInputKeyPressEvent) {
    const nativeEvent: unknown = event.nativeEvent;

    if (typeof nativeEvent !== 'object' || !nativeEvent) {
        return {altKey: false, ctrlKey: false, metaKey: false, shiftKey: false};
    }

    return {
        altKey: 'altKey' in nativeEvent && !!nativeEvent.altKey,
        ctrlKey: 'ctrlKey' in nativeEvent && !!nativeEvent.ctrlKey,
        metaKey: 'metaKey' in nativeEvent && !!nativeEvent.metaKey,
        shiftKey: 'shiftKey' in nativeEvent && !!nativeEvent.shiftKey,
    };
}

function useDateSegmentInput({value, isEnabled, minDate, maxDate, onCommit, onLeaveByKeyboard}: UseDateSegmentInputParams): UseDateSegmentInputResult {
    // The segments only describe an edit in progress, so they are seeded on focus rather than synced with the value
    const [segments, setSegments] = useState<DateSegments>(EMPTY_SEGMENTS);
    const [isEditing, setIsEditing] = useState(false);
    const segmentRefs = useRef<Partial<Record<DateSegmentName, SegmentCaretElement | null>>>({});
    const [viewDate, setViewDate] = useState<Date | undefined>(undefined);
    const [viewDateVersion, setViewDateVersion] = useState(0);
    // Set on arriving at a segment, so the next digit replaces it instead of extending it
    const [shouldOverwrite, setShouldOverwrite] = useState(false);
    const [appliedValue, setAppliedValue] = useState(value);
    const [wasEnabled, setWasEnabled] = useState(isEnabled);
    // Digits that do not add up to a date stay on screen after the field is left, so the user can correct them
    const [hasInvalidEntry, setHasInvalidEntry] = useState(false);
    // Native selection cannot span separate inputs, so selecting the whole date is tracked here and drawn by the field
    const [isAllSelected, setIsAllSelected] = useState(false);
    // A repeated click selects as its last press goes down, and the press completing that click arrives after
    const hasJustSelectedByClick = useRef(false);
    // Set as a finished segment hands the caret on, so the separator that usually follows knows it has already happened
    const isCaretHandedOverRef = useRef(false);
    // Outlives the blur a modal causes, so focus can be given back to the segment the user actually left
    const lastFocusedSegmentRef = useRef<DateSegmentName | undefined>(undefined);

    /** Where the caret belongs once the edit being made has rendered, since the render would otherwise take it to the end */
    const pendingCaretRef = useRef<{name: DateSegmentName; position: number} | undefined>(undefined);

    /** Whether the entry was emptied by the clear button, which focuses the field again in the same keystroke */
    const wasJustClearedRef = useRef(false);
    // Every keystroke is prevented, so each segment's input has an empty undo history of its own and the field keeps
    // one covering all three. `pastSegments` is what undo walks back through and `undoneSegments` is what redo returns.
    const pastSegments = useRef<DateSegments[]>([]);
    const undoneSegments = useRef<DateSegments[]>([]);

    const forgetHistory = () => {
        pastSegments.current = [];
        undoneSegments.current = [];
    };

    // Typing is turned off by the window narrowing, and a field without segments has nowhere to show a date part way
    // through. The entry goes with it, so widening the window again does not bring back an edit that already left the
    // screen while the committed date was being shown in its place.
    if (isEnabled !== wasEnabled) {
        setWasEnabled(isEnabled);

        if (!isEnabled) {
            setIsEditing(false);
            setSegments(EMPTY_SEGMENTS);
            setHasInvalidEntry(false);
            setIsAllSelected(false);
            setViewDate(undefined);
        }
    }

    // A date set from outside, by the calendar or a restored draft, has to reach an edit in progress too
    if (value !== appliedValue) {
        setAppliedValue(value);

        // A date this field has just committed already agrees with the segments, and seeding from it would replace a
        // half typed segment with the padded form it is showing. The next digit would then start the segment over.
        if (isEditing && value !== (getISODateFromSegments(segments) ?? '')) {
            setSegments(getSegmentsFromISODate(value));
        }

        // A date picked from the calendar settles what the field holds, so there is no longer an entry to correct. An
        // empty value is the field reporting its own unusable entry, which is what put those digits on screen.
        if (value) {
            setHasInvalidEntry(false);
        }
    }

    const setSegmentRef = (name: DateSegmentName, element: AnimatedTextInputRef | null) => {
        segmentRefs.current[name] = element;
    };

    const isSegmentElement = (target: unknown) => !!target && Object.values(segmentRefs.current).some((element) => element === target);

    /** How many zeros the display puts in front of the digits that were actually typed into a segment */
    const getPadLength = (name: DateSegmentName, typedValue: string) => getSegmentDisplay({...segments, [name]: typedValue}, name).length - typedValue.length;

    const setSegmentCaret = (name: DateSegmentName, caretPosition: number) => {
        // A segment input is controlled, so the next render writes its value back and carries the caret to the end
        // with it. Where the caret belongs is kept so it can be put back once that render has happened.
        pendingCaretRef.current = {name, position: caretPosition};
        segmentRefs.current[name]?.setSelectionRange?.(caretPosition, caretPosition);
    };

    useLayoutEffect(() => {
        const pendingCaret = pendingCaretRef.current;

        if (!pendingCaret) {
            return;
        }

        pendingCaretRef.current = undefined;
        segmentRefs.current[pendingCaret.name]?.setSelectionRange?.(pendingCaret.position, pendingCaret.position);
    }, [segments]);

    /** Rests the caret after the segment's digits, so a half typed month reads as 02 and not 0, a caret, then 2 */
    const focusSegment = (name: DateSegmentName, shouldRestCaretAtStart = false) => {
        const element = segmentRefs.current[name];
        element?.focus();

        const caretPosition = shouldRestCaretAtStart ? 0 : (element?.value?.length ?? 0);
        element?.setSelectionRange?.(caretPosition, caretPosition);
    };

    /**
     * The digits the browser has selected inside one segment's own input, or undefined while nothing there is selected.
     * Only a selection spanning the whole date is tracked here, since that one cannot be made natively.
     */
    const getSegmentSelection = (name: DateSegmentName) => {
        const element = segmentRefs.current[name];
        const start = element?.selectionStart;
        const end = element?.selectionEnd;

        if (typeof start !== 'number' || typeof end !== 'number' || start === end) {
            return undefined;
        }

        return {start, end};
    };

    /**
     * Where the caret sits in one segment's own input. A plain arrow moves it a digit at a time, which the input
     * answers by itself, so only the edges are handled here. An input that reports no caret counts as being at both,
     * which leaves the arrow moving between segments the way it did before a caret was read at all.
     */
    const isCaretAtSegmentEdge = (name: DateSegmentName, isMovingBack: boolean) => {
        const element = segmentRefs.current[name];
        const caret = isMovingBack ? element?.selectionStart : element?.selectionEnd;

        if (typeof caret !== 'number') {
            return true;
        }

        return isMovingBack ? caret === 0 : caret === (element?.value?.length ?? 0);
    };

    /** Where the caret rests inside one segment's own input, or undefined while that input reports none */
    const getSegmentCaret = (name: DateSegmentName) => {
        const caret = segmentRefs.current[name]?.selectionStart;

        return typeof caret === 'number' ? caret : undefined;
    };

    /** The digits a typed one goes in place of, or undefined while it belongs at the end of the segment */
    const getTypedDigitRange = (name: DateSegmentName, isStartingSegmentOver: boolean) => {
        const selection = getSegmentSelection(name);

        if (selection) {
            return selection;
        }

        if (isStartingSegmentOver) {
            return undefined;
        }

        const position = getTypedDigitPosition(name, getSegmentDisplay(segments, name), getSegmentCaret(name));

        return position === undefined ? undefined : {start: position, end: position};
    };

    const enterSegment = (name: DateSegmentName, shouldRestCaretAtStart = false) => {
        setShouldOverwrite(true);
        focusSegment(name, shouldRestCaretAtStart);
    };

    /**
     * Runs on every keystroke rather than once the date is finished. An entry part way through is held back, since a
     * consumer that acts on each change would act on a date the user has not finished writing. Emptying the field is
     * reported, because that is a change the user has finished making.
     */
    const commitSegments = (newSegments: DateSegments) => {
        const isoDate = getISODateFromSegments(newSegments);

        if (!isoDate && hasAnySegment(newSegments)) {
            return;
        }

        // A single digit month or day is zero padded into a date of its own, so handing it over would report one the
        // user is partway through writing. It waits for the digit that fills the segment, or for the field to be left.
        if (hasUnfinishedSegment(newSegments)) {
            return;
        }

        onCommit(isoDate ?? '');
    };

    /** The count carries the request, since the user may have moved the calendar away and typed the month it was on */
    const assertViewDate = (nextViewDate: Date | undefined) => {
        if (!nextViewDate) {
            return;
        }

        setViewDate(nextViewDate);
        setViewDateVersion((version) => version + 1);
    };

    /** The one place segments are written, so the calendar cannot fall out of step with them */
    const writeSegments = (newSegments: DateSegments) => {
        // Changing the entry makes the verdict a settle left behind out of date, and a message about digits the user
        // has already moved on from is one they cannot answer. The next settle says whether the new entry is usable.
        setHasInvalidEntry(false);
        setSegments(newSegments);
        assertViewDate(getViewDateFromSegments(newSegments, viewDate ?? new Date(), minDate, maxDate));
        commitSegments(newSegments);
    };

    /** A change the user made, which is therefore one they can take back. Anything undone is no longer ahead of them. */
    const applySegments = (newSegments: DateSegments) => {
        pastSegments.current.push(segments);
        undoneSegments.current = [];
        writeSegments(newSegments);
    };

    /** Steps one change back or forward, moving the state being left behind onto the other side of the history */
    const moveThroughHistory = (isRedo: boolean) => {
        const from = isRedo ? undoneSegments.current : pastSegments.current;
        const restored = from.pop();

        if (!restored) {
            return;
        }

        (isRedo ? pastSegments : undoneSegments).current.push(segments);
        setIsAllSelected(false);
        writeSegments(restored);

        // The caret belongs where the user would be typing in the restored date, which is the digit it stops short at.
        // Focusing rests it against the digits the segment is still showing, so where it belongs in the restored ones
        // is set for the render that writes them.
        const restoredName = getFirstUnfilledSegmentName(restored) ?? LAST_SEGMENT_NAME;
        focusSegment(restoredName);
        setSegmentCaret(restoredName, getSegmentDisplay(restored, restoredName).length);
        setShouldOverwrite(false);
    };

    const applyKeyToSegments = (name: DateSegmentName, event: TextInputKeyPressEvent) => {
        const key = event.nativeEvent.key;
        const {altKey, ctrlKey, metaKey, shiftKey} = getKeyModifiers(event);
        const wasCaretHandedOver = isCaretHandedOverRef.current;
        isCaretHandedOverRef.current = false;

        // A text field answers a modified arrow by carrying the caret over a word or to the end of the line. A segment
        // stands in for the word and the whole date for the line, since each segment is an input of its own here and
        // neither jump reaches past the one the caret is already in.
        if (isMoveKey(key) && (altKey || metaKey || ctrlKey)) {
            event.preventDefault();
            setIsAllSelected(false);
            const isMovingBack = MOVE_KEYS[key] < 0;

            if (metaKey) {
                enterSegment(isMovingBack ? FIRST_SEGMENT_NAME : LAST_SEGMENT_NAME, isMovingBack);
                return;
            }

            // The caret stops at the edge of the segment it is in before it carries on to the one beside it
            const targetName = isCaretAtSegmentEdge(name, isMovingBack) ? getAdjacentSegmentName(name, MOVE_KEYS[key]) : name;
            enterSegment(targetName, isMovingBack);
            return;
        }

        // A shortcut is the browser's to handle, apart from the ones it cannot apply across separate inputs
        if (metaKey || ctrlKey) {
            if (key === CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey || key === CONST.KEYBOARD_SHORTCUTS.DELETE.shortcutKey) {
                event.preventDefault();
                setIsAllSelected(false);
                applySegments(isAllSelected ? EMPTY_SEGMENTS : clearSegmentsUpTo(segments, name));
                enterSegment(FIRST_SEGMENT_NAME);
                return;
            }

            // Each segment's input was never written to directly, so the browser has no change of its own to take back
            if (key.toLowerCase() === UNDO_KEY || key.toLowerCase() === REDO_KEY) {
                event.preventDefault();
                moveThroughHistory(key.toLowerCase() === REDO_KEY || shiftKey);
                return;
            }

            // Selecting the whole date selects nothing in the document, so the browser has neither anything of its own
            // to put on the clipboard nor anything to remove from the field
            if (isAllSelected && (key.toLowerCase() === COPY_KEY || key.toLowerCase() === CUT_KEY)) {
                const clipboardText = getClipboardTextFromSegments(segments);

                if (!clipboardText) {
                    return;
                }

                event.preventDefault();
                Clipboard.setString(clipboardText);

                if (key.toLowerCase() === CUT_KEY) {
                    setIsAllSelected(false);
                    applySegments(EMPTY_SEGMENTS);
                    enterSegment(FIRST_SEGMENT_NAME);
                }
                return;
            }

            if (key.toLowerCase() !== SELECT_ALL_KEY || !hasAnySegment(segments)) {
                return;
            }

            event.preventDefault();
            setIsAllSelected(true);
            // Selecting the date puts the caret at its start, so replacing it does not have to move focus first
            enterSegment(FIRST_SEGMENT_NAME);
            return;
        }

        const wasAllSelected = isAllSelected;
        setIsAllSelected(false);

        // Tab is left to the browser, which moves focus without pressing anything, so nothing else reports the field
        // being left behind. Only the outermost segment hands focus out of the field rather than on to a sibling.
        if (key === CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey) {
            if (shiftKey ? name === FIRST_SEGMENT_NAME : name === LAST_SEGMENT_NAME) {
                onLeaveByKeyboard();
            }
            return;
        }

        if (isNumeric(key)) {
            event.preventDefault();
            const replacedRange = wasAllSelected ? undefined : getTypedDigitRange(name, shouldOverwrite);

            // Selected digits are what the digit replaces, the same as in any text field, so the rest of the segment
            // stays and the caret is left after what was typed rather than at the end of digits it did not touch.
            if (replacedRange) {
                const shownValue = getSegmentDisplay(segments, name);
                const typedValue = `${shownValue.slice(0, replacedRange.start)}${key}${shownValue.slice(replacedRange.end)}`.slice(0, getSegmentLength(name));
                applySegments({...segments, [name]: typedValue});
                setShouldOverwrite(false);
                setSegmentCaret(name, replacedRange.start + 1);
                return;
            }

            const result = typeDigitIntoSegments(wasAllSelected ? EMPTY_SEGMENTS : segments, name, key, shouldOverwrite);
            setShouldOverwrite(false);
            applySegments(result.segments);

            if (result.nextSegmentName) {
                enterSegment(result.nextSegmentName);
                // Set after the move, since arriving at the segment is what clears it
                isCaretHandedOverRef.current = true;
            }
            return;
        }

        if (isMoveKey(key)) {
            const isMovingBack = MOVE_KEYS[key] < 0;

            // Collapsing a selection of the whole date leaves the caret at the end the arrow points to
            if (wasAllSelected) {
                event.preventDefault();
                enterSegment(isMovingBack ? FIRST_SEGMENT_NAME : LAST_SEGMENT_NAME, isMovingBack);
                return;
            }

            // The input moves its own caret between its digits, so only the segment's edge is handled here
            if (!isCaretAtSegmentEdge(name, isMovingBack)) {
                return;
            }

            // A selection cannot span two inputs, so extending one stops at the edge rather than carrying on
            if (shiftKey) {
                event.preventDefault();
                return;
            }

            const targetName = getAdjacentSegmentName(name, MOVE_KEYS[key]);

            // There is no segment past the one the arrow points out of, so the input is left to answer the key. That
            // keeps a selection collapsing against the edge the arrow points to rather than jumping to the far one.
            if (targetName === name) {
                return;
            }

            event.preventDefault();
            // Crossing a boundary rests the caret against it, which is the far edge of the segment being entered
            enterSegment(targetName, !isMovingBack);
            return;
        }

        if (key === CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey || key === CONST.KEYBOARD_SHORTCUTS.DELETE.shortcutKey) {
            event.preventDefault();

            if (wasAllSelected) {
                applySegments(EMPTY_SEGMENTS);
                enterSegment(FIRST_SEGMENT_NAME);
                return;
            }

            const selection = getSegmentSelection(name);
            // A segment is zero padded from the right, so where the key reaches is read against the text on screen,
            // while what it takes out is one of the digits behind that padding
            const shownValue = getSegmentDisplay(segments, name);
            const typedValue = segments[name].slice(0, getSegmentLength(name));
            const padLength = shownValue.length - typedValue.length;

            // Selected digits are what the key takes out, the same as in any text field
            if (selection) {
                const start = Math.max(selection.start - padLength, 0);
                const kept = `${typedValue.slice(0, start)}${typedValue.slice(Math.max(selection.end - padLength, 0))}`;
                applySegments({...segments, [name]: kept});
                setShouldOverwrite(false);
                setSegmentCaret(name, start + getPadLength(name, kept));
                return;
            }

            const caret = getSegmentCaret(name);
            const isDeletingBack = key === CONST.KEYBOARD_SHORTCUTS.BACKSPACE.shortcutKey;
            // Backspace takes out the digit the caret is behind and Delete the one it is in front of
            const reachedIndex = caret === undefined ? shownValue.length - 1 : caret - Number(isDeletingBack);
            const removedIndex = reachedIndex - padLength;

            // The caret is against the edge the key reaches past, or over a zero the padding added rather than a
            // digit, so this segment has nothing to give up
            if (removedIndex < 0 || removedIndex >= typedValue.length) {
                const previousName = getAdjacentSegmentName(name, -1);

                // An empty segment, or one the caret is at the start of, falls back to leaving it. The first segment
                // has nowhere to go, so the caret is left where it is rather than sent to the end of the digits the
                // key just refused to take.
                if (isDeletingBack && previousName !== name) {
                    enterSegment(previousName);
                }
                return;
            }

            const kept = `${typedValue.slice(0, removedIndex)}${typedValue.slice(removedIndex + 1)}`;
            applySegments({...segments, [name]: kept});
            setShouldOverwrite(false);
            setSegmentCaret(name, removedIndex + getPadLength(name, kept));
            return;
        }

        if (!SEPARATOR_KEYS.has(key)) {
            // Nothing else may reach the input, or the browser would write characters the mask cannot represent
            if (key.length === 1) {
                event.preventDefault();
            }
            return;
        }

        event.preventDefault();

        // A full segment hands the caret on by itself, so the separator typed after it arrives in a segment the user
        // has not written in yet. Moving on again would step over that segment, leaving whatever it held behind.
        if (!segments[name] || wasCaretHandedOver) {
            return;
        }

        // A separator means the user is finished with this segment even if they only typed one digit into it
        enterSegment(getAdjacentSegmentName(name, 1));
    };

    // Every keystroke is prevented, so this only runs for text the user pasted or cut
    const applyPastedOrCutText = (name: DateSegmentName, text: string) => {
        const shownValue = getSegmentDisplay(segments, name);

        // Cutting takes the digits out of the input itself rather than through a keystroke, so text going missing is
        // the only report of it. Without this the segment would be put straight back as the field redraws.
        if (text.length < shownValue.length) {
            setIsAllSelected(false);
            setShouldOverwrite(false);
            applySegments({...segments, [name]: text});
            return;
        }

        // The input reports its whole value, so what the user pasted is whatever the segment was not already showing
        const pastedText = getPastedText(name, shownValue, text, isAllSelected);

        // A paste over the whole date replaces it, while one into a single segment merges into what is already there
        const baseSegments = isAllSelected ? EMPTY_SEGMENTS : segments;
        const pastedSegments = getSegmentsFromText(pastedText, name, baseSegments);

        // Text with no digits in it leaves every segment as it was, so there is nothing to apply and nowhere to move
        if (pastedSegments === baseSegments) {
            return;
        }

        setIsAllSelected(false);
        applySegments(pastedSegments);

        const unfilledName = getFirstUnfilledSegmentName(pastedSegments);

        // A paste that fills the date leaves the last segment ready to be started over
        if (!unfilledName) {
            enterSegment(LAST_SEGMENT_NAME);
            return;
        }

        // A paste that fills only part of the date leaves the user at the digits they still have to enter. Those are
        // the start of that segment, so the next digit has to extend them rather than replace them.
        focusSegment(unfilledName);
        setSegmentCaret(unfilledName, getSegmentDisplay(pastedSegments, unfilledName).length);
        setShouldOverwrite(false);
    };

    const startEditing = () => {
        isCaretHandedOverRef.current = false;
        setShouldOverwrite(true);

        if (isEditing) {
            return;
        }

        forgetHistory();

        // Returning to an entry that was left unusable resumes it, since the date it reported was the empty one. One
        // the clear button has just emptied is not resumed, because the state saying it was unusable is still the one
        // from before the press.
        const seededSegments = hasInvalidEntry && !wasJustClearedRef.current ? segments : getSegmentsFromISODate(value);
        wasJustClearedRef.current = false;
        setHasInvalidEntry(false);
        setSegments(seededSegments);
        assertViewDate(getViewDateFromSegments(seededSegments, new Date(), minDate, maxDate));
        setIsEditing(true);
    };

    /**
     * The calendar settling the date has to reach the segments even when it repeats the date they already report. A
     * segment the user has taken a digit out of reports no date at all, so the committed value never changes and
     * nothing else would tell the field to catch up.
     */
    const followPickedDate = (isoDate: string) => {
        forgetHistory();
        setIsAllSelected(false);
        setHasInvalidEntry(false);
        setSegments(getSegmentsFromISODate(isoDate));
    };

    /**
     * Settles what the segments hold into a date the field can report. A submit from inside the field asks for the
     * same answer as leaving it does, but the caret is still in a segment there, so the entry carries on afterwards.
     */
    const settleEntry = (shouldKeepEditing: boolean) => {
        // A segment showing a zero is one the user moved on from before its second digit, so settling is where it
        // lands on a number a date can hold
        const completedSegments = completeZeroSegments(segments);
        const settledDate = getISODateFromSegments(completedSegments);

        // Settling is also what finishes a segment the user only typed one digit into, so a date held back while it
        // could still grow is handed over here rather than being left behind with the field. A submit hands it over
        // even when it settles into the date the form already holds, since nothing else asks the form to look at the
        // field again, and the message it stored on that submit would stay under a date that is now finished.
        if (settledDate && (settledDate !== value || shouldKeepEditing)) {
            onCommit(settledDate);
        }

        const hasUnusableEntry = hasAnySegment(completedSegments) && !settledDate;
        setHasInvalidEntry(hasUnusableEntry);

        // A submit finishes the entry the way leaving the field does, so a segment it settled is written in the form
        // the date reports rather than the digits it was typed as. The next digit then starts that segment over
        // instead of extending a number the field has already acted on.
        if (shouldKeepEditing) {
            setSegments(settledDate ? getSegmentsFromISODate(settledDate) : completedSegments);
            return hasUnusableEntry;
        }

        forgetHistory();
        setIsEditing(false);
        setViewDate(undefined);
        setShouldOverwrite(false);
        setIsAllSelected(false);
        setSegments(hasUnusableEntry ? completedSegments : EMPTY_SEGMENTS);

        return hasUnusableEntry;
    };

    // The clear button unmounts as it is pressed, so focus is placed here rather than left to whatever is underneath
    const clearEntry = () => {
        forgetHistory();
        wasJustClearedRef.current = true;
        setSegments(EMPTY_SEGMENTS);
        setHasInvalidEntry(false);
        setIsAllSelected(false);
        setViewDate(undefined);
        enterSegment(FIRST_SEGMENT_NAME);
    };

    if (!isEnabled) {
        return {
            setSegmentRef: () => {},
            focusFirstUnfilledSegment: () => {},
            selectLastSegment: () => {},
            selectAllSegments: () => {},
            restoreFocus: () => {},
            isSegmentElement: () => false,
            viewDate: undefined,
            viewDateVersion: 0,
            hasTypedDigits: false,
            isAllSelected: false,
            isEditing: false,
            hasInvalidEntry: false,
            hasIncompleteEntry: false,
            getSegmentProps: () => ({value: '', onKeyPress: () => {}, onChangeText: () => {}, onFocus: () => {}, onPointerDown: () => {}}),
            onFieldBlur: () => false,
            onSubmitAttempt: () => false,
            onDateSelected: () => {},
            onClear: () => {},
        };
    }

    // Outside an edit in progress or one left unusable, the committed date is what the field shows
    const shouldShowSegments = isEditing || hasInvalidEntry;
    const displayedSegments = shouldShowSegments ? segments : getSegmentsFromISODate(value);

    const focusFirstUnfilledSegment = () => {
        // The press that completes a repeated click would otherwise put the caret straight back where it started
        if (hasJustSelectedByClick.current) {
            hasJustSelectedByClick.current = false;
            return;
        }

        setIsAllSelected(false);
        focusSegment(getFirstUnfilledSegmentName(displayedSegments) ?? LAST_SEGMENT_NAME);
    };

    /**
     * A month or year pick revises the date rather than asking for a new one, so the caret belongs where the user left
     * it. Where the date now stops short is no answer, since a pick that completes it leaves it stopping short nowhere.
     */
    const restoreFocus = () => {
        setIsAllSelected(false);
        focusSegment(lastFocusedSegmentRef.current ?? getFirstUnfilledSegmentName(displayedSegments) ?? FIRST_SEGMENT_NAME);
    };

    /**
     * Hands the segment a selection of its own rather than the field's, so copying and replacing it are the browser's
     * to answer, exactly as they are when the segment itself is double clicked.
     */
    const selectLastSegment = () => {
        const shownLength = getSegmentDisplay(displayedSegments, LAST_SEGMENT_NAME).length;

        // There are no digits to select yet, so the click is left to place the caret the way a single one does
        if (!shownLength) {
            return;
        }

        hasJustSelectedByClick.current = true;
        setIsAllSelected(false);
        // Focus only announces itself on arrival, and the segment may be the one the caret is already in
        setShouldOverwrite(true);

        const element = segmentRefs.current[LAST_SEGMENT_NAME];
        element?.focus();
        element?.setSelectionRange?.(0, shownLength);
    };

    const selectAllSegments = () => {
        // There is no date to select yet, so the click is left to place the caret the way a single one does
        if (!hasAnySegment(displayedSegments)) {
            return;
        }

        hasJustSelectedByClick.current = true;
        setIsAllSelected(true);
        // Selecting the date puts the caret at its start, so replacing it does not have to move focus first
        enterSegment(FIRST_SEGMENT_NAME);
    };

    return {
        setSegmentRef,
        focusFirstUnfilledSegment,
        selectLastSegment,
        selectAllSegments,
        restoreFocus,
        isSegmentElement,
        viewDate: isEditing ? viewDate : undefined,
        viewDateVersion,
        hasTypedDigits: shouldShowSegments && hasAnySegment(segments),
        isAllSelected,
        isEditing,
        hasInvalidEntry,
        hasIncompleteEntry: shouldShowSegments && hasAnySegment(segments) && (hasUnfinishedSegment(segments) || !getISODateFromSegments(segments)),
        getSegmentProps: (name: DateSegmentName) => ({
            value: getSegmentDisplay(displayedSegments, name),
            onKeyPress: (event: TextInputKeyPressEvent) => applyKeyToSegments(name, event),
            onChangeText: (text: string) => applyPastedOrCutText(name, text),
            onFocus: () => {
                lastFocusedSegmentRef.current = name;
                startEditing();
            },
            onPointerDown: () => setIsAllSelected(false),
        }),
        onFieldBlur: () => settleEntry(false),
        onSubmitAttempt: () => settleEntry(true),
        onDateSelected: followPickedDate,
        onClear: clearEntry,
    };
}

export default useDateSegmentInput;
export type {UseDateSegmentInputResult};
