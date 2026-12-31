import type {AddFullScreenChangeListener, IsVideoFullScreen} from './types';

const isVideoFullScreen: IsVideoFullScreen = ({isFullScreen}) => isFullScreen;

const addFullScreenChangeListener: AddFullScreenChangeListener = () => () => {};

export {addFullScreenChangeListener, isVideoFullScreen};
