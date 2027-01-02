import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HorizontalSafeAreaContext, {HORIZONTAL_SAFE_AREA_PLACEMENT} from '@components/HorizontalSafeArea/HorizontalSafeAreaContext';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MessagesRow from '@components/MessagesRow';
import {ModalActions, ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import {ListFilterHeightContextProvider} from '@components/Search/FilterComponents/ListFilterHeightContext';
import Table, {composeTableListHeader} from '@components/Table';
import type {ActiveSorting, CompareItemsCallback, FilterConfig, IsItemInFilterCallback, IsItemInSearchCallback, TableColumn, TableHandle} from '@components/Table';
import dismissKeyboardOnDrag from '@components/Table/dismissKeyboardOnDrag';
import TableDisplaySettingsPopoverComponent from '@components/Table/TableFilterBar/TableDisplaySettingsPopoverComponent';
import {shouldShowTableDisplaySettingsTrigger} from '@components/Table/TableFilterBar/TableDisplaySettingsTrigger';
import WorkspaceTaxesTable from '@components/Tables/WorkspaceTaxesTable';
import type {WorkspaceTaxTableRowData} from '@components/Tables/WorkspaceTaxesTable';
import Text from '@components/Text';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import useMobileSelectionMenuModal from '@hooks/useMobileSelectionMenuModal';
import useMobileSelectionMode from '@hooks/useMobileSelectionMode';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';

import {turnOnMobileSelectionMode} from '@libs/actions/MobileSelectionMode';
import {acquireBackgroundInputFocusSuppression} from '@libs/ModalFocusManager';
import type Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ListRenderItemInfo} from '@shopify/flash-list';
import type {NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {StyleSheet, View} from 'react-native';
import Onyx from 'react-native-onyx';
import waitForBatchedUpdatesWithAct from 'tests/utils/waitForBatchedUpdatesWithAct';

import createMock from '../utils/createMock';
import {getViewPrototype} from '../utils/ReactNativeMockUtils';

type TestInstance = ReturnType<typeof screen.getByTestId>;

type MockViewToken<T> = {
    item: T;
    key: string;
    index: number | null;
    isViewable: boolean;
    timestamp: number;
};

type MockViewabilityInfo<T> = {
    viewableItems: Array<MockViewToken<T>>;
    changed: Array<MockViewToken<T>>;
};

type MockFlashListProps<T> = {
    data?: T[];
    renderItem?: (info: ListRenderItemInfo<T>) => React.ReactElement | null;
    keyExtractor?: (item: T, index: number) => string;
    initialScrollIndex?: number | null;
    ListHeaderComponent?: React.ComponentType | React.ReactElement | null;
    ListEmptyComponent?: React.ComponentType | React.ReactElement | null;
    ListEmptyComponentStyle?: React.ComponentProps<typeof View>['style'];
    ListFooterComponent?: React.ComponentType | React.ReactElement | null;
    ListFooterComponentStyle?: React.ComponentProps<typeof View>['style'];
    style?: React.ComponentProps<typeof View>['style'];
    contentContainerStyle?: React.ComponentProps<typeof View>['style'];
    onEndReached?: () => void;
    onChangeStickyIndex?: (current: number, previous: number) => void;
    onLoad?: (info: {elapsedTimeInMs: number}) => void;
    onScroll?: (event: {nativeEvent: {contentOffset: {y: number}}}) => void;
    onScrollBeginDrag?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    onStartReached?: () => void;
    onViewableItemsChanged?: (info: MockViewabilityInfo<T>) => void;
    overrideItemLayout?: (layout: {span?: number}, item: T, index: number, maxColumns: number, extraData?: unknown) => void;
    stickyHeaderIndices?: number[];
    viewabilityConfigCallbackPairs?: Array<{
        viewabilityConfig: Record<string, unknown>;
        onViewableItemsChanged: ((info: MockViewabilityInfo<T>) => void) | null;
    }>;
};

const mockFlashListScrollToIndex = jest.fn();
const mockFlashListScrollToItem = jest.fn();
const mockFlashListScrollToOffset = jest.fn();
const mockScrollInputIntoView = jest.fn();
const mockFlashListGetLayout = jest.fn();
const mockFlashListComputeVisibleIndices = jest.fn();
const mockFlashListGetFirstVisibleIndex = jest.fn();
const mockFlashListMount = jest.fn();
const mockFlashListUnmount = jest.fn();
const mockTextInputFocus = jest.fn();
const mockTextInputBlur = jest.fn();
const mockTextInputMount = jest.fn();
const mockTextInputUnmount = jest.fn();
const mockTextInputNativeFocus = jest.fn();
const mockTextInputNativeBlur = jest.fn();
let mockNextTextInputInstanceID = 0;
let mockFlashListProps: Array<MockFlashListProps<unknown>> = [];
let mockFlashListMeasurementTargetIndexes: number[] = [];
let mockShouldUseNarrowLayout = false;

// A row's checkbox is named after the row, e.g. "common.select, Apple", since translate returns the key here
const ROW_CHECKBOX_LABEL_PREFIX = 'common.select, ';
const ROW_CHECKBOX_LABEL = new RegExp(`^${ROW_CHECKBOX_LABEL_PREFIX}`);

jest.mock('@hooks/useMobileSelectionMenuModal', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@hooks/useMobileSelectionMode', () => ({__esModule: true, default: jest.fn(() => false)}));
jest.mock('@libs/actions/MobileSelectionMode', () => ({turnOnMobileSelectionMode: jest.fn(), turnOffMobileSelectionMode: jest.fn()}));

jest.mock('@components/Table/dismissKeyboardOnDrag', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@components/SelectionList/hooks/useScrollToFocusedInput', () => ({
    __esModule: true,
    default: function useScrollToFocusedInput() {
        const ReactLocal = jest.requireActual<typeof React>('react');
        return {
            containerRef: ReactLocal.useRef(null),
            trackScrollOffset: jest.fn(),
            scrollInputIntoView: mockScrollInputIntoView,
        };
    },
}));

// Mock navigation
jest.mock('@react-navigation/native', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    return {
        NavigationContainer: ({children}: {children: React.ReactNode}) => children,
        NavigationRouteContext: ReactLocal.createContext(undefined),
        NavigationContext: ReactLocal.createContext(undefined),
        ThemeProvider: ({children}: {children: React.ReactNode}) => children,
        useIsFocused: jest.fn(() => true),
        useFocusEffect: jest.fn(),
        useNavigation: () => ({
            addListener: jest.fn(() => jest.fn()),
            dispatch: jest.fn(),
            getState: jest.fn(() => ({routes: []})),
            isFocused: jest.fn(() => true),
            navigate: jest.fn(),
        }),
        useNavigationState: jest.fn(() => ({routes: []})),
        usePreventRemove: jest.fn(),
        useRoute: jest.fn(() => ({params: {}})),
        useTheme: jest.fn(() => ({})),
        createNavigationContainerRef: jest.fn(() => ({
            addListener: jest.fn(() => jest.fn()),
            getCurrentRoute: jest.fn(),
            getState: jest.fn(() => ({routes: []})),
            isReady: jest.fn(() => true),
            navigate: jest.fn(),
            removeListener: jest.fn(),
        })),
        DarkTheme: {},
        DefaultTheme: {},
        LinkingContext: {},
    };
});

// FilterPopupButton (rendered by the filter bar triggers) imports useIsFocused from @react-navigation/core,
// which needs a NavigationContainer unless mocked
jest.mock('@react-navigation/core', () => {
    const actualNavCore = jest.requireActual<typeof Navigation>('@react-navigation/core');
    return {
        ...actualNavCore,
        useIsFocused: jest.fn(() => true),
    };
});

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(() => false),
    },
}));

jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: () => 'web',
}));

jest.mock('@components/MenuItem', () => {
    const {Text: MockText} = jest.requireActual<{Text: React.ComponentType<React.PropsWithChildren>}>('react-native');
    function MockMenuItem(): null {
        return null;
    }
    // The Display popup's Edit columns row is built from these parts, so its title must render for tests to find it
    function MockPassThrough({children}: React.PropsWithChildren) {
        return children;
    }
    function MockTitle({children}: React.PropsWithChildren) {
        return <MockText>{children}</MockText>;
    }
    return Object.assign(MockMenuItem, {
        Root: MockPassThrough,
        Row: MockPassThrough,
        Leading: MockPassThrough,
        Content: MockPassThrough,
        Title: MockTitle,
        IconNarrow: MockMenuItem,
    });
});

jest.mock('@components/Modal', () => {
    function MockModal({isVisible, children}: {isVisible: boolean; children?: React.ReactNode}): React.ReactNode {
        return isVisible ? children : null;
    }
    return MockModal;
});

jest.mock('@components/ActivityIndicator', () => {
    function MockActivityIndicator(): null {
        return null;
    }
    return MockActivityIndicator;
});

jest.mock('@components/withNavigationFallback', () => (Component: React.ComponentType) => Component);

jest.mock('@userActions/Session', () => ({
    callIfAuthenticated: <TCallback extends ((...args: never[]) => unknown) | undefined>(callback: TCallback) => callback,
    getLinkRouteIfAuthenticated: (route: unknown) => route,
}));

jest.mock('@shopify/flash-list', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    const {View: RNView} = jest.requireActual<{View: typeof View}>('react-native');

    const renderComponent = (component: React.ComponentType | React.ReactElement | null | undefined) => {
        if (!component) {
            return null;
        }

        if (ReactLocal.isValidElement(component)) {
            return component;
        }

        return ReactLocal.createElement(component);
    };

    const FlashList = ReactLocal.forwardRef(
        (
            props: MockFlashListProps<unknown>,
            ref: React.Ref<{
                scrollToIndex: typeof mockFlashListScrollToIndex;
                scrollToItem: typeof mockFlashListScrollToItem;
                scrollToOffset: (params: {offset: number; animated?: boolean}) => void;
                getLayout: typeof mockFlashListGetLayout;
                computeVisibleIndices: typeof mockFlashListComputeVisibleIndices;
                getFirstVisibleIndex: typeof mockFlashListGetFirstVisibleIndex;
            }>,
        ) => {
            mockFlashListProps.push(props);
            const nativeScrollRef = ReactLocal.useRef<typeof mockFlashListScrollToOffset | null>(null);
            // Animated.ScrollView detaches its callback ref during updates and attaches it after its
            // children's layout effects. FlashList silently ignores scrollToOffset while that ref is null.
            ReactLocal.useLayoutEffect(() => {
                nativeScrollRef.current = mockFlashListScrollToOffset;
                return () => {
                    nativeScrollRef.current = null;
                };
            });
            const data = props.data ?? [];
            const stickyHeaderIndex = props.stickyHeaderIndices?.at(0);
            const stickyHeaderItem = stickyHeaderIndex === undefined ? undefined : data.at(stickyHeaderIndex);
            const emptyComponent = renderComponent(props.ListEmptyComponent);
            const renderedEmptyComponent = props.ListEmptyComponentStyle ? <RNView style={props.ListEmptyComponentStyle}>{emptyComponent}</RNView> : emptyComponent;

            ReactLocal.useEffect(() => {
                mockFlashListMount();
                return () => {
                    mockFlashListUnmount();
                };
            }, []);
            ReactLocal.useImperativeHandle(
                ref,
                () => ({
                    scrollToIndex: mockFlashListScrollToIndex,
                    scrollToItem: mockFlashListScrollToItem,
                    scrollToOffset: (params: {offset: number; animated?: boolean}) => {
                        nativeScrollRef.current?.(params);
                    },
                    getLayout: mockFlashListGetLayout,
                    computeVisibleIndices: mockFlashListComputeVisibleIndices,
                    getFirstVisibleIndex: mockFlashListGetFirstVisibleIndex,
                }),
                [],
            );

            return (
                <RNView testID="flash-list">
                    {renderComponent(props.ListHeaderComponent)}
                    {data.length === 0
                        ? renderedEmptyComponent
                        : data.map((item, index) => {
                              const key = props.keyExtractor?.(item, index) ?? String(index);
                              return (
                                  <RNView key={key}>
                                      {props.renderItem?.({
                                          item,
                                          index,
                                          target: 'Cell',
                                      } as ListRenderItemInfo<unknown>)}
                                  </RNView>
                              );
                          })}
                    {mockFlashListMeasurementTargetIndexes.map((index) => {
                        const item = data.at(index);
                        if (item === undefined) {
                            return null;
                        }

                        return (
                            <RNView
                                key={`measurement-${index}`}
                                testID={`flash-list-measurement-${index}`}
                            >
                                {props.renderItem?.({
                                    item,
                                    index,
                                    target: 'Measurement',
                                } as ListRenderItemInfo<unknown>)}
                            </RNView>
                        );
                    })}
                    {stickyHeaderItem !== undefined && stickyHeaderIndex !== undefined && (
                        <RNView testID="flash-list-sticky-header">
                            {props.renderItem?.({
                                item: stickyHeaderItem,
                                index: stickyHeaderIndex,
                                target: 'StickyHeader',
                            } as ListRenderItemInfo<unknown>)}
                        </RNView>
                    )}
                    {!!props.ListFooterComponent && <RNView style={props.ListFooterComponentStyle}>{renderComponent(props.ListFooterComponent)}</RNView>}
                </RNView>
            );
        },
    );

    return {FlashList};
});

// Mock useLocalize hook
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        // The Display count is appended so tests can read it from the Display label
        translate: jest.fn((key: string, params?: {count?: number}) => (key === 'search.display.labelWithCount' && params?.count ? `${key} (${params.count})` : key)),
        numberFormat: jest.fn((num: number) => num.toString()),
        localeCompare: jest.fn((a: string, b: string) => a.localeCompare(b)),
    })),
);

// Mock useThemeStyles hook
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(() => ({
        flexGrow1: {flexGrow: 1},
        flexGrow0: {flexGrow: 0},
        flex1: {flex: 1},
        flexColumn: {flexDirection: 'column'},
        flexShrink0: {flexShrink: 0},
        justifyContentCenter: {justifyContent: 'center'},
        mnh0: {minHeight: 0},
        mt5: {},
        // The dynamic column widths read these spacing values to work out how much room the columns have to share.
        mh5: {marginHorizontal: 20},
        ph3: {paddingHorizontal: 12},
        gap3: {gap: 12},
        mt3: {},
        flexRow: {},
        appBG: {},
        justifyContentBetween: {},
        gap2: {},
        gap5: {},
        p4: {},
        textMicroSupporting: {},
        textMicroBoldSupporting: {},
        textAlignRight: {},
        pr1: {},
        ml1: {marginLeft: 4},
        mr1: {marginRight: 4},
        lh16: {},
        ph5: {},
        pt3: {},
        pb5: {},
        pb4: {paddingBottom: 16},
        pb20: {paddingBottom: 80},
        textNormal: {},
        colorMuted: {},
        getSelectionListPopoverHeight: jest.fn(() => ({})),
        searchBarWidth: jest.fn(() => ({})),
        statusIndicatorColor: jest.fn(() => ({})),
        searchActionsBar: jest.fn(() => ({})),
        ml3: {marginLeft: 12},
    })),
);

// Mock useTheme hook
jest.mock('@hooks/useTheme', () =>
    jest.fn(() => ({
        textSupporting: '#666666',
        icon: '#333333',
        colorScheme: 'light',
    })),
);

// Mock useLazyAsset hook
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({
        MagnifyingGlass: 'MagnifyingGlass',
        ArrowUpLong: 'ArrowUpLong',
        ArrowDownLong: 'ArrowDownLong',
    })),
    useMemoizedLazyIllustrations: jest.fn(() => ({
        EmptyShelves: 'EmptyShelves',
    })),
}));

// Mock the generic empty-state building blocks so Table.EmptyState/Table.NoResultsState render simple markers
jest.mock('@components/EmptyStateComponent/GenericEmptyStateComponent', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {View: RNView, Text: RNText} = jest.requireActual<typeof import('react-native')>('react-native');
    function MockGenericEmptyStateComponent({title, subtitle, minModalHeight = 400}: {title?: string; subtitle?: string; minModalHeight?: number}) {
        return (
            <RNView
                testID="generic-empty-state"
                style={{minHeight: minModalHeight, flexGrow: 1, flexShrink: 0}}
            >
                <RNText>{title}</RNText>
                <RNText>{subtitle}</RNText>
            </RNView>
        );
    }
    return MockGenericEmptyStateComponent;
});

jest.mock('@hooks/useGenericEmptyStateIllustration', () => jest.fn(() => ({})));

jest.mock('@components/ScrollView', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {ScrollView: RNScrollView} = jest.requireActual<typeof import('react-native')>('react-native');
    return RNScrollView;
});

// Mock Icon component
jest.mock('@components/Icon', () => {
    function MockIcon(): null {
        return null;
    }
    return MockIcon;
});

