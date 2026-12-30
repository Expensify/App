import createThemeStyles from '@src/styles';
import {defaultTheme} from '@src/styles/theme';
import variables from '@src/styles/variables';

// eslint-disable-next-line no-restricted-imports -- overlayStyles animates with react-native's Animated, which the navigation card progress uses
import {Animated} from 'react-native';

const styles = createThemeStyles(defaultTheme);

describe('overlayStyles', () => {
    it('top edge band', () => {
        // Given a band for the dimmed margin above a floating RHP card
        const edgeBand = {edge: 'top', height: variables.rhpFloatingCardMargin} as const;

        // When its style is built
        const style = styles.overlayStyles({progress: new Animated.Value(1), positionLeftValue: 0, positionRightValue: 0, edgeBand, maxOpacity: 1});

        // Then it is pinned to the top and sized by its own height, with no bottom inset. A bottom inset would come from the window
        // height, which shrinks to the visible area when the iOS keyboard opens and would stretch the band over the card's content.
        expect(style.top).toBe(0);
        expect(style.height).toBe(variables.rhpFloatingCardMargin);
        expect(style.bottom).toBeUndefined();
    });

    it('bottom edge band', () => {
        // Given a band for the dimmed margin below a floating RHP card
        const edgeBand = {edge: 'bottom', height: variables.rhpFloatingCardMargin} as const;

        // When its style is built
        const style = styles.overlayStyles({progress: new Animated.Value(1), positionLeftValue: 0, positionRightValue: 0, edgeBand, maxOpacity: 1});

        // Then it is pinned to the bottom and sized by its own height, so it never reaches up over the card
        expect(style.bottom).toBe(0);
        expect(style.height).toBe(variables.rhpFloatingCardMargin);
        expect(style.top).toBeUndefined();
    });

    it('no edge band', () => {
        // Given an overlay without a band, like the one dimming everything beside the RHP

        // When its style is built
        const style = styles.overlayStyles({progress: new Animated.Value(1), positionLeftValue: 0, positionRightValue: 0, maxOpacity: 1});

        // Then it covers the container's full height
        expect(style.top).toBe(0);
        expect(style.bottom).toBe(0);
        expect(style.height).toBeUndefined();
    });
});
