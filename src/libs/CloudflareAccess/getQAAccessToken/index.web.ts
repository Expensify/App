import {isQAServerRequest} from '@libs/CloudflareAccess/Config';

import {readCloudflareSession} from '@userActions/CloudflareSessionStorage';

import type GetQAAccessToken from './types';

const getQAAccessToken: GetQAAccessToken = (url) => (isQAServerRequest(url) ? (readCloudflareSession()?.accessToken ?? null) : null);

export default getQAAccessToken;
