/**
 * The tooltip over the More tab of the flat nav tab bar, which tells where the pages that left the bar went. It returns
 * the props of the `EducationalTooltip` that wraps the tab, or a view laid over the tab where the bar is native.
 */
import type {EducationalTooltipProps} from '@components/Tooltip/types';

import CONST from '@src/CONST';

import useFlatNavAnnouncement from './useFlatNavAnnouncement';
import useThemeStyles from './useThemeStyles';

function useMoreTabTooltip(isMoreTabVisible: boolean) {
    const styles = useThemeStyles();
    const {
        shouldShowProductTrainingTooltip: shouldShowMoreTabTooltip,
        renderProductTrainingTooltip,
        hideProductTrainingTooltip: dismissMoreTabTooltip,
    } = useFlatNavAnnouncement(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.FLAT_NAV_MORE_TOOLTIP, isMoreTabVisible);

    const educationalTooltipProps = {
        shouldRender: shouldShowMoreTabTooltip,
        renderTooltipContent: renderProductTrainingTooltip,
        anchorAlignment: {
            horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.CENTER,
            vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
        },
        computeHorizontalShiftForNative: true,
        wrapperStyle: styles.productTrainingTooltipWrapper,
        onTooltipPress: dismissMoreTabTooltip,
    } satisfies Omit<EducationalTooltipProps, 'children'>;

    return {educationalTooltipProps, shouldShowMoreTabTooltip, dismissMoreTabTooltip};
}

export default useMoreTabTooltip;
