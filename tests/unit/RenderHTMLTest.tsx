import {render} from '@testing-library/react-native';

import BaseHTMLEngineProvider from '@components/HTMLEngineProvider/BaseHTMLEngineProvider';
import HTMLRenderersContext from '@components/HTMLEngineProvider/HTMLRenderersContext';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import React from 'react';
import {View} from 'react-native';

jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: 400}));
const mockInheritedDefaultTextProps = {selectable: false, textBreakStrategy: 'simple'};
const mockInheritedDefaultViewProps = {testID: 'html-view'};
const mockInheritedRenderersProps = {
    a: {onPress: jest.fn(), enableCache: false},
    // eslint-disable-next-line @typescript-eslint/naming-convention -- HTML tag names require hyphens.
    'concierge-link': {onPress: jest.fn()},
};
let mockConfigProps:
    | {
          defaultTextProps?: {selectable?: boolean; textBreakStrategy?: string};
          defaultViewProps?: {testID?: string};
          enableExperimentalBRCollapsing?: boolean;
          renderers?: Record<string, unknown>;
          renderersProps?: {a?: {onPress?: unknown; enableCache?: boolean}} & Partial<Record<'concierge-link', {onPress?: unknown}>>;
      }
    | undefined;
jest.mock('@native-html/render', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View: MockView} = require('react-native');
    return {
        HTMLContentModel: {block: 'block', mixed: 'mixed', none: 'none', textual: 'textual'},
        HTMLElementModel: {fromCustomModel: (model: unknown) => model},
        TRenderEngineProvider: ({children}: {children: React.ReactNode}) => children,
        RenderHTMLConfigProvider: ({children, ...configProps}: {children: React.ReactNode}) => {
            mockConfigProps = configProps;
            return children;
        },
        RenderHTMLSource: () => <MockView />,
        useSharedProps: () => ({
            defaultTextProps: mockInheritedDefaultTextProps,
            defaultViewProps: mockInheritedDefaultViewProps,
            enableExperimentalBRCollapsing: true,
        }),
        useRendererProps: (tagName: keyof typeof mockInheritedRenderersProps) => mockInheritedRenderersProps[tagName],
    };
});

const mockUseHasTextAncestor = jest.fn(() => false);
jest.mock('@hooks/useHasTextAncestor', () => () => mockUseHasTextAncestor());

