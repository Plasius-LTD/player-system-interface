import type {SpatialCommand,SpatialProposal} from './spatial-focus.js';

/** Explicitly reviewed host panel names, not a recognition model or permission. */
export interface SpatialVoicePanel {readonly id:string;readonly aliases:readonly string[]}
export interface SpatialVoiceVocabulary {readonly version:'spatial-voice-vocabulary/1'}
/** Supplied by the host's checked recipient route, never inferred from words. */
export type SpatialSpeechRecipient='system'|'npc'|'ambiguous'|'unresolved';
export type SpatialVoiceRejected=Readonly<{kind:'reject'}>|Readonly<{kind:'not-system'}>;
export type SpatialVoiceIntent=SpatialVoiceRejected
 | Readonly<{kind:'answer';accepted:boolean}>
 | Readonly<{kind:'visibility';action:'hide'|'restore';target:string}>
 | Readonly<{kind:'expansion';target:string}>
 | Readonly<{kind:'compaction';target:string}>
 | Readonly<{kind:'navigation';action:'open';target:string}>
 | Readonly<{kind:'navigation';action:'leave'}>;
export type SpatialVoiceProposal=SpatialVoiceRejected
 | Extract<SpatialProposal,{kind:'answer'|'visibility'|'expansion'|'compaction'}>
 | Readonly<{kind:'navigation';action:'open';target:string;focus:Extract<SpatialProposal,{kind:'panel'}>|Readonly<{kind:'world'}>}>
 | Readonly<{kind:'navigation';action:'leave';focus:Extract<SpatialProposal,{kind:'panel'}>|Readonly<{kind:'world'}>}>;
const captured=new WeakMap<SpatialVoiceVocabulary,ReadonlyMap<string,string>>();
const reject=Object.freeze({kind:'reject' as const}),notSystem=Object.freeze({kind:'not-system' as const});
const reserved=new Set(['yes','no','not','never','and','or','then','but','please','the','my','me','open','show','hide','restore','close','dismiss','bring','back','up','display','expand','compact','collapse','current','all','screen','screens','panel','panels','return','to']);
function array(raw:unknown,max:number,min:number):unknown[]{
 if(!Array.isArray(raw)||Object.getPrototypeOf(raw)!==Array.prototype)throw new TypeError();
 const length=Object.getOwnPropertyDescriptor(raw,'length')?.value;if(!Number.isSafeInteger(length)||length<min||length>max||Reflect.ownKeys(raw).length!==length+1)throw new TypeError();
 const values:unknown[]=[];for(let i=0;i<length;i++){const v=Object.getOwnPropertyDescriptor(raw,String(i));if(!v||!v.enumerable||!('value'in v))throw new TypeError();values.push(v.value);}return values;
}
function panel(raw:unknown):{id:unknown;aliases:unknown}{
 if(!raw||typeof raw!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(raw))||Reflect.ownKeys(raw).length!==2)throw new TypeError();
 const id=Object.getOwnPropertyDescriptor(raw,'id'),aliases=Object.getOwnPropertyDescriptor(raw,'aliases');if(!id||!aliases||!id.enumerable||!aliases.enumerable||!('value'in id)||!('value'in aliases))throw new TypeError();return {id:id.value,aliases:aliases.value};
}
/** Capture exact lower-case reviewed panel aliases, without inference, accessors
 * or many-to-many ambiguity. A forged/serialized vocabulary cannot admit speech. */
export function createSpatialVoiceVocabulary(entries:unknown):SpatialVoiceVocabulary{
 try{const aliases=new Map<string,string>(),ids=new Set<string>();for(const raw of array(entries,32,1)){
   const p=panel(raw);if(typeof p.id!=='string'||!/^[a-z][a-z0-9-]{0,63}$/.test(p.id)||p.id==='all'||p.id==='current'||ids.has(p.id))throw new TypeError();ids.add(p.id);
   for(const alias of array(p.aliases,8,1)){
    if(typeof alias!=='string'||alias.length>48||!/^[a-z]+(?: [a-z]+){0,2}$/.test(alias)||alias.startsWith('system ')||alias.split(' ').some(word=>reserved.has(word))||aliases.has(alias))throw new TypeError();aliases.set(alias,p.id);
   }
  }
  const handle=Object.freeze({version:'spatial-voice-vocabulary/1' as const});captured.set(handle,aliases);return handle;
 }catch{throw new TypeError('Invalid spatial voice vocabulary');}
}
function vocabulary(value:unknown){return value!==null&&typeof value==='object'?captured.get(value as SpatialVoiceVocabulary):undefined;}
/** Pure candidate only. Unknown recipient, language, negation or compounds
 * cannot become System commands. Host proves recipient and later authority.
 * Confirmation is only the literal yes/no (case and one ordinary terminal
 * period/exclamation mark), never a synonym or a polite conversational phrase. */
