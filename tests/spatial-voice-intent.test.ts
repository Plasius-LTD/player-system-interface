import {describe,expect,it} from 'vitest';
import {createSpatialFocus} from '../src/spatial-focus.js';
import {createSpatialVoiceVocabulary,parseSpatialVoiceIntent,captureSpatialVoiceIntent} from '../src/spatial-voice-intent.js';
// Neutral ids plus site-like explicitly selected display aliases; synthetic
// language fixtures are not learned from held-out data and are not model evidence.
const entries=[{id:'system',aliases:['system']},{id:'atlas',aliases:['map','atlas','world map']},{id:'journal',aliases:['journal','quest log']},{id:'inventory',aliases:['inventory']},{id:'crafting',aliases:['crafting']},{id:'spells',aliases:['spells','spell book']}];
const vocabulary=createSpatialVoiceVocabulary(entries);
const parse=(text:string)=>parseSpatialVoiceIntent(vocabulary,text,'system');
const gaze=(focus:ReturnType<typeof createSpatialFocus>,id:string)=>focus.gaze([{id,distance:1,occluded:false}]);
const speak=(focus:ReturnType<typeof createSpatialFocus>,text:string,recipient:unknown='system')=>captureSpatialVoiceIntent(focus,vocabulary)(text,recipient);
const reject={kind:'reject'};
describe('reviewed explicitly addressed spatial System speech',()=>{
 it('supports unchanged legacy navigation plus reviewed short natural variants and named panel aliases',()=>{
  for(const [text,target] of [['map','atlas'],['atlas','atlas'],['open the map','atlas'],['show me my map','atlas'],['please bring up the world map','atlas'],['System, display the journal.','journal'],['show my quest log','journal'],['open system','system'],['system','system'],['show inventory','inventory'],['show me crafting','crafting'],['open the spells screen','spells'],['bring up spell book','spells']] as const)expect(parse(text)).toEqual({kind:'navigation',action:'open',target});
  for(const words of ['close system','return to world'])expect(parse(words)).toEqual({kind:'navigation',action:'leave'});
 });
 it('maps explicit hide/restore, current/all show, named spells/crafting and rejects unknown screens',()=>{
  for(const [text,action,target] of [['hide current','hide','current'],['hide all screens','hide','all'],['show all panels','restore','all'],['show current','restore','current'],['restore map','restore','atlas'],['bring back the quest log','restore','journal'],['please hide the spells screen','hide','spells'],['dismiss crafting panel','hide','crafting'],['close the inventory','hide','inventory'],['System, restore crafting.','restore','crafting']] as const)expect(parse(text)).toEqual({kind:'visibility',action,target});
  for(const text of ['hide','show','hide blacksmith','show all monsters','restore house','display current','bring up all'])expect(parse(text)).toEqual(reject);
 });
 it('never reinterprets NPC, absent or ambiguous recipient, including exact command words',()=>{
  for(const phrase of ['yes','no','journal','show me the map','system, open inventory','hide all','confirm identify']){
   expect(parseSpatialVoiceIntent(vocabulary,phrase,'npc')).toEqual({kind:'not-system'});
   for(const target of ['ambiguous','unresolved','none',undefined,{recipient:'system'}])expect(parseSpatialVoiceIntent(vocabulary,phrase,target)).toEqual(reject);
  }
  const focus=createSpatialFocus(3);focus.present('journal',1,'decision1');gaze(focus,'journal');expect(speak(focus,'yes','npc')).toEqual({kind:'not-system'});expect(focus.inspect('journal')).toEqual({status:'focused',scroll:0});
 });
 it('keeps negation, compound requests, chatter, questions and nonliteral confirmation out of the grammar',()=>{
  for(const text of ['No, show map','do not open map','please don’t open map','never hide all','show map and journal','show map then hide all','could you show map?','show map or journal','tell me about the journal','I need a map','can you show map?','yes please','okay','sure','system yes','system no','yes and open map','confirm','show  map','map!!','System, show map, journal','show map\n','open the map?!','\u0000show map','a'.repeat(1000)])expect(parse(text)).toEqual(reject);
  expect(parse('Yes.')).toEqual({kind:'answer',accepted:true});expect(parse('NO!')).toEqual({kind:'answer',accepted:false});
 });
 it('reuses actual existing focus visibility and answer resolver, including stale, hidden, camera and ambiguity',()=>{
  const focus=createSpatialFocus(3);focus.present('journal',1,'decision1');focus.present('atlas',1);focus.present('spells',1);focus.present('crafting',1);gaze(focus,'journal');
  expect(speak(focus,'yes')).toEqual({kind:'answer',id:'journal',revision:1,decision:'decision1',accepted:true});
  expect(speak(focus,'no')).toEqual({kind:'answer',id:'journal',revision:1,decision:'decision1',accepted:false});
  const stale=captureSpatialVoiceIntent(focus,vocabulary);focus.present('journal',2,'decision2');expect(stale('yes','system')).toEqual(reject);
  const old=captureSpatialVoiceIntent(focus,vocabulary);gaze(focus,'atlas');expect(old('hide current','system')).toEqual(reject);expect(speak(focus,'yes')).toEqual(reject);
  expect(speak(focus,'hide current')).toEqual({kind:'visibility',action:'hide',ids:['atlas']});expect(focus.inspect('atlas')?.status).toBe('hidden');
  expect(speak(focus,'show current')).toEqual({kind:'visibility',action:'restore',ids:['atlas']});expect(focus.inspect('atlas')?.status).toBe('visible');
  expect(speak(focus,'hide all screens')).toEqual({kind:'visibility',action:'hide',ids:['journal','atlas','spells','crafting']});expect(speak(focus,'yes')).toEqual(reject);
  expect(speak(focus,'show all')).toEqual({kind:'visibility',action:'restore',ids:['journal','atlas','spells','crafting']});expect(speak(focus,'show all')).toEqual(reject);
  expect(speak(focus,'hide spells')).toEqual({kind:'visibility',action:'hide',ids:['spells']});expect(speak(focus,'restore spells')).toEqual({kind:'visibility',action:'restore',ids:['spells']});
  expect(speak(focus,'hide crafting')).toEqual({kind:'visibility',action:'hide',ids:['crafting']});
  focus.gaze([{id:'atlas',distance:1,occluded:false},{id:'journal',distance:1,occluded:false}]);expect(speak(focus,'yes')).toEqual(reject);expect(speak(focus,'show map')).toEqual(reject);
  gaze(focus,'journal');focus.contacts(2);expect(speak(focus,'hide current')).toEqual(reject);focus.contacts(0);expect(speak(focus,'yes')).toEqual({kind:'answer',id:'journal',revision:2,decision:'decision2',accepted:true});
 });
 it('proposes navigation with exact captured focus, no panel state mutation or replay',()=>{
  const f=createSpatialFocus(4);f.present('journal',1);gaze(f,'journal');const capture=captureSpatialVoiceIntent(f,vocabulary);
  expect(capture('show me map','system')).toEqual({kind:'navigation',action:'open',target:'atlas',focus:{kind:'panel',id:'journal',revision:1}});expect(capture('hide all','system')).toEqual(reject);expect(f.inspect('journal')?.status).toBe('focused');
  const invalid=captureSpatialVoiceIntent(f,vocabulary);expect(invalid('unknown intent','system')).toEqual(reject);expect(invalid('journal','system')).toEqual(reject);
  f.gaze([]);expect(speak(f,'open crafting')).toEqual({kind:'navigation',action:'open',target:'crafting',focus:{kind:'world'}});expect(speak(f,'return to world')).toEqual({kind:'navigation',action:'leave',focus:{kind:'world'}});
 });
 it('captures only reviewed vocabulary, rejects ambiguous, reserved, malformed aliases and forged handles',()=>{
  const e=[{id:'atlas',aliases:['map']}];const valid=createSpatialVoiceVocabulary(e);e[0]!.aliases[0]='changed';expect(parseSpatialVoiceIntent(valid,'map','system')).toEqual({kind:'navigation',action:'open',target:'atlas'});expect(parseSpatialVoiceIntent(valid,'changed','system')).toEqual(reject);
  for(const bad of [null,[],[null],[42],[{id:'atlas',aliases:['map'],other:true}], [Object.create({id:'atlas',aliases:['map']})],[{id:'atlas',aliases:[]}],[{id:'atlas',aliases:['map']},{id:'atlas',aliases:['another']}],[{id:'atlas',aliases:['map']},{id:'journal',aliases:['map']}],[{id:'atlas',aliases:['map','map']}],[{id:'all',aliases:['map']}],[{id:'current',aliases:['map']}],[{id:'not valid',aliases:['map']}],[{id:'atlas',aliases:['no map']}],[{id:'atlas',aliases:['map and journal']}],[{id:'atlas',aliases:['please map']}],[{id:'atlas',aliases:['map!']}],[{id:'atlas',aliases:['Map']}],[{id:'atlas',aliases:['system map']}],[{id:'atlas',aliases:['a'.repeat(49)]}],[{id:'atlas',aliases:[12]}],new Array(1),Object.defineProperty([{id:'x',aliases:['x']}],0,{enumerable:true,get(){throw Error('getter');}})])expect(()=>createSpatialVoiceVocabulary(bad)).toThrow('Invalid spatial voice vocabulary');
  expect(parseSpatialVoiceIntent({...valid},'map','system')).toEqual(reject);expect(parseSpatialVoiceIntent(null,'map','system')).toEqual(reject);const f=createSpatialFocus(2);expect(()=>captureSpatialVoiceIntent(f,{...valid})).toThrow('Invalid spatial voice vocabulary');expect(()=>createSpatialVoiceVocabulary([Object.defineProperty({id:'atlas',aliases:['map']},'aliases',{enumerable:true,get(){throw Error('getter');}})])).toThrow('Invalid spatial voice vocabulary');
 });
});

