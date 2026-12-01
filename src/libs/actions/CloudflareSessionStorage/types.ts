import type CloudflareSession from '@src/types/onyx/CloudflareSession';

/** Returns null when no usable session is stored, so callers treat that the same as signed out */
type ReadCloudflareSession = () => CloudflareSession | null;

/** Never throws: a failed save is reported, and the request that renewed still goes out */
type SaveCloudflareSession = (session: CloudflareSession) => void;

type RemoveCloudflareSession = () => void;

export type {ReadCloudflareSession, RemoveCloudflareSession, SaveCloudflareSession};
