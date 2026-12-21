import ONYX_INDEXES from '@libs/OnyxIndexes';

/**
 * We are disabling the lint rule that doesn't allow the usage of Onyx.connect outside libs
 * because the intent of this file is to mock the usage of react-native-onyx so we will have to mock the connect function
 */
import type {ConnectOptions, OnyxKey} from 'react-native-onyx';

// eslint-disable-next-line no-restricted-imports
import Onyx, {useOnyx, useOnyxState} from 'react-native-onyx';

let connectCallbackDelay = 0;
function addDelayToConnectCallback(delay: number) {
    connectCallbackDelay = delay;
}

type ReactNativeOnyxMock = {
    addDelayToConnectCallback: (delay: number) => void;
} & typeof Onyx;

type ConnectionCallback<TKey extends OnyxKey> = NonNullable<ConnectOptions<TKey>['callback']>;

const reactNativeOnyxMock: ReactNativeOnyxMock = {
    ...Onyx,
    // Tests initialize Onyx themselves, and app code reads the indexes whatever the test passed to init.
    init: (options) => Onyx.init({indexes: ONYX_INDEXES, ...options}),
    connectWithoutView: <TKey extends OnyxKey>(mapping: ConnectOptions<TKey>) => {
        const callback: ConnectionCallback<TKey> = (...params) => {
            if (connectCallbackDelay > 0) {
                setTimeout(() => {
                    mapping.callback?.(...params);
                }, connectCallbackDelay);
            } else {
                mapping.callback?.(...params);
            }
        };
        return Onyx.connectWithoutView({
            ...mapping,
            callback,
        });
    },
    addDelayToConnectCallback,
};

export default reactNativeOnyxMock;

export {useOnyx, useOnyxState};
