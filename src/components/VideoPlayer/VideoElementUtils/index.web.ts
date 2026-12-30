import type {AttachSharedVideoElement, GetVideoElement, ReloadVideoElement, RemoveLeftoverElement, ResumeWheelPropagation, ReturnSharedVideoElement, StopWheelPropagation} from './types';

const getVideoElement: GetVideoElement = (container) => {
    if (!(container instanceof HTMLDivElement)) {
        return undefined;
    }
    const child = container.firstChild;
    return child instanceof HTMLVideoElement ? child : undefined;
};

const attachSharedVideoElement: AttachSharedVideoElement = (sharedElement, container) => {
    if (!(container instanceof HTMLDivElement) || !(sharedElement instanceof HTMLVideoElement)) {
        return;
    }
    if (container.hasChildNodes()) {
        container.firstElementChild?.replaceWith(sharedElement);
    } else {
        container.appendChild(sharedElement);
    }
};

const returnSharedVideoElement: ReturnSharedVideoElement = (sharedElement, originalParent) => {
    if (!(originalParent instanceof HTMLDivElement) || !(sharedElement instanceof HTMLVideoElement)) {
        return;
    }
    originalParent.appendChild(sharedElement);
};

const removeLeftoverElement: RemoveLeftoverElement = (container) => {
    if (!(container instanceof HTMLDivElement)) {
        return;
    }
    container.firstChild?.remove();
};

const reloadVideoElement: ReloadVideoElement = (videoView) => {
    const videoElement = videoView?.nativeRef?.current;
    if (!(videoElement instanceof HTMLVideoElement)) {
        return;
    }
    videoElement.load();
};

// One shared function, because removing a listener needs the same reference that added it.
const stopPropagation = (event: WheelEvent) => event.stopPropagation();

const stopWheelPropagation: StopWheelPropagation = (container) => {
    if (!(container instanceof HTMLDivElement)) {
        return;
    }
    container.addEventListener('wheel', stopPropagation);
};

const resumeWheelPropagation: ResumeWheelPropagation = (container) => {
    if (!(container instanceof HTMLDivElement)) {
        return;
    }
    container.removeEventListener('wheel', stopPropagation);
};

export {attachSharedVideoElement, getVideoElement, reloadVideoElement, removeLeftoverElement, resumeWheelPropagation, returnSharedVideoElement, stopWheelPropagation};
