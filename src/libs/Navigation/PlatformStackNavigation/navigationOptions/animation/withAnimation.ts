import type {PlatformSpecificNavigationOptions, PlatformStackNavigationOptions} from '@libs/Navigation/PlatformStackNavigation/types';

import fade from './fade';
import Animations from './index';
import none from './none';
import slideFromBottom from './slideFromBottom';
import slideFromLeft from './slideFromLeft';
import slideFromRight from './slideFromRight';

function getAnimationPreset(screenOptions: PlatformStackNavigationOptions): PlatformSpecificNavigationOptions {
    switch (screenOptions?.animation) {
        case Animations.SLIDE_FROM_LEFT:
            return slideFromLeft;
        case Animations.SLIDE_FROM_RIGHT:
            return slideFromRight;
        case Animations.SLIDE_FROM_BOTTOM:
            return slideFromBottom;
        case Animations.NONE:
            return none;
        case Animations.FADE:
            return fade;
        default:
            return {};
    }
}

function withAnimation<NavigationOptions extends PlatformSpecificNavigationOptions>(screenOptions: PlatformStackNavigationOptions): NavigationOptions {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The build picks web, iOS or Android preset files. TypeScript can't tie their shared type to the caller's platform.
    return getAnimationPreset(screenOptions) as NavigationOptions;
}

export default withAnimation;
