import CONST from '@src/CONST';

import Config from 'react-native-config';

import type Environment from './types';

/**
 * Returns the environment synchronously, for code that builds links while rendering
 */
function getCachedEnvironment(): Environment {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- react-native-config types Config.ENVIRONMENT as string | undefined; keeping the cast preserves the configured build value with the DEV fallback when unset.
    return (Config?.ENVIRONMENT as Environment) ?? CONST.ENVIRONMENT.DEV;
}

function getEnvironment(): Promise<Environment> {
    return Promise.resolve(getCachedEnvironment());
}

export default getEnvironment;
export {getCachedEnvironment};
