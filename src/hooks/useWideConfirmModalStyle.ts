import variables from '@styles/variables';

import type {ViewStyle} from 'react-native';

import useResponsiveLayout from './useResponsiveLayout';
import useStyleUtils from './useStyleUtils';

/** The `innerContainerStyle` of a confirm modal that needs more width than the default. A narrow layout docks the modal at full width, so it gets none */
function useWideConfirmModalStyle(): ViewStyle | undefined {
    const StyleUtils = useStyleUtils();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    return shouldUseNarrowLayout ? undefined : StyleUtils.getWidthStyle(variables.wideConfirmModalWidth);
}

export default useWideConfirmModalStyle;