describe('independent named pane expansion',()=>{
 it('recognizes only a named reviewed pane, never open/show, current/all or unclear language',()=>{
  for(const [text,target] of [['expand map','atlas'],['please expand the quest log panel','journal'],['System, expand my inventory.','inventory'],['expand spells','spells'],['expand crafting','crafting']] as const)
   expect(parse(text)).toEqual({kind:'expansion',target});
  expect(parse('show map')).toEqual({kind:'navigation',action:'open',target:'atlas'});
  expect(parse('restore map')).toEqual({kind:'visibility',action:'restore',target:'atlas'});
  for(const text of ['expand','expand current','expand all screens','expand blacksmith','expand map?','do not expand map','expand map and journal','expand map then hide all'])expect(parse(text)).toEqual(reject);
  expect(parseSpatialVoiceIntent(vocabulary,'expand map','npc')).toEqual({kind:'not-system'});
  for(const recipient of ['ambiguous','unresolved',undefined])expect(parseSpatialVoiceIntent(vocabulary,'expand map',recipient)).toEqual(reject);
  expect(()=>createSpatialVoiceVocabulary([{id:'atlas',aliases:['expand map']}])).toThrow('Invalid spatial voice vocabulary');
 });
 it('binds the exact visible named pane revision without mutating any pane, focus or decision',()=>{
  const focus=createSpatialFocus(4);
  focus.present('journal',3,'visit');focus.present('atlas',7);focus.present('inventory',9);gaze(focus,'journal');
  expect(speak(focus,'expand map')).toEqual({kind:'expansion',id:'atlas',revision:7});
  expect(focus.inspect('journal')).toEqual({status:'focused',scroll:0});
  expect(focus.inspect('atlas')).toEqual({status:'visible',scroll:0});
  expect(focus.inspect('inventory')).toEqual({status:'visible',scroll:0});
  expect(speak(focus,'yes')).toEqual({kind:'answer',id:'journal',revision:3,decision:'visit',accepted:true});
  const once=captureSpatialVoiceIntent(focus,vocabulary);
  expect(once('expand inventory','system')).toEqual({kind:'expansion',id:'inventory',revision:9});
  expect(once('expand map','system')).toEqual(reject);
  focus.gaze([]);
  expect(speak(focus,'expand map')).toEqual({kind:'expansion',id:'atlas',revision:7});
  expect(speak(focus,'expand crafting')).toEqual(reject);
  focus.hide('atlas');expect(speak(focus,'expand map')).toEqual(reject);
  focus.restore('atlas');expect(speak(focus,'expand map')).toEqual({kind:'expansion',id:'atlas',revision:7});
 });
 it('rejects mismatched or invalid named proposals from a custom focus adapter',()=>{
  const wrong=captureSpatialVoiceIntent({listen:()=>()=>({kind:'expansion',id:'journal',revision:1})},vocabulary);
  expect(wrong('expand map','system')).toEqual(reject);
  for(const revision of [-1,NaN,1.5,Infinity]){
   const invalid=captureSpatialVoiceIntent({listen:()=>()=>({kind:'expansion',id:'atlas',revision})},vocabulary);
   expect(invalid('expand map','system')).toEqual(reject);
  }
  const extra=captureSpatialVoiceIntent({listen:()=>()=>({kind:'expansion',id:'atlas',revision:1,unexpected:'private'})},vocabulary);
  expect(extra('expand map','system')).toEqual({kind:'expansion',id:'atlas',revision:1});
 });
 it('rejects stale, hidden, changed, camera-owned and ambiguous pane binding',()=>{
  const f=createSpatialFocus(3);f.present('atlas',1);f.present('journal',2);gaze(f,'journal');
  const old=captureSpatialVoiceIntent(f,vocabulary);f.present('atlas',2);expect(old('expand map','system')).toEqual(reject);
  const close=captureSpatialVoiceIntent(f,vocabulary);f.close('atlas');expect(close('expand map','system')).toEqual(reject);
  f.present('atlas',3);
  const moved=captureSpatialVoiceIntent(f,vocabulary);gaze(f,'atlas');expect(moved('expand journal','system')).toEqual(reject);
  const touch=captureSpatialVoiceIntent(f,vocabulary);f.contacts(2);f.contacts(0);expect(touch('expand map','system')).toEqual(reject);
  f.gaze([{id:'atlas',distance:1,occluded:false},{id:'journal',distance:1,occluded:false}]);expect(speak(f,'expand map')).toEqual(reject);
  gaze(f,'journal');f.contacts(2);expect(speak(f,'expand map')).toEqual(reject);
  f.contacts(0);expect(speak(f,'expand map')).toEqual({kind:'expansion',id:'atlas',revision:3});
 });
});


