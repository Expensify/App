import releaseQuietly from '@libs/cameraCapture/releaseQuietly';
import fileURIToPath from '@libs/fileURIToPath';
import Log from '@libs/Log';

import {ImageManipulator} from 'expo-image-manipulator';
import {Platform} from 'react-native';
import RNFetchBlob from 'react-native-blob-util';
import ImageSize from 'react-native-image-size';

import type {CropOrRotateImage} from './types';

import getSaveFormat from './getSaveFormat';

/**
 * Crops and rotates the image on ios/android.
 * On iOS, falls back to the original unprocessed image if manipulation fails
 * (e.g. CGContext allocation failure on 48MP photos), and flags it with `isOriginalFallback` so callers can log it.
 */
const cropOrRotateImage: CropOrRotateImage = (uri, actions, options) =>
    new Promise((resolve, reject) => {
        const format = getSaveFormat(options.type);
        const context = ImageManipulator.manipulate(uri);
        for (const action of actions) {
            if ('crop' in action) {
                context.crop(action.crop);
            } else if ('rotate' in action) {
                context.rotate(action.rotate);
            } else if ('resize' in action) {
                context.resize(action.resize);
            }
        }
        // The size guard can render several 48MP edits in a row, and the garbage collector can't see their native memory.
        context
            .renderAsync()
            .then((imageRef) => imageRef.saveAsync({compress: options.compress, format}).finally(() => releaseQuietly(imageRef)))
            .finally(() => releaseQuietly(context))
            // We need to remove the base64 value from the result, as it is causing crashes on Release builds.
            // More info: https://github.com/Expensify/App/issues/37963#issuecomment-1989260033
            .then(({base64, ...result}) => {
                RNFetchBlob.fs
                    .stat(fileURIToPath(result.uri))
                    .then(({size}) => {
                        resolve({
                            ...result,
                            size,
                            type: `image/${format}`,
                            // GIF edits use PNG to preserve transparency, so the filename must match.
                            name: options.name?.replace(/\.gif$/i, `.${format}`) || `fileName.${format}`,
                        });
                    })
                    .catch(reject);
            })
            .catch((error) => {
                if (Platform.OS !== 'ios') {
                    reject(error);
                    return;
                }

                Log.warn('Error cropping/rotating image, falling back to original', {error: error instanceof Error ? error.message : String(error)});
                const filePath = fileURIToPath(uri);
                ImageSize.getSize(uri)
                    .then(({width, height}) => {
                        RNFetchBlob.fs
                            .stat(filePath)
                            .then(({size}) => {
                                resolve({
                                    uri,
                                    width: width ?? 0,
                                    height: height ?? 0,
                                    size,
                                    type: options.type || 'image/jpeg',
                                    name: options.name || 'fileName.jpg',
                                    isOriginalFallback: true,
                                });
                            })
                            .catch(reject);
                    })
                    .catch(() => {
                        RNFetchBlob.fs
                            .stat(filePath)
                            .then(({size}) => {
                                resolve({
                                    uri,
                                    width: 0,
                                    height: 0,
                                    size,
                                    type: options.type || 'image/jpeg',
                                    name: options.name || 'fileName.jpg',
                                    isOriginalFallback: true,
                                });
                            })
                            .catch(reject);
                    });
            });
    });

export default cropOrRotateImage;
