import type {RefObject} from 'react';

type VerticalBarActionItemsProps = {
    /** Gets the create button, which the create menu gives focus back to when it closes */
    createButtonRef: RefObject<HTMLDivElement | null>;

    /** Opens the create menu, or closes it while it is open */
    onCreateButtonPress: () => void;
};

export default VerticalBarActionItemsProps;
