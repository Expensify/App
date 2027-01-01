import type GetQAAccessToken from './types';

// QA auth is web-only (see @libs/CloudflareAccess/Config/index.native.ts), so a native request never carries a QA bearer.
const getQAAccessToken: GetQAAccessToken = () => null;

export default getQAAccessToken;