jest.mock('@hooks/useGenericEmptyStateIllustration', () => jest.fn(() => ({headerMedia: 'illustration'})));

// Table.Row reads the ScreenWrapper transition context, which isn't present in this isolated render
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => ({
    __esModule: true,
    default: () => ({didScreenTransitionEnd: true}),
}));

// Mock the responsive hook so that we are rendering in web mode by default. It's a jest.fn so individual
// tests (e.g. the immediate-filter popover, which only positions synchronously in the narrow layout) can
// override the return value.
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({
        shouldUseNarrowLayout: mockShouldUseNarrowLayout,
        isMediumScreenWidth: false,
    })),
}));

// Mock TextInput component
// Wraps the real hook, so a test can give the screen a horizontal safe area and the rest keep the default insets.
jest.mock('@hooks/useSafeAreaInsets', () => {
    const actual = jest.requireActual<{default: typeof useSafeAreaInsets}>('@hooks/useSafeAreaInsets');
    return {__esModule: true, default: jest.fn(actual.default)};
});

jest.mock('@components/TextInput', () => {
    const ReactLocal = jest.requireActual<typeof React>('react');
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {TextInput: RNTextInput, View: RNView} = jest.requireActual<typeof import('react-native')>('react-native');
    type MockTextInputProps = {
        accessibilityLabel: string;
        value: string;
        onChangeText: (text: string) => void;
        onClearInput?: () => void;
        onFocus?: () => void;
        onBlur?: () => void;
        editable?: boolean;
    };
    const MockTextInput = ReactLocal.forwardRef(
        (
            props: MockTextInputProps,
            ref: React.Ref<{
                focus: () => void;
                blur: () => void;
                isFocused: () => boolean;
            }>,
        ) => {
            const isFocusedRef = ReactLocal.useRef(false);
            const [nativeID] = ReactLocal.useState(() => `mock-search-input-${++mockNextTextInputInstanceID}`);
            ReactLocal.useEffect(() => {
                mockTextInputMount();
                return () => {
                    mockTextInputUnmount();
                    if (isFocusedRef.current) {
                        mockTextInputNativeBlur();
                    }
                };
            }, []);
            ReactLocal.useImperativeHandle(ref, () => ({
                focus: () => {
                    isFocusedRef.current = true;
                    mockTextInputFocus();
                },
                blur: () => {
                    isFocusedRef.current = false;
                    mockTextInputBlur();
                },
                isFocused: () => isFocusedRef.current,
            }));

            return (
                <RNView>
                    <RNTextInput
                        testID="search-input"
                        nativeID={nativeID}
                        accessibilityLabel={props.accessibilityLabel}
                        editable={props.editable}
                        value={props.value}
                        onChangeText={props.onChangeText}
                        onFocus={() => {
                            isFocusedRef.current = true;
                            mockTextInputNativeFocus();
                            props.onFocus?.();
                        }}
                        onBlur={() => {
                            isFocusedRef.current = false;
                            mockTextInputNativeBlur();
                            props.onBlur?.();
                        }}
                    />
                    {!!props.onClearInput && (
                        <RNTextInput
                            testID="clear-button"
                            onPress={props.onClearInput}
                        />
                    )}
                </RNView>
            );
        },
    );
    return MockTextInput;
});

// Mock PressableWithFeedback, but keep the module's other exports (e.g. the Pressable variants the modal
// Backdrop relies on) so the filter popover can still mount.
jest.mock('@components/Pressable', () => ({
    ...jest.requireActual<Record<string, unknown>>('@components/Pressable'),
    PressableWithFeedback: ({children, ...props}: {children: React.ReactNode}) => {
        const {Pressable} = jest.requireActual<Record<string, React.FC<Record<string, unknown>>>>('react-native');
        // Forward every prop (testID, onPress, accessibility props, …) so list rows inside the filter popover
        // stay pressable by their testID.
        return <Pressable {...props}>{children}</Pressable>;
    },
}));

// Sample data types for testing
type TestItem = {
    keyForList: string;
    id: string;
    name: string;
    category: string;
    value: number;
    disabled?: boolean;
};

type TestColumnKey = 'name' | 'category' | 'value';

// Sample test data
const mockData: TestItem[] = [
    {keyForList: '1', id: '1', name: 'Apple', category: 'fruit', value: 100},
    {keyForList: '2', id: '2', name: 'Banana', category: 'fruit', value: 200},
    {
        keyForList: '3',
        id: '3',
        name: 'Carrot',
        category: 'vegetable',
        value: 50,
    },
    {keyForList: '4', id: '4', name: 'Date', category: 'fruit', value: 150},
    {
        keyForList: '5',
        id: '5',
        name: 'Eggplant',
        category: 'vegetable',
        value: 75,
    },
];

const mockColumns: Array<TableColumn<TestColumnKey>> = [
    {key: 'name', label: 'Name', sortable: true},
    {key: 'category', label: 'Category', sortable: true},
    {key: 'value', label: 'Value', sortable: true},
];

// Helper function to create default test props
function createDefaultProps() {
    const renderItem = ({item}: ListRenderItemInfo<TestItem>) => (
        <View testID={`row-${item.id}`}>
            <Text testID={`name-${item.id}`}>{item.name}</Text>
            <Text testID={`category-${item.id}`}>{item.category}</Text>
            <Text testID={`value-${item.id}`}>{item.value}</Text>
        </View>
    );

    const keyExtractor = (item: TestItem) => item.id;

    const isItemInSearch: IsItemInSearchCallback<TestItem> = (item, searchString) => {
        const searchLower = searchString.toLowerCase();
        return item.name.toLowerCase().includes(searchLower) || item.category.toLowerCase().includes(searchLower);
    };

    const compareItems: CompareItemsCallback<TestItem, TestColumnKey> = (a, b, {columnKey, order}) => {
        const multiplier = order === 'asc' ? 1 : -1;

        if (columnKey === 'name') {
            return a.name.localeCompare(b.name) * multiplier;
        }
        if (columnKey === 'category') {
            return a.category.localeCompare(b.category) * multiplier;
        }
        if (columnKey === 'value') {
            return (a.value - b.value) * multiplier;
        }
        return 0;
    };

    return {
        data: mockData,
        columns: mockColumns,
        renderItem,
        keyExtractor,
        isItemInSearch,
        compareItems,
    };
}

function activateStickyHeadersAfterListLoad() {
    let animationFrameCallback: FrameRequestCallback | undefined;
    const requestAnimationFrameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
        animationFrameCallback = callback;
        return 1;
    });

    act(() => {
        mockFlashListProps.at(-1)?.onLoad?.({elapsedTimeInMs: 1});
    });

    if (!animationFrameCallback) {
        throw new Error('Expected sticky-header activation to be scheduled after FlashList load');
    }

    act(() => {
        animationFrameCallback?.(0);
    });
    requestAnimationFrameSpy.mockRestore();
}

function getHostTableRows(): TestInstance[] {
    return screen.UNSAFE_getAllByProps({role: CONST.ROLE.ROW}).filter((row) => typeof row.type === 'string');
}

function getPageHeaderOwners(): TestInstance[] {
    return screen.UNSAFE_root.findAll((node) => typeof node.type === 'string' && typeof node.props['aria-owns'] === 'string');
}

// A row's cells sit in one host view, whose style decides how the row lays them out.
function getRowCellContainerStyle(cellTestID: string): unknown {
    let cellContainer = screen.getByTestId(cellTestID).parent;
    while (cellContainer && (typeof cellContainer.type !== 'string' || cellContainer.props.testID === cellTestID)) {
        cellContainer = cellContainer.parent;
    }
    const cellContainerStyle: unknown = StyleSheet.flatten(cellContainer?.props.style);
    return cellContainerStyle;
}

function getHostTableRowsWithin(container: TestInstance): TestInstance[] {
    return within(container)
        .UNSAFE_getAllByProps({role: CONST.ROLE.ROW})
        .filter((row) => typeof row.type === 'string');
}

