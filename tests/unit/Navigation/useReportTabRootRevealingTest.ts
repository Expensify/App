import {renderHook} from '@testing-library/react-native';

import TabRootRevealingContext from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/TabRootRevealingContext';
// The iOS variant is the only one that reports anything, the others are no-ops.
import useReportTabRootRevealing from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useReportTabRootRevealing/index.ios';
import type UseReportTabRootRevealing from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/useReportTabRootRevealing/types';

import SCREENS from '@src/SCREENS';

import React from 'react';

let mockDoesTabBarJoinStackTransitions = true;
jest.mock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/doesTabBarJoinStackTransitions', () => ({
    __esModule: true,
    get default() {
        return mockDoesTabBarJoinStackTransitions;
    },
}));

type Listener = (event: {data?: {closing?: boolean}}) => void;

type FakeNavigation = {
    listeners: Record<string, Listener>;
    unsubscribe: jest.Mock;
    addListener: jest.Mock;
};

type Route = {key: string; name: string};

function createNavigation(): FakeNavigation {
    const navigation: FakeNavigation = {listeners: {}, unsubscribe: jest.fn(), addListener: jest.fn()};
    navigation.addListener.mockImplementation((eventName: string, listener: Listener) => {
        navigation.listeners[eventName] = listener;
        return navigation.unsubscribe;
    });
    return navigation;
}

function renderReporting(routes: Route[], navigations: Record<string, FakeNavigation>) {
    const setIsRevealing = jest.fn();
    const wrapper = ({children}: {children: React.ReactNode}) => React.createElement(TabRootRevealingContext.Provider, {value: setIsRevealing}, children);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the fake navigation only implements `addListener`, which is all the hook uses
    const descriptors = Object.fromEntries(Object.entries(navigations).map(([key, navigation]) => [key, {navigation}])) as unknown as Parameters<UseReportTabRootRevealing>[1];
    const result = renderHook(({stackRoutes}: {stackRoutes: Route[]}) => useReportTabRootRevealing({routes: stackRoutes}, descriptors), {
        initialProps: {stackRoutes: routes},
        wrapper,
    });
    return {...result, setIsRevealing};
}

const inbox: Route = {key: 'inbox', name: SCREENS.INBOX};
const chat: Route = {key: 'chat', name: SCREENS.REPORT};
const otherChat: Route = {key: 'otherChat', name: SCREENS.REPORT};

