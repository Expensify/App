import CONST from '@src/CONST';

import Config from 'react-native-config';

import type Environment from './types';

const ENVIRONMENTS = Object.values(CONST.ENVIRONMENT);

/**
 * Returns the environment synchronously, for code that builds links while rendering
 */
function getCachedEnvironment(): Environment {
    return ENVIRONMENTS.find((environment) => environment === Config?.ENVIRONMENT) ?? CONST.ENVIRONMENT.DEV;
}

function getEnvironment(): Promise<Environment> {
    return Promise.resolve(getCachedEnvironment());
}

export default getEnvironment;
export {getCachedEnvironment};
