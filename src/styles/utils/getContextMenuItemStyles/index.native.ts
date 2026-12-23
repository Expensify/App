import type GetContextMenuItemStyle from './types';

/** Native context menus are full width, so the row needs no width constraint */
const getContextMenuItemStyles: GetContextMenuItemStyle = () => [];

export default getContextMenuItemStyles;