describe('useReportTabRootRevealing (iOS)', () => {
    beforeEach(() => {
        mockDoesTabBarJoinStackTransitions = true;
    });

    it('reports nothing on an iOS whose tab bar stays out of the stack transitions', () => {
        // Given an iOS before 26, where the bar is drawn above every screen once it is shown, and a chat over the Inbox root
        mockDoesTabBarJoinStackTransitions = false;
        const root = createNavigation();
        const top = createNavigation();
        renderReporting([inbox, chat], {inbox: root, chat: top});

        // When the stack is rendered
        // Then it does not listen to its screens, so a swipe back never shows the bar over the chat that is still leaving
        expect(root.addListener).not.toHaveBeenCalled();
        expect(top.addListener).not.toHaveBeenCalled();
    });

    it('reports the tab root coming back into view once the screen on top starts leaving', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root
        const root = createNavigation();
        const top = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: top});

        // When the chat starts leaving and the root starts appearing, as at the start of the swipe-back gesture
        top.listeners.transitionStart({data: {closing: true}});
        root.listeners.transitionStart({data: {closing: false}});

        // Then the tab navigator learns about it before the navigation state changes
        expect(setIsRevealing).toHaveBeenCalledWith(true);
    });

    it('ignores the root appearing while the screen on top is not leaving', () => {
        // Given a tab whose stack has just pushed a chat over the Inbox root, with a modal above the tab being dismissed
        const root = createNavigation();
        const top = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: top});

        // When the root reports appearing from under the modal and the chat reports its own push, as when a group chat
        // is created from the start chat modal
        root.listeners.transitionStart({data: {closing: false}});
        top.listeners.transitionStart({data: {closing: false}});

        // Then nothing is reported, since no pop is bringing the root back and the tab bar would stay over the chat
        expect(setIsRevealing).not.toHaveBeenCalled();
    });

    it('ignores the root appearing after the screen on top finished leaving for a screen that covered the stack', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root
        const root = createNavigation();
        const top = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: top});

        // When a screen opened above the tab covers the chat, and the root reports appearing only later
        top.listeners.transitionStart({data: {closing: true}});
        top.listeners.transitionEnd({data: {closing: true}});
        root.listeners.transitionStart({data: {closing: false}});

        // Then nothing is reported, because the chat left for the covering screen and not for the root
        expect(setIsRevealing).not.toHaveBeenCalled();
    });

    it('ignores the root starting to leave', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root
        const root = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: createNavigation()});

        // When the root starts leaving, as on a push, which the navigation state already reports
        root.listeners.transitionStart({data: {closing: true}});

        // Then nothing is reported
        expect(setIsRevealing).not.toHaveBeenCalled();
    });

    it('reports a cancelled swipe back through the screen that stays on top', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root, with a swipe back in progress
        const root = createNavigation();
        const top = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: top});
        top.listeners.transitionStart({data: {closing: true}});

        // When the swipe-back gesture is cancelled, which RNScreens reports only to the top screen
        top.listeners.gestureCancel({});

        // Then the root no longer counts as coming back
        expect(setIsRevealing).toHaveBeenCalledWith(false);

        // When the root then reports appearing for another reason
        setIsRevealing.mockClear();
        root.listeners.transitionStart({data: {closing: false}});

        // Then nothing is reported, because the cancelled gesture no longer counts as the chat leaving
        expect(setIsRevealing).not.toHaveBeenCalled();
    });

    it('stops revealing once the root finished leaving', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root
        const root = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: createNavigation()});

        // When the root finishes leaving, as at the end of a push, and when it finishes appearing, as at the end of a
        // swipe back
        root.listeners.transitionEnd({data: {closing: true}});
        root.listeners.transitionEnd({data: {closing: false}});

        // Then only the root that left ends the reveal, so a reveal that something reported by mistake cannot keep the tab
        // bar over the chat, while the end of a swipe back leaves the bar shown until the navigation state reaches the root
        expect(setIsRevealing).toHaveBeenCalledTimes(1);
        expect(setIsRevealing).toHaveBeenCalledWith(false);
    });

    it('stops revealing once the screen on top finished appearing', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root
        const top = createNavigation();
        const {setIsRevealing} = renderReporting([inbox, chat], {inbox: createNavigation(), chat: top});

        // When the chat finishes leaving, as at the end of a swipe back, and when it finishes appearing, as at the end of
        // its push
        top.listeners.transitionEnd({data: {closing: true}});
        top.listeners.transitionEnd({data: {closing: false}});

        // Then only the chat that is back over the root ends the reveal
        expect(setIsRevealing).toHaveBeenCalledTimes(1);
        expect(setIsRevealing).toHaveBeenCalledWith(false);
    });

    it('ignores the root appearing after another screen replaced the one that was leaving', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root, with the chat reported as leaving
        const root = createNavigation();
        const top = createNavigation();
        const {rerender, setIsRevealing} = renderReporting([inbox, chat], {inbox: root, chat: top, otherChat: createNavigation()});
        top.listeners.transitionStart({data: {closing: true}});

        // When another chat replaces it on top and the root then reports appearing
        rerender({stackRoutes: [inbox, otherChat]});
        root.listeners.transitionStart({data: {closing: false}});

        // Then nothing is reported, because the screen now on top never started leaving
        expect(setIsRevealing).not.toHaveBeenCalled();
    });

    it('ignores a stack whose root is not a tab root', () => {
        // Given a stack whose root is a pushed screen, not the root view of a tab
        const root = createNavigation();
        const top = createNavigation();

        // When the stack renders
        renderReporting([chat, otherChat], {chat: root, otherChat: top});

        // Then it listens to nothing, since the tab bar never shows over it
        expect(root.addListener).not.toHaveBeenCalled();
        expect(top.addListener).not.toHaveBeenCalled();
    });

    it('stops listening when the top screen changes and when it unmounts', () => {
        // Given a tab whose stack has a chat pushed over the Inbox root
        const root = createNavigation();
        const top = createNavigation();
        const {rerender, unmount} = renderReporting([inbox, chat], {inbox: root, chat: top, otherChat: createNavigation()});

        // When another chat replaces the one on top
        rerender({stackRoutes: [inbox, otherChat]});

        // Then the screen that left is no longer listened to, for any of its three events
        expect(top.unsubscribe).toHaveBeenCalledTimes(3);
        expect(root.unsubscribe).not.toHaveBeenCalled();

        // When the stack unmounts
        unmount();

        // Then the root is no longer listened to either, for both of its events
        expect(root.unsubscribe).toHaveBeenCalledTimes(2);
    });
});