describe('RenderHTML', () => {
    beforeEach(() => {
        mockConfigProps = undefined;
        mockUseHasTextAncestor.mockReturnValue(false);
    });

    it('throws when rendered inside a Text ancestor', () => {
        mockUseHasTextAncestor.mockReturnValue(true);
        expect(() =>
            render(
                <Text>
                    <RenderHTML html="<p>test</p>" />
                </Text>,
            ),
        ).toThrow('RenderHTML must not be rendered inside a <Text> component');
    });

    it('does not throw when rendered outside a Text ancestor', () => {
        mockUseHasTextAncestor.mockReturnValue(false);
        expect(() =>
            render(
                <View>
                    <RenderHTML html="<p>test</p>" />
                </View>,
            ),
        ).not.toThrow();
    });

    it('enables selection while preserving inherited HTML configuration', () => {
        // Given the renderer registry that BaseHTMLEngineProvider puts in HTMLRenderersContext
        const registry = {emoji: () => null};

        // When selectable HTML is rendered under it
        render(
            <HTMLRenderersContext.Provider value={registry}>
                <RenderHTML
                    html="<strong>test</strong>"
                    isSelectable
                />
            </HTMLRenderersContext.Provider>,
        );

        // Then the nested config provider keeps the inherited config and gets the same registry, because it replaces the parent's renderers wholesale
        expect(mockConfigProps).toEqual(
            expect.objectContaining({
                defaultTextProps: expect.objectContaining({selectable: true, textBreakStrategy: 'simple'}),
                defaultViewProps: mockInheritedDefaultViewProps,
                enableExperimentalBRCollapsing: true,
            }),
        );
        expect(mockConfigProps?.renderers).toBe(registry);
    });

    it('gives selectable HTML the app renderer registry from BaseHTMLEngineProvider', () => {
        // Given selectable HTML rendered inside the real app HTML provider
        // When the nested config provider for selectable HTML mounts
        render(
            <BaseHTMLEngineProvider>
                <RenderHTML
                    html="<strong>test</strong>"
                    isSelectable
                />
            </BaseHTMLEngineProvider>,
        );

        // Then it gets the app's custom renderers, because without them mentions and emoji in selectable HTML would render as plain tags
        expect(mockConfigProps?.defaultTextProps).toMatchObject({selectable: true});
        expect(mockConfigProps?.renderers).toHaveProperty('mention-user');
        expect(mockConfigProps?.renderers).toHaveProperty('emoji');
    });

    it('preserves the existing renderer path when handling link presses', () => {
        const onLinkPress = jest.fn();

        render(
            <RenderHTML
                html='<a href="https://example.com">test</a>'
                onLinkPress={onLinkPress}
            />,
        );

        expect(mockConfigProps?.renderersProps?.a?.onPress).toBe(onLinkPress);
        expect(mockConfigProps?.renderers).not.toHaveProperty('a');
        expect(mockConfigProps?.renderers).toHaveProperty('bullet-item');
    });

    it('preserves inherited renderers and configuration when overriding anchor presses', () => {
        // Given the full app registry, including mentions and a custom anchor renderer
        const onLinkPress = jest.fn();

        // When a caller overrides anchor presses and explicitly disables selection
        render(
            <BaseHTMLEngineProvider>
                <RenderHTML
                    html='<mention-user accountID="2"></mention-user>'
                    onLinkPress={onLinkPress}
                    isSelectable={false}
                />
            </BaseHTMLEngineProvider>,
        );

        // Then only the anchor renderer is omitted, so mentions work and the built-in anchor can invoke the callback
        expect(mockConfigProps?.renderers).toHaveProperty('mention-user');
        expect(mockConfigProps?.renderers).toHaveProperty('mention-report');
        expect(mockConfigProps?.renderers).toHaveProperty('emoji');
        expect(mockConfigProps?.renderers).not.toHaveProperty('a');
        expect(mockConfigProps?.defaultTextProps).toMatchObject({selectable: false, textBreakStrategy: 'simple'});
        expect(mockConfigProps?.defaultViewProps).toBe(mockInheritedDefaultViewProps);
        expect(mockConfigProps?.enableExperimentalBRCollapsing).toBe(true);
        expect(mockConfigProps?.renderersProps?.a).toMatchObject({onPress: onLinkPress, enableCache: false});
        expect(mockConfigProps?.renderersProps?.['concierge-link']).toBe(mockInheritedRenderersProps['concierge-link']);
    });

    it('keeps the custom anchor renderer when only concierge presses are overridden', () => {
        // Given an inherited registry and anchor handler that other HTML consumers still need
        const registry = {
            a: () => null,
            // eslint-disable-next-line @typescript-eslint/naming-convention -- HTML tag names require hyphens.
            'mention-user': () => null,
        };
        const onConciergeLinkPress = jest.fn();

        // When only the concierge handler is overridden
        render(
            <HTMLRenderersContext.Provider value={registry}>
                <RenderHTML
                    html="<concierge-link>Concierge</concierge-link>"
                    onConciergeLinkPress={onConciergeLinkPress}
                />
            </HTMLRenderersContext.Provider>,
        );

        // Then the anchor and inherited props survive, without mutating the shared registry or handlers
        expect(mockConfigProps?.renderers?.a).toBe(registry.a);
        expect(mockConfigProps?.renderers?.['mention-user']).toBe(registry['mention-user']);
        expect(mockConfigProps?.renderersProps?.a).toBe(mockInheritedRenderersProps.a);
        expect(mockConfigProps?.renderersProps?.['concierge-link']?.onPress).toBe(onConciergeLinkPress);
        expect(mockInheritedRenderersProps['concierge-link'].onPress).not.toBe(onConciergeLinkPress);
        expect(registry).toHaveProperty('a');
    });

    it.each([false, true])('supports message-specific renderers without mutating inherited anchors (custom press handler: %s)', (overridePress) => {
        // Given a shared registry and a message that needs its own anchor renderer
        const registry = {a: () => null, emoji: () => null};
        const customRenderers = {a: () => null};
        const onLinkPress = overridePress ? jest.fn() : undefined;

        // When the message overrides anchors, with or without a custom press handler
        render(
            <HTMLRenderersContext.Provider value={registry}>
                <RenderHTML
                    html='<a href="https://example.com">test</a>'
                    customRenderers={customRenderers}
                    onLinkPress={onLinkPress}
                />
            </HTMLRenderersContext.Provider>,
        );

        // Then its explicit renderer wins, and sibling messages keep the inherited anchor and emoji renderer
        expect(mockConfigProps?.renderers?.a).toBe(customRenderers.a);
        expect(mockConfigProps?.renderers?.emoji).toBe(registry.emoji);
        expect(mockConfigProps?.renderersProps?.a?.onPress).toBe(onLinkPress ?? mockInheritedRenderersProps.a.onPress);
        expect(registry.a).not.toBe(customRenderers.a);
    });
});
