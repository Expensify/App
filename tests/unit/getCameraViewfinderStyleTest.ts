import createThemeStyles from '@src/styles';
import {defaultTheme} from '@src/styles/theme';
import createStyleUtils from '@src/styles/utils';

const {getCameraViewfinderStyle} = createStyleUtils(defaultTheme, createThemeStyles(defaultTheme));

describe('getCameraViewfinderStyle', () => {
    it('fits a wide photo across a portrait area', () => {
        // Given a wide 4:3 photo in a portrait window, as on the unfolded iPhone Duo's inner display held upright
        const aspectRatio = 4 / 3;

        // When the viewfinder fits inside its area
        const style = getCameraViewfinderStyle(aspectRatio, false, true, true);

        // Then it spans the area's width and stays as tall as the photo's shape allows, instead of overflowing to fill it
        expect(style).toEqual({aspectRatio, width: '100%', maxHeight: '100%'});
    });

    it('fits a tall photo across a landscape area', () => {
        // Given a tall 3:4 photo in a landscape window, as on the unfolded iPhone Duo's inner display held sideways
        const aspectRatio = 3 / 4;

        // When the viewfinder fits inside its area
        const style = getCameraViewfinderStyle(aspectRatio, false, true, true);

        // Then it spans the area's height and stays as wide as the photo's shape allows
        expect(style).toEqual({aspectRatio, height: '100%', maxWidth: '100%'});
    });

    it('keeps filling a portrait area on a phone', () => {
        // Given a portrait 3:4 photo on a phone held upright, whose display is aligned with the camera
        const aspectRatio = 3 / 4;

        // When the viewfinder doesn't fit inside its area
        const style = getCameraViewfinderStyle(aspectRatio, false);

        // Then it overflows the area to fill it, as before
        expect(style).toEqual({aspectRatio, minWidth: '100%', minHeight: '100%'});
    });
});
