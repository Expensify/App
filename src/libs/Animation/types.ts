type AnimationIn = 'fadeIn' | 'slideInUp' | 'slideInRight' | 'slideAndFadeInRight';
type AnimationOut = 'fadeOut' | 'slideOutDown' | 'slideOutRight' | 'slideAndFadeOutRight';

type AnimationProps = {
    animationIn?: AnimationIn;
    animationOut?: AnimationOut;

    /** Duration in ms */
    animationInTiming?: number;

    /** Duration in ms */
    animationOutTiming?: number;
};

export type {AnimationIn, AnimationOut, AnimationProps};
