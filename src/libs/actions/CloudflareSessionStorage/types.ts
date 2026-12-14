import type CloudflareSession from '@src/types/onyx/CloudflareSession';

/** Returns null when no usable session is stored, so callers treat that the same as signed out */
type ReadCloudflareSession = () => CloudflareSession | null;

/** Never throws: a failed save writes an alert, and the renewed pair is lost */
type SaveCloudflareSession = (session: CloudflareSession) => void;

type RemoveCloudflareSession = () => void;

export type {ReadCloudflareSession, RemoveCloudflareSession, SaveCloudflareSession};
