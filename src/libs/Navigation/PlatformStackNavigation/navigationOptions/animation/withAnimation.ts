import type {PlatformStackNavigationOptions} from '@libs/Navigation/PlatformStackNavigation/types';

import type {NativeStackNavigationOptions} from '@react-navigation/native-stack';
import type {StackNavigationOptions} from '@react-navigation/stack';

import fade from './fade';
import Animations from './index';
import none from './none';
import slideFromBottom from './slideFromBottom';
import slideFromLeft from './slideFromLeft';
import slideFromRight from './slideFromRight';

function withAnimation<PlatformSpecificNavigationOptions extends StackNavigationOptions | NativeStackNavigationOptions>(
    screenOptions: PlatformStackNavigationOptions,
): PlatformSpecificNavigationOptions {
    switch (screenOptions?.animation) {
        case Animations.SLIDE_FROM_LEFT:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the animation presets are typed for both platforms, but the caller picks one platform's options type
            return slideFromLeft as PlatformSpecificNavigationOptions;
        case Animations.SLIDE_FROM_RIGHT:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the animation presets are typed for both platforms, but the caller picks one platform's options type
            return slideFromRight as PlatformSpecificNavigationOptions;
        case Animations.SLIDE_FROM_BOTTOM:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the animation presets are typed for both platforms, but the caller picks one platform's options type
            return slideFromBottom as PlatformSpecificNavigationOptions;
        case Animations.NONE:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the animation presets are typed for both platforms, but the caller picks one platform's options type
            return none as PlatformSpecificNavigationOptions;
        case Animations.FADE:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the animation presets are typed for both platforms, but the caller picks one platform's options type
            return fade as PlatformSpecificNavigationOptions;
        default:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the animation presets are typed for both platforms, but the caller picks one platform's options type
            return {} as PlatformSpecificNavigationOptions;
    }
}

export default withAnimation;
