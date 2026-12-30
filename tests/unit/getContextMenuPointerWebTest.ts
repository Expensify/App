import type * as GetContextMenuPointerModule from '@pages/inbox/report/ContextMenu/getContextMenuPointer';

// Jest resolves the native file for the bare path, and this covers the web one
const getContextMenuPointer = jest.requireActual<typeof GetContextMenuPointerModule>('@pages/inbox/report/ContextMenu/getContextMenuPointer/index.web').default;

describe('getContextMenuPointer on web', () => {
    it('returns the pointer position and the pressed element', () => {
        // Given a right click on an image, which the menu has to recognize to hide actions that don't apply to it
        const image = document.createElement('img');
        const event = new MouseEvent('contextmenu');
        Object.defineProperties(event, {pageX: {value: 12}, pageY: {value: 34}});
        image.dispatchEvent(event);

        // When the menu reads where it was requested
        const pointer = getContextMenuPointer(event);

        // Then it gets the position to open at and the image itself
        expect(pointer).toEqual({pageX: 12, pageY: 34, target: image});
    });

    it('returns no element when the target is not one', () => {
        // Given an event that was never dispatched, so it has no target to anchor to
        const event = new MouseEvent('contextmenu');

        // When the menu reads where it was requested
        const {target} = getContextMenuPointer(event);

        // Then no element is kept, so nothing is treated as the pressed node
        expect(target).toBeNull();
    });
});
