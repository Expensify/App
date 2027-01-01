/** Captures live Insights content without depending on WebGL's discarded drawing buffers. */
import CONST from '@src/CONST';

import type {ISkiaViewApiWeb} from 'react-native-skia/lib/module/specs/NativeSkiaModule.web';

import {INSIGHTS_EXPORT_SCALE} from './types';

async function captureInsightsSections(elements: HTMLElement[], backgroundColor: string) {
    const {domToCanvas} = await import('modern-screenshot');
    await document.fonts.ready;
    const bounds = elements.map((element) => element.getBoundingClientRect());

    if (elements.some((element) => element.querySelector('canvas'))) {
        // Skia redraws in a microtask. Read the buffers before the browser discards them again.
        const skia = (globalThis as typeof globalThis & {SkiaViewApi?: ISkiaViewApiWeb}).SkiaViewApi;
        for (const view of Object.values(skia?.views ?? {})) {
            view.redraw();
        }
        await Promise.resolve();
    }
    const chartImages = elements.map((element) =>
        Array.from(element.querySelectorAll('canvas, img'), (node) => {
            if (!(node instanceof HTMLCanvasElement)) {
                return undefined;
            }
            const {width, height} = node.getBoundingClientRect();
            return {src: node.toDataURL(CONST.IMAGE_FILE_FORMAT.PNG), width, height};
        }),
    );

    const captures = await Promise.all(
        elements.map((element, index) =>
            domToCanvas(element, {
                scale: INSIGHTS_EXPORT_SCALE,
                backgroundColor,
                onCloneNode: (elementClone) => {
                    if (!(elementClone instanceof HTMLElement)) {
                        throw new Error('Insights content could not be cloned');
                    }
                    // The renderer turns canvases into images. Count avatars too so chart indices stay aligned.
                    const clonedImages = elementClone.querySelectorAll('canvas, img');
                    for (const [imageIndex, chartImage] of (chartImages.at(index) ?? []).entries()) {
                        if (!chartImage) {
                            continue;
                        }
                        const canvas = clonedImages.item(imageIndex);
                        if (!(canvas instanceof HTMLElement)) {
                            throw new Error('Insights charts changed during capture');
                        }
                        const image = elementClone.ownerDocument.createElement('img');
                        image.style.cssText = canvas.style.cssText;
                        // Images have different intrinsic dimensions from canvases; keep the measured CSS size so the clone cannot reflow.
                        image.style.width = `${chartImage.width}px`;
                        image.style.height = `${chartImage.height}px`;
                        image.src = chartImage.src;
                        canvas.replaceWith(image);
                    }
                },
            }),
        ),
    );
    return {bounds, captures};
}

function encodeInsightsPNG(canvas: HTMLCanvasElement): Promise<Blob> {
    return new Promise((resolve, reject) => {
        canvas.toBlob((image) => (image ? resolve(image) : reject(new Error('Could not encode Insights image'))), CONST.IMAGE_FILE_FORMAT.PNG);
    });
}

export {captureInsightsSections, encodeInsightsPNG};
