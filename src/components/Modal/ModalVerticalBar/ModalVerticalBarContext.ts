import {createContext} from 'react';

type ModalVerticalBarContextType = {
    /**
     * Shows a back button in the vertical bar while the modal is shown, for a header in the modal. The header passes the
     * same ID each time, so it keeps its place under the headers that came after it. Returns the cleanup.
     */
    addBackButton: (headerID: string, onPress: () => void) => () => void;
};

/** Given by a modal that has a bar of its own in the vertical bar of a foldable iPhone, and undefined elsewhere. */
const ModalVerticalBarContext = createContext<ModalVerticalBarContextType | undefined>(undefined);

export default ModalVerticalBarContext;
