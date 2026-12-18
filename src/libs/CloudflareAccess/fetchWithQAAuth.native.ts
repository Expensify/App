import type GetQAAccessToken from './GetQAAccessToken';

// QA auth is web-only (see Config/index.native.ts), so a native request never carries a QA bearer.
const getQAAccessToken: GetQAAccessToken = () => null;

// eslint-disable-next-line import/prefer-default-export -- Shared code only reads the token; fetchWithQAAuth itself is only used on web
export {getQAAccessToken};