describe('independent named pane compaction',()=>{
 it('accepts only exact reviewed named compact/collapse speech, not hide, expansion, current/all or an action',()=>{
  for(const [text,target] of [['compact map','atlas'],['please collapse the quest log panel','journal'],['System, compact my inventory.','inventory'],['compact spells','spells'],['collapse crafting','crafting']] as const)
   expect(parse(text)).toEqual({kind:'compaction',target});
  expect(parse('expand map')).toEqual({kind:'expansion',target:'atlas'});
  expect(parse('close map')).toEqual({kind:'visibility',action:'hide',target:'atlas'});
  expect(parse('restore map')).toEqual({kind:'visibility',action:'restore',target:'atlas'});
  for(const text of ['compact','compact current','collapse all screens','compact blacksmith','compact map?','do not compact map','compact map and journal','collapse map then hide all','compact map!!'])expect(parse(text)).toEqual(reject);
  for(const word of ['compact','collapse'])expect(()=>createSpatialVoiceVocabulary([{id:'atlas',aliases:[word+' map']}])).toThrow('Invalid spatial voice vocabulary');
  expect(parseSpatialVoiceIntent(vocabulary,'collapse map','npc')).toEqual({kind:'not-system'});
  for(const recipient of ['ambiguous','unresolved',undefined])expect(parseSpatialVoiceIntent(vocabulary,'compact map',recipient)).toEqual(reject);
 });
 it('proposes one exact visible named pane revision without changing other pane, scroll, focus, visibility or decision',()=>{
  const f=createSpatialFocus(4);f.present('journal',3,'decision');f.present('atlas',7);f.present('inventory',9);gaze(f,'journal');
  f.scroll(25,100);
  const before=['journal','atlas','inventory'].map(id=>f.inspect(id));const once=captureSpatialVoiceIntent(f,vocabulary);
  expect(once('compact map','system')).toEqual({kind:'compaction',id:'atlas',revision:7});expect(once('collapse journal','system')).toEqual(reject);
  expect(['journal','atlas','inventory'].map(id=>f.inspect(id))).toEqual(before);
  expect(speak(f,'yes')).toEqual({kind:'answer',id:'journal',revision:3,decision:'decision',accepted:true});
  f.gaze([]);expect(speak(f,'collapse inventory')).toEqual({kind:'compaction',id:'inventory',revision:9});
  expect(speak(f,'compact crafting')).toEqual(reject);f.hide('atlas');expect(speak(f,'compact map')).toEqual(reject);
 });
 it('rejects stale revision, explicit wrong target/kind, malformed adapter proposal, camera ownership and ambiguity',()=>{
  const f=createSpatialFocus(3);f.present('atlas',1);f.present('journal',2);gaze(f,'journal');
  const stale=captureSpatialVoiceIntent(f,vocabulary);f.present('atlas',2);expect(stale('compact map','system')).toEqual(reject);
  const moved=captureSpatialVoiceIntent(f,vocabulary);gaze(f,'atlas');expect(moved('collapse journal','system')).toEqual(reject);
  const touch=captureSpatialVoiceIntent(f,vocabulary);f.contacts(2);f.contacts(0);expect(touch('compact map','system')).toEqual(reject);
  f.gaze([{id:'atlas',distance:1,occluded:false},{id:'journal',distance:1,occluded:false}]);expect(speak(f,'compact map')).toEqual(reject);
  for(const fake of [{kind:'compaction',id:'journal',revision:1},{kind:'expansion',id:'atlas',revision:1},{kind:'compaction',id:'atlas',revision:-1},{kind:'compaction',id:'atlas',revision:NaN},{kind:'compaction',id:'atlas',revision:1.5}] as const){
   const wrong=captureSpatialVoiceIntent({listen:()=>()=>fake},vocabulary);expect(wrong('compact map','system')).toEqual(reject);
  }
  const extra=captureSpatialVoiceIntent({listen:()=>()=>({kind:'compaction',id:'atlas',revision:2,unexpected:'private'})},vocabulary);expect(extra('compact map','system')).toEqual({kind:'compaction',id:'atlas',revision:2});
 });
});
