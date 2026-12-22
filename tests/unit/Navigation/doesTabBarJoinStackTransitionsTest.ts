import type {Platform as PlatformModule} from 'react-native';

type DoesTabBarJoinStackTransitionsModule = {default: boolean};

function loadDoesTabBarJoinStackTransitions(version: string): boolean {
    let loaded: DoesTabBarJoinStackTransitionsModule | undefined;
    jest.isolateModules(() => {
        // The module reads the version once it loads, from the react-native instance of this module registry.
        const {Platform} = jest.requireActual<{Platform: typeof PlatformModule}>('react-native');
        jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version);
        loaded = jest.requireActual<DoesTabBarJoinStackTransitionsModule>(
            '../../../src/libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/doesTabBarJoinStackTransitions/index.ios.ts',
        );
    });
    if (!loaded) {
        throw new Error('Failed to load doesTabBarJoinStackTransitions');
    }
    return loaded.default;
}

describe('doesTabBarJoinStackTransitions on iOS', () => {
    it('joins the stack transitions from iOS 26', () => {
        // Given iOS 26, whose UITabBar the patched react-native-screens moves with the push and pop of a stack
        // When the module reads the iOS version
        const joins = loadDoesTabBarJoinStackTransitions('26.0');

        // Then the bar visibility is read from the state the tab navigator is rendering
        expect(joins).toBe(true);
    });

    it('stays out of the stack transitions below iOS 26', () => {
        // Given iOS 18, which shows the bar above every screen as soon as it is told to
        // When the module reads the iOS version
        const joins = loadDoesTabBarJoinStackTransitions('18.6');

        // Then the bar waits for the committed state, so it never shows over a screen that is still leaving
        expect(joins).toBe(false);
    });
});
