import type {OriginalParent, PlaybackStateContextValues} from '@components/VideoPlayerContexts/PlaybackContext/types';

import type {VideoView} from 'expo-video';

type SharedElement = PlaybackStateContextValues['sharedElement'];

/** Returns the `<video>` Expo renders in a player's container. Native has no DOM, so there is none. */
type GetVideoElement = (container: OriginalParent) => HTMLVideoElement | undefined;

/** Moves the shared `<video>` into a container, in place of the element it already holds. Native players never share their element. */
type AttachSharedVideoElement = (sharedElement: SharedElement, container: OriginalParent) => void;

/** Moves the shared `<video>` back to the container of the player that owns it. */
type ReturnSharedVideoElement = (sharedElement: SharedElement, originalParent: OriginalParent) => void;

/** Removes the first element left in a container. */
type RemoveLeftoverElement = (container: OriginalParent) => void;

/** Loads the source of a player's `<video>` again. */
type ReloadVideoElement = (videoView: VideoView | null) => void;

/** Keeps wheel events inside a player's container, so nothing behind it scrolls. */
type StopWheelPropagation = (container: OriginalParent) => void;

/** Undoes `StopWheelPropagation`. */
type ResumeWheelPropagation = (container: OriginalParent) => void;

export type {AttachSharedVideoElement, GetVideoElement, ReloadVideoElement, RemoveLeftoverElement, ResumeWheelPropagation, ReturnSharedVideoElement, StopWheelPropagation};
