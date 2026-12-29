import type {PermissionStatus} from 'react-native-permissions';

const shouldReadLocationDirectly: (status: PermissionStatus) => boolean = () => false;

export default shouldReadLocationDirectly;
