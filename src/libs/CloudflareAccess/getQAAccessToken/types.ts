/** The Cloudflare Access token a request to this URL carries as its bearer, or null when it carries none */
type GetQAAccessToken = (url: string) => string | null;

export default GetQAAccessToken;
