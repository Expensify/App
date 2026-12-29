import type {PressEvent} from '@src/types/utils/PlatformTypes';

/** Enter on a link fires a click with no click count, unlike a mouse click */
function isKeyboardActivatedClick(event: PressEvent): boolean {
    return event.type === 'click' && 'detail' in event && event.detail === 0;
}

export default isKeyboardActivatedClick;
