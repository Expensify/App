import CONST from '@src/CONST';

/**
 * Whether a focused element with this role acts on Enter itself, so the list's Enter shortcut stands aside for it. A slider
 * handles its own keys, and the one that sits in a list is a resize handle, whose Enter resets or fits the size.
 */
function isRoleHandlingOwnEnter(role: string | null | undefined): boolean {
    return [CONST.ROLE.BUTTON, CONST.ROLE.CHECKBOX, CONST.ROLE.SWITCH, CONST.ROLE.SLIDER].some((ownEnterRole) => ownEnterRole === role);
}

export default isRoleHandlingOwnEnter;
