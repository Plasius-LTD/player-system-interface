/** Presentation limits. Audio, checker authority, world anchors and full history belong to the host. */
export interface SpeechCaptionPolicy {
  readonly maxSpeakers:number; readonly maxTextUnits:number; readonly maxNameUnits:number; readonly maxCues:number;
  readonly pendingMs:number; readonly maxPlaybackMs:number; readonly tailMs:number; readonly transcriptMs:number;
}
export interface SpeechCaptionLine {readonly speakerId:string;readonly name:string;readonly text:string}
/** Offsets are UTF16 grapheme boundaries; each cue covers the preceding endUnit through this endUnit. */
export interface SpeechCaptionCue {readonly startMs:number;readonly endMs:number;readonly endUnit:number}
export type SpeechCaptionTiming = Readonly<{kind:'untimed'}>|Readonly<{kind:'estimated';durationMs:number}>|Readonly<{kind:'cues';durationMs:number;cues:readonly SpeechCaptionCue[]}>;
export type SpeechCaptionPlayback='started'|'ended'|'failed'|'cancelled';
export interface SpeechCaptionSnapshot {readonly speech:SpeechCaptionLine|undefined;readonly utterance:string|undefined}
export interface SpeechCaptionTimeline {
  prepare(line:SpeechCaptionLine,timing:SpeechCaptionTiming,concurrent?:boolean):number;
  playback(token:number,event:SpeechCaptionPlayback):boolean;
  advance(token:number,positionMs:number):boolean;
  all():readonly SpeechCaptionLine[];
  pending():boolean;
  transcript(text:string):void;
  snapshot():SpeechCaptionSnapshot;
  clear():void;
  dispose():void;
}
export class SpeechCaptionInputError extends TypeError {constructor(){super('Invalid speech caption input.');this.name='SpeechCaptionInputError';}}
export class SpeechCaptionLimitError extends RangeError {constructor(){super('Speech caption limit exceeded.');this.name='SpeechCaptionLimitError';}}
export class SpeechCaptionClockError extends Error {constructor(){super('Speech caption clock unavailable.');this.name='SpeechCaptionClockError';}}
const invalid=():never=>{throw new SpeechCaptionInputError();};
const limited=():never=>{throw new SpeechCaptionLimitError();};
function data(input:unknown,keys:readonly string[]):Record<string,unknown> {
  try{
    if(!input||typeof input!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(input)))return invalid();
    const own=Reflect.ownKeys(input);if(own.length!==keys.length||own.some(key=>typeof key!=='string'||!keys.includes(key)))return invalid();
    const copy:Record<string,unknown>={};for(const key of keys){const descriptor=Object.getOwnPropertyDescriptor(input,key);if(!descriptor||!('value'in descriptor))return invalid();copy[key]=descriptor.value;}return copy;
  }catch{return invalid();}
}
const integer=(value:unknown,min:number,max:number):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=min&&value<=max;
const finite=(value:unknown,min:number,max:number):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
function capturePolicy(input:SpeechCaptionPolicy):SpeechCaptionPolicy {
  const p=data(input,['maxSpeakers','maxTextUnits','maxNameUnits','maxCues','pendingMs','maxPlaybackMs','tailMs','transcriptMs']);
  for(const [key,max]of Object.entries({maxSpeakers:16,maxTextUnits:4096,maxNameUnits:128,maxCues:512,pendingMs:60000,maxPlaybackMs:120000,tailMs:2000,transcriptMs:2000}))if(!integer(p[key],1,max))return invalid();
  return Object.freeze(p) as unknown as SpeechCaptionPolicy;
}
function clockPort(port:()=>number,fault:()=>void):()=>number {
  if(typeof port!=='function')return invalid();let previous=-Infinity;
  return ()=>{
    try{
      const value:unknown=port();
      if(typeof value!=='number'){
        try{void Promise.prototype.then.call(value,()=>undefined,()=>undefined);}catch{/* Do not assimilate arbitrary thenables. */}
        throw new SpeechCaptionClockError();
      }
      if(!finite(value,0,Number.MAX_SAFE_INTEGER-200000)||value<previous)throw new SpeechCaptionClockError();previous=value;return value;
    }catch{fault();throw new SpeechCaptionClockError();}
  };
}
interface Timing {duration:number|null;cues:readonly SpeechCaptionCue[]|null}
function captureTiming(input:SpeechCaptionTiming,text:string,p:SpeechCaptionPolicy):Timing {
  try{
    if(!input||typeof input!=='object')return invalid();const kind=Object.getOwnPropertyDescriptor(input,'kind');if(!kind||!('value'in kind))return invalid();
    if(kind.value==='untimed'){data(input,['kind']);return {duration:null,cues:null};}
    if(!['cues','estimated'].includes(kind.value as string))return invalid();
    const raw=data(input,kind.value==='cues'?['kind','durationMs','cues']:['kind','durationMs']);
    if(!finite(raw.durationMs,1,p.maxPlaybackMs))return invalid();const duration=raw.durationMs;
    const segmenter=new Intl.Segmenter('und',{granularity:'grapheme'}),boundaries=new Set([0]);for(const part of segmenter.segment(text))boundaries.add(part.index+part.segment.length);
    let rows:SpeechCaptionCue[]=[];
    if(kind.value==='estimated'){
      const starts=[0];for(const part of new Intl.Segmenter('und',{granularity:'word'}).segment(text))if(part.isWordLike&&part.index>0&&text.slice(0,part.index).trim()){if(starts.length>=p.maxCues)return limited();starts.push(part.index);}
      if(!text.trim())return invalid();
      const ends=starts.slice(1).concat(text.length),weights=ends.map((end,i)=>Math.max(1,text.slice(starts[i],end).trim().length)),total=weights.reduce((sum,n)=>sum+n,0);let used=0;
      rows=ends.map((endUnit,i)=>{const startMs=duration*used/total;used+=weights[i]!;return {startMs,endMs:i===ends.length-1?duration:duration*used/total,endUnit};});
    }else{
      if(!Array.isArray(raw.cues))return invalid();const length=Object.getOwnPropertyDescriptor(raw.cues,'length');if(!length||!('value'in length)||!integer(length.value,1,p.maxCues))return invalid();const count=length.value;
      const keys=Reflect.ownKeys(raw.cues);if(keys.length!==count+1||keys.some(key=>typeof key!=='string'||key!=='length'&&(!/^(0|[1-9]\d*)$/u.test(key)||Number(key)>=count)))return invalid();
      for(let i=0;i<count;i++){const descriptor=Object.getOwnPropertyDescriptor(raw.cues,String(i));if(!descriptor||!('value'in descriptor))return invalid();const row=data(descriptor.value,['startMs','endMs','endUnit']);rows.push(row as unknown as SpeechCaptionCue);}
    }
    let endUnit=0,endMs=0;
    for(let i=0;i<rows.length;i++){
      const row=rows[i]!;
      if(!finite(row.startMs,0,duration)||!finite(row.endMs,0,duration)||row.endMs<=row.startMs||i>0&&row.startMs<endMs||!integer(row.endUnit,endUnit+1,text.length)||!boundaries.has(row.endUnit)||!text.slice(endUnit,row.endUnit).trim())return invalid();
      endUnit=row.endUnit;endMs=row.endMs;rows[i]=Object.freeze({startMs:row.startMs,endMs:row.endMs,endUnit});
    }
    if(endUnit!==text.length)return invalid();return {duration,cues:Object.freeze(rows)};
  }catch(error){if(error instanceof SpeechCaptionLimitError)throw error;return invalid();}
}
interface Entry {token:number;line:SpeechCaptionLine;timing:Timing;phase:'pending'|'playing'|'ended'|'failed';expires:number;position:number;positionAt:number}
/** Pure bounded caption state. Estimated cues approximate speech, not acoustic alignment. Cancel interrupted/paused media. */
export function createSpeechCaptionTimeline(input:SpeechCaptionPolicy,clock:()=>number=()=>performance.now()):SpeechCaptionTimeline {
  const p=capturePolicy(input),entries=new Map<string,Entry>();let serial=0,disposed=false;let player:{text:string;expires:number}|undefined;
  const clear=()=>{entries.clear();player=undefined;};const now=clockPort(clock,()=>{clear();disposed=true;});
  const prune=(at:number)=>{for(const [id,row]of entries)if(at>=row.expires)entries.delete(id);if(player&&at>=player.expires)player=undefined;};
  const token=(value:number)=>{if(!integer(value,1,Number.MAX_SAFE_INTEGER))return invalid();};
  const find=(id:number)=>[...entries.values()].find(row=>row.token===id);
  const visible=(at:number):readonly SpeechCaptionLine[]=>Object.freeze([...entries.values()].flatMap(row=>{
    if(row.phase==='pending')return [];
    if(row.phase==='failed'||row.timing.cues===null)return [Object.freeze({...row.line})];
    const position=row.position+Math.max(0,at-row.positionAt),cues=row.timing.cues;let begin=0,first=-1,last=-1;
    for(const cue of cues){if(cue.startMs<=position&&cue.endMs>position-p.tailMs){if(first<0)first=begin;last=cue.endUnit;}begin=cue.endUnit;}
    return first<0?[]:[Object.freeze({...row.line,text:row.line.text.slice(first,last).trim()})];
  }));
  return {
    prepare(raw,timing,concurrent=false){
      if(disposed)return invalid();const value=data(raw,['speakerId','name','text']);
      if(typeof value.speakerId!=='string'||!/^([A-Za-z0-9][A-Za-z0-9._:-]{0,63})$/u.test(value.speakerId)||typeof value.name!=='string'||value.name.length>p.maxNameUnits||typeof value.text!=='string'||value.text.length>p.maxTextUnits||typeof concurrent!=='boolean')return invalid();
      const line=Object.freeze({speakerId:value.speakerId,name:value.name,text:value.text}),captured=captureTiming(timing,line.text,p),at=now();prune(at);
      if(concurrent&&!entries.has(line.speakerId)&&entries.size>=p.maxSpeakers)return limited();if(serial===Number.MAX_SAFE_INTEGER)return limited();
      if(!concurrent)entries.clear();const id=++serial;entries.set(line.speakerId,{token:id,line,timing:captured,phase:'pending',expires:at+p.pendingMs,position:0,positionAt:at});return id;
    },
    playback(id,event){
      token(id);if(!['started','ended','failed','cancelled'].includes(event))return invalid();if(disposed)return false;const at=now();prune(at);const row=find(id);if(!row)return false;
      if(event==='cancelled'){entries.delete(row.line.speakerId);return true;}if(row.phase==='ended'||row.phase==='failed'||row.phase==='pending'&&event==='ended')return false;
      if(event==='started'){if(row.phase!=='pending')return false;row.phase='playing';row.positionAt=at;row.expires=at+(row.timing.cues?.at(-1)?.endMs??row.timing.duration??p.maxPlaybackMs)+p.tailMs;return true;}
      row.phase=event==='failed'?'failed':'ended';row.expires=event==='failed'?at+p.tailMs:Math.min(row.expires,at+p.tailMs);
      if(event==='ended'&&row.timing.duration!==null){const end=Math.min(at,row.positionAt+row.timing.duration-row.position);row.position=row.timing.duration;row.positionAt=end;row.expires=Math.min(row.expires,end+p.tailMs);}return true;
    },
    advance(id,positionMs){token(id);if(!finite(positionMs,0,p.maxPlaybackMs))return invalid();if(disposed)return false;const at=now();prune(at);const row=find(id);if(!row||row.phase!=='playing'||positionMs<row.position+Math.max(0,at-row.positionAt))return false;row.position=positionMs;row.positionAt=at;row.expires=Math.min(row.expires,at+(row.timing.cues?.at(-1)?.endMs??row.timing.duration??p.maxPlaybackMs)-positionMs+p.tailMs);return true;},
    all(){if(disposed)return Object.freeze([]);const at=now();prune(at);return visible(at);},
    pending(){if(disposed)return false;const at=now();prune(at);return [...entries.values()].some(row=>row.phase==='pending');},
    transcript(text){if(disposed||typeof text!=='string'||text.length>p.maxTextUnits)return invalid();const at=now();prune(at);player={text,expires:at+p.transcriptMs};},
    snapshot(){if(disposed)return Object.freeze({speech:undefined,utterance:undefined});const at=now();prune(at);const lines=visible(at);return Object.freeze({speech:lines.at(-1),utterance:player?.text});},
    clear,
    dispose(){clear();disposed=true;},
  };
}
export interface TransientCaptionPolicy {readonly maxTextUnits:number;readonly tailMs:number}
export interface TransientCaption {update(key:string|number,text:string):string;clear():void;dispose():void}
/** Host-authored transient notices; repeating the same key cannot extend the tail. */
export function createTransientCaption(input:TransientCaptionPolicy,clock:()=>number=()=>performance.now()):TransientCaption {
  const p=data(input,['maxTextUnits','tailMs']);if(!integer(p.maxTextUnits,1,4096)||!integer(p.tailMs,1,2000))return invalid();const max=p.maxTextUnits,tail=p.tailMs;
  let previous:string|number|undefined,expires=-Infinity,disposed=false;const clear=()=>{previous=undefined;expires=-Infinity;},now=clockPort(clock,()=>{clear();disposed=true;});
  return {update(key,text){if(disposed)return '';if(!(typeof key==='string'&&key.length<=4096||integer(key,0,Number.MAX_SAFE_INTEGER))||typeof text!=='string'||text.length>max)return invalid();const at=now();if(key!==previous){previous=key;expires=at+tail;}return text&&at<expires?text:'';},clear,dispose(){clear();disposed=true;}};
}
