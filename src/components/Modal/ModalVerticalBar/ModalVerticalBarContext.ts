import {createContext} from 'react';

type ModalVerticalBarContextType = {
    /** Shows a back button in the vertical bar while the modal is shown, for a header in the modal. Returns the cleanup. */
    addBackButton: (onPress: () => void) => () => void;
};

/** Given by a modal that has a bar of its own in the vertical bar of a foldable iPhone, and undefined elsewhere. */
const ModalVerticalBarContext = createContext<ModalVerticalBarContextType | undefined>(undefined);

export default ModalVerticalBarContext;
