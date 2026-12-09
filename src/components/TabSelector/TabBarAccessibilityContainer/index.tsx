import type TabBarAccessibilityContainerProps from './types';

const SHOULD_TAKE_CONTENT_STYLE = false;

/** Web and Android read the tablist role on the ScrollView, so the tabs need no extra container. */
function TabBarAccessibilityContainer({children}: TabBarAccessibilityContainerProps) {
    return children;
}

export default TabBarAccessibilityContainer;
export {SHOULD_TAKE_CONTENT_STYLE};
