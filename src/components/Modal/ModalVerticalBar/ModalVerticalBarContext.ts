import {createContext} from 'react';

type ModalVerticalBarContextType = {
    /**
     * Shows a header's back button in the vertical bar. Same ID on each call keeps the header's place. Returns cleanup.
     * Undefined when the modal has no room for its bar. Headers then keep their own button.
     */
    addBackButton?: (headerID: string, onPress: () => void) => () => void;
};

/** Provided in a modal and in onboarding, which both cover the screen's bar. Undefined elsewhere. */
const ModalVerticalBarContext = createContext<ModalVerticalBarContextType | undefined>(undefined);

export default ModalVerticalBarContext;
