import {
    attachSharedVideoElement,
    getVideoElement,
    removeLeftoverElement,
    resumeWheelPropagation,
    returnSharedVideoElement,
    stopWheelPropagation,
} from '@components/VideoPlayer/VideoElementUtils/index.web';

describe('VideoElementUtils on web', () => {
    it('finds the video Expo renders in the container, and nothing when the first child is something else', () => {
        // Given a player container that holds a video, and one that holds another element
        const container = document.createElement('div');
        const video = document.createElement('video');
        container.appendChild(video);
        const otherContainer = document.createElement('div');
        otherContainer.appendChild(document.createElement('span'));

        // When reading the video of each container
        // Then only a real video is returned, because it's the element other players borrow
        expect(getVideoElement(container)).toBe(video);
        expect(getVideoElement(otherContainer)).toBeUndefined();
        expect(getVideoElement(null)).toBeUndefined();
    });

    it('moves the shared video to an empty container and back', () => {
        // Given a video in the chat player, and the empty container of the attachment modal
        const chatContainer = document.createElement('div');
        const modalContainer = document.createElement('div');
        const video = document.createElement('video');
        chatContainer.appendChild(video);

        // When the modal borrows the video
        attachSharedVideoElement(video, modalContainer);

        // Then the same element moves, so playback goes on from where it was in the chat
        expect(modalContainer.firstChild).toBe(video);
        expect(chatContainer.hasChildNodes()).toBe(false);

        // When the modal closes
        returnSharedVideoElement(video, chatContainer);

        // Then the chat player has its video again
        expect(chatContainer.firstChild).toBe(video);
        expect(modalContainer.hasChildNodes()).toBe(false);
    });

    it('replaces the element the new container already holds', () => {
        // Given a container that still holds the video of a previous player
        const container = document.createElement('div');
        container.appendChild(document.createElement('video'));
        const sharedVideo = document.createElement('video');

        // When the shared video is attached to it
        attachSharedVideoElement(sharedVideo, container);

        // Then it takes the old video's place, so two videos are never stacked in one player
        expect(container.childNodes).toHaveLength(1);
        expect(container.firstChild).toBe(sharedVideo);
    });

    it('removes the element left in a container', () => {
        // Given a container that still holds a video, and an empty one
        const container = document.createElement('div');
        container.appendChild(document.createElement('video'));
        const emptyContainer = document.createElement('div');

        // When the player that used them goes away
        removeLeftoverElement(container);
        removeLeftoverElement(emptyContainer);

        // Then no video stays behind, and an empty container is not an error
        expect(container.hasChildNodes()).toBe(false);
        expect(emptyContainer.hasChildNodes()).toBe(false);
    });

    it('keeps wheel events inside the container only until propagation resumes', () => {
        // Given a player container inside a scrollable list
        const list = document.createElement('div');
        const container = document.createElement('div');
        list.appendChild(container);
        const onListWheel = jest.fn();
        list.addEventListener('wheel', onListWheel);

        // When the video is in fullscreen and the user scrolls over it
        stopWheelPropagation(container);
        container.dispatchEvent(new WheelEvent('wheel', {bubbles: true}));

        // Then the list behind it doesn't scroll
        expect(onListWheel).not.toHaveBeenCalled();

        // When the user leaves fullscreen and scrolls over the video
        resumeWheelPropagation(container);
        container.dispatchEvent(new WheelEvent('wheel', {bubbles: true}));

        // Then the list scrolls again
        expect(onListWheel).toHaveBeenCalledTimes(1);
    });
});
