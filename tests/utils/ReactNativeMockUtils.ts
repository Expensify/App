/**
 * Typed access to the methods that `__mocks__/react-native.ts` adds to `Linking` and `AppState`.
 * A module augmentation can't declare them under the React Native Strict TypeScript API, where both objects are instances of classes that are not exported.
 * Also types `View.prototype` and `Dimensions` change handlers, which the Strict API leaves as `any` and `Function`.
 */
import type {ComponentRef} from 'react';
import type {AppStateStatus, Dimensions, DimensionsPayload} from 'react-native';

import {AppState, Linking, View} from 'react-native';

type LinkingMock = typeof Linking & {setInitialURL: (url: string) => void};

type AppStateMock = typeof AppState & {emitCurrentTestState: (state: AppStateStatus) => void};

/** Sets the URL that `Linking.getInitialURL()` resolves with */
function setInitialURL(url: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the react-native mock adds this method to Linking
    (Linking as LinkingMock).setInitialURL(url);
}

/** Changes `AppState.currentState` and calls the `change` listeners with the new state */
function emitAppState(state: AppStateStatus) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the react-native mock adds this method to AppState
    (AppState as AppStateMock).emitCurrentTestState(state);
}

/** Returns the prototype shared by every `View` instance */
function getViewPrototype(): ComponentRef<typeof View> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- React Native types View as a function, so its prototype is `any`
    return View.prototype as ComponentRef<typeof View>;
}

/** Calls a handler registered with `Dimensions.addEventListener` */
function callDimensionsChangeHandler(handler: Parameters<typeof Dimensions.addEventListener>[1], dimensions: DimensionsPayload) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call -- React Native types the handler as Function
    handler(dimensions);
}

export {callDimensionsChangeHandler, emitAppState, getViewPrototype, setInitialURL};
