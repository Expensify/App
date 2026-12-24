import type {PermissionStatus} from 'react-native-permissions';

type UseContactPermissionsProps = {
    importAndSaveContacts: () => void;
    setContacts: (contacts: never[]) => void;
    setContactPermissionState: (status: PermissionStatus) => void;

    /** Whether the screen lists device contacts. When false, nothing is checked or imported on focus or on return to the foreground. */
    shouldImportContacts: boolean;
};

type UseContactPermissions = (props: UseContactPermissionsProps) => void;

export default UseContactPermissions;
