import type {PressEvent} from '@src/types/utils/PlatformTypes';

type GlobalReimbursementsEnabledIconProps = {
    /** Called on a tap on touch devices, where the icon catches the touch, so it can act like a tap on the row it sits in */
    onPress?: (event: PressEvent | undefined) => void;
};

export default GlobalReimbursementsEnabledIconProps;
