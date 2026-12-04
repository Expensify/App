import HeaderTitle from '@components/HeaderTitle';
import Modal from '@components/Modal';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {cloudflareChallengeModalRef} from '@libs/actions/CloudflareChallenge';

import CONST from '@src/CONST';

import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';

import TurnstileWidget from './TurnstileWidget';

type ChallengeCallbacks = {
    complete: () => void;
    dismiss: () => void;
};

function CloudflareChallengeModal() {
    const [challenge, setChallenge] = useState<ChallengeCallbacks>();
    const dismissChallengeRef = useRef<(() => void) | undefined>(undefined);
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    function show() {
        const {promise, resolve} = Promise.withResolvers<boolean>();
        const dismiss = () => finishChallenge(false);

        function finishChallenge(isSolved: boolean) {
            // An old widget can report a result after another challenge has opened.
            if (dismissChallengeRef.current !== dismiss) {
                return;
            }
            dismissChallengeRef.current = undefined;
            setChallenge(undefined);
            resolve(isSolved);
        }

        dismissChallengeRef.current = dismiss;
        setChallenge({complete: () => finishChallenge(true), dismiss});
        return promise;
    }

    function dismissCurrentChallenge() {
        dismissChallengeRef.current?.();
    }

    useImperativeHandle(cloudflareChallengeModalRef, () => ({show, dismiss: dismissCurrentChallenge}));
    useEffect(() => () => dismissChallengeRef.current?.(), []);

    return (
        <Modal
            type={CONST.MODAL.MODAL_TYPE.CONFIRM}
            isVisible={!!challenge}
            onClose={challenge?.dismiss}
        >
            <View style={[styles.p5]}>
                <HeaderTitle>
                    <HeaderTitle.Text style={[styles.mb2]}>{translate('cloudflareChallengeModal.title')}</HeaderTitle.Text>
                </HeaderTitle>
                <Text style={[styles.mb4]}>{translate('cloudflareChallengeModal.body')}</Text>
                {!!challenge && (
                    <TurnstileWidget
                        onSuccess={challenge.complete}
                        onLoadFailure={challenge.dismiss}
                    />
                )}
            </View>
        </Modal>
    );
}

export default CloudflareChallengeModal;
