import {getOdometerImageUri} from '@libs/OdometerUtils';
import ReceiptStorage from '@libs/ReceiptStorage';
import {logReceiptAdoptFailed} from '@libs/telemetry/ReceiptObservability';

import type {FileObject} from '@src/types/utils/Attachment';

import ReactNativeBlobUtil from 'react-native-blob-util';
import {ImageFormat, Skia} from 'react-native-skia';

import STITCHED_ODOMETER_FILENAME_PREFIX from './constants';
import calculateStitchLayout from './stitchLayout';

async function stitchOdometerImages(image1: FileObject | string | undefined, image2: FileObject | string | undefined, signal?: AbortSignal): Promise<FileObject | null> {
    const source1 = getOdometerImageUri(image1);
    const source2 = getOdometerImageUri(image2);

    if (!source1 || !source2) {
        return null;
    }

    let skImage1 = null;
    let skImage2 = null;
    let surface = null;
    let snapshot = null;

    try {
        const [buffer1, buffer2] = await Promise.all([fetch(source1).then((r) => r.arrayBuffer()), fetch(source2).then((r) => r.arrayBuffer())]);

        if (signal?.aborted) {
            return null;
        }

        skImage1 = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(buffer1)));
        skImage2 = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBytes(new Uint8Array(buffer2)));

        if (!skImage1 || !skImage2) {
            throw new Error('Failed to decode odometer images');
        }

        const {width, height, img1Dest, img2Dest} = calculateStitchLayout(skImage1.width(), skImage1.height(), skImage2.width(), skImage2.height());

        surface = Skia.Surface.MakeOffscreen(width, height);
        if (!surface) {
            throw new Error('Failed to create Skia surface');
        }

        const canvas = surface.getCanvas();
        const paint = Skia.Paint();
        canvas.drawImageRect(skImage1, Skia.XYWHRect(0, 0, skImage1.width(), skImage1.height()), Skia.XYWHRect(img1Dest.x, img1Dest.y, img1Dest.w, img1Dest.h), paint);
        canvas.drawImageRect(skImage2, Skia.XYWHRect(0, 0, skImage2.width(), skImage2.height()), Skia.XYWHRect(img2Dest.x, img2Dest.y, img2Dest.w, img2Dest.h), paint);
        surface.flush();

        snapshot = surface.makeImageSnapshot();
        const base64 = snapshot.encodeToBase64(ImageFormat.JPEG, 100);

        const filename = `${STITCHED_ODOMETER_FILENAME_PREFIX}_${Date.now()}.jpg`;
        const tempPath = `${ReactNativeBlobUtil.fs.dirs.TemporaryDir}/${filename}`;
        await ReactNativeBlobUtil.fs.writeFile(tempPath, base64, 'base64');

        // The upload can flush hours after an offline capture, long after the OS may have evicted the
        // temp directory, so the stitched output has to live in durable receipt storage.
        const uri = await ReceiptStorage.adopt(`file://${tempPath}`, filename)
            .then((durableName) => ReceiptStorage.toLocalUri(durableName))
            .catch((error: unknown) => {
                logReceiptAdoptFailed({error, captureSource: 'odometer'});
                return `file://${tempPath}`;
            });

        return {uri, name: filename, type: 'image/jpeg'};
    } finally {
        skImage1?.dispose?.();
        skImage2?.dispose?.();
        snapshot?.dispose?.();
        surface?.dispose?.();
    }
}

export default stitchOdometerImages;