export function parseSpatialVoiceIntent(handle:unknown,text:unknown,recipient:unknown):SpatialVoiceIntent{
 if(recipient==='npc')return notSystem;
 if(recipient!=='system')return reject;
 const names=vocabulary(handle);if(!names||typeof text!=='string'||text.length>128||!/^[\x20-\x7e]+$/.test(text))return reject;
 let words=text.trim().toLowerCase().replace(/[.!]$/,'');
 if(words==='yes'||words==='no')return Object.freeze({kind:'answer',accepted:words==='yes'});
 words=words.replace(/^system(?:,)? /,'').replace(/^please /,'');
 if(!/^[a-z]+(?: [a-z]+)*$/.test(words))return reject;
 if(words==='close system'||words==='return to world')return Object.freeze({kind:'navigation',action:'leave'});
 const bare=names.get(words);if(bare)return Object.freeze({kind:'navigation',action:'open',target:bare});
 const phrase=/^(bring back|bring up|hide|restore|dismiss|close|show|open|display|expand|compact|collapse) (.+)$/.exec(words);if(!phrase)return reject;
 const verb=phrase[1]!;let targetWords=phrase[2]!;if(verb==='show'&&targetWords.startsWith('me '))targetWords=targetWords.slice(3);
 targetWords=targetWords.replace(/^(?:the|my) /,'').replace(/ (?:screens?|panels?)$/,'');
 const special=targetWords==='current'||targetWords==='all',target=special?targetWords:names.get(targetWords);if(!target)return reject;
 if(verb==='hide'||verb==='dismiss'||verb==='close'||verb==='restore'||verb==='bring back'||(verb==='show'&&special))return Object.freeze({kind:'visibility',action:verb==='hide'||verb==='dismiss'||verb==='close'?'hide':'restore',target});
 if(special)return reject;
 if(verb==='expand')return Object.freeze({kind:'expansion',target});
 if(verb==='compact'||verb==='collapse')return Object.freeze({kind:'compaction',target});
 return Object.freeze({kind:'navigation',action:'open',target});
}
interface SpatialOneShotFocus {listen(): (command:SpatialCommand)=>SpatialProposal}
/** Capture the existing one-shot focus/revision resolver at speech onset.
 * Recipient is verified when the final checked utterance arrives. Any invalid,
 * NPC or ambiguous turn consumes this candidate only; no stale focus recovery,
 * implicit confirmation, provider request or game state mutation is added. */
export function captureSpatialVoiceIntent(focus:SpatialOneShotFocus,handle:unknown){
 if(!vocabulary(handle))throw new TypeError('Invalid spatial voice vocabulary');
 const resolve=focus.listen();let used=false;
 return (text:unknown,recipient:unknown):SpatialVoiceProposal=>{
  if(used)return reject;used=true;const intent=parseSpatialVoiceIntent(handle,text,recipient);
  if(intent.kind==='reject'||intent.kind==='not-system')return intent;
  if(intent.kind==='answer'){const proposal=resolve(intent.accepted?'yes':'no');return proposal.kind==='answer'?Object.freeze({...proposal}):reject;}
  if(intent.kind==='visibility'){const proposal=resolve({action:intent.action,target:intent.target});return proposal.kind==='visibility'?Object.freeze({...proposal,ids:Object.freeze([...proposal.ids])}):reject;}
  if(intent.kind==='expansion'||intent.kind==='compaction'){
   const proposal=resolve({action:intent.kind==='expansion'?'expand':'compact',target:intent.target});
   if(proposal.kind!=='expansion'&&proposal.kind!=='compaction')return reject;
   return proposal.kind===intent.kind&&proposal.id===intent.target&&
     Number.isSafeInteger(proposal.revision)&&proposal.revision>=0
     ?Object.freeze({kind:proposal.kind,id:proposal.id,revision:proposal.revision}):reject;
  }
  const proposal=resolve('command');if(proposal.kind!=='panel'&&proposal.kind!=='world')return reject;
  const capturedFocus=proposal.kind==='panel'?Object.freeze({...proposal}):Object.freeze({kind:'world' as const});
  return Object.freeze({...intent,focus:capturedFocus});
 };
}
