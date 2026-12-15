import {expect, test} from 'bun:test';

import type {Asset, Compilation, CompilationParams, Compiler} from '@rspack/core';

import RspackPreloadPlugin from '../../config/rsbuild/RspackPreloadPlugin';
import createMock from '../utils/createMock';

type Tag = {tagName: string; attributes: Record<string, unknown>; innerHTML?: string};
type TagsData = {assetTags: {styles: Tag[]; scripts: Tag[]; meta: Tag[]}};

/** Runs the plugin's alterAssetTags hook against a build that emitted `assets`, and returns the resulting head tags. */
function runPlugin(options: {rel: string; as: string; fileWhitelist: RegExp[]; deferred?: boolean}, assets: string[]): Tag[] {
    let alterAssetTags: ((data: TagsData) => TagsData) | undefined;
    const compilation = createMock<Compilation>({outputOptions: {publicPath: '/'}, getAssets: () => assets.map((name) => createMock<Asset>({name}))});
    const htmlPlugin = {getCompilationHooks: () => ({alterAssetTags: {tap: (_name: string, callback: (data: TagsData) => TagsData) => (alterAssetTags = callback)}})};
    const compiler = createMock<Compiler>({hooks: {compilation: {tap: (_options, callback) => callback(compilation, createMock<CompilationParams>({}))}}});
    new RspackPreloadPlugin({...options, htmlPlugin}).apply(compiler);
    const existing: Tag = {tagName: 'link', attributes: {rel: 'stylesheet', href: '/app.css'}};
    return alterAssetTags?.({assetTags: {styles: [existing], scripts: [], meta: []}}).assetTags.styles ?? [];
}

const ASSETS = ['main-0123456789abcdef.bundle.js', 'heicTo-0123456789abcdef.bundle.js', 'pdf.worker.min.0123456789.js', 'pdf.worker.min.0123456789.js.map'];
const WHITELIST = [/^pdf\.worker\.min\.[0-9a-f]+\.js$/, /^heicTo(-[0-9a-f]+)?\.bundle\.js$/];

test('adds prefetch links to the head', () => {
    // Given whitelisted files
    // When the plugin runs
    const tags = runPlugin({rel: 'prefetch', as: 'script', fileWhitelist: WHITELIST}, ASSETS);

    // Then each gets a head link, source maps excluded
    expect(tags.map((tag) => tag.attributes.href)).toEqual(['/heicTo-0123456789abcdef.bundle.js', '/pdf.worker.min.0123456789.js', '/app.css']);
});

test('puts deferred links in an inert template instead of the head', () => {
    // Given whitelisted files
    // When the plugin runs with `deferred`
    const tags = runPlugin({rel: 'prefetch', as: 'script', fileWhitelist: WHITELIST, deferred: true}, ASSETS);

    // Then the links go into an inert template, not the head
    expect(tags.filter((tag) => tag.tagName === 'link').map((tag) => tag.attributes.href)).toEqual(['/app.css']);
    const template = tags.find((tag) => tag.tagName === 'template');
    expect(template?.attributes['data-deferred-prefetch']).toBe(true);
    expect(template?.innerHTML).toBe('<link rel="prefetch" as="script" href="/heicTo-0123456789abcdef.bundle.js"><link rel="prefetch" as="script" href="/pdf.worker.min.0123456789.js">');
});
