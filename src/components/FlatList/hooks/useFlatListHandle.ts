import type {FlatListInnerRefType} from '@components/FlatList/types';

import type {ForwardedRef} from 'react';
import type {FlatList as RNFlatList} from 'react-native';

import {useImperativeHandle} from 'react';

type UseFlatListHandleProps<T> = {
    ref?: ForwardedRef<RNFlatList<T>>;
    listRef: React.RefObject<FlatListInnerRefType<T> | null>;
    setCurrentDataId: (dataId: string | null) => void;
    remainingItemsToDisplay?: number;
    onScrollToIndexFailed?: (params: {index: number; averageItemLength: number; highestMeasuredFrameIndex: number}) => void;
};

function useFlatListHandle<T>({ref, listRef, setCurrentDataId, remainingItemsToDisplay = 0, onScrollToIndexFailed}: UseFlatListHandleProps<T>) {
    useImperativeHandle<RNFlatList<T> | null, RNFlatList<T> | null>(ref, () => {
        // Both platform wrappers always render the list, and React attaches the list's ref before this parent's layout effect runs, so it is mounted here.
        const mountedList = listRef.current;
        if (!mountedList) {
            return null;
        }

        // If we're trying to scroll at the start of the list we need to make sure to
        // render all items.
        const scrollToOffsetFn: RNFlatList['scrollToOffset'] = (params) => {
            if (params.offset === 0) {
                setCurrentDataId(null);
            }
            requestAnimationFrame(() => {
                listRef.current?.scrollToOffset(params);
            });
        };

        const scrollToEndFn: RNFlatList['scrollToEnd'] = (params) => {
            const scrollViewRef = listRef.current?.getNativeScrollRef();
            // Try to scroll on underlying scrollView if available, fallback to usual listRef
            if (scrollViewRef && 'scrollToEnd' in scrollViewRef) {
                scrollViewRef.scrollToEnd({animated: !!params?.animated});
                return;
            }
            listRef.current?.scrollToEnd(params);
        };

        const scrollToIndexFn: RNFlatList['scrollToIndex'] = (params) => {
            const actualIndex = params.index - remainingItemsToDisplay;
            try {
                listRef.current?.scrollToIndex({...params, index: actualIndex});
            } catch (ex) {
                // It is possible that scrolling fails since the item we are trying to scroll to
                // has not been rendered yet. In this case, we call the onScrollToIndexFailed.
                onScrollToIndexFailed?.({
                    index: actualIndex,
                    // These metrics are not implemented.
                    averageItemLength: 0,
                    highestMeasuredFrameIndex: 0,
                });
            }
        };

        // The handle is the mounted list with its three scroll methods replaced, so it keeps the list's type.
        return new Proxy(
            mountedList,
            {
                get: (_target, prop): unknown => {
                    if (prop === 'scrollToOffset') {
                        return scrollToOffsetFn;
                    }
                    if (prop === 'scrollToEnd') {
                        return scrollToEndFn;
                    }
                    if (prop === 'scrollToIndex') {
                        return scrollToIndexFn;
                    }
                    const list = listRef.current;
                    return list ? Reflect.get(list, prop) : undefined;
                },
            },
        );
    });
}

export default useFlatListHandle;
export type {FlatListInnerRefType};
