import CONST from '@src/CONST';

/** Whether a focused element with this role acts on Enter itself, e.g. a resize handle's slider, so the list's Enter stands aside. */
function isRoleHandlingOwnEnter(role: string | null | undefined): boolean {
    return [CONST.ROLE.BUTTON, CONST.ROLE.CHECKBOX, CONST.ROLE.SWITCH, CONST.ROLE.SLIDER].some((ownEnterRole) => ownEnterRole === role);
}

export default isRoleHandlingOwnEnter;
