/**
 * The violation fixer's last measured stack width and next card height. Each card mounts a new stack when it moves to
 * the top, and the new stack starts from these values, so the edges behind it keep their place instead of disappearing
 * until it measures itself.
 */
import {createContext} from 'react';

type ViolationFixerStackLayout = {
    /** Width of the stack, which sets how much each card behind is narrowed */
    stackWidth: number;

    /** Height of the card behind the top one, which becomes the top card's height when it moves up */
    nextCardHeight: number;
};

type ViolationFixerStackLayoutStore = {
    /** The values the last stack measured, 0 before any stack has laid out */
    getLayout: () => ViolationFixerStackLayout;

    /** Keeps a value the current stack measured */
    saveLayout: (layout: Partial<ViolationFixerStackLayout>) => void;
};

function createViolationFixerStackLayoutStore(): ViolationFixerStackLayoutStore {
    let layout: ViolationFixerStackLayout = {stackWidth: 0, nextCardHeight: 0};
    return {
        getLayout: () => layout,
        saveLayout: (update) => {
            layout = {...layout, ...update};
        },
    };
}

const ViolationFixerStackLayoutContext = createContext<ViolationFixerStackLayoutStore>(createViolationFixerStackLayoutStore());

export default ViolationFixerStackLayoutContext;
export {createViolationFixerStackLayoutStore};
