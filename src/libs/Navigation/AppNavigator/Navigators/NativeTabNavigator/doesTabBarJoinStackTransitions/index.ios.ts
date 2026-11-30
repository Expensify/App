/**
 * UITabBar travels with the push and pop of a stack inside a tab, which it can only join when it is told to hide or show
 * before the stack starts, so its visibility is read from the state the tab navigator is rendering.
 */
const doesTabBarJoinStackTransitions = true;

export default doesTabBarJoinStackTransitions;
