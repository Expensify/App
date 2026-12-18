/**
 * Native apps switch products without the browser, so there is no experience cookie to manage.
 */
import type {ClearExperienceCookie, IsSharedProductHost, ReadCookie, ReadExperienceCookie, WriteExperienceCookie, WriteSharedCookie} from './types';

const writeExperienceCookie: WriteExperienceCookie = () => false;

const clearExperienceCookie: ClearExperienceCookie = () => false;

const readExperienceCookie: ReadExperienceCookie = () => undefined;

const readCookie: ReadCookie = () => undefined;

const writeSharedCookie: WriteSharedCookie = () => {};

const isSharedProductHost: IsSharedProductHost = () => false;

export {writeExperienceCookie, clearExperienceCookie, readExperienceCookie, readCookie, writeSharedCookie, isSharedProductHost};
