import {createContext} from 'react';

type ModalVerticalBarContextType = {
    /** Shows a header's back button in the vertical bar. Same ID on each call keeps the header's place. Returns cleanup. */
    addBackButton: (headerID: string, onPress: () => void) => () => void;
};

/** Set by a modal with its own vertical bar strip; undefined elsewhere. */
const ModalVerticalBarContext = createContext<ModalVerticalBarContextType | undefined>(undefined);

export default ModalVerticalBarContext;
