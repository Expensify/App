import getOffsetFollowingKeyboard, {getFieldTargetCenter} from '@libs/getOffsetFollowingKeyboard';
import type {FocusSnapshot} from '@libs/getOffsetFollowingKeyboard';

// With the keyboard closed the list runs from 100 to 700 in the window. Once it is open the list runs from 100 to 388,
// so its middle is at 244.
const LIST_TOP = 100;
const LIST_HEIGHT = 600;
const OPEN_LIST_HEIGHT = 288;
const OPEN_LIST_CENTER = LIST_TOP + OPEN_LIST_HEIGHT / 2;

// A 60 tall field whose middle was at 480, 220 above the bottom of the closed list, while the list was at offset 1000
const SNAPSHOT: FocusSnapshot = {distanceFromListBottom: LIST_TOP + LIST_HEIGHT - 480 + 1000, fieldHeight: 60, offset: 1000};

// The inverted list keeps the field 220 above its bottom edge, at 168 once the list is open, which is 76 above its middle
const OFFSET_CHANGE = OPEN_LIST_CENTER - (LIST_TOP + OPEN_LIST_HEIGHT - 220);

describe('getFieldTargetCenter', () => {
    it('puts a field that fits in the middle of the list', () => {
        // Given a field much shorter than the list
        // When its target is worked out
        const targetCenter = getFieldTargetCenter(LIST_TOP, OPEN_LIST_HEIGHT, 60);

        // Then its middle goes to the list's middle, which is where the user expects the field they tapped
        expect(targetCenter).toBe(OPEN_LIST_CENTER);
    });

    it('keeps a field barely shorter than the list fully inside it', () => {
        // Given a list in landscape that is only 6 taller than the field, less than twice the padding
        const listHeight = 58;
        const fieldHeight = 52;

        // When the field's target is worked out
        const targetCenter = getFieldTargetCenter(LIST_TOP, listHeight, fieldHeight);

        // Then the field's bottom still ends inside the list, so the whole field is in sight above the keyboard
        expect(targetCenter + fieldHeight / 2).toBeLessThanOrEqual(LIST_TOP + listHeight);
        expect(targetCenter - fieldHeight / 2).toBeGreaterThanOrEqual(LIST_TOP);
    });

    it("puts the top of a field taller than the list at the list's top", () => {
        // Given a field taller than the whole list
        const fieldHeight = 300;

        // When its target is worked out
        const targetCenter = getFieldTargetCenter(LIST_TOP, OPEN_LIST_HEIGHT, fieldHeight);

        // Then its top goes to the list's top, so the input at the top of the field stays in sight
        expect(targetCenter - fieldHeight / 2).toBe(LIST_TOP);
    });
});

describe('getOffsetFollowingKeyboard', () => {
    it.each([
        ['leaves the list where it is before the keyboard moves', LIST_HEIGHT, 0, 1000],
        ['has centered the field once the keyboard has opened', OPEN_LIST_HEIGHT, 1, 1000 + OFFSET_CHANGE],
    ])('%s', (_case, listHeight, share, expectedOffset) => {
        // Given a field measured before the keyboard opened
        // When the list has this height and the keyboard has moved this share of the way
        const offset = getOffsetFollowingKeyboard(SNAPSHOT, LIST_TOP, listHeight, share);

        // Then the list offset moves the field from where it was focused to the middle of the list
        expect(offset).toBe(expectedOffset);
    });

    it('scrolls toward the middle of the list as it is on this frame', () => {
        // Given the list halfway through shrinking, 444 tall with its middle at 322, while the field stays 220 above its bottom edge, at 324
        const listHeight = 444;

        // When the keyboard has moved half of the way
        const offset = getOffsetFollowingKeyboard(SNAPSHOT, LIST_TOP, listHeight, 0.5);

        // Then the list has scrolled half of what it takes to center the field in the list it has now, so the field follows the list as it actually resizes
        expect(offset).toBe(1000 + (LIST_TOP + listHeight / 2 - (LIST_TOP + listHeight - 220)) / 2);
    });

    it('follows the list when something else moves its top, like the header collapsing', () => {
        // Given the open list starting 40 higher, as the header above it collapsed, so it is 40 taller with the same bottom edge
        const listTop = LIST_TOP - 40;
        const listHeight = OPEN_LIST_HEIGHT + 40;

        // When the keyboard has opened
        const offset = getOffsetFollowingKeyboard(SNAPSHOT, listTop, listHeight, 1);

        // Then the field goes to the middle of the taller list, which is 20 higher than the middle of the list without the collapse
        expect(offset).toBe(1000 + OFFSET_CHANGE - 20);
    });

    it('never returns an offset before the newest end of the list', () => {
        // Given a field far below the middle of a list that is almost at its newest end
        const snapshot: FocusSnapshot = {distanceFromListBottom: 10, fieldHeight: 60, offset: 10};

        // When the keyboard has opened, which asks for more scroll toward the newest end than the list has
        const offset = getOffsetFollowingKeyboard(snapshot, LIST_TOP, OPEN_LIST_HEIGHT, 1);

        // Then the offset stops at 0, as the list can't scroll past its newest end
        expect(offset).toBe(0);
    });
});
