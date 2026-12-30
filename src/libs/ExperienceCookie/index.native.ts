/**
 * Native apps switch products and sign in without the browser, so there are no cookies to manage.
 */
import type {ClearExperienceCookie, IsSharedProductHost, ReadCookie, ReadExperienceCookie, WriteExperienceCookie, WriteSharedCookie} from './types';

const writeExperienceCookie: WriteExperienceCookie = () => false;

const clearExperienceCookie: ClearExperienceCookie = () => false;

const readExperienceCookie: ReadExperienceCookie = () => undefined;

const readCookie: ReadCookie = () => undefined;

const writeSharedCookie: WriteSharedCookie = () => {};

const isSharedProductHost: IsSharedProductHost = () => false;

export {writeExperienceCookie, clearExperienceCookie, readExperienceCookie, readCookie, writeSharedCookie, isSharedProductHost};
