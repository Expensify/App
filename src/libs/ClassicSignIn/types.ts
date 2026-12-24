/**
 * Opens the Expensify Classic sign-in page in place of the current page, once no other page is about to open.
 * While a sign out hasn't reached Expensify Classic yet, it opens the sign-out page, which ends on the sign-in page.
 * Returns a function that withdraws the request while it's still waiting. Does nothing on any host other than the one that serves both products.
 */
type OpenClassicSignIn = () => () => void;

/**
 * Whether this tab can open the Expensify Classic sign-in page again. It can't once the page opened too often within a short time,
 * since a sign-in page that keeps coming back without a session would otherwise send the user around in a loop.
 * While a sign out hasn't reached Expensify Classic yet it always can, since a sign-in request then opens the sign-out page, which is never limited.
 */
type CanOpenClassicSignIn = () => boolean;

/**
 * Opens the Expensify Classic sign-out page once the given cleanup settles, so the Expensify Classic session ends too.
 * Does nothing on any host other than the one that serves both products.
 */
type OpenClassicSignOutAfter = (cleanup: Promise<unknown>) => void;

/**
 * Keeps the Expensify Classic sign-in page from opening while a sign out opens another page itself.
 * If that navigation fails, the sign-in page can open again.
 */
type PreventClassicSignInDuring = (navigation: Promise<unknown>) => void;

/**
 * Forgets a sign out that hasn't reached Expensify Classic. Called once the user is signed in again, so a later sign-in request opens the sign-in page
 * instead of ending the Expensify Classic session the user has by then. Does nothing on any host other than the one that serves both products.
 */
type ForgetClassicSignOut = () => void;

/**
 * Tells the module that this page has had a signed-in session, so the page it loaded with is no longer a link the user opened to sign in
 * and isn't opened again after the next sign-in.
 */
type NoteSignedInSession = () => void;

/**
 * Returns the page this tab loaded with before it left for the Expensify Classic sign-in page, so the sign-in that brought the user back can open it.
 * A tab without its own page gets the page of the tab that left for the sign-in page last, unless that page's link was too long for the cookie.
 * Returns it only once, and only within an hour of leaving. Returns undefined on any host other than the one that serves both products.
 */
type TakeClassicSignInDestination = () => string | undefined;

export type {CanOpenClassicSignIn, ForgetClassicSignOut, NoteSignedInSession, OpenClassicSignIn, OpenClassicSignOutAfter, PreventClassicSignInDuring, TakeClassicSignInDestination};
