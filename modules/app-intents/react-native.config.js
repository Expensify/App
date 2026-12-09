/**
 * App Intents only exist on iOS, so the module is not linked on Android. Its JavaScript sees no native module there
 * and does nothing.
 *
 * @type {import('@react-native-community/cli-types').UserDependencyConfig}
 */
module.exports = {
    dependency: {
        platforms: {
            android: null,
        },
    },
};
