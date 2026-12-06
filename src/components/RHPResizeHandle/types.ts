import type {Ref} from 'react';

type RHPResizeHandleProps = {
    /** The handle's element, `null` where nothing renders one. Its range input is what takes focus, so a focus trap takes in the handle's parent. */
    ref?: Ref<HTMLDivElement>;
};

export default RHPResizeHandleProps;
