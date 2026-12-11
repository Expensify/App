import {createContext} from 'react';

type ModalVerticalBarContextType = {
    /**
     * Shows a header's back button in the vertical bar. Same ID on each call keeps the header's place. Returns cleanup.
     * Undefined while the modal has no room for its bar, so headers keep their own button.
     */
    addBackButton?: (headerID: string, onPress: () => void) => () => void;
};

/** Set by a modal that can have its own vertical bar strip; undefined elsewhere. */
const ModalVerticalBarContext = createContext<ModalVerticalBarContextType | undefined>(undefined);

export default ModalVerticalBarContext;
