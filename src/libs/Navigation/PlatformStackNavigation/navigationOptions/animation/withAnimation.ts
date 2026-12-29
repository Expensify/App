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
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The left slide depends on the platform, but the caller chooses the return type independently.
            return slideFromLeft as PlatformSpecificNavigationOptions;
        case Animations.SLIDE_FROM_RIGHT:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The right slide varies by platform and cannot guarantee the options type the caller requests.
            return slideFromRight as PlatformSpecificNavigationOptions;
        case Animations.SLIDE_FROM_BOTTOM:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Only the web preset sets a gesture direction, so the bottom slide cannot promise every requested options type.
            return slideFromBottom as PlatformSpecificNavigationOptions;
        case Animations.NONE:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Disabling gestures does not supply other fields the caller's options type may require.
            return none as PlatformSpecificNavigationOptions;
        case Animations.FADE:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The fade preset has a fixed duration and cannot guarantee every subtype the caller requests.
            return fade as PlatformSpecificNavigationOptions;
        default:
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- The empty fallback adds no options, but the caller's type may require fields.
            return {} as PlatformSpecificNavigationOptions;
    }
}

export default withAnimation;
