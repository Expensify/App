import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

/** Returns a callback that opens a workspace's #admins room as a screen, because native platforms have no side panel */
function useOpenAdminsRoom() {
    return (adminsRoomID: string) => Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(adminsRoomID));
}

export default useOpenAdminsRoom;
