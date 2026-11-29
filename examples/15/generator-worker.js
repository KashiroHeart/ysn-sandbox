import {generateStage} from './stage.js';

self.onmessage = ({data:mode}) => self.postMessage(generateStage(mode));
