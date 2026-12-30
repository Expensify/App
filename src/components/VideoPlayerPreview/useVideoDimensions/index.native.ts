import type UseVideoDimensions from './types';

const ignoreSourceLoad = () => {};

const useVideoDimensions: UseVideoDimensions = ({videoDimensions}) => ({dimensions: videoDimensions, onSourceLoaded: ignoreSourceLoad});

export default useVideoDimensions;