describe('Table', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockFlashListProps = [];
        mockFlashListMeasurementTargetIndexes = [];
        mockShouldUseNarrowLayout = false;
        jest.mocked(useMobileSelectionMenuModal).mockReturnValue({showMobileSelectionMenuModal: jest.fn().mockResolvedValue({action: ModalActions.CLOSE})});
        jest.mocked(useMobileSelectionMode).mockReturnValue(false);
    });

    it.each([undefined, -8])('preserves row error spacing overrides without changing defaults (marginTop=%s)', (marginTop) => {
        // Given a row error with either the default spacing or a consumer-specific spacing override.
        const props = createDefaultProps();
        const onClose = jest.fn();
        render(
            <Table
                {...props}
                data={mockData.slice(0, 1)}
                renderItem={({item, index}) => (
                    <Table.Row
                        interactive={false}
                        accessibilityLabel={item.name}
                        rowIndex={index}
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                        offlineWithFeedback={{errors: {error: 'Row error'}, onClose, errorRowStyles: marginTop === undefined ? undefined : {marginTop}}}
                    >
                        <Text>{item.name}</Text>
                    </Table.Row>
                )}
            >
                <Table.Body />
            </Table>,
        );

        // When the inline error is rendered, its container receives the override without duplicating the message.
        const errorContainer = screen
            .UNSAFE_getByType(MessagesRow)
            .findAll((node) => node.type === View)
            .at(0);
        const containerStyle: unknown = StyleSheet.flatten(errorContainer?.props.style);
        if (marginTop === undefined) {
            expect(containerStyle).not.toHaveProperty('marginTop');
        } else {
            expect(containerStyle).toEqual(expect.objectContaining({marginTop}));
        }
        expect(screen.getAllByText('Row error')).toHaveLength(1);
        fireEvent.press(screen.getByRole('button', {name: 'common.dismiss'}));

        // Then the smaller gap leaves the existing dismiss action working.
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    describe('mobile long-press selection', () => {
        const showMenu = jest.fn();
        const onRowSelectionChange = jest.fn();
        const defaultResponsiveLayoutImplementation = jest.mocked(useResponsiveLayout).getMockImplementation();

        function renderSelectionTable({disabled = false, isSelectionDisabled = false, interactive = true, selectionEnabled = true, shouldEnableSelectionInNarrowPaneModal = false} = {}) {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive={interactive}
                    accessibilityLabel={item.name}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    testID={`selectable-row-${item.id}`}
                >
                    <Text>{item.name}</Text>
                </Table.Row>
            );

            return render(
                <Table
                    {...props}
                    data={props.data.map((item) => ({...item, disabled, isSelectionDisabled}))}
                    renderItem={renderItem}
                    selectionEnabled={selectionEnabled}
                    shouldEnableSelectionInNarrowPaneModal={shouldEnableSelectionInNarrowPaneModal}
                    onRowSelectionChange={onRowSelectionChange}
                >
                    <Table.Body />
                </Table>,
            );
        }

        beforeEach(() => {
            jest.mocked(useMobileSelectionMenuModal).mockReturnValue({showMobileSelectionMenuModal: showMenu});
            showMenu.mockReset().mockResolvedValue({action: ModalActions.CLOSE});
            jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout: true, isSmallScreenWidth: true, isInNarrowPaneModal: false}));
        });

        afterEach(() => {
            if (!defaultResponsiveLayoutImplementation) {
                return;
            }
            jest.mocked(useResponsiveLayout).mockImplementation(defaultResponsiveLayoutImplementation);
        });

        it('opens the global menu and selects the pressed row on CONFIRM', async () => {
            // Given an eligible table row and a confirmed menu action.
            showMenu.mockResolvedValue({action: ModalActions.CONFIRM});
            renderSelectionTable();
            onRowSelectionChange.mockClear();

            // When that row is long-pressed.
            fireEvent(screen.getByTestId('selectable-row-2'), 'longPress');
            await waitForBatchedUpdatesWithAct();

            // Then the table preserves its selector and label, enables selection, and selects that exact key.
            expect(showMenu).toHaveBeenCalledWith({
                sentryLabel: CONST.SENTRY_LABEL.TABLE.SELECTION_MODE_MENU_ITEM,
                testID: CONST.SELECTION_LIST_WITH_MODAL_TEST_ID,
                shouldSkipFocusRestoreOnSelect: true,
            });
            expect(turnOnMobileSelectionMode).toHaveBeenCalledTimes(1);
            expect(onRowSelectionChange).toHaveBeenCalledWith(['2']);
        });

        it('leaves selection untouched when the menu is dismissed', async () => {
            // Given an eligible row whose menu will be dismissed.
            renderSelectionTable();
            onRowSelectionChange.mockClear();

            // When the user long-presses and dismisses.
            fireEvent(screen.getByTestId('selectable-row-1'), 'longPress');
            await waitForBatchedUpdatesWithAct();

            // Then neither selection mode nor the selected keys change.
            expect(showMenu).toHaveBeenCalledTimes(1);
            expect(turnOnMobileSelectionMode).not.toHaveBeenCalled();
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it.each([{disabled: true}, {isSelectionDisabled: true}, {interactive: false}, {selectionEnabled: false}])('does not open a menu for an ineligible row: %j', (options) => {
            // Given a row that must not enter selection mode.
            renderSelectionTable(options);

            // When it receives a long press.
            fireEvent(screen.getByTestId('selectable-row-1'), 'longPress');

            // Then no modal is opened.
            expect(showMenu).not.toHaveBeenCalled();
        });

        it.each([
            {isSmallScreenWidth: false, isInNarrowPaneModal: false, isSelectionModeEnabled: false},
            {isSmallScreenWidth: true, isInNarrowPaneModal: true, isSelectionModeEnabled: false},
            {isSmallScreenWidth: true, isInNarrowPaneModal: false, isSelectionModeEnabled: true},
        ])('preserves the layout and selection-mode guards: %j', ({isSmallScreenWidth, isInNarrowPaneModal, isSelectionModeEnabled}) => {
            // Given a wide layout, a non-opted-in narrow pane, or a table already in selection mode.
            jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout: true, isSmallScreenWidth, isInNarrowPaneModal}));
            jest.mocked(useMobileSelectionMode).mockReturnValue(isSelectionModeEnabled);
            renderSelectionTable();

            // When a row is long-pressed.
            fireEvent(screen.getByTestId('selectable-row-1'), 'longPress');

            // Then the long press still opens no menu.
            expect(showMenu).not.toHaveBeenCalled();
        });

        it('allows opted-in narrow-pane tables to open the menu on small screens', () => {
            // Given a small-screen narrow pane whose table allows selection.
            jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout: true, isSmallScreenWidth: true, isInNarrowPaneModal: true}));
            renderSelectionTable({shouldEnableSelectionInNarrowPaneModal: true});

            // When an eligible row is long-pressed.
            fireEvent(screen.getByTestId('selectable-row-1'), 'longPress');

            // Then the global menu opens as it does in the central pane.
            expect(showMenu).toHaveBeenCalledTimes(1);
        });
    });

    describe('rendering', () => {
        it('should render all data items', () => {
            const props = createDefaultProps();
            render(
                <Table
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.getByTestId('row-2')).toBeTruthy();
            expect(screen.getByTestId('row-3')).toBeTruthy();
            expect(screen.getByTestId('row-4')).toBeTruthy();
            expect(screen.getByTestId('row-5')).toBeTruthy();
        });

        it('should preserve all datasets on rows that allow text selection', () => {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive
                    accessibilityLabel={item.name}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    shouldAllowTextSelection
                    dataSet={{customMarker: true}}
                >
                    <Text>{item.name}</Text>
                </Table.Row>
            );

            // Given a table row with a caller dataset that allows text selection
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data.slice(0, 1)}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );

            // When the rendered host row is inspected
            const row = getHostTableRows().find((candidate) => candidate.props.accessibilityLabel === mockData.at(0)?.name);

            // Then the caller, table-row, and copyable-row datasets are all present
            expect(row?.props.dataSet).toEqual({
                customMarker: true,
                tableRow: true,
                [CONST.COPYABLE_ROW_ELEMENT]: true,
            });
        });

        it('should not let the grid of a wide row grow', () => {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive
                    accessibilityLabel={item.name}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <View testID={`cell-${item.id}`} />
                </Table.Row>
            );

            // Given a wide table, where every row lays out its cells in a grid
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data.slice(0, 2)}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );

            // When the style that lays out the first row's cells is read
            const firstRowCellContainerStyle = getRowCellContainerStyle('cell-1');

            // Then the grid doesn't grow: in older Safari a growing grid centers the first row's cells against the whole list's height, behind the next row
            expect(firstRowCellContainerStyle).toEqual(expect.objectContaining({gridTemplateColumns: '1fr 1fr 1fr', flexGrow: 0}));
        });

        it('should keep the flex layout of a narrow row unchanged', () => {
            const props = createDefaultProps();
            mockShouldUseNarrowLayout = true;
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive
                    accessibilityLabel={item.name}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <View testID={`cell-${item.id}`} />
                </Table.Row>
            );

            // Given a narrow table, where rows lay out their cells with flex instead of a grid
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data.slice(0, 2)}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );

            // When the style that lays out the first row's cells is read
            const firstRowCellContainerStyle = getRowCellContainerStyle('cell-1');

            // Then the narrow row still fills its row, since the grid fix only applies to the wide layout
            expect(firstRowCellContainerStyle).toEqual(expect.objectContaining({flex: 1}));
            expect(firstRowCellContainerStyle).not.toHaveProperty('gridTemplateColumns');
            expect(firstRowCellContainerStyle).not.toHaveProperty('flexGrow');
        });

        it('should render column headers when Header component is used', () => {
            const props = createDefaultProps();
            render(
                <Table
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByLabelText('Name')).toBeTruthy();
            expect(screen.getByLabelText('Category')).toBeTruthy();
            expect(screen.getByLabelText('Value')).toBeTruthy();
        });

        it('should render empty state when no data', () => {
            const props = createDefaultProps();
            const EmptyState = <Text testID="empty-state">No items found</Text>;

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    ListEmptyComponent={EmptyState}
                >
                    <Table.Body />
                </Table>,
            );

            const emptyStateScrollView = screen.getByTestId('table-empty-state-scroll-view');
            expect(within(emptyStateScrollView).getByTestId('empty-state')).toBeTruthy();
            expect(StyleSheet.flatten(emptyStateScrollView.parent?.props.style)).toEqual(
                expect.not.objectContaining({
                    paddingBottom: 16,
                }),
            );
            expect(StyleSheet.flatten(emptyStateScrollView.props.contentContainerStyle)).toEqual(
                expect.objectContaining({
                    flexGrow: 1,
                    paddingBottom: 16,
                }),
            );
        });

        it('should render with undefined data gracefully', () => {
            const props = createDefaultProps();
            const EmptyState = <Text testID="empty-state">No items found</Text>;

            render(
                <Table<TestItem, TestColumnKey>
                    data={undefined}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    ListEmptyComponent={EmptyState}
                >
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('empty-state')).toBeTruthy();
        });

        it('should render column headers with custom styling', () => {
            const props = createDefaultProps();
            const customColumns: Array<TableColumn<TestColumnKey>> = [
                {key: 'name', label: 'Name', styling: {flex: 2}, sortable: true},
                {
                    key: 'category',
                    label: 'Category',
                    styling: {flex: 1},
                    sortable: true,
                },
                {key: 'value', label: 'Value', styling: {flex: 1}, sortable: true},
            ];

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={customColumns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByLabelText('Name')).toBeTruthy();
            expect(screen.getByLabelText('Category')).toBeTruthy();
            expect(screen.getByLabelText('Value')).toBeTruthy();
        });

        it('should relocate the declared Table.Header into the sticky list row when a page header is present', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header testID="declared-table-header" />
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );

            expect(Table.Header.type).toBe('header');
            expect(within(screen.getByTestId('flash-list')).getByTestId('declared-table-header')).toBeTruthy();
            expect(screen.getAllByTestId('table-header-component')).toHaveLength(1);
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();

            activateStickyHeadersAfterListLoad();

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
        });

        it('should render ListHeader and keep row indexes aligned with data rows', () => {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <View testID={`row-${item.id}`}>
                    <Text testID={`row-index-${item.id}`}>{index}</Text>
                    <Text>{item.name}</Text>
                </View>
            );

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('table-header-component')).toBeTruthy();
            expect(screen.getAllByLabelText('Name').length).toBeGreaterThan(0);
            expect(screen.getByTestId('row-index-1').props.children).toBe(0);
            expect(mockFlashListProps.at(-1)?.ListHeaderComponent).toBeDefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);
        });

        it('should compose ListHeaderComponent and ListHeader as the persistent list header', () => {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <View testID={`row-${item.id}`}>
                    <Text testID={`row-index-${item.id}`}>{index}</Text>
                    <Text>{item.name}</Text>
                </View>
            );

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                    ListHeaderComponent={<Text testID="table-list-header-component">List header</Text>}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('table-list-header-component')).toBeTruthy();
            expect(screen.getByTestId('table-header-component')).toBeTruthy();
            expect(screen.getByTestId('row-index-1').props.children).toBe(0);
            expect(mockFlashListProps.at(-1)?.ListHeaderComponent).toBeDefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();

            activateStickyHeadersAfterListLoad();

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
        });

        it('should use ListHeaderComponent alone as page content for the declared table header', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    ListHeaderComponent={<Text testID="table-list-header-component">List header</Text>}
                >
                    <Table.Header testID="declared-table-header" />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('table-list-header-component')).toBeTruthy();
            expect(within(screen.getByTestId('flash-list')).getByTestId('declared-table-header')).toBeTruthy();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();

            activateStickyHeadersAfterListLoad();

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
            const tableHandle = tableRef.current;
            if (!tableHandle) {
                throw new Error('Expected table ref to be set');
            }
            const scrollToIndex = tableHandle.scrollToIndex as (params: {index: number; animated: boolean}) => void;

            act(() => {
                scrollToIndex({index: 0, animated: false});
            });

            expect(mockFlashListScrollToIndex).toHaveBeenCalledWith({
                index: 1,
                animated: false,
            });
        });

        it('should keep page-header rows in a persistent physical table ancestor', () => {
            // Given page controls that scroll with the table but do not belong to a data row.
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive={false}
                    accessibilityLabel={item.name}
                >
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.name}</Text>
                    </View>
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.category}</Text>
                    </View>
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.value}</Text>
                    </View>
                </Table.Row>
            );

            // When the wide table renders its page header and rows in the same list.
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                    title="Members"
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page controls</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            const table = screen.getByLabelText('Members');
            const rows = getHostTableRows().filter((row) => row.props['aria-hidden'] !== true);
            const pageControls = screen.getByTestId('table-header-component');

            // Then only the persistent page header is owned outside the table's accessibility subtree.
            const owners = getPageHeaderOwners();
            expect(owners).toHaveLength(1);
            const semanticElements = screen.UNSAFE_root.findAll(
                (node) => typeof node.type === 'string' && (node.props.role === CONST.ROLE.TABLE || typeof node.props['aria-owns'] === 'string'),
            );
            expect(semanticElements).toEqual([owners.at(0), table]);
            const pageHeaderID: unknown = owners.at(0)?.props['aria-owns'];
            expect(pageHeaderID).toEqual(expect.any(String));
            const pageHeader = screen.UNSAFE_getAllByProps({id: pageHeaderID}).find((node) => typeof node.type === 'string');
            expect(pageHeader).toBeDefined();
            expect(pageHeader?.findAll((node) => node.props.testID === 'table-header-component')).toContain(pageControls);
            expect(pageHeader?.findAll((node) => node.props.role === CONST.ROLE.ROW)).toHaveLength(0);
            expect(table.findAll((node) => typeof node.props['aria-owns'] === 'string')).toHaveLength(0);
            expect(within(table).getByTestId('table-header-component')).toBe(pageControls);
            expect(within(table).queryByRole(CONST.ROLE.ROWGROUP)).toBeNull();
            expect(getHostTableRowsWithin(table).filter((row) => row.props['aria-hidden'] !== true)).toHaveLength(rows.length);
            expect(table.props['aria-rowcount']).toBe(props.data.length + 1);
            expect(table.props['aria-colcount']).toBe(props.columns.length);
        });

        it.each([
            {hasPageHeader: true, shouldUseNarrowLayout: true},
            {hasPageHeader: false, shouldUseNarrowLayout: false},
        ])('does not add page-header ownership with %o', ({hasPageHeader, shouldUseNarrowLayout}) => {
            // Given a layout without a semantic page-header table.
            const props = createDefaultProps();
            mockShouldUseNarrowLayout = shouldUseNarrowLayout;

            // When its list renders.
            render(
                <Table {...props}>
                    {hasPageHeader && (
                        <Table.ListHeader>
                            <Text>Page controls</Text>
                        </Table.ListHeader>
                    )}
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            // Then no accessibility owner is introduced for the page header.
            expect(getPageHeaderOwners()).toHaveLength(0);
        });

        it('gives simultaneous page-header tables separate accessibility owners', () => {
            // Given two tables on the same screen, each with its own page controls.
            const props = createDefaultProps();

            // When both headers render at once.
            render(
                <>
                    <Table {...props}>
                        <Table.ListHeader>
                            <Text>First controls</Text>
                        </Table.ListHeader>
                        <Table.Body />
                    </Table>
                    <Table {...props}>
                        <Table.ListHeader>
                            <Text>Second controls</Text>
                        </Table.ListHeader>
                        <Table.Body />
                    </Table>
                </>,
            );

            // Then ownership cannot move one table's controls into the other's accessibility subtree.
            const owners = getPageHeaderOwners();
            expect(owners).toHaveLength(2);
            const ownedIDs = owners.map((owner) => {
                const ownedID: unknown = owner.props['aria-owns'];
                return ownedID;
            });
            expect(new Set(ownedIDs).size).toBe(2);
            for (const ownedID of ownedIDs) {
                expect(screen.UNSAFE_getAllByProps({id: ownedID}).filter((node) => typeof node.type === 'string')).toHaveLength(1);
            }
        });

        it('should expose only data rows when a page-header table has no active column header', () => {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive={false}
                    accessibilityLabel={item.name}
                >
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.name}</Text>
                    </View>
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.category}</Text>
                    </View>
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.value}</Text>
                    </View>
                </Table.Row>
            );

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                    title="Members"
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page controls</Text>
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );

            const table = screen.getByLabelText('Members');
            const rows = getHostTableRows().filter((row) => row.props['aria-hidden'] !== true);

            expect(within(table).getByTestId('table-header-component')).toBeTruthy();
            expect(within(table).queryByRole(CONST.ROLE.ROWGROUP)).toBeNull();
            expect(table.props['aria-rowcount']).toBe(props.data.length);
            expect(rows.at(0)?.props['aria-rowindex']).toBe(1);
        });

        it('should expose only the active sticky semantic header', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    title="Members"
                    selectionEnabled
                    selectedKeys={[]}
                    onRowSelectionChange={jest.fn()}
                >
                    <Table.ListHeader>
                        <Text>Page controls</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            const initialHeaders = getHostTableRows().filter((row) => row.props['aria-rowindex'] === 1 && row.props['aria-hidden'] !== true);
            expect(initialHeaders).toHaveLength(1);

            activateStickyHeadersAfterListLoad();
            act(() => {
                mockFlashListProps.at(-1)?.onChangeStickyIndex?.(0, -1);
            });

            const allHeaders = getHostTableRows().filter((row) => row.props['aria-rowindex'] === 1);
            const accessibleHeaders = allHeaders.filter((row) => row.props['aria-hidden'] !== true);
            const hiddenHeaders = allHeaders.filter((row) => row.props['aria-hidden'] === true);
            expect(accessibleHeaders).toHaveLength(1);
            expect(hiddenHeaders).toHaveLength(1);

            const hiddenHeader = hiddenHeaders.at(0);
            const accessibleHeader = accessibleHeaders.at(0);
            if (!hiddenHeader || !accessibleHeader) {
                throw new Error('Expected one hidden and one accessible table header');
            }
            expect(
                within(hiddenHeader)
                    .UNSAFE_getAllByProps({accessibilityLabel: 'Name'})
                    .some((node) => node.props.disabled === true && node.props.tabIndex === -1),
            ).toBe(true);
            expect(
                within(hiddenHeader)
                    .UNSAFE_getAllByProps({accessibilityLabel: 'workspace.common.selectAll'})
                    .some((node) => node.props.disabled === true && node.props.tabIndex === -1),
            ).toBe(true);
            expect(
                within(accessibleHeader)
                    .UNSAFE_getAllByProps({accessibilityLabel: 'Name'})
                    .some((node) => node.props.disabled === false && node.props.tabIndex === undefined),
            ).toBe(true);
            expect(
                within(accessibleHeader)
                    .UNSAFE_getAllByProps({accessibilityLabel: 'workspace.common.selectAll'})
                    .some((node) => node.props.disabled === false && node.props.tabIndex === undefined),
            ).toBe(true);
            expect(screen.getByTestId('flash-list-sticky-header')).toBeTruthy();
        });

        describe('in a screen with a horizontal safe area', () => {
            const RIGHT_SAFE_AREA_INSET = 80;
            const defaultResponsiveLayoutImplementation = jest.mocked(useResponsiveLayout).getMockImplementation();
            const defaultSafeAreaInsetsImplementation = jest.mocked(useSafeAreaInsets).getMockImplementation();

            beforeEach(() => {
                jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({shouldUseNarrowLayout: true, isSmallScreenWidth: true, isInNarrowPaneModal: false}));
                jest.mocked(useSafeAreaInsets).mockReturnValue({top: 0, bottom: 0, left: 0, right: RIGHT_SAFE_AREA_INSET});
            });

            afterEach(() => {
                if (defaultResponsiveLayoutImplementation) {
                    jest.mocked(useResponsiveLayout).mockImplementation(defaultResponsiveLayoutImplementation);
                }
                if (defaultSafeAreaInsetsImplementation) {
                    jest.mocked(useSafeAreaInsets).mockImplementation(defaultSafeAreaInsetsImplementation);
                }
            });

            it('should keep the stuck column header out of the safe area the list reaches into', () => {
                // Given a table right inside a narrow screen that keeps out of a right safe area, like the one the
                // vertical tab bar takes on a folded iPhone Duo
                const props = createDefaultProps();

                render(
                    <HorizontalSafeAreaContext.Provider value={HORIZONTAL_SAFE_AREA_PLACEMENT.SCREEN}>
                        <Table<TestItem, TestColumnKey>
                            data={props.data}
                            columns={props.columns}
                            renderItem={props.renderItem}
                            keyExtractor={props.keyExtractor}
                            // A narrow table only keeps its column header when it has a title for the header to show
                            title="Members"
                        >
                            <Table.ListHeader>
                                <Text>Page controls</Text>
                            </Table.ListHeader>
                            <Table.Header />
                            <Table.Body />
                        </Table>
                    </HorizontalSafeAreaContext.Provider>,
                );

                // When the column header sticks, which renders a copy of it over the list instead of in its content
                activateStickyHeadersAfterListLoad();

                // Then the list reaches the screen edge with its content padded by the safe area, so a tab row in
                // its header isn't cut off there
                const listProps = mockFlashListProps.at(-1);
                expect(StyleSheet.flatten(listProps?.style)).toEqual(expect.objectContaining({marginRight: -RIGHT_SAFE_AREA_INSET}));
                expect(StyleSheet.flatten(listProps?.contentContainerStyle)).toEqual(expect.objectContaining({paddingRight: RIGHT_SAFE_AREA_INSET}));

                // And the stuck copy gets the same padding, because it would otherwise be wider than the rows under it
                const stuckRow = screen.getByTestId('flash-list-sticky-header').children.at(0);
                if (!stuckRow || typeof stuckRow === 'string') {
                    throw new Error('Expected the stuck column header to be rendered');
                }
                expect(StyleSheet.flatten(stuckRow.props.style)).toEqual(expect.objectContaining({paddingLeft: 0, paddingRight: RIGHT_SAFE_AREA_INSET}));
            });

            it('should not pad the stuck column header of a table inside a box in the screen', () => {
                // Given the same screen, but with the table in a box within it, where a list stays inside the box
                const props = createDefaultProps();

                render(
                    <HorizontalSafeAreaContext.Provider value={HORIZONTAL_SAFE_AREA_PLACEMENT.BOX}>
                        <Table<TestItem, TestColumnKey>
                            data={props.data}
                            columns={props.columns}
                            renderItem={props.renderItem}
                            keyExtractor={props.keyExtractor}
                            // A narrow table only keeps its column header when it has a title for the header to show
                            title="Members"
                        >
                            <Table.ListHeader>
                                <Text>Page controls</Text>
                            </Table.ListHeader>
                            <Table.Header testID="declared-table-header" />
                            <Table.Body />
                        </Table>
                    </HorizontalSafeAreaContext.Provider>,
                );

                // When the column header sticks
                activateStickyHeadersAfterListLoad();

                // Then the stuck copy is rendered as is, because the list doesn't reach into the safe area and
                // padding the copy would make it narrower than the rows
                const stuckRow = screen.getByTestId('flash-list-sticky-header').children.at(0);
                if (!stuckRow || typeof stuckRow === 'string') {
                    throw new Error('Expected the stuck column header to be rendered');
                }
                expect(stuckRow.props.testID).toBe('declared-table-header');
            });
        });

        it('should request drag dismissal and preserve the query and caller callback', () => {
            // Given a focused, filtered table with a caller-owned drag callback, scrolling must not erase its search.
            const props = createDefaultProps();
            const onScrollBeginDrag = jest.fn();
            render(
                <Table
                    {...props}
                    onScrollBeginDrag={onScrollBeginDrag}
                >
                    <Table.ListHeader>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );
            fireEvent(screen.getByTestId('search-input'), 'focus');
            fireEvent.changeText(screen.getByTestId('search-input'), 'apple');
            const event = createMock<NativeSyntheticEvent<NativeScrollEvent>>({nativeEvent: {contentOffset: {x: 0, y: 80}}});

            // When the list scrolls without a drag, focus remains available for keyboard navigation and query resets.
            act(() => mockFlashListProps.at(-1)?.onScroll?.(event));
            expect(dismissKeyboardOnDrag).not.toHaveBeenCalled();
            expect(onScrollBeginDrag).not.toHaveBeenCalled();
            act(() => mockFlashListProps.at(-1)?.onScrollBeginDrag?.(event));

            // Then dragging invokes the platform helper and the caller receives the same event with its query intact.
            expect(dismissKeyboardOnDrag).toHaveBeenCalledTimes(1);
            expect(onScrollBeginDrag).toHaveBeenCalledTimes(1);
            expect(onScrollBeginDrag).toHaveBeenCalledWith(event);
            expect(screen.getByTestId('search-input').props.value).toBe('apple');
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should request drag dismissal and preserve the caller callback in the standalone empty state', () => {
            // Given an empty table, the standalone scroll container must retain the normal list's drag behavior.
            const props = createDefaultProps();
            const onScrollBeginDrag = jest.fn();
            render(
                <Table
                    {...props}
                    data={[]}
                    onScrollBeginDrag={onScrollBeginDrag}
                >
                    <Table.ListHeader>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.EmptyState title="No items" />
                    <Table.Body />
                </Table>,
            );
            const event = createMock<NativeSyntheticEvent<NativeScrollEvent>>({nativeEvent: {contentOffset: {x: 0, y: 20}}});

            // When the empty-state content is dragged, use the same callback path as a populated list.
            fireEvent(screen.getByTestId('table-empty-state-scroll-view'), 'scrollBeginDrag', event);

            // Then dismissal is requested once and caller notification works even without a FlashList instance.
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(dismissKeyboardOnDrag).toHaveBeenCalledTimes(1);
            expect(onScrollBeginDrag).toHaveBeenCalledTimes(1);
            expect(onScrollBeginDrag).toHaveBeenCalledWith(event);
        });

        it('should keep FlashList measurement copies inert without remounting the focused search input', () => {
            const props = createDefaultProps();
            const renderItem = ({item, index}: ListRenderItemInfo<TestItem>) => (
                <Table.Row
                    rowIndex={index}
                    interactive
                    accessibilityLabel={item.name}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                >
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.name}</Text>
                    </View>
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.category}</Text>
                    </View>
                    <View role={CONST.ROLE.CELL}>
                        <Text>{item.value}</Text>
                    </View>
                </Table.Row>
            );
            const renderTable = () => (
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                    title="Members"
                    selectionEnabled
                    selectedKeys={[]}
                    onRowSelectionChange={jest.fn()}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page controls</Text>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>
            );

            // The page controls live in FlashList's persistent header. Only the column header and data rows are
            // virtualized, at indexes 0 and 1 respectively.
            mockFlashListMeasurementTargetIndexes = [0, 1];
            const {rerender} = render(renderTable());

            const table = screen.getByLabelText('Members');
            const visibleRows = getHostTableRows().filter((row) => row.props['aria-hidden'] !== true);
            expect(within(table).getByTestId('table-header-component')).toBeTruthy();
            expect(getHostTableRowsWithin(table).filter((row) => row.props['aria-hidden'] !== true)).toHaveLength(visibleRows.length);
            expect(mockFlashListProps.at(-1)?.ListHeaderComponent).toBeDefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);

            const virtualizedHeaderMeasurement = screen.getByTestId('flash-list-measurement-0');
            expect(within(virtualizedHeaderMeasurement).queryByTestId('table-header-component')).toBeNull();
            expect(within(virtualizedHeaderMeasurement).queryByTestId('search-input')).toBeNull();
            expect(within(virtualizedHeaderMeasurement).queryByRole(CONST.ROLE.TABLE)).toBeNull();
            const measurementHeader = getHostTableRowsWithin(screen.getByTestId('flash-list-measurement-0')).at(0);
            const measurementDataRow = getHostTableRowsWithin(screen.getByTestId('flash-list-measurement-1')).at(0);
            if (!measurementHeader || !measurementDataRow) {
                throw new Error('Expected FlashList measurement copies for the header and first data row');
            }
            expect(measurementHeader.props['aria-hidden']).toBe(true);
            expect(measurementHeader.props.id).toBeUndefined();
            expect(measurementHeader.props.inert).toBe(true);
            expect(measurementDataRow.props['aria-hidden']).toBe(true);
            expect(measurementDataRow.props.id).toBeUndefined();
            expect(measurementDataRow.props.inert).toBe(true);
            expect(measurementDataRow.props.tabIndex).toBe(-1);
            expect(measurementDataRow.props.onPress).toBeUndefined();
            expect(within(screen.getByTestId('flash-list-measurement-1')).UNSAFE_queryAllByProps({tabIndex: 0})).toHaveLength(0);
            expect(
                within(measurementHeader)
                    .UNSAFE_getAllByProps({accessibilityLabel: 'Name'})
                    .some((node) => node.props.disabled === true && node.props.tabIndex === -1),
            ).toBe(true);
            expect(
                within(measurementHeader)
                    .UNSAFE_getAllByProps({accessibilityLabel: 'workspace.common.selectAll'})
                    .some((node) => node.props.disabled === true && node.props.tabIndex === -1),
            ).toBe(true);
            expect(
                measurementDataRow
                    .findAll((node) => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith(ROW_CHECKBOX_LABEL_PREFIX))
                    .some((node) => node.props.disabled === true && node.props.tabIndex === -1),
            ).toBe(true);

            const searchInput = screen.getByTestId('search-input');
            const searchInputNativeID: unknown = searchInput.props.nativeID;
            fireEvent(searchInput, 'focus');
            fireEvent.changeText(searchInput, 'a');

            mockFlashListMeasurementTargetIndexes = [];
            rerender(renderTable());

            expect(screen.getByTestId('search-input').props.nativeID).toBe(searchInputNativeID);
            expect(screen.getByTestId('search-input').props.value).toBe('a');
            expect(mockFlashListMount).toHaveBeenCalledTimes(1);
            expect(mockFlashListUnmount).not.toHaveBeenCalled();
            expect(mockTextInputMount).toHaveBeenCalledTimes(1);
            expect(mockTextInputUnmount).not.toHaveBeenCalled();
            expect(mockTextInputNativeBlur).not.toHaveBeenCalled();
        });

        it('keeps table search suppressed until every modal owner releases and then blurs without refocusing', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.ListHeader>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            fireEvent(searchInput, 'focus');
            fireEvent.changeText(searchInput, 'apple');

            let releaseFirstOwner = () => {};
            let releaseSecondOwner = () => {};
            act(() => {
                releaseFirstOwner = acquireBackgroundInputFocusSuppression();
                releaseSecondOwner = acquireBackgroundInputFocusSuppression();
            });

            expect(screen.getByTestId('search-input').props.editable).toBe(false);
            expect(mockTextInputFocus).not.toHaveBeenCalled();
            expect(mockTextInputBlur).not.toHaveBeenCalled();

            act(() => releaseFirstOwner());
            expect(screen.getByTestId('search-input').props.editable).toBe(false);
            expect(mockTextInputBlur).not.toHaveBeenCalled();

            act(() => releaseSecondOwner());
            expect(screen.getByTestId('search-input').props.editable).toBe(true);
            expect(mockTextInputFocus).not.toHaveBeenCalled();
            expect(mockTextInputBlur).toHaveBeenCalledTimes(1);
        });

        it('should preserve a composed search slot when an earlier optional header slot toggles', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            const renderTable = (shouldShowOptionalHeader: boolean) => (
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.ListHeader>
                        {composeTableListHeader(shouldShowOptionalHeader && <Text testID="optional-header">Optional header</Text>, <Table.FilterBar label="Search" />)}
                    </Table.ListHeader>
                    <Table.Body />
                </Table>
            );

            const {rerender} = render(renderTable(false));
            const searchInput = screen.getByTestId('search-input');
            const searchInputNativeID: unknown = searchInput.props.nativeID;
            fireEvent(searchInput, 'focus');
            fireEvent.changeText(searchInput, 'apple');

            rerender(renderTable(true));

            expect(screen.getByTestId('optional-header')).toBeTruthy();
            expect(screen.getByTestId('search-input').props.nativeID).toBe(searchInputNativeID);
            expect(screen.getByTestId('search-input').props.value).toBe('apple');
            expect(tableRef.current?.getActiveSearchString()).toBe('apple');
            expect(mockTextInputMount).toHaveBeenCalledTimes(1);
            expect(mockTextInputUnmount).not.toHaveBeenCalled();
            expect(mockTextInputNativeFocus).toHaveBeenCalledTimes(1);
            expect(mockTextInputNativeBlur).not.toHaveBeenCalled();
            expect(mockTextInputFocus).not.toHaveBeenCalled();

            rerender(renderTable(false));

            expect(screen.queryByTestId('optional-header')).toBeNull();
            expect(screen.getByTestId('search-input').props.nativeID).toBe(searchInputNativeID);
            expect(screen.getByTestId('search-input').props.value).toBe('apple');
            expect(tableRef.current?.getActiveSearchString()).toBe('apple');
            expect(mockTextInputMount).toHaveBeenCalledTimes(1);
            expect(mockTextInputUnmount).not.toHaveBeenCalled();
            expect(mockTextInputNativeBlur).not.toHaveBeenCalled();
            expect(mockTextInputFocus).not.toHaveBeenCalled();
        });

        it('should defer sticky table header activation until a remounted page-header list loads', () => {
            const props = createDefaultProps();
            const renderTable = (data: TestItem[]) => (
                <Table<TestItem, TestColumnKey>
                    data={data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.EmptyState title="No items yet" />
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>
            );

            const {rerender} = render(renderTable(props.data));
            activateStickyHeadersAfterListLoad();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);

            rerender(renderTable([]));
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(mockFlashListUnmount).toHaveBeenCalledTimes(1);

            let animationFrameCallback: FrameRequestCallback | undefined;
            const requestAnimationFrameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
                animationFrameCallback = callback;
                return 1;
            });

            rerender(renderTable(props.data));
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);
            expect(animationFrameCallback).toBeUndefined();

            act(() => {
                mockFlashListProps.at(-1)?.onLoad?.({elapsedTimeInMs: 1});
            });

            if (!animationFrameCallback) {
                throw new Error('Expected sticky-header activation to be scheduled after the remounted list loads');
            }

            act(() => {
                animationFrameCallback?.(0);
            });
            requestAnimationFrameSpy.mockRestore();

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
        });

        it('should temporarily remove the sticky table header while search has no results', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.NoResultsState />
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            activateStickyHeadersAfterListLoad();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);

            fireEvent.changeText(screen.getByTestId('search-input'), 'xyz123nonexistent');

            expect(screen.getByTestId('flash-list')).toBeTruthy();
            expect(screen.getByTestId('generic-empty-state')).toBeTruthy();
            expect(screen.queryByRole(CONST.ROLE.TABLE)).toBeNull();
            expect(screen.queryByRole(CONST.ROLE.ROWGROUP)).toBeNull();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(0);
            act(() => tableRef.current?.scrollToIndex({index: 0, animated: false}));
            expect(mockFlashListScrollToIndex).toHaveBeenLastCalledWith({index: 0, animated: false});

            let animationFrameCallback: FrameRequestCallback | undefined;
            const requestAnimationFrameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
                animationFrameCallback = callback;
                return 1;
            });

            fireEvent.changeText(screen.getByTestId('search-input'), '');

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);

            if (!animationFrameCallback) {
                throw new Error('Expected sticky-header activation to be rescheduled when rows return');
            }

            act(() => {
                animationFrameCallback?.(0);
            });
            requestAnimationFrameSpy.mockRestore();

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
            act(() => tableRef.current?.scrollToIndex({index: 0, animated: false}));
            expect(mockFlashListScrollToIndex).toHaveBeenLastCalledWith({index: 1, animated: false});
        });

        it('should defer sticky table header activation again when the list remounts', () => {
            const props = createDefaultProps();
            const renderTable = (data: TestItem[]) => (
                <Table<TestItem, TestColumnKey>
                    data={data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>
            );

            const {rerender} = render(renderTable(props.data));
            activateStickyHeadersAfterListLoad();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);

            rerender(renderTable([]));
            expect(screen.queryByTestId('flash-list')).toBeNull();

            rerender(renderTable(props.data));
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();

            activateStickyHeadersAfterListLoad();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
        });

        it('should preserve scrollToIndex when rows return after a page-header empty state', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            const renderTable = (data: TestItem[]) => (
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.EmptyState title="No items yet" />
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>
            );

            const {rerender} = render(renderTable([]));
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(screen.getByTestId('table-empty-state-scroll-view')).toBeTruthy();

            rerender(renderTable(props.data));
            expect(screen.getByTestId('flash-list')).toBeTruthy();
            const scrollToIndex = tableRef.current?.scrollToIndex;
            if (!scrollToIndex) {
                throw new Error('Expected table ref methods to be restored after rows return');
            }

            act(() => {
                scrollToIndex({index: 0, animated: false});
            });

            expect(mockFlashListScrollToIndex).toHaveBeenCalledWith({
                index: 1,
                animated: false,
            });
        });

        it('should ignore ref scroll calls while the empty state replaces the list', () => {
            // Given a table with no rows, so it shows its empty state and no list is mounted.
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.EmptyState title="No items yet" />
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(tableRef.current).not.toBeNull();

            // When a caller scrolls through the table ref, by row or by offset (the Workspaces page scrolls to the top by offset).
            const indexResult = tableRef.current?.scrollToIndex({index: 0, animated: false});
            const offsetResult = tableRef.current?.scrollToOffset({offset: 0, animated: false});

            // Then nothing scrolls and neither call throws, since there is no list to scroll yet.
            expect(indexResult).toBeUndefined();
            expect(offsetResult).toBeUndefined();
            expect(mockFlashListScrollToIndex).not.toHaveBeenCalled();
            expect(mockFlashListScrollToOffset).not.toHaveBeenCalled();
        });

        it('should defer sticky table header activation when the declared header returns', () => {
            const props = createDefaultProps();
            const renderTable = (shouldShowTableHeader: boolean) => (
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    {shouldShowTableHeader && <Table.Header />}
                    <Table.Body />
                </Table>
            );

            const {rerender} = render(renderTable(true));
            activateStickyHeadersAfterListLoad();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);

            rerender(renderTable(false));
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();

            let animationFrameCallback: FrameRequestCallback | undefined;
            const requestAnimationFrameSpy = jest.spyOn(global, 'requestAnimationFrame').mockImplementation((callback) => {
                animationFrameCallback = callback;
                return 1;
            });

            rerender(renderTable(true));
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();

            if (!animationFrameCallback) {
                throw new Error('Expected sticky-header activation to be rescheduled when sticky mode turns back on');
            }

            act(() => {
                animationFrameCallback?.(0);
            });
            requestAnimationFrameSpy.mockRestore();

            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toEqual([0]);
        });

        it('should keep the declared Table.Header inline without a page header', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header testID="declared-table-header" />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('declared-table-header')).toBeTruthy();
            expect(within(screen.getByTestId('flash-list')).queryByTestId('declared-table-header')).toBeNull();
            expect(mockFlashListProps.at(-1)?.stickyHeaderIndices).toBeUndefined();
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length);
            const tableHandle = tableRef.current;
            if (!tableHandle) {
                throw new Error('Expected table ref to be set');
            }
            const scrollToIndex = tableHandle.scrollToIndex as (params: {index: number; animated: boolean}) => void;

            act(() => {
                scrollToIndex({index: 0, animated: false});
            });

            expect(mockFlashListScrollToIndex).toHaveBeenCalledWith({
                index: 0,
                animated: false,
            });
        });

        it('should offset scrollToIndex calls for the synthetic table-header row', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );
            const tableHandle = tableRef.current;
            if (!tableHandle) {
                throw new Error('Expected table ref to be set');
            }
            const scrollToIndex = tableHandle.scrollToIndex as (params: {index: number; animated: boolean}) => void;

            act(() => {
                scrollToIndex({index: 0, animated: false});
            });

            expect(mockFlashListScrollToIndex).toHaveBeenCalledWith({
                index: 1,
                animated: false,
            });
        });

        it('should translate index-bearing FlashList props around the synthetic table-header row', () => {
            const props = createDefaultProps();
            const onViewableItemsChanged = jest.fn();
            const pairedOnViewableItemsChanged = jest.fn();
            const overrideItemLayout = jest.fn();

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    initialScrollIndex={2}
                    onViewableItemsChanged={onViewableItemsChanged}
                    overrideItemLayout={overrideItemLayout}
                    viewabilityConfigCallbackPairs={[
                        {
                            viewabilityConfig: {itemVisiblePercentThreshold: 50},
                            onViewableItemsChanged: pairedOnViewableItemsChanged,
                        },
                    ]}
                >
                    <Table.ListHeader>
                        <Text>Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            const flashListProps = mockFlashListProps.at(-1);
            const syntheticHeader = flashListProps?.data?.at(0);
            const firstDataRow = flashListProps?.data?.at(1);
            if (!flashListProps || !syntheticHeader || !firstDataRow) {
                throw new Error('Expected synthetic and data rows to be supplied to FlashList');
            }

            expect(flashListProps.initialScrollIndex).toBe(3);

            const layout = {};
            flashListProps.overrideItemLayout?.(layout, syntheticHeader, 0, 1);
            expect(overrideItemLayout).not.toHaveBeenCalled();
            flashListProps.overrideItemLayout?.(layout, firstDataRow, 1, 1, 'extra');
            expect(overrideItemLayout).toHaveBeenCalledWith(layout, firstDataRow, 0, 1, 'extra');

            const viewabilityInfo = {
                viewableItems: [
                    {
                        item: syntheticHeader,
                        key: 'synthetic-header',
                        index: 0,
                        isViewable: true,
                        timestamp: 1,
                    },
                    {
                        item: firstDataRow,
                        key: 'first-data-row',
                        index: 1,
                        isViewable: true,
                        timestamp: 1,
                    },
                ],
                changed: [
                    {
                        item: firstDataRow,
                        key: 'first-data-row',
                        index: 1,
                        isViewable: false,
                        timestamp: 1,
                    },
                ],
            };
            const expectedViewabilityInfo = {
                viewableItems: [
                    {
                        item: firstDataRow,
                        key: 'first-data-row',
                        index: 0,
                        isViewable: true,
                        timestamp: 1,
                    },
                ],
                changed: [
                    {
                        item: firstDataRow,
                        key: 'first-data-row',
                        index: 0,
                        isViewable: false,
                        timestamp: 1,
                    },
                ],
            };

            flashListProps.onViewableItemsChanged?.(viewabilityInfo);
            flashListProps.viewabilityConfigCallbackPairs?.at(0)?.onViewableItemsChanged?.(viewabilityInfo);

            expect(onViewableItemsChanged).toHaveBeenCalledWith(expectedViewabilityInfo);
            expect(pairedOnViewableItemsChanged).toHaveBeenCalledWith(expectedViewabilityInfo);
        });

        it('should translate index-bearing FlashList ref methods and preserve the scroll promise', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            const scrollPromise = Promise.resolve();
            const rowLayout = {x: 0, y: 100, width: 100, height: 40};
            mockFlashListScrollToIndex.mockReturnValueOnce(scrollPromise);
            mockFlashListGetLayout.mockReturnValueOnce(rowLayout);
            mockFlashListComputeVisibleIndices.mockReturnValue({
                startIndex: 0,
                endIndex: 2,
            });

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>
                        <Text>Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(tableRef.current?.scrollToIndex({index: 0, animated: false})).toBe(scrollPromise);
            expect(mockFlashListScrollToIndex).toHaveBeenCalledWith({
                index: 1,
                animated: false,
            });
            expect(tableRef.current?.getLayout(0)).toBe(rowLayout);
            expect(mockFlashListGetLayout).toHaveBeenCalledWith(1);
            expect(tableRef.current?.computeVisibleIndices()).toEqual({
                startIndex: 0,
                endIndex: 1,
            });
            expect(tableRef.current?.getFirstVisibleIndex()).toBe(0);

            mockFlashListComputeVisibleIndices.mockReturnValue({
                startIndex: 0,
                endIndex: 0,
            });
            expect(tableRef.current?.computeVisibleIndices()).toEqual({
                startIndex: -1,
                endIndex: -2,
            });
            expect(tableRef.current?.getFirstVisibleIndex()).toBe(-1);
        });

        it('should forward scrollToIndex without offset when no synthetic rows are present', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );
            const tableHandle = tableRef.current;
            if (!tableHandle) {
                throw new Error('Expected table ref to be set');
            }
            const scrollToIndex = tableHandle.scrollToIndex as (params: {index: number; animated: boolean}) => void;

            act(() => {
                scrollToIndex({index: 0, animated: false});
            });

            expect(mockFlashListScrollToIndex).toHaveBeenCalledWith({
                index: 0,
                animated: false,
            });
        });

        it('should render a page-header empty state in the centered standalone layout', () => {
            const props = createDefaultProps();
            const EmptyState = <Text testID="empty-state">No items found</Text>;

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    ListEmptyComponent={EmptyState}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('table-header-component')).toBeTruthy();
            expect(screen.getByTestId('empty-state')).toBeTruthy();
            expect(screen.getByTestId('table-empty-state-scroll-view')).toBeTruthy();
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(mockFlashListProps).toHaveLength(0);
        });

        it('should render ListEmptyComponent without mounting FlashList when the declared header renders null', () => {
            const props = createDefaultProps();
            const EmptyState = <Text testID="empty-state">No items found</Text>;

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    ListEmptyComponent={EmptyState}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getAllByTestId('empty-state')).toHaveLength(1);
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(mockFlashListProps).toHaveLength(0);
        });

        it('should render Table.EmptyState below a page header in the centered standalone layout', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.EmptyState title="No items yet" />
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getAllByTestId('generic-empty-state')).toHaveLength(1);
            expect(screen.getByTestId('table-header-component')).toBeTruthy();
            expect(screen.getByTestId('table-empty-state-scroll-view')).toBeTruthy();
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(mockFlashListProps).toHaveLength(0);
        });

        it('should center a truly empty table when its composed FilterBar renders null', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>{composeTableListHeader(undefined, <Table.FilterBar label="Search" />)}</Table.ListHeader>
                    <Table.EmptyState title="No items yet" />
                    <Table.Body />
                </Table>,
            );

            expect(screen.queryByTestId('search-input')).toBeNull();
            expect(screen.queryByTestId('flash-list')).toBeNull();
            expect(screen.getByTestId('table-empty-state-scroll-view')).toBeTruthy();
            const emptyStateAncestorStyles: unknown[] = [];
            let emptyStateAncestor = screen.getByTestId('generic-empty-state').parent;
            while (emptyStateAncestor) {
                emptyStateAncestorStyles.push(StyleSheet.flatten(emptyStateAncestor.props.style));
                emptyStateAncestor = emptyStateAncestor.parent;
            }
            expect(emptyStateAncestorStyles).toEqual(expect.arrayContaining([expect.objectContaining({justifyContent: 'center'})]));
        });

        it('should keep an oversized page-header empty state centered and scrollable', () => {
            const props = createDefaultProps();
            mockShouldUseNarrowLayout = true;

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.EmptyState title="No items yet" />
                    <Table.Body contentContainerStyle={{minHeight: 600, paddingBottom: 12}} />
                </Table>,
            );

            const emptyStateScrollView = screen.getByTestId('table-empty-state-scroll-view');
            expect(StyleSheet.flatten(emptyStateScrollView.props.contentContainerStyle)).toEqual(
                expect.objectContaining({
                    flexGrow: 1,
                    paddingBottom: 80,
                }),
            );
            const genericEmptyState = screen.getByTestId('generic-empty-state');
            expect(StyleSheet.flatten(genericEmptyState.props.style)).toEqual(expect.objectContaining({minHeight: 400, flexGrow: 1, flexShrink: 0}));
            const emptyStateAncestorStyles: unknown[] = [];
            let emptyStateAncestor = genericEmptyState.parent;
            while (emptyStateAncestor) {
                emptyStateAncestorStyles.push(StyleSheet.flatten(emptyStateAncestor.props.style));
                emptyStateAncestor = emptyStateAncestor.parent;
            }
            expect(emptyStateAncestorStyles).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({justifyContent: 'center'}),
                    expect.objectContaining({
                        minHeight: undefined,
                        paddingBottom: 12,
                    }),
                ]),
            );
            expect(screen.queryByTestId('flash-list')).toBeNull();
        });

        it('should keep the focused search input mounted when a page-header table changes to no results', () => {
            // Given a focused search inside a header owned separately from its data table.
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            const onEndReached = jest.fn();
            const onStartReached = jest.fn();
            const onViewableItemsChanged = jest.fn();

            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                    onEndReached={onEndReached}
                    onStartReached={onStartReached}
                    onViewableItemsChanged={onViewableItemsChanged}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.NoResultsState />
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            const searchInputNativeID: unknown = searchInput.props.nativeID;
            const pageHeaderOwner = getPageHeaderOwners().at(0);
            expect(pageHeaderOwner).toBeDefined();
            const pageHeaderID: unknown = pageHeaderOwner?.props['aria-owns'];
            expect(tableRef.current?.getActiveSearchString()).toBe('');
            expect(mockFlashListMount).toHaveBeenCalledTimes(1);
            expect(mockFlashListUnmount).not.toHaveBeenCalled();
            expect(mockTextInputMount).toHaveBeenCalledTimes(1);
            expect(mockTextInputUnmount).not.toHaveBeenCalled();
            fireEvent(searchInput, 'focus');
            expect(mockTextInputNativeFocus).toHaveBeenCalledTimes(1);
            expect(mockTextInputNativeBlur).not.toHaveBeenCalled();
            expect(mockTextInputFocus).not.toHaveBeenCalled();
            // When the query removes every row and the table role disappears.
            fireEvent.changeText(searchInput, 'no-match-search');

            // Then the input and its accessibility owner survive without remounting or changing targets.
            expect(getPageHeaderOwners()).toEqual([pageHeaderOwner]);
            expect(getPageHeaderOwners().at(0)?.props['aria-owns']).toBe(pageHeaderID);
            const flashList = screen.getByTestId('flash-list');
            expect(screen.getAllByTestId('generic-empty-state')).toHaveLength(1);
            expect(within(flashList).getByTestId('generic-empty-state')).toBeTruthy();
            expect(within(flashList).getByTestId('table-header-component')).toBeTruthy();
            expect(within(flashList).getByTestId('search-input').props.value).toBe('no-match-search');
            expect(within(flashList).getByTestId('search-input').props.nativeID).toBe(searchInputNativeID);
            expect(tableRef.current?.getActiveSearchString()).toBe('no-match-search');
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(0);
            expect(StyleSheet.flatten(mockFlashListProps.at(-1)?.ListEmptyComponentStyle)).toEqual(
                expect.objectContaining({
                    flexGrow: 1,
                    justifyContent: 'center',
                }),
            );
            expect(StyleSheet.flatten(mockFlashListProps.at(-1)?.contentContainerStyle)).toEqual(expect.objectContaining({flexGrow: 1}));
            expect(mockFlashListProps.at(-1)?.onEndReached).toBeUndefined();
            expect(mockFlashListProps.at(-1)?.onStartReached).toBeUndefined();
            expect(mockFlashListProps.at(-1)?.onViewableItemsChanged).toBeUndefined();
            expect(mockFlashListScrollToOffset).toHaveBeenCalledWith({
                offset: 0,
                animated: false,
            });
            expect(mockFlashListMount).toHaveBeenCalledTimes(1);
            expect(mockFlashListUnmount).not.toHaveBeenCalled();
            expect(mockTextInputMount).toHaveBeenCalledTimes(1);
            expect(mockTextInputUnmount).not.toHaveBeenCalled();
            expect(mockTextInputNativeFocus).toHaveBeenCalledTimes(1);
            expect(mockTextInputNativeBlur).not.toHaveBeenCalled();
            expect(mockTextInputFocus).not.toHaveBeenCalled();
            expect(screen.queryByTestId('table-empty-state-scroll-view')).toBeNull();

            fireEvent.changeText(searchInput, '');

            expect(getPageHeaderOwners()).toEqual([pageHeaderOwner]);
            expect(getPageHeaderOwners().at(0)?.props['aria-owns']).toBe(pageHeaderID);
            expect(screen.getByTestId('flash-list')).toBeTruthy();
            expect(screen.queryByTestId('generic-empty-state')).toBeNull();
            expect(screen.getByTestId('search-input').props.nativeID).toBe(searchInputNativeID);
            expect(tableRef.current?.getActiveSearchString()).toBe('');
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(props.data.length + 1);
            expect(mockFlashListProps.at(-1)?.onEndReached).toBe(onEndReached);
            expect(mockFlashListProps.at(-1)?.onStartReached).toBe(onStartReached);
            expect(mockFlashListProps.at(-1)?.onViewableItemsChanged).toEqual(expect.any(Function));
            expect(mockFlashListMount).toHaveBeenCalledTimes(1);
            expect(mockFlashListUnmount).not.toHaveBeenCalled();
            expect(mockTextInputMount).toHaveBeenCalledTimes(1);
            expect(mockTextInputUnmount).not.toHaveBeenCalled();
            expect(mockTextInputNativeFocus).toHaveBeenCalledTimes(1);
            expect(mockTextInputNativeBlur).not.toHaveBeenCalled();
            expect(mockTextInputFocus).not.toHaveBeenCalled();
        });

        it('should clear the query when the page-header search input is actually removed', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            const renderTable = (shouldShowSearch: boolean) => (
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                        {shouldShowSearch && <Table.FilterBar label="Search" />}
                    </Table.ListHeader>
                    <Table.Body />
                </Table>
            );

            const {rerender} = render(renderTable(true));
            const searchInput = screen.getByTestId('search-input');
            fireEvent(searchInput, 'focus');
            fireEvent.changeText(searchInput, 'apple');
            expect(tableRef.current?.getActiveSearchString()).toBe('apple');

            rerender(renderTable(false));

            expect(screen.queryByTestId('search-input')).toBeNull();
            expect(tableRef.current?.getActiveSearchString()).toBe('');
            expect(mockTextInputUnmount).toHaveBeenCalledTimes(1);
            expect(mockTextInputNativeBlur).toHaveBeenCalledTimes(1);
            expect(mockFlashListMount).toHaveBeenCalledTimes(1);
            expect(mockFlashListUnmount).not.toHaveBeenCalled();
        });

        it('should preserve a styled list footer without letting it displace the no-results content', () => {
            const props = createDefaultProps();
            const listFooterComponentStyle = {
                flexGrow: 1,
                justifyContent: 'flex-end' as const,
            };

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                    ListFooterComponent={<Text testID="list-footer">Disclaimer</Text>}
                    ListFooterComponentStyle={listFooterComponentStyle}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.NoResultsState />
                    <Table.Header />
                    <Table.Body
                        contentContainerStyle={{
                            flexGrow: 1,
                            minHeight: 600,
                            paddingBottom: 12,
                        }}
                    />
                </Table>,
            );

            expect(screen.getAllByTestId('list-footer')).toHaveLength(1);
            expect(mockFlashListProps.at(-1)?.ListFooterComponentStyle).toEqual(listFooterComponentStyle);

            fireEvent.changeText(screen.getByTestId('search-input'), 'no-match-search');

            const flashList = screen.getByTestId('flash-list');
            expect(screen.getByTestId('generic-empty-state')).toBeTruthy();
            expect(screen.getAllByTestId('list-footer')).toHaveLength(1);
            expect(within(flashList).getByTestId('list-footer')).toBeTruthy();
            expect(StyleSheet.flatten(mockFlashListProps.at(-1)?.contentContainerStyle)).toEqual(
                expect.objectContaining({
                    flexGrow: 1,
                    minHeight: 600,
                    paddingBottom: 12,
                }),
            );
            expect(StyleSheet.flatten(mockFlashListProps.at(-1)?.ListFooterComponentStyle)).toEqual(
                expect.objectContaining({
                    flexGrow: 0,
                    justifyContent: listFooterComponentStyle.justifyContent,
                }),
            );
            const footerAncestorStyles: unknown[] = [];
            let footerAncestor = screen.getByTestId('list-footer').parent;
            while (footerAncestor) {
                footerAncestorStyles.push(StyleSheet.flatten(footerAncestor.props.style));
                footerAncestor = footerAncestor.parent;
            }
            expect(footerAncestorStyles).toEqual(
                expect.arrayContaining([
                    expect.objectContaining({
                        flexGrow: 0,
                        justifyContent: listFooterComponentStyle.justifyContent,
                    }),
                ]),
            );

            fireEvent.changeText(screen.getByTestId('search-input'), '');

            expect(screen.getByTestId('flash-list')).toBeTruthy();
            expect(screen.getAllByTestId('list-footer')).toHaveLength(1);
            expect(mockFlashListProps.at(-1)?.ListFooterComponentStyle).toEqual(listFooterComponentStyle);
        });

        it('should render Table.EmptyState as a sibling when no page header is present', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={[]}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.EmptyState title="No items yet" />
                    <Table.Body />
                </Table>,
            );

            // Without a page header the body renders nothing and the empty state fills the table area.
            expect(screen.getByTestId('generic-empty-state')).toBeTruthy();
            expect(screen.queryByTestId('flash-list')).toBeNull();
        });
    });

    describe('search functionality', () => {
        it('should render search bar when FilterBar component is used', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('search-input')).toBeTruthy();
        });

        it('should filter data when search query is entered', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            fireEvent.changeText(searchInput, 'apple');

            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.queryByTestId('row-2')).toBeNull();
            expect(screen.queryByTestId('row-3')).toBeNull();
        });

        it('should preserve ListHeader search state while filtering data', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.ListHeader>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );

            fireEvent.changeText(screen.getByTestId('search-input'), 'apple');

            expect(screen.getByTestId('search-input').props.value).toBe('apple');
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.queryByTestId('row-2')).toBeNull();
        });

        it('should show all items when search is cleared', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            fireEvent.changeText(searchInput, 'apple');
            expect(screen.queryByTestId('row-2')).toBeNull();

            fireEvent.changeText(searchInput, '');
            expect(screen.getByTestId('row-2')).toBeTruthy();
        });

        it('should reset a focused page-header table offset when search or filtered results change', async () => {
            // Given a focused page-header search whose results can also be changed by a filter.
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey, 'category'>>();
            const filterConfig: FilterConfig<'category'> = {
                category: {
                    label: 'Category',
                    options: [{label: 'Vegetable', value: 'vegetable'}],
                },
            };

            render(
                <Table<TestItem, TestColumnKey, 'category'>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    filters={filterConfig}
                    isItemInFilter={(item, filterValues) => filterValues.length === 0 || filterValues.includes(item.category)}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.ListHeader>
                        <Table.FilterBar label="Search" />
                    </Table.ListHeader>
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            fireEvent(searchInput, 'focus');
            mockFlashListScrollToOffset.mockClear();

            // When the query changes, including whitespace-only edits.
            fireEvent.changeText(searchInput, ' ');
            // Then each change returns the search header to the top without animation.
            expect(mockFlashListScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
            mockFlashListScrollToOffset.mockClear();

            fireEvent.changeText(searchInput, 'apple');
            expect(mockFlashListScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
            mockFlashListScrollToOffset.mockClear();

            fireEvent.changeText(screen.getByTestId('search-input'), 'apple ');
            expect(mockFlashListScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
            mockFlashListScrollToOffset.mockClear();

            fireEvent.changeText(screen.getByTestId('search-input'), '');
            expect(mockFlashListScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
            mockFlashListScrollToOffset.mockClear();

            act(() => {
                tableRef.current?.updateSearchString('apple');
            });

            expect(mockFlashListScrollToOffset).toHaveBeenLastCalledWith({offset: 0, animated: false});
            mockFlashListScrollToOffset.mockClear();

            act(() => {
                tableRef.current?.updateFilter({key: 'category', value: ['vegetable']});
            });

            expect(screen.getByTestId('search-input').props.value).toBe('apple');
            expect(mockFlashListProps.at(-1)?.data).toHaveLength(0);
            await waitFor(() => {
                expect(mockFlashListScrollToOffset).toHaveBeenCalledTimes(1);
                expect(mockFlashListScrollToOffset).toHaveBeenCalledWith({offset: 0, animated: false});
            });
        });

        it('should search by multiple fields when isItemInSearch checks multiple properties', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');

            // Search by category should match all items in that category
            fireEvent.changeText(searchInput, 'vegetable');

            expect(screen.getByTestId('row-3')).toBeTruthy(); // Carrot
            expect(screen.getByTestId('row-5')).toBeTruthy(); // Eggplant
            expect(screen.queryByTestId('row-1')).toBeNull(); // Apple (fruit)
        });

        it('should handle case-insensitive search', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');

            // Test uppercase search
            fireEvent.changeText(searchInput, 'APPLE');
            expect(screen.getByTestId('row-1')).toBeTruthy();

            // Test mixed case
            fireEvent.changeText(searchInput, 'ApPlE');
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should show no results when search matches nothing', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            fireEvent.changeText(searchInput, 'xyz123nonexistent');

            expect(screen.queryByTestId('row-1')).toBeNull();
            expect(screen.queryByTestId('row-2')).toBeNull();
            expect(screen.queryByTestId('row-3')).toBeNull();
            expect(screen.queryByTestId('row-4')).toBeNull();
            expect(screen.queryByTestId('row-5')).toBeNull();
        });

        it('should keep all data if isItemInSearch is not provided', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');
            fireEvent.changeText(searchInput, 'apple');

            // Without isItemInSearch, all items should remain visible
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.getByTestId('row-2')).toBeTruthy();
            expect(screen.getByTestId('row-3')).toBeTruthy();
        });
    });

    describe('filter functionality', () => {
        it('should apply filter when filter config is provided', () => {
            const props = createDefaultProps();

            const filterConfig: FilterConfig = {
                category: {
                    label: 'test',
                    filterType: CONST.TABLES.FILTER_TYPE.SINGLE_SELECT,
                    options: [
                        {label: 'All', value: 'all'},
                        {label: 'Fruit', value: 'fruit'},
                        {label: 'Vegetable', value: 'vegetable'},
                    ],
                },
            };

            const isItemInFilter: IsItemInFilterCallback<TestItem> = (item, filterValues) => {
                if (!filterValues || filterValues.length === 0 || filterValues.includes('all')) {
                    return true;
                }
                return filterValues.includes(item.category);
            };

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    filters={filterConfig}
                    isItemInFilter={isItemInFilter}
                >
                    <Table.Body />
                </Table>,
            );

            // All items should be visible with default 'all' filter
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.getByTestId('row-3')).toBeTruthy();
        });

        it('should show all items when no filters are configured', () => {
            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );

            // Without filter configuration, all items should be visible
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.getByTestId('row-2')).toBeTruthy();
            expect(screen.getByTestId('row-3')).toBeTruthy();
            expect(screen.getByTestId('row-4')).toBeTruthy();
            expect(screen.getByTestId('row-5')).toBeTruthy();
        });
    });

    describe('default-hidden filter (isDefaultViewEmpty)', () => {
        // A filter whose default (empty) selection already hides some rows, mirroring the Workspaces list where
        // archived rows are hidden until the user opts into the "Archived" filter.
        const statusFilterConfig: FilterConfig = {
            status: {
                label: 'Status',
                filterType: CONST.TABLES.FILTER_TYPE.MULTI_SELECT,
                immediate: true,
                options: [
                    {label: 'Active', value: 'active'},
                    {label: 'Archived', value: 'archived'},
                ],
            },
        };

        const isItemInStatusFilter: IsItemInFilterCallback<TestItem> = (item, filterValues) => {
            const isArchived = item.category === 'archived';
            // Default view (no selection) shows only active rows.
            if (!filterValues || filterValues.length === 0) {
                return !isArchived;
            }
            if (filterValues.includes('active') && !isArchived) {
                return true;
            }
            return filterValues.includes('archived') && isArchived;
        };

        it('hides the default-hidden rows while still rendering the rest of the data', () => {
            const props = createDefaultProps();
            const data: TestItem[] = [
                {keyForList: '1', id: '1', name: 'Active WS', category: 'active', value: 1},
                {keyForList: '2', id: '2', name: 'Archived WS', category: 'archived', value: 2},
            ];

            render(
                <Table<TestItem, TestColumnKey>
                    data={data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    filters={statusFilterConfig}
                    isItemInFilter={isItemInStatusFilter}
                >
                    <Table.EmptyState title="No workspaces" />
                    <Table.Body />
                </Table>,
            );

            // The active row shows, the archived row is hidden by the default filter, and because rows remain
            // the empty state must NOT appear.
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.queryByTestId('row-2')).toBeNull();
            expect(screen.queryByTestId('generic-empty-state')).toBeNull();
        });

        it('renders the empty state when the default view hides every row even though data exists', () => {
            const props = createDefaultProps();
            // Every row is hidden by the default filter, so processedData is empty while originalDataLength > 0.
            const data: TestItem[] = [
                {keyForList: '1', id: '1', name: 'Archived A', category: 'archived', value: 1},
                {keyForList: '2', id: '2', name: 'Archived B', category: 'archived', value: 2},
            ];

            render(
                <Table<TestItem, TestColumnKey>
                    data={data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    filters={statusFilterConfig}
                    isItemInFilter={isItemInStatusFilter}
                >
                    <Table.EmptyState title="No workspaces" />
                    <Table.Body />
                </Table>,
            );

            expect(screen.queryByTestId('row-1')).toBeNull();
            expect(screen.queryByTestId('row-2')).toBeNull();
            expect(screen.getByTestId('generic-empty-state')).toBeTruthy();
        });

        it('renders the empty state instead of "No results" when a page-header table hides every row by default', () => {
            // Given a page-header table (like the Workspaces list) whose default filter hides every row, with both
            // a no-results state and an empty state declared
            const props = createDefaultProps();
            const data: TestItem[] = [
                {keyForList: '1', id: '1', name: 'Archived A', category: 'archived', value: 1},
                {keyForList: '2', id: '2', name: 'Archived B', category: 'archived', value: 2},
            ];

            // When the table renders with no search or filter selected
            render(
                <Table<TestItem, TestColumnKey>
                    data={data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    filters={statusFilterConfig}
                    isItemInFilter={isItemInStatusFilter}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.NoResultsState />
                    <Table.EmptyState title="No workspaces" />
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            // Then the empty state shows inside the list with the page header still visible, because the user did
            // not search or filter, so "No results found" would be misleading
            expect(screen.getByTestId('flash-list')).toBeTruthy();
            expect(screen.getByTestId('table-header-component')).toBeTruthy();
            expect(screen.getAllByTestId('generic-empty-state')).toHaveLength(1);
            expect(screen.getByText('No workspaces')).toBeTruthy();
            expect(screen.queryByText('common.noResultsFound')).toBeNull();
        });
    });

    describe('immediate filter', () => {
        const STATUS_ACTIVE = 'active';
        const STATUS_ARCHIVED = 'archived';

        // The filter popover only positions itself synchronously in the narrow layout (the wide layout defers on
        // native `measureInWindow`, whose callback never fires under react-test-renderer).
        const NARROW_LAYOUT = {
            shouldUseNarrowLayout: true,
            isSmallScreenWidth: true,
            isInNarrowPaneModal: false,
            isExtraSmallScreenHeight: false,
            isMediumScreenWidth: false,
            isLargeScreenWidth: false,
            isExtraLargeScreenWidth: false,
            isExtraSmallScreenWidth: false,
            isSmallScreen: true,
            onboardingIsMediumOrLargerScreenWidth: false,
            isInLandscapeMode: false,
        } as ResponsiveLayoutResult;

        const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};

        const immediateFilterConfig: FilterConfig = {
            status: {
                label: 'Status',
                filterType: CONST.TABLES.FILTER_TYPE.MULTI_SELECT,
                immediate: true,
                options: [
                    {label: 'Active', value: STATUS_ACTIVE},
                    {label: 'Archived', value: STATUS_ARCHIVED},
                ],
            },
        };

        // Default (empty) selection shows only active rows; opting into "Archived" reveals archived rows.
        const isItemInImmediateFilter: IsItemInFilterCallback<TestItem> = (item, filterValues) => {
            const isArchived = item.category === 'archived';
            if (!filterValues || filterValues.length === 0) {
                return !isArchived;
            }
            if (filterValues.includes(STATUS_ACTIVE) && !isArchived) {
                return true;
            }
            return filterValues.includes(STATUS_ARCHIVED) && isArchived;
        };

        const immediateData: TestItem[] = [
            {keyForList: '1', id: '1', name: 'Active workspace', category: 'active', value: 1},
            {keyForList: '2', id: '2', name: 'Archived workspace', category: 'archived', value: 2},
        ];

        // The popover machinery needs the real modal/navigation/portal providers, so wrap the table in them
        // (the rest of this suite renders the table bare).
        function ImmediateFilterTable() {
            const props = createDefaultProps();
            return (
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                    <PortalProvider>
                        <ModalProvider>
                            <NavigationContainer>
                                <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                                    <Table<TestItem, TestColumnKey>
                                        data={immediateData}
                                        columns={props.columns}
                                        renderItem={props.renderItem}
                                        keyExtractor={props.keyExtractor}
                                        filters={immediateFilterConfig}
                                        isItemInFilter={isItemInImmediateFilter}
                                    >
                                        <Table.FilterBar label="Find" />
                                        <Table.Body />
                                    </Table>
                                </ScreenWrapperStatusContext.Provider>
                            </NavigationContainer>
                        </ModalProvider>
                    </PortalProvider>
                </ComposeProviders>
            );
        }

        const openFilter = async () => {
            fireEvent.press(screen.getByLabelText('search.filtersHeader'));
            await waitForBatchedUpdatesWithAct();
            await waitFor(() => {
                expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${STATUS_ARCHIVED}`)).toBeOnTheScreen();
            });
        };

        beforeAll(() => {
            Onyx.init({keys: ONYXKEYS});
        });

        beforeEach(async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            });
            jest.mocked(useResponsiveLayout).mockReturnValue(NARROW_LAYOUT);
        });

        afterEach(async () => {
            await act(async () => {
                await Onyx.clear();
            });
            jest.mocked(useResponsiveLayout).mockReturnValue({
                shouldUseNarrowLayout: false,
                isSmallScreenWidth: false,
                isInNarrowPaneModal: false,
                isExtraSmallScreenHeight: false,
                isMediumScreenWidth: false,
                isLargeScreenWidth: false,
                isExtraLargeScreenWidth: false,
                isExtraSmallScreenWidth: false,
                isSmallScreen: false,
                onboardingIsMediumOrLargerScreenWidth: false,
                isInLandscapeMode: false,
            });
        });

        // A staged (non-immediate) MULTI_SELECT variant used to contrast the two rendering paths.
        const stagedFilterConfig: FilterConfig = {
            status: {
                label: 'Status',
                filterType: CONST.TABLES.FILTER_TYPE.MULTI_SELECT,
                options: [
                    {label: 'Active', value: STATUS_ACTIVE},
                    {label: 'Archived', value: STATUS_ARCHIVED},
                ],
            },
        };

        function StagedFilterTable() {
            const props = createDefaultProps();
            return (
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                    <PortalProvider>
                        <ModalProvider>
                            <NavigationContainer>
                                <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                                    <Table<TestItem, TestColumnKey>
                                        data={immediateData}
                                        columns={props.columns}
                                        renderItem={props.renderItem}
                                        keyExtractor={props.keyExtractor}
                                        filters={stagedFilterConfig}
                                        isItemInFilter={isItemInImmediateFilter}
                                    >
                                        <Table.FilterBar label="Find" />
                                        <Table.Body />
                                    </Table>
                                </ScreenWrapperStatusContext.Provider>
                            </NavigationContainer>
                        </ModalProvider>
                    </PortalProvider>
                </ComposeProviders>
            );
        }

        it('renders the filter options inline without a staged Apply/Reset footer', async () => {
            render(<ImmediateFilterTable />);
            await waitForBatchedUpdatesWithAct();

            // Only the active row shows by default (archived is hidden until opted into).
            expect(screen.getByTestId('row-1')).toBeOnTheScreen();
            expect(screen.queryByTestId('row-2')).toBeNull();

            await openFilter();

            // Both options render inline in the popover.
            expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${STATUS_ACTIVE}`)).toBeOnTheScreen();
            expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${STATUS_ARCHIVED}`)).toBeOnTheScreen();

            // `immediate` applies each selection right away, so there is no staged Apply/Reset footer.
            expect(screen.queryByText('common.apply')).toBeNull();
            expect(screen.queryByText('common.reset')).toBeNull();
        });

        it('renders a staged Apply/Reset footer when the filter is not immediate', async () => {
            render(<StagedFilterTable />);
            await waitForBatchedUpdatesWithAct();

            await openFilter();

            // Without `immediate`, the same MULTI_SELECT filter stages selections behind an Apply/Reset footer.
            expect(screen.getByText('common.apply')).toBeOnTheScreen();
            expect(screen.getByText('common.reset')).toBeOnTheScreen();
        });
    });

    describe('display settings', () => {
        const screenWrapperStatus = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};
        const layouts = [
            {name: 'wide', shouldUseNarrowLayout: false, isMediumScreenWidth: false},
            {name: 'narrow', shouldUseNarrowLayout: true, isMediumScreenWidth: false},
            {name: 'medium', shouldUseNarrowLayout: false, isMediumScreenWidth: true},
        ];
        const defaultLayoutImplementation = jest.mocked(useResponsiveLayout).getMockImplementation();

        function setLayout(layout: {shouldUseNarrowLayout: boolean; isMediumScreenWidth: boolean}) {
            jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>({...layout, isSmallScreenWidth: layout.shouldUseNarrowLayout}));
        }

        function DisplaySettingsProviders({children}: React.PropsWithChildren) {
            return (
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                    <PortalProvider>
                        <ModalProvider>
                            <ScreenWrapperStatusContext.Provider value={screenWrapperStatus}>{children}</ScreenWrapperStatusContext.Provider>
                        </ModalProvider>
                    </PortalProvider>
                </ComposeProviders>
            );
        }

        function DisplaySettingsPopover() {
            return (
                <ListFilterHeightContextProvider>
                    <TableDisplaySettingsPopoverComponent closeOverlay={jest.fn()} />
                </ListFilterHeightContextProvider>
            );
        }

        const taxes: WorkspaceTaxTableRowData[] = [
            {name: 'Alpha', taxCode: 'CODE-Z'},
            {name: 'Bravo', taxCode: 'CODE-A'},
            {name: 'Charlie', taxCode: 'CODE-M'},
        ].map((tax) => ({
            ...tax,
            keyForList: tax.name,
            taxRateValue: '10%',
            defaultLabel: '',
            enabled: true,
            isLocked: false,
            action: jest.fn(),
            onToggleEnabled: jest.fn(),
            onClose: jest.fn(),
        }));

        function TaxesWithDisplaySettings({shouldShowTaxCodeColumn = true}: {shouldShowTaxCodeColumn?: boolean}) {
            return (
                <DisplaySettingsProviders>
                    <WorkspaceTaxesTable
                        taxes={taxes}
                        selectedKeys={[]}
                        selectionEnabled={false}
                        shouldShowTaxCodeColumn={shouldShowTaxCodeColumn}
                        onRowSelectionChange={jest.fn()}
                        headerComponent={<DisplaySettingsPopover />}
                    />
                </DisplaySettingsProviders>
            );
        }

        beforeAll(() => Onyx.init({keys: ONYXKEYS}));

        afterEach(() => {
            if (!defaultLayoutImplementation) {
                return;
            }
            jest.mocked(useResponsiveLayout).mockImplementation(defaultLayoutImplementation);
        });

        it('shows the trigger only when there is a sortable column', () => {
            // Given tables without columns or without any sortable columns
            const unsortableColumns = [
                {key: 'name', label: 'Name', sortable: false},
                {key: 'actions', label: '', sortable: false},
            ];

            // When deciding whether Display options has any useful controls
            const visibility = [[], unsortableColumns, mockColumns].map((columns) => shouldShowTableDisplaySettingsTrigger({columns}));

            // Then only the table with sortable columns exposes it
            expect(visibility).toEqual([false, false, true]);
        });

        it.each(layouts)('shows Display options without filters on $name layouts', async (layout) => {
            // Given a populated sortable table with no filter configuration
            setLayout(layout);
            const props = createDefaultProps();

            // When the toolbar renders at this width
            render(
                <DisplaySettingsProviders>
                    <Table
                        {...props}
                        initialSortColumn="name"
                    >
                        <Table.FilterBar label="Find" />
                        <Table.Body />
                    </Table>
                </DisplaySettingsProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then the accessible Display control is available even at medium-only widths
            const displayButton =
                layout.shouldUseNarrowLayout || layout.isMediumScreenWidth ? screen.getByLabelText('search.display.labelWithCount') : screen.getByText('search.display.labelWithCount');
            expect(displayButton).toBeOnTheScreen();
        });

        it('keeps Tax code sorting and its summary in sync through wide, medium and narrow layouts', async () => {
            // Given a wide Taxes table whose code order differs from its name order
            setLayout(layouts[0]);
            const {rerender} = render(<TaxesWithDisplaySettings />);
            await waitForBatchedUpdatesWithAct();

            // When Tax code is applied, then its descending order is applied
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`));
            fireEvent.press(screen.getByText('common.apply'));
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            fireEvent.press(screen.getByText('search.display.sortOrder'), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}desc`));
            fireEvent.press(screen.getByText('common.apply'));

            for (const layout of [layouts[0], layouts[2], layouts[1], layouts[0]]) {
                setLayout(layout);
                rerender(<TaxesWithDisplaySettings />);
                await waitForBatchedUpdatesWithAct();

                // Then resizing the same table preserves both the actual code-descending rows and the truthful summary
                expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Charlie', 'Bravo']);
                expect(screen.getByText(`workspace.taxes.taxCode ${CONST.DOT_SEPARATOR} search.filters.sortOrder.desc`)).toBeOnTheScreen();
                if (layout.shouldUseNarrowLayout || layout.isMediumScreenWidth) {
                    expect(screen.queryByText('CODE-Z')).toBeNull();
                    expect(screen.queryByLabelText(/workspace.taxes.taxCode: CODE-Z/)).toBeNull();
                } else {
                    expect(screen.getByText('CODE-Z')).toBeOnTheScreen();
                }
            }

            // When Sort by is reset on a compact layout
            setLayout(layouts[1]);
            rerender(<TaxesWithDisplaySettings />);
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            fireEvent.press(screen.getByText('common.reset'));

            // Then both the default Name column and ascending order are restored
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Bravo', 'Charlie']);
            expect(screen.getByText(`common.name ${CONST.DOT_SEPARATOR} search.filters.sortOrder.asc`)).toBeOnTheScreen();
        });

        it.each(layouts.slice(1))('allows Tax code sorting and order reset when starting on $name layouts', async (layout) => {
            // Given a compact Taxes table, not a table that inherited a desktop selection
            setLayout(layout);
            render(<TaxesWithDisplaySettings />);
            await waitForBatchedUpdatesWithAct();

            // When a new sort field is selected but not applied
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`));

            // Then the rows keep their original order until Apply commits the selection
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Bravo', 'Charlie']);
            fireEvent.press(screen.getByText('common.apply'));
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Bravo', 'Charlie', 'Alpha']);

            // When the order is changed and then reset from the order subpage
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            fireEvent.press(screen.getByText('search.display.sortOrder'), {});
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}desc`));
            fireEvent.press(screen.getByText('common.apply'));
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Charlie', 'Bravo']);
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            fireEvent.press(screen.getByText('search.display.sortOrder'), {});
            fireEvent.press(screen.getByText('common.reset'));

            // Then only the order resets; the chosen code column and hidden compact cells are preserved
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Bravo', 'Charlie', 'Alpha']);
            expect(screen.getByText(`workspace.taxes.taxCode ${CONST.DOT_SEPARATOR} search.filters.sortOrder.asc`)).toBeOnTheScreen();
            expect(screen.queryByText('CODE-Z')).toBeNull();
        });

        it.each(layouts)('falls back to Name ascending when the sorted Tax code column disappears on $name layouts', async (layout) => {
            // Given a mounted table sorted by a conditional column in a different order than its default
            setLayout(layout);
            const {rerender} = render(<TaxesWithDisplaySettings />);
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`));
            fireEvent.press(screen.getByText('common.apply'));
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            fireEvent.press(screen.getByText('search.display.sortOrder'), {});
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}desc`));
            fireEvent.press(screen.getByText('common.apply'));
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Charlie', 'Bravo']);

            // When the data-driven column disappears without remounting the table
            rerender(<TaxesWithDisplaySettings shouldShowTaxCodeColumn={false} />);
            await waitForBatchedUpdatesWithAct();

            // Then the rows and Display summary both use the default column and order at every width
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Bravo', 'Charlie']);
            expect(screen.getByText(`common.name ${CONST.DOT_SEPARATOR} search.filters.sortOrder.asc`)).toBeOnTheScreen();
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`)).toBeNull();
        });

        it.each(layouts)('omits Tax code sorting when codes are unavailable on $name layouts', async (layout) => {
            // Given a workspace without a Tax code column
            setLayout(layout);
            render(<TaxesWithDisplaySettings shouldShowTaxCodeColumn={false} />);

            // When the user opens the sort-column choices
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            await waitForBatchedUpdatesWithAct();

            // Then the absent code cannot be selected, while the normal sorts remain available
            expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`)).toBeNull();
            expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}name`)).toBeOnTheScreen();
        });

        it.each(layouts)('resets a changed sort from the Display popup on $name layouts', async (layout) => {
            // Given a Taxes table with its initial sort
            setLayout(layout);
            render(<TaxesWithDisplaySettings />);
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText('common.reset')).toBeNull();

            // When the user sorts by Tax code and then presses Reset in the Display popup
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`));
            fireEvent.press(screen.getByText('common.apply'));
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Bravo', 'Charlie', 'Alpha']);
            fireEvent.press(screen.getByText('common.reset'));

            // Then the table goes back to its initial sort and hides the Reset button
            expect(screen.getAllByText(/^(Alpha|Bravo|Charlie)$/).map((node) => String(node.props.children))).toEqual(['Alpha', 'Bravo', 'Charlie']);
            expect(screen.getByText(`common.name ${CONST.DOT_SEPARATOR} search.filters.sortOrder.asc`)).toBeOnTheScreen();
            expect(screen.queryByText('common.reset')).toBeNull();
        });

        it.each(layouts.slice(1))('marks the Display icon after the sort changes on $name layouts', async (layout) => {
            // Given a Taxes table on a layout that shows Display as an icon
            setLayout(layout);
            render(<TaxesWithDisplaySettings />);
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByTestId('DisplaySettingsChangedIndicator')).toBeNull();
            expect(screen.getByLabelText('search.display.labelWithCount')).toBeOnTheScreen();

            // When the user sorts by Tax code
            fireEvent.press(screen.getByText('search.display.sortBy'), {});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}taxCode`));
            fireEvent.press(screen.getByText('common.apply'));

            // Then the icon shows a dot, and screen readers hear the count in the button's name
            expect(screen.getByTestId('DisplaySettingsChangedIndicator')).toBeOnTheScreen();
            expect(screen.getByLabelText('search.display.labelWithCount (1)')).toBeOnTheScreen();

            // When the user presses Reset in the Display popup
            fireEvent.press(screen.getByText('common.reset'));

            // Then the dot and the count go away
            expect(screen.queryByTestId('DisplaySettingsChangedIndicator')).toBeNull();
            expect(screen.getByLabelText('search.display.labelWithCount')).toBeOnTheScreen();
        });
        describe('with customized columns', () => {
            function TableWithCustomizedColumns({hasCustomizedColumns, onResetColumns}: {hasCustomizedColumns: boolean; onResetColumns: () => void}) {
                const props = createDefaultProps();
                return (
                    <DisplaySettingsProviders>
                        <Table
                            {...props}
                            initialSortColumn="name"
                            hasCustomizedColumns={hasCustomizedColumns}
                            onEditColumns={jest.fn()}
                            onResetColumns={onResetColumns}
                        >
                            <Table.ListHeader>
                                {composeTableListHeader(
                                    <ListFilterHeightContextProvider>
                                        <TableDisplaySettingsPopoverComponent closeOverlay={jest.fn()} />
                                    </ListFilterHeightContextProvider>,
                                    <Table.FilterBar label="Find" />,
                                )}
                            </Table.ListHeader>
                            <Table.Body />
                        </Table>
                    </DisplaySettingsProviders>
                );
            }

            const sortByCategory = () => {
                fireEvent.press(screen.getByText('search.display.sortBy'), {});
                fireEvent.press(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}category`));
                fireEvent.press(screen.getByText('common.apply'));
            };

            it('counts customized columns as a changed setting, and Reset puts them back with the sort', async () => {
                // Given customized columns and the initial sort
                setLayout(layouts[0]);
                const onResetColumns = jest.fn();
                render(
                    <TableWithCustomizedColumns
                        hasCustomizedColumns
                        onResetColumns={onResetColumns}
                    />,
                );
                await waitForBatchedUpdatesWithAct();

                // Then Display counts them, and Reset is offered without a sort change
                expect(screen.getByText('search.display.labelWithCount (1)')).toBeOnTheScreen();
                expect(screen.getByText('common.reset')).toBeOnTheScreen();

                // When the sort changes too
                sortByCategory();
                await waitForBatchedUpdatesWithAct();

                // Then both changes count
                expect(screen.getByText('search.display.labelWithCount (2)')).toBeOnTheScreen();

                // When Reset is pressed
                fireEvent.press(screen.getByText('common.reset'));

                // Then the columns are reset and the sort goes back to Name ascending
                expect(onResetColumns).toHaveBeenCalledTimes(1);
                expect(screen.getByText(`Name ${CONST.DOT_SEPARATOR} search.filters.sortOrder.asc`)).toBeOnTheScreen();
            });

            it('does not count columns or offer Reset without customized columns', async () => {
                // Given the default columns
                setLayout(layouts[0]);
                render(
                    <TableWithCustomizedColumns
                        hasCustomizedColumns={false}
                        onResetColumns={jest.fn()}
                    />,
                );
                await waitForBatchedUpdatesWithAct();

                // Then nothing counts and Reset isn't offered, but Edit columns is
                expect(screen.getByText('search.display.labelWithCount')).toBeOnTheScreen();
                expect(screen.queryByText('common.reset')).toBeNull();
                expect(screen.getByText('search.editColumns')).toBeOnTheScreen();
            });

            it.each(layouts.slice(1))('neither counts nor resets customized columns on $name layouts, where they do not apply', async (layout) => {
                // Given customized columns on a layout that shows the default columns
                setLayout(layout);
                const onResetColumns = jest.fn();
                render(
                    <TableWithCustomizedColumns
                        hasCustomizedColumns
                        onResetColumns={onResetColumns}
                    />,
                );
                await waitForBatchedUpdatesWithAct();

                // Then nothing counts, and neither Reset nor Edit columns is offered
                expect(screen.queryByTestId('DisplaySettingsChangedIndicator')).toBeNull();
                expect(screen.getByLabelText('search.display.labelWithCount')).toBeOnTheScreen();
                expect(screen.queryByText('common.reset')).toBeNull();
                expect(screen.queryByText('search.editColumns')).toBeNull();

                // When the sort changes and Reset is pressed
                sortByCategory();
                await waitForBatchedUpdatesWithAct();
                expect(screen.getByLabelText('search.display.labelWithCount (1)')).toBeOnTheScreen();
                fireEvent.press(screen.getByText('common.reset'));

                // Then only the sort resets, and the saved columns are kept for the wide layout
                expect(onResetColumns).not.toHaveBeenCalled();
                expect(screen.getByText(`Name ${CONST.DOT_SEPARATOR} search.filters.sortOrder.asc`)).toBeOnTheScreen();
            });
        });
    });

    describe('column menu', () => {
        const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};

        // The menu's popover needs the real modal, navigation and portal providers.
        function ColumnMenuTable({
            tableRef,
            initialSortColumn,
            onSortingChange,
        }: {
            tableRef: React.RefObject<TableHandle<TestItem, TestColumnKey> | null>;
            initialSortColumn?: TestColumnKey;
            onSortingChange?: (sorting: ActiveSorting<TestColumnKey>) => void;
        }) {
            const props = createDefaultProps();
            return (
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
                    <PortalProvider>
                        <ModalProvider>
                            <NavigationContainer>
                                <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                                    <Table<TestItem, TestColumnKey>
                                        ref={tableRef}
                                        data={props.data}
                                        columns={props.columns}
                                        renderItem={props.renderItem}
                                        keyExtractor={props.keyExtractor}
                                        compareItems={props.compareItems}
                                        initialSortColumn={initialSortColumn}
                                        onSortingChange={onSortingChange}
                                    >
                                        <Table.Header />
                                        <Table.Body />
                                    </Table>
                                </ScreenWrapperStatusContext.Provider>
                            </NavigationContainer>
                        </ModalProvider>
                    </PortalProvider>
                </ComposeProviders>
            );
        }

        // The menu's rows render through `MenuItem`, which jest renders without its text, so they're found by their title.
        const pressMenuItem = async (title: string) => {
            fireEvent.press(screen.UNSAFE_getByProps({role: CONST.ROLE.MENUITEM, title}));
            await waitForBatchedUpdatesWithAct();
        };

        const openNameColumnMenu = async () => {
            const [nameColumnMenu] = screen.getAllByLabelText('search.columnMenu.openMenu');
            fireEvent.press(nameColumnMenu);
            await waitForBatchedUpdatesWithAct();
        };

        beforeAll(() => {
            Onyx.init({keys: ONYXKEYS});
            // Opening the menu measures its trigger, which jest's View doesn't support.
            const emptyRect = {x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0};
            getViewPrototype().getBoundingClientRect = () => ({...emptyRect, toJSON: () => emptyRect});
        });

        afterAll(() => {
            Reflect.deleteProperty(getViewPrototype(), 'getBoundingClientRect');
        });

        afterEach(async () => {
            await act(async () => {
                await Onyx.clear();
            });
        });

        it('sorts by the chosen order when the beta is on', async () => {
            // Given the column menu beta is on
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.PINNABLE_TABLE_COLUMNS]);
            });
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            render(<ColumnMenuTable tableRef={tableRef} />);
            await waitForBatchedUpdatesWithAct();

            // When the user picks Sort descending from the Name column's menu
            await openNameColumnMenu();
            await pressMenuItem('search.columnMenu.sortDescending');

            // Then the table sorts by that column in that order, rather than cycling the sort as a plain press does
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'name', order: 'desc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Eggplant', 'Date', 'Carrot', 'Banana', 'Apple']);
        });

        it('keeps the sort when the checked order is picked again', async () => {
            // Given the column menu beta is on, and a table that starts sorted by Name is sorted by Category descending
            await act(async () => {
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.PINNABLE_TABLE_COLUMNS]);
            });
            const onSortingChange = jest.fn();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            render(
                <ColumnMenuTable
                    tableRef={tableRef}
                    initialSortColumn="name"
                    onSortingChange={onSortingChange}
                />,
            );
            await waitForBatchedUpdatesWithAct();
            act(() => tableRef.current?.updateSorting({columnKey: 'category', order: 'desc'}));
            await waitForBatchedUpdatesWithAct();
            onSortingChange.mockClear();

            // When the user picks the checked Sort descending from the Category column's menu
            const categoryColumnMenu = screen.getAllByLabelText('search.columnMenu.openMenu').at(1);
            if (!categoryColumnMenu) {
                throw new Error('Category column menu not found');
            }
            fireEvent.press(categoryColumnMenu);
            await waitForBatchedUpdatesWithAct();
            await pressMenuItem('search.columnMenu.sortDescending');

            // Then nothing changes, the same as in Spend, and a server-sorted table isn't asked to refetch the sort it already shows
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'category', order: 'desc'});
            expect(onSortingChange).not.toHaveBeenCalled();
        });

        it('keeps pressing a heading to cycle the sort when the beta is off', async () => {
            // Given the column menu beta is off
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            render(<ColumnMenuTable tableRef={tableRef} />);
            await waitForBatchedUpdatesWithAct();

            // When the user presses the Name heading
            fireEvent.press(screen.getByLabelText('Name'));

            // Then no menu opens, and the press sorts the column as before
            expect(screen.queryByLabelText('search.columnMenu.openMenu')).toBeNull();
            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'name', order: 'desc'});
        });
    });

    describe('sorting functionality', () => {
        it('should render sortable column headers', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    compareItems={props.compareItems}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            // Column headers should be rendered as buttons
            const nameHeader = screen.getByLabelText('Name');
            expect(nameHeader).toBeTruthy();

            const categoryHeader = screen.getByLabelText('Category');
            expect(categoryHeader).toBeTruthy();

            const valueHeader = screen.getByLabelText('Value');
            expect(valueHeader).toBeTruthy();
        });

        it('should toggle sort order through the relocated declared column header', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey>>();
            render(
                <Table<TestItem, TestColumnKey>
                    ref={tableRef}
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    compareItems={props.compareItems}
                >
                    <Table.ListHeader>
                        <Text testID="table-header-component">Page header</Text>
                    </Table.ListHeader>
                    <Table.Header testID="declared-table-header" />
                    <Table.Body />
                </Table>,
            );

            const nameHeader = within(screen.getByTestId('declared-table-header')).getByLabelText('Name');
            fireEvent.press(nameHeader);

            expect(tableRef.current?.getActiveSorting()).toEqual({columnKey: 'name', order: 'desc'});
            expect(tableRef.current?.getProcessedData().map((item) => item.name)).toEqual(['Eggplant', 'Date', 'Carrot', 'Banana', 'Apple']);
        });

        it('should allow pressing different column headers', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    compareItems={props.compareItems}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            // Press Name column
            fireEvent.press(screen.getByLabelText('Name'));

            // Then press Category column
            fireEvent.press(screen.getByLabelText('Category'));

            // Then press Value column
            fireEvent.press(screen.getByLabelText('Value'));

            // All columns should still be pressable
            expect(screen.getByLabelText('Name')).toBeTruthy();
            expect(screen.getByLabelText('Category')).toBeTruthy();
            expect(screen.getByLabelText('Value')).toBeTruthy();
        });

        it('should keep data unsorted when compareItems is not provided', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            // Press header
            fireEvent.press(screen.getByLabelText('Name'));

            // Data should still be in original order (unsorted)
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.getByTestId('row-2')).toBeTruthy();
        });
    });

    describe('compositional structure', () => {
        it('should throw error when columns are not provided', () => {
            const props = createDefaultProps();

            expect(() => {
                render(
                    <Table<TestItem, TestColumnKey>
                        data={props.data}
                        columns={[]}
                        renderItem={props.renderItem}
                        keyExtractor={props.keyExtractor}
                    >
                        <Table.Body />
                    </Table>,
                );
            }).toThrow('Table columns must be provided');
        });

        it('should work with only Body component', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should work with Header and Body', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Header />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByLabelText('Name')).toBeTruthy();
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should work with FilterBar and Body', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            expect(screen.getByTestId('search-input')).toBeTruthy();
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should work with all compositional components together', () => {
            const props = createDefaultProps();

            const filterConfig: FilterConfig = {
                category: {
                    label: 'test',
                    filterType: CONST.TABLES.FILTER_TYPE.SINGLE_SELECT,
                    options: [{label: 'All', value: 'all'}],
                },
            };

            render(
                <NavigationContainer>
                    <Table<TestItem, TestColumnKey>
                        data={props.data}
                        columns={props.columns}
                        renderItem={props.renderItem}
                        keyExtractor={props.keyExtractor}
                        isItemInSearch={props.isItemInSearch}
                        compareItems={props.compareItems}
                        filters={filterConfig}
                    >
                        <Table.FilterBar label="Search" />
                        <Table.Header />
                        <Table.Body />
                    </Table>
                </NavigationContainer>,
            );

            expect(screen.getByTestId('search-input')).toBeTruthy();
            expect(screen.getByLabelText('Name')).toBeTruthy();
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should allow custom component ordering', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.Header />
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            // All components should still render regardless of order
            expect(screen.getByLabelText('Name')).toBeTruthy();
            expect(screen.getByTestId('search-input')).toBeTruthy();
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });
    });

    describe('combined search and filter', () => {
        it('should apply both search and filter together', () => {
            const props = createDefaultProps();
            const tableRef = React.createRef<TableHandle<TestItem, TestColumnKey, 'category'>>();

            const filterConfig: FilterConfig<'category'> = {
                category: {
                    label: 'test',
                    filterType: CONST.TABLES.FILTER_TYPE.SINGLE_SELECT,
                    options: [
                        {label: 'All', value: 'all'},
                        {label: 'Fruit', value: 'fruit'},
                    ],
                },
            };

            const isItemInFilter: IsItemInFilterCallback<TestItem> = (item, filterValues) => {
                if (!filterValues || filterValues.length === 0 || filterValues.includes('all')) {
                    return true;
                }
                return filterValues.includes(item.category);
            };

            render(
                <NavigationContainer>
                    <Table<TestItem, TestColumnKey, 'category'>
                        ref={tableRef}
                        data={props.data}
                        columns={props.columns}
                        renderItem={props.renderItem}
                        keyExtractor={props.keyExtractor}
                        filters={filterConfig}
                        isItemInFilter={isItemInFilter}
                        isItemInSearch={props.isItemInSearch}
                    >
                        <Table.FilterBar label="Search" />
                        <Table.Body />
                    </Table>
                </NavigationContainer>,
            );

            act(() => {
                tableRef.current?.updateFilter({key: 'category', value: ['fruit']});
            });

            const searchInput = screen.getByTestId('search-input');

            // With 'fruit' filter and 'an' search, should match Banana
            fireEvent.changeText(searchInput, 'an');

            // Banana (fruit, contains 'an') should be visible
            expect(screen.getByTestId('row-2')).toBeTruthy();

            // Carrot (vegetable) should not be visible (filtered out)
            expect(screen.queryByTestId('row-3')).toBeNull();

            // Eggplant (vegetable, contains 'an') should not be visible (filtered out)
            expect(screen.queryByTestId('row-5')).toBeNull();
        });
    });

    describe('performance and edge cases', () => {
        it('should handle large datasets', () => {
            const largeData: TestItem[] = Array.from({length: 100}, (_, i) => ({
                keyForList: String(i + 1),
                id: String(i + 1),
                name: `Item ${i + 1}`,
                category: i % 2 === 0 ? 'fruit' : 'vegetable',
                value: i * 10,
            }));

            const props = createDefaultProps();

            render(
                <Table<TestItem, TestColumnKey>
                    data={largeData}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                >
                    <Table.Body />
                </Table>,
            );

            // First item should be rendered
            expect(screen.getByTestId('row-1')).toBeTruthy();
        });

        it('should handle special characters in search', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');

            // Search with special characters should not crash
            fireEvent.changeText(searchInput, '!@#$%^&*()');

            // No items should match, but app should not crash
            expect(screen.queryByTestId('row-1')).toBeNull();
        });

        it('should handle whitespace-only search', () => {
            const props = createDefaultProps();
            render(
                <Table<TestItem, TestColumnKey>
                    data={props.data}
                    columns={props.columns}
                    renderItem={props.renderItem}
                    keyExtractor={props.keyExtractor}
                    isItemInSearch={props.isItemInSearch}
                >
                    <Table.FilterBar label="Search" />
                    <Table.Body />
                </Table>,
            );

            const searchInput = screen.getByTestId('search-input');

            // Whitespace-only search should be treated as empty (all items visible)
            fireEvent.changeText(searchInput, '   ');

            // All items should remain visible with whitespace-only search
            expect(screen.getByTestId('row-1')).toBeTruthy();
            expect(screen.getByTestId('row-2')).toBeTruthy();
        });
    });

    describe('row selection (shift+click)', () => {
        const renderSelectableRow = ({item, index}: ListRenderItemInfo<TestItem>) => (
            <Table.Row
                interactive
                rowIndex={index}
                disabled={item.disabled}
                accessibilityLabel={item.name}
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            >
                <Text testID={`name-${item.id}`}>{item.name}</Text>
            </Table.Row>
        );

        function ControlledSelectableTable({data = mockData, initialSelected = [], showSearch = false}: {data?: TestItem[]; initialSelected?: string[]; showSearch?: boolean}) {
            const [selectedKeys, setSelectedKeys] = React.useState<string[]>(initialSelected);
            const props = createDefaultProps();
            return (
                <View>
                    <Text testID="selected-keys">{[...selectedKeys].sort().join(',')}</Text>
                    <Table<TestItem, TestColumnKey>
                        data={data}
                        columns={props.columns}
                        renderItem={renderSelectableRow}
                        keyExtractor={props.keyExtractor}
                        compareItems={props.compareItems}
                        selectionEnabled
                        selectedKeys={selectedKeys}
                        isItemInSearch={props.isItemInSearch}
                        onRowSelectionChange={setSelectedKeys}
                    >
                        {showSearch && <Table.FilterBar label="Search" />}
                        <Table.Header />
                        <Table.Body />
                    </Table>
                </View>
            );
        }

        const pressRow = (index: number, shiftKey = false) => {
            const checkbox = screen.getAllByLabelText(ROW_CHECKBOX_LABEL).at(index);
            if (!checkbox) {
                throw new Error(`No selectable row at index ${index}`);
            }
            fireEvent.press(checkbox, shiftKey ? {shiftKey: true} : undefined);
        };

        it('should select the range between a clicked anchor and a shift+clicked row', () => {
            render(<ControlledSelectableTable />);

            pressRow(0);
            pressRow(3, true);

            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,3,4$/);
        });

        it('should move the range endpoint on a consecutive shift+click, deselecting rows that fall out of the range', () => {
            render(<ControlledSelectableTable />);

            pressRow(0);
            pressRow(4, true);
            pressRow(2, true);

            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,3$/);
        });

        it('should range-select when the press event carries shiftKey only on nativeEvent', () => {
            render(<ControlledSelectableTable />);

            pressRow(0);
            const checkbox = screen.getAllByLabelText(ROW_CHECKBOX_LABEL).at(3);
            if (!checkbox) {
                throw new Error('No selectable row at index 3');
            }
            fireEvent.press(checkbox, {nativeEvent: {shiftKey: true}});

            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,3,4$/);
        });

        it('should select from the first selectable row when shift+click is the first action', () => {
            render(<ControlledSelectableTable />);

            pressRow(2, true);

            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,3$/);
        });

        it('should collapse the selection when Select All is followed by a shift+click', () => {
            render(<ControlledSelectableTable />);

            fireEvent.press(screen.getByLabelText('workspace.common.selectAll'));
            pressRow(2, true);

            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,3$/);
        });

        it('should range over the rows in their new order when the table is re-sorted mid-range', () => {
            render(<ControlledSelectableTable />);

            // Given Apple clicked and a range shift+clicked to Carrot, in the order Apple, Banana, Carrot, Date, Eggplant
            pressRow(0);
            pressRow(2, true);

            // When the table is sorted by value (Banana, Date, Apple, Eggplant, Carrot) and the range is shift+clicked to Eggplant
            fireEvent.press(screen.getByLabelText('Value'));
            pressRow(3, true);

            // Then the range runs from Apple to Eggplant as they now sit, so Date stays unchecked, Carrot is given back and Banana stays checked
            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,5$/);
        });

        it('should anchor a plain click on the row it hit after the table is re-sorted', () => {
            render(<ControlledSelectableTable />);

            // Given the table sorted by value, so the rows sit as Banana, Date, Apple, Eggplant, Carrot
            fireEvent.press(screen.getByLabelText('Value'));

            // When Date is clicked and Eggplant shift+clicked
            pressRow(1);
            pressRow(3, true);

            // Then the range is Date, Apple and Eggplant, so the index Table hands the range code follows the rows as they are now sorted
            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,4,5$/);
        });

        it('should exclude disabled rows from the range', () => {
            const dataWithDisabledRow = mockData.map((item, index) => (index === 2 ? {...item, disabled: true} : item));
            render(<ControlledSelectableTable data={dataWithDisabledRow} />);

            pressRow(0);
            pressRow(4, true);

            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^1,2,4,5$/);
        });

        it('should clear the selection when the search string changes', () => {
            render(<ControlledSelectableTable showSearch />);

            pressRow(0);
            pressRow(2);
            fireEvent.changeText(screen.getByTestId('search-input'), 'no matching row');
            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^$/);
        });

        it('should not report a selection change when the search string changes with nothing selected', () => {
            // Given a controlled table with no selected rows, where each selection callback would hand the page a new array
            const onRowSelectionChange = jest.fn();
            function EmptySelectionTable() {
                const props = createDefaultProps();
                return (
                    <Table<TestItem, TestColumnKey>
                        data={mockData}
                        columns={props.columns}
                        renderItem={renderSelectableRow}
                        keyExtractor={props.keyExtractor}
                        compareItems={props.compareItems}
                        selectionEnabled
                        selectedKeys={[]}
                        isItemInSearch={props.isItemInSearch}
                        onRowSelectionChange={onRowSelectionChange}
                    >
                        <Table.FilterBar label="Search" />
                        <Table.Header />
                        <Table.Body />
                    </Table>
                );
            }
            render(<EmptySelectionTable />);
            onRowSelectionChange.mockClear();

            // When the user types in the search
            fireEvent.changeText(screen.getByTestId('search-input'), 'veg');

            // Then the page is not handed a new empty array, which would render the table a second time per keystroke
            expect(onRowSelectionChange).not.toHaveBeenCalled();
        });

        it('should clear a Select All made inside a search once the search string is cleared', () => {
            render(<ControlledSelectableTable showSearch />);

            // Narrow the list to the two vegetables, then select every visible row
            fireEvent.changeText(screen.getByTestId('search-input'), 'vegetable');
            fireEvent.press(screen.getByLabelText('workspace.common.selectAll'));
            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^3,5$/);

            fireEvent.changeText(screen.getByTestId('search-input'), '');
            expect(screen.getByTestId('selected-keys')).toHaveTextContent(/^$/);
        });
    });
});
