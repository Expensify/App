import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

type BlockPressAfterSwipe = {
    /** Goes on the view whose contents shouldn't be pressed by a swipe's release */
    ref: RefObject<ComponentRef<typeof View> | null>;

    /** Called when a swipe starts, so the press its release would cause is dropped */
    blockNextPress: () => void;
};

type UseBlockPressAfterSwipe = () => BlockPressAfterSwipe;

export default UseBlockPressAfterSwipe;
