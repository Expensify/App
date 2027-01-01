import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type ExperienceCookieValue = ValueOf<typeof CONST.EXPERIENCE_COOKIE.VALUES>;

/** Whether this page runs on the host that serves both New Expensify and Expensify Classic, where the cookie decides which one opens. */
type IsSharedProductHost = () => boolean;

/** Returns the product the `experience` cookie selects, or undefined when the cookie is missing or holds an unknown value. */
type ReadExperienceCookie = () => ExperienceCookieValue | undefined;

/** Writes `experience=<value>` on the shared cookie domain. Returns false, without writing anything, on any host other than the one that serves both products. */
type WriteExperienceCookie = (value: ExperienceCookieValue) => boolean;

/** Deletes the host-only and the shared-domain `experience` cookie. Returns false, without writing anything, on any host other than the one that serves both products. */
type ClearExperienceCookie = () => boolean;

/** Returns the value of the cookie with the given name, or undefined when the browser has none. */
type ReadCookie = (name: string) => string | undefined;

/** Writes a cookie on the domain both products share. It writes on any host, so callers check for the host that serves both products first. A lifetime of zero seconds deletes it. */
type WriteSharedCookie = (name: string, value: string, maxAgeSeconds: number) => void;

export type {ClearExperienceCookie, ExperienceCookieValue, IsSharedProductHost, ReadCookie, ReadExperienceCookie, WriteExperienceCookie, WriteSharedCookie};
