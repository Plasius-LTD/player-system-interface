import {createSpeechCaptionTimeline,createTransientCaption,type SpeechCaptionPolicy,type SpeechCaptionLine,type SpeechCaptionTiming,type SpeechCaptionTimeline} from '@plasius/player-system-interface/speech-captions';
import common = require('@plasius/player-system-interface/speech-captions');
import type {PlayerSystemInterfaceContract} from '@plasius/player-system-interface';
declare const legacy:PlayerSystemInterfaceContract;const flag:string=legacy.featureFlagId;void flag;
const policy:SpeechCaptionPolicy={maxSpeakers:4,maxTextUnits:4096,maxNameUnits:128,maxCues:512,pendingMs:60000,maxPlaybackMs:120000,tailMs:2000,transcriptMs:2000};
const line:SpeechCaptionLine={speakerId:'guide',name:'Guide',text:'A copper latch.'},timing:SpeechCaptionTiming={kind:'estimated',durationMs:1000};
const a:SpeechCaptionTimeline=createSpeechCaptionTimeline(policy),b:SpeechCaptionTimeline=common.createSpeechCaptionTimeline(policy);a.playback(a.prepare(line,timing),'started');b.dispose();
const output:readonly SpeechCaptionLine[]=a.all();const text:string=createTransientCaption({maxTextUnits:128,tailMs:2000}).update('notice','The hinge clicks.');void output;void text;
// @ts-expect-error explicit numeric budgets remain strict
createSpeechCaptionTimeline({...policy,maxSpeakers:'many'});
