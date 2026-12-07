import useContentHeaderHeight from '@hooks/useContentHeaderHeight';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

function useReceiptPreviewsSizes(isInLandscapeMode: boolean) {
    const styles = useThemeStyles();
    const {windowWidth, windowHeight} = useWindowDimensions();
    const {contentHeaderHeight} = useContentHeaderHeight();

    if (isInLandscapeMode) {
        const previewItemSize = styles.receiptPlaceholderLandscape.height + styles.receiptPlaceholderLandscape.marginBottom;

        const submitButtonHeight = styles.singleAvatarXLarge.height;
        const tabSelectorButtonHeight = variables.tabSelectorButtonHeight + styles.pb4.paddingBottom;
        // A zero window size makes this negative, and a negative initialNumToRender crashes VirtualizedList.
        const initialReceiptsAmount = Math.max(0, (windowHeight - submitButtonHeight - tabSelectorButtonHeight - contentHeaderHeight) / previewItemSize);

        return {
            previewsSize: styles.receiptPlaceholderLandscape.width + styles.ph6.paddingHorizontal * 2,
            previewItemSize,
            initialReceiptsAmount,
        };
    }

    const previewItemSize = styles.receiptPlaceholder.width + styles.receiptPlaceholder.marginRight;
    // A zero window size makes this negative, and a negative initialNumToRender crashes VirtualizedList.
    const initialReceiptsAmount = Math.max(0, (windowWidth - styles.ph4.paddingHorizontal * 2 - styles.singleAvatarXLarge.width) / previewItemSize);

    return {
        previewsSize: styles.receiptPlaceholder.height + styles.pv2.paddingVertical * 2,
        previewItemSize,
        initialReceiptsAmount,
    };
}

export default useReceiptPreviewsSizes;
