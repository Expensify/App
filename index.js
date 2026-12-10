/**
 * @format
 */
// import of polyfills should always be first
import './src/polyfills/ElementScrollBy';
import './src/polyfills/NitroFetch';
import './src/polyfills/PromiseWithResolvers';
import './src/polyfills/requestIdleCallback';
import './src/polyfills/SymbolDispose';
// Must precede react-native: on web it strips the #appduct= link before react-native-web caches the initial URL
import './src/setup/appduct';
import {AppRegistry} from 'react-native';
// Must precede the app import: it rewrites the QA auth callback URL
import './src/setup/captureCloudflareAuthCallbackURL';
import App from './src/App';
import Config from './src/CONFIG';
import additionalAppSetup from './src/setup';

// Define EXPO_OS before any imports to prevent console errors from Expo DOM components
if (!process.env.EXPO_OS && __DEV__) {
    const {Platform} = require('react-native');
    // Create a new process.env object with EXPO_OS defined
    const originalEnv = process.env;
    process.env = {
        ...originalEnv,
        EXPO_OS: Platform.OS,
    };
}

AppRegistry.registerComponent(Config.APP_NAME, () => App);
additionalAppSetup();
