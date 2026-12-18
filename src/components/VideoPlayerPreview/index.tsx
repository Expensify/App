import {useSession} from '@components/OnyxListItemProvider';
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';
import VideoPlayer from '@components/VideoPlayer';
import IconButton from '@components/VideoPlayer/IconButton';
import {buildVideoSourceURL} from '@components/VideoPlayer/utils';
import {usePlaybackActionsContext, usePlaybackStateContext} from '@components/VideoPlayerContexts/PlaybackContext';

import useCheckIfRouteHasRemainedUnchanged from '@hooks/useCheckIfRouteHasRemainedUnchanged';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useThumbnailDimensions from '@hooks/useThumbnailDimensions';

import getPlatform from '@libs/getPlatform';

import Navigation from '@navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Dimensions} from '@src/types/utils/Layout';

import type {SourceLoadEventPayload} from 'expo-video';
import type {GestureResponderEvent} from 'react-native';

import {useNavigation} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import VideoPlayerThumbnail from './VideoPlayerThumbnail';

type VideoPlayerPreviewProps = {
    videoUrl: string;
    reportID: string | undefined;
    videoDimensions: Dimensions;
    videoDuration: number;

    /** Url to a thumbnail image. */
    thumbnailUrl?: string;

    fileName: string;
    onShowModalPress: (event?: GestureResponderEvent | KeyboardEvent) => void | Promise<void>;
    isDeleted?: boolean;
};

const isOnAttachmentRoute = () => Navigation.getActiveRouteWithoutParams() === `/${ROUTES.REPORT_ATTACHMENTS.route}`;

function VideoPlayerPreview({videoUrl, thumbnailUrl, reportID, fileName, videoDimensions, videoDuration, onShowModalPress, isDeleted}: VideoPlayerPreviewProps) {
    const icons = useMemoizedLazyExpensifyIcons(['Expand']);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    // On the web, file names from a masked chat stay out of the label, which FullStory would record
    const isFileNameMasked = useIsFSLabelMasked();
    const {currentlyPlayingURL, currentRouteReportID} = usePlaybackStateContext();
    const {updateCurrentURLAndReportID} = usePlaybackActionsContext();
    const report = useReportOrReportDraft(reportID);

    /* This needs to be isSmallScreenWidth because we want to be able to play video in chat (not in attachment modal) when preview is inside an RHP */
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    const [isThumbnail, setIsThumbnail] = useState(true);
    const [webMeasuredDimensions, setWebMeasuredDimensions] = useState<Dimensions | null>(null);
    const measuredDimensions = getPlatform() === CONST.PLATFORM.WEB && videoUrl && webMeasuredDimensions ? webMeasuredDimensions : videoDimensions;
    const {thumbnailDimensionsStyles} = useThumbnailDimensions(measuredDimensions.width, measuredDimensions.height);
    const isOnSearch = useIsOnSearch();
    const navigation = useNavigation();
    const {isOffline} = useNetwork();
    const session = useSession();
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';
    const sourceURL = buildVideoSourceURL(videoUrl, encryptedAuthToken);

    // While offline, render BaseVideoPlayer instead of the thumbnail so the existing player-level offline state is shown consistently.
    const shouldRenderVideoPlayer = !isDeleted && (isOffline || (!isSmallScreenWidth && !isThumbnail));

    useEffect(() => {
        if (!sourceURL || getPlatform() !== CONST.PLATFORM.WEB) {
            return;
        }
        const video = document.createElement('video');
        video.onloadedmetadata = () => {
            if (video.videoWidth === videoDimensions.width && video.videoHeight === videoDimensions.height) {
                return;
            }
            setWebMeasuredDimensions({
                width: video.videoWidth,
                height: video.videoHeight,
            });
        };
        video.src = sourceURL;
        video.load();
        return () => {
            video.src = '';
        };
    }, [sourceURL, videoDimensions.width, videoDimensions.height]);

    // We want to play the video only when the user is on the page where it was initially rendered
    const doesUserRemainOnFirstRenderRoute = useCheckIfRouteHasRemainedUnchanged(videoUrl);

    // `onSourceLoaded` is passed to VideoPlayerPreview's `Video` element which is displayed only on web.
    // VideoReadyForDisplayEvent type is lacking srcElement, that's why it's added here
    const onSourceLoaded = (event: SourceLoadEventPayload) => {
        const track = event.availableVideoTracks.at(0);

        if (!track) {
            return;
        }

        setWebMeasuredDimensions({width: track.size.width, height: track.size.height});
    };

    const handleOnPress = () => {
        updateCurrentURLAndReportID(videoUrl, report, reportID);
        if (isSmallScreenWidth) {
            onShowModalPress();
        } else {
            setIsThumbnail(false);
        }
    };

    useEffect(() => {
        return navigation.addListener('blur', () => !isOnAttachmentRoute() && setIsThumbnail(true));
    }, [navigation]);

    const playbackKey = `${currentlyPlayingURL}|${currentRouteReportID}|${videoUrl}|${reportID}|${isOnSearch}`;
    const [prevPlaybackKey, setPrevPlaybackKey] = useState(playbackKey);
    if (prevPlaybackKey !== playbackKey) {
        setPrevPlaybackKey(playbackKey);
        const isFocused = doesUserRemainOnFirstRenderRoute();
        if (videoUrl === currentlyPlayingURL && reportID === currentRouteReportID && isFocused) {
            setIsThumbnail(false);
        }
    }

    return (
        <View style={[styles.webViewStyles.tagStyles.video, thumbnailDimensionsStyles]}>
            {!shouldRenderVideoPlayer ? (
                <VideoPlayerThumbnail
                    thumbnailUrl={thumbnailUrl}
                    onPress={handleOnPress}
                    accessibilityLabel={isFileNameMasked ? translate('common.attachment') : fileName}
                    isDeleted={isDeleted}
                />
            ) : (
                <View style={styles.flex1}>
                    <VideoPlayer
                        url={videoUrl}
                        fileName={fileName}
                        onSourceLoaded={onSourceLoaded}
                        videoDuration={videoDuration}
                        shouldUseSmallVideoControls
                        style={[styles.w100, styles.h100]}
                        isPreview
                        videoPlayerStyle={styles.videoPlayerPreview}
                        reportID={reportID}
                    />
                    <View style={[styles.pAbsolute, styles.w100]}>
                        <IconButton
                            src={icons.Expand}
                            style={[styles.videoExpandButton]}
                            tooltipText={translate('videoPlayer.expand')}
                            onPress={onShowModalPress}
                            small
                            sentryLabel={CONST.SENTRY_LABEL.VIDEO_PLAYER.EXPAND_BUTTON}
                        />
                    </View>
                </View>
            )}
        </View>
    );
}

export default VideoPlayerPreview;
