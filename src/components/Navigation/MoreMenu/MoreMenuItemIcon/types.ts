import type {MoreMenuItemID} from '@libs/Navigation/MoreMenu/MORE_MENU';

import type IconAsset from '@src/types/utils/IconAsset';

type MoreMenuItemIconProps = {
    itemID: MoreMenuItemID;
    src: IconAsset;
    fill: string;

    /** The status dot of the row's destination, drawn over the icon's top right corner */
    indicatorColor?: string;

    /** What the row draws under the icon, which the ring around the dot takes so it reads as a gap cut out of the icon */
    backgroundColor: string;

    testID?: string;
};

export default MoreMenuItemIconProps;
