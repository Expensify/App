import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {useTableContext} from './TableContext';

/** Whether the table shows its selection checkboxes. The header, the rows and the keyboard have to agree on it. */
function useSelectionVisibility() {
    // Tables inside a narrow pane modal (RHP) opt into keying the selection UX off the real screen size (isSmallScreenWidth),
    // because shouldUseNarrowLayout is always true in an RHP and would otherwise suppress selection entirely. All other
    // tables keep the original shouldUseNarrowLayout behavior.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout} = useResponsiveLayout();
    const {selectionEnabled, isMobileSelectionEnabled, shouldEnableSelectionInNarrowPaneModal} = useTableContext();

    const selectionUsesNarrowLayout = shouldEnableSelectionInNarrowPaneModal ? isSmallScreenWidth : shouldUseNarrowLayout;
    const isSelectionCheckboxVisible = selectionEnabled && (isMobileSelectionEnabled || !selectionUsesNarrowLayout);

    return {selectionUsesNarrowLayout, isSelectionCheckboxVisible};
}

export default useSelectionVisibility;
