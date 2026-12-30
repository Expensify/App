import scaleEditToWidth from '@libs/cropOrRotateImage/scaleEditToWidth';

const sourceSize = {width: 4500, height: 6000};

describe('scaleEditToWidth', () => {
    it('sizes the source by its height when the rotation swaps the sides', () => {
        // Given a portrait receipt that becomes 6000 px wide once it is rotated
        const actions = [{rotate: -90}];

        // When the rotated image has to be 3000 px wide
        const result = scaleEditToWidth(actions, sourceSize, 3000);

        // Then the source is loaded at half its width, because the final width comes from its height
        expect(result).toEqual({maxWidth: 2250, actions});
    });

    it('scales the crop with the source so the same area is kept', () => {
        // Given a crop measured on the full-resolution receipt
        const actions = [{crop: {originX: 100, originY: 201, width: 4000, height: 3000}}];

        // When the cropped image has to be half as wide
        const result = scaleEditToWidth(actions, sourceSize, 2000);

        // Then the source and the crop shrink together, rounded down so the crop stays inside the image
        expect(result).toEqual({maxWidth: 2250, actions: [{crop: {originX: 50, originY: 100, width: 2000, height: 1500}}]});
    });

    it('uses the size the crop really gives when it goes past the image edge', () => {
        // Given a crop wider than what is left of the image, which Expo cuts off at 4000 px
        const actions = [{crop: {originX: 500, originY: 0, width: 5000, height: 3000}}];

        // When the cropped image has to be 2000 px wide
        const {maxWidth} = scaleEditToWidth(actions, sourceSize, 2000);

        // Then the scale is based on 4000 px, so the receipt isn't made smaller than it needs to be
        expect(maxWidth).toBe(2250);
    });

    it('drops the resize action and never goes below one pixel', () => {
        // Given an edit with a resize too small to represent
        const actions = [{crop: {originX: 0, originY: 0, width: 4500, height: 1}}, {resize: {width: 1}}];

        // When it is scaled
        const result = scaleEditToWidth(actions, sourceSize, 1);

        // Then only the crop is left to run, and it is still a valid crop
        expect(result).toEqual({maxWidth: 1, actions: [{crop: {originX: 0, originY: 0, width: 1, height: 1}}]});
    });
});
