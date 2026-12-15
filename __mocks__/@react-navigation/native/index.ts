import type * as ReactNavigation from '@react-navigation/native';

import {useEffect} from 'react';

import createAddListenerMock from '../../../tests/utils/createAddListenerMock';

const isJestEnv = process.env.NODE_ENV === 'test';

const realReactNavigation = isJestEnv ? jest.requireActual<typeof ReactNavigation>('@react-navigation/native') : undefined;
if (!realReactNavigation) {
    // Outside Jest the module still loads, as before, but none of its exports are read
    require('@react-navigation/native');
}

const useIsFocused = realReactNavigation ? realReactNavigation.useIsFocused : () => true;
const useTheme = realReactNavigation ? realReactNavigation.useTheme : () => ({});
const useLocale = realReactNavigation ? realReactNavigation.useTheme : () => ({});

const {triggerTransitionEnd, addListener} = isJestEnv
    ? createAddListenerMock()
    : {
          triggerTransitionEnd: () => {},
          addListener: () => {},
      };

const navigationMock = {
    navigate: () => {},
    getState: () => ({routes: []}),
    isFocused: () => true,
    addListener,
};

const useNavigation = realReactNavigation ? realReactNavigation.useNavigation : () => navigationMock;

type NativeNavigationMock = typeof ReactNavigation & {
    triggerTransitionEnd: () => void;
};

const Link = realReactNavigation ? realReactNavigation.Link : () => null;
const LinkingContext = realReactNavigation ? realReactNavigation.LinkingContext : () => null;
const NavigationContainer = realReactNavigation ? realReactNavigation.NavigationContainer : () => null;
const ServerContainer = realReactNavigation ? realReactNavigation.ServerContainer : () => null;
const DarkTheme = realReactNavigation ? realReactNavigation.DarkTheme : {};
const DefaultTheme = realReactNavigation ? realReactNavigation.DefaultTheme : {};
const ThemeProvider = realReactNavigation ? realReactNavigation.ThemeProvider : () => null;
const useLinkBuilder = realReactNavigation ? realReactNavigation.useLinkBuilder : () => null;
const useLinkProps = realReactNavigation ? realReactNavigation.useLinkProps : () => null;
const useLinkTo = realReactNavigation ? realReactNavigation.useLinkTo : () => null;
const useScrollToTop = realReactNavigation ? realReactNavigation.useScrollToTop : () => null;
const useRoute = realReactNavigation ? realReactNavigation.useRoute : () => ({params: {}});
// Run callback in useEffect (like real useFocusEffect), not synchronously during render
const useFocusEffect = realReactNavigation
    ? realReactNavigation.useFocusEffect
    : (callback: () => (() => void) | void) => {
          useEffect(() => callback(), [callback]);
      };
const usePreventRemove = isJestEnv ? jest.fn() : () => {};
const useNavigationState = realReactNavigation ? realReactNavigation.useNavigationState : () => {};

export * from '@react-navigation/core';
export {
    // Overridden modules
    useIsFocused,
    useTheme,
    useNavigation,
    useNavigationState,
    useLocale,

    // Theme modules are left alone
    Link,
    LinkingContext,
    NavigationContainer,
    ServerContainer,
    DarkTheme,
    DefaultTheme,
    ThemeProvider,
    triggerTransitionEnd,
    useLinkBuilder,
    useLinkProps,
    useLinkTo,
    useScrollToTop,
    useRoute,
    useFocusEffect,
    usePreventRemove,
};

export type {NativeNavigationMock};
