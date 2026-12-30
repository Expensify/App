/** Returns the origin of the page the app runs on, for example `https://new.expensify.com`. Native apps have no page, so it's an empty string there. */
type GetCurrentOrigin = () => string;

export default GetCurrentOrigin;
