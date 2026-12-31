import FeatureTrainingBase from './FeatureTraining';
import Body from './primitives/Body';
import BodyText from './primitives/BodyText';
import ButtonRow from './primitives/ButtonRow';
import ConfirmButton from './primitives/ConfirmButton';
import Description from './primitives/Description';
import DismissOption from './primitives/DismissOption';
import HelpButton from './primitives/HelpButton';
import Illustration from './primitives/Illustration';
import Title from './primitives/Title';

const FeatureTraining = Object.assign(FeatureTrainingBase, {
    Illustration,
    Body,
    BodyText,
    Title,
    Description,
    DismissOption,
    HelpButton,
    ConfirmButton,
    ButtonRow,
});

export default FeatureTraining;
