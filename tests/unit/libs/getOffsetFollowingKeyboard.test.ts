import getOffsetFollowingKeyboard, {getFieldTargetCenter} from '@libs/getOffsetFollowingKeyboard';
import type {FocusSnapshot} from '@libs/getOffsetFollowingKeyboard';
import {EXTRA_SCROLL_PADDING} from '@libs/getScrollDeltaToReveal';

// The keyboard covers the 24 of safe area padding below the composer, so opening it takes 312 off the list's height
const KEYBOARD_HEIGHT = 336;
const BOTTOM_SAFE_AREA_PADDING = 24;
const LIST_SHRINK = KEYBOARD_HEIGHT - BOTTOM_SAFE_AREA_PADDING;

// With the keyboard closed the list runs from 100 to 700 in the window. Once it is open the list runs from 100 to 388,
// so its middle is at 244.
const LIST_TOP = 100;
const LIST_HEIGHT = 600;
const OPEN_LIST_HEIGHT = LIST_HEIGHT - LIST_SHRINK;
const OPEN_LIST_CENTER = LIST_TOP + OPEN_LIST_HEIGHT / 2;

// A 60 tall field whose middle is at 480. The inverted list carries it up by the 312 it shrinks, to 168, which is 76
// above the open list's middle.
const SNAPSHOT_WITH_KEYBOARD_CLOSED: FocusSnapshot = {listTop: LIST_TOP, listHeight: LIST_HEIGHT, fieldCenter: 480, fieldHeight: 60, offset: 1000, keyboardProgress: 0};
const OFFSET_CHANGE = OPEN_LIST_CENTER - (480 - LIST_SHRINK);

const getOffset = (snapshot: FocusSnapshot, keyboardProgress: number) => getOffsetFollowingKeyboard(snapshot, keyboardProgress, KEYBOARD_HEIGHT, BOTTOM_SAFE_AREA_PADDING);

describe('getFieldTargetCenter', () => {
    it('puts a field that fits in the middle of the list', () => {
        // Given a field much shorter than the list
        // When its target is worked out
        const targetCenter = getFieldTargetCenter(LIST_TOP, OPEN_LIST_HEIGHT, 60);

        // Then its middle goes to the list's middle, which is where the user expects the field they tapped
        expect(targetCenter).toBe(OPEN_LIST_CENTER);
    });

    it("puts the top of a field too tall to center at the list's top", () => {
        // Given a field that, with a long hint below its input, is taller than the list
        const fieldHeight = 300;

        // When its target is worked out
        const targetCenter = getFieldTargetCenter(LIST_TOP, OPEN_LIST_HEIGHT, fieldHeight);

        // Then its top sits the padding below the list's top, since centering it would push the input at its top above the header
        expect(targetCenter - fieldHeight / 2).toBe(LIST_TOP + EXTRA_SCROLL_PADDING);
    });
});

describe('getOffsetFollowingKeyboard', () => {
    it.each([
        ['leaves the list where it is before the keyboard moves', 0, 1000],
        ['has scrolled half the way when the keyboard is half open', 0.5, 1000 + OFFSET_CHANGE / 2],
        ['has centered the field when the keyboard is open', 1, 1000 + OFFSET_CHANGE],
    ])('%s, for a field focused with the keyboard closed', (_case, keyboardProgress, expectedOffset) => {
        // Given a field focused while the keyboard was closed
        // When the keyboard has opened this far
        const offset = getOffset(SNAPSHOT_WITH_KEYBOARD_CLOSED, keyboardProgress);

        // Then the list has scrolled the same share of the way, so the field moves once, straight to the middle, in step with the keyboard
        expect(offset).toBe(expectedOffset);
    });

    it.each([
        ['leaves the list where it is at the progress it was measured at', 0.5, 1000],
        ['has scrolled half of what is left when the keyboard is three quarters open', 0.75, 1000 + OFFSET_CHANGE / 2],
        ['has centered the field when the keyboard is open', 1, 1000 + OFFSET_CHANGE],
        ['leaves the list where it is for a frame from before the field was measured', 0.25, 1000],
    ])('%s, for a field measured with the keyboard half open', (_case, keyboardProgress, expectedOffset) => {
        // Given a field measured when the keyboard was already half open, as iOS can start the keyboard before the focus
        // reaches JS. The list has lost half of the 312 by then and the field has risen with it.
        const snapshot: FocusSnapshot = {...SNAPSHOT_WITH_KEYBOARD_CLOSED, listHeight: LIST_HEIGHT - LIST_SHRINK / 2, fieldCenter: 480 - LIST_SHRINK / 2, keyboardProgress: 0.5};

        // When the keyboard has opened this far
        const offset = getOffset(snapshot, keyboardProgress);

        // Then only the shrink still to come is accounted for, and the field ends in the same place as one measured earlier
        expect(offset).toBe(expectedOffset);
    });

    it('centers the field at once when it was measured with the keyboard already open', () => {
        // Given a field measured after the keyboard finished opening, so the list already has its final size
        const snapshot: FocusSnapshot = {...SNAPSHOT_WITH_KEYBOARD_CLOSED, listHeight: OPEN_LIST_HEIGHT, fieldCenter: 480 - LIST_SHRINK, keyboardProgress: 1};

        // When the offset is asked for
        const offset = getOffset(snapshot, 1);

        // Then the whole scroll applies, as there is no keyboard movement left to spread it over
        expect(offset).toBe(1000 + OFFSET_CHANGE);
    });

    it("stops the top of a field too tall to center at the list's top", () => {
        // Given a 300 tall field, taller than the 288 the list has once the keyboard is open
        const snapshot: FocusSnapshot = {...SNAPSHOT_WITH_KEYBOARD_CLOSED, fieldCenter: 500, fieldHeight: 300};

        // When the keyboard has opened
        const offset = getOffset(snapshot, 1);

        // Then the list scrolls until the field's top is the padding below the list's top, which keeps the input at the top of the field in sight
        const fieldTopWithoutScroll = 500 - 300 / 2 - LIST_SHRINK;
        expect(offset).toBe(1000 + (LIST_TOP + EXTRA_SCROLL_PADDING - fieldTopWithoutScroll));
    });

    it('never returns an offset before the newest end of the list', () => {
        // Given a field far below the middle of a list that is almost at its newest end
        const snapshot: FocusSnapshot = {...SNAPSHOT_WITH_KEYBOARD_CLOSED, fieldCenter: 700, offset: 10};

        // When the keyboard has opened, which asks for more scroll toward the newest end than the list has
        const offset = getOffset(snapshot, 1);

        // Then the offset stops at 0, as the list can't scroll past its newest end
        expect(offset).toBe(0);
    });
});
