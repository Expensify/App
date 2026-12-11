import useSidePanelActions from '@hooks/useSidePanelActions';

/** Returns a callback that opens a workspace's #admins room in the side panel, next to the page the admin is on */
function useOpenAdminsRoom() {
    const {openSidePanel} = useSidePanelActions();

    return (adminsRoomID: string) => openSidePanel({reportID: adminsRoomID});
}

export default useOpenAdminsRoom;
