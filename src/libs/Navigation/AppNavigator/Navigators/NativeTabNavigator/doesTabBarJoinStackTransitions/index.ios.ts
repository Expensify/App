import {Platform} from 'react-native';

/** The first iOS whose UITabBar the patched react-native-screens moves along with the stack transitions. */
const FIRST_IOS_VERSION_WITH_STACK_TRANSITIONS = 26;

/**
 * From iOS 26, UITabBar travels with the push and pop of a stack inside a tab, which it can only join when it is told to
 * hide or show before the stack starts, so its visibility is read from the state the tab navigator is rendering. Older
 * versions show the bar above every screen as soon as it is told to, so it hides and shows once the state committed.
 */
const doesTabBarJoinStackTransitions = Number.parseInt(String(Platform.Version), 10) >= FIRST_IOS_VERSION_WITH_STACK_TRANSITIONS;

export default doesTabBarJoinStackTransitions;
