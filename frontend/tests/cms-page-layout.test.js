import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyRow, makeCard, moveLayoutCard, removeLayoutCard, putCard, locateCard, copyLayout, updateLayoutCard } from '../src/lib/editor/cmsPageLayout.js';

const fixture = () => [
 {id:'r1',type:'row',slots:[{id:'a',content:'First'},null,null,{id:'b',content:'Fourth'}]},
 {id:'r2',type:'row',slots:[null,null,{id:'c',content:'Third'},null]},
];
test('moving into an empty slot leaves other cards and empty positions unchanged',()=>{
 const original=fixture();const snapshot=structuredClone(original);
 const next=moveLayoutCard(original,'a',1,1);
 assert.deepEqual(next[0].slots.map(c=>c?.id||null),[null,null,null,'b']);
 assert.deepEqual(next[1].slots.map(c=>c?.id||null),[null,'a','c',null]);
 assert.deepEqual(original,snapshot);
});
test('dropping onto an occupied slot swaps complete cards',()=>{
 const next=moveLayoutCard(fixture(),'a',1,2);
 assert.equal(next[0].slots[0].id,'c');assert.equal(next[1].slots[2].id,'a');
 assert.equal(next[1].slots[2].content,'First');assert.equal(next[0].slots[3].id,'b');
});
test('removing a card does not pack its neighbors',()=>{
 const next=removeLayoutCard(fixture(),'a');
 assert.deepEqual(next[0].slots.map(c=>c?.id||null),[null,null,null,'b']);
});
test('adding cards preserves explicit coordinates and refuses to overwrite cards',()=>{
 const original=fixture();const card=makeCard();const next=putCard(original,0,2,card);
 assert.equal(locateCard(next,card.id).column,2);assert.equal(next[0].slots[3].id,'b');
 assert.equal(putCard(original,0,3,card),original);
 assert.equal(moveLayoutCard(original,'a',0,4),original);
});
test('copying pages preserves sparse coordinates and creates independent cards and ids',()=>{
 const original=fixture(),copy=copyLayout(original);
 assert.notEqual(copy[0].id,original[0].id);assert.notEqual(copy[0].slots[3].id,'b');
 assert.equal(copy[0].slots[1],null);copy[0].slots[0].content='Edited';assert.equal(original[0].slots[0].content,'First');
});
test('editing a selected card keeps its row and column',()=>{
 const rows=fixture(),next=updateLayoutCard(rows,{...rows[0].slots[3],content:'Updated'});
 assert.equal(next[0].slots[3].content,'Updated');assert.equal(next[0].slots[1],null);
 assert.deepEqual(emptyRow().slots,[null,null,null,null]);
});

test('diagram labels use opening content rather than separate headings',async()=>{
 const {cardTitle}=await import('../src/lib/editor/cmsPageLayout.js');
 assert.equal(cardTitle({title:'Ignored',eyebrow:'Ignored too',content:'<p>Opening <strong>words</strong> &amp; details.</p><h2>A later heading</h2>'}), 'Opening words & details. A later heading');
 assert.equal(cardTitle({content:'<p>First paragraph.</p><p>Next paragraph.</p>'}),'First paragraph. Next paragraph.');
 assert.equal(cardTitle({content:'<p>   </p>'}),'Empty card');
 assert.ok(cardTitle({content:'<p>'+ 'a'.repeat(100) +'</p>'}).length<=80);
});

const spans = await import('../src/lib/editor/cmsPageLayout.js');
const row = (slots=[null,null,null,null]) => ({...emptyRow(),slots});
const card = (id,size='normal') => ({id,content:id,size,surfaceEnabled:true});
function assertNoOverlap(rows) {
 const used=new Set();
 rows.forEach((r,ri)=>r.slots.forEach((c,ci)=>{if(!c)return;const {width,height}=spans.cardFootprint(c);assert.ok(ci+width<=4);assert.ok(ri+height<=rows.length);for(let y=ri;y<ri+height;y++)for(let x=ci;x<ci+width;x++){assert.ok(!used.has(`${y}:${x}`));used.add(`${y}:${x}`);}}));
}
test('resizing wide anchors in column one and keeps a blocked neighbor in its row',()=>{
 const original=[row([card('a'),null,card('b'),null]),row([null,null,null,card('c')])],snapshot=structuredClone(original);
 const result=spans.resizeLayoutCard(original,{...original[0].slots[0],size:'wide'});
 assert.equal(locateCard(result,'a').row,1);assert.equal(locateCard(result,'a').column,0);
 assert.equal(locateCard(result,'b').row,0);assert.equal(locateCard(result,'c').row,2);
 assert.equal(result.length,3);assert.deepEqual(original,snapshot);assertNoOverlap(result);
});
test('a clear square covers two rows and shifts left at the right edge',()=>{
 const original=[row([null,null,null,card('a')])];
 const result=spans.resizeLayoutCard(original,{...original[0].slots[3],size:'square'});
 assert.equal(result.length,2);assert.equal(locateCard(result,'a').column,2);
 const cells=spans.layoutOccupancy(result);assert.equal(cells[1][3].card.id,'a');
 assert.equal(putCard(result,1,3,card('blocked')),result);assertNoOverlap(result);
});
test('a blocked square inserts exactly two clear rows without dropping old cards',()=>{
 const original=[row([card('a'),card('b'),null,null])];
 const result=spans.resizeLayoutCard(original,{...original[0].slots[0],size:'square'});
 assert.equal(result.length,3);assert.equal(locateCard(result,'a').row,1);assert.equal(locateCard(result,'b').row,0);assertNoOverlap(result);
});
test('insertion below a tall card preserves its whole footprint',()=>{
 const original=[row([card('a','square'),null,card('b'),null]),row()];
 const result=spans.insertLayoutRow(original,1);
 assert.equal(result[2].slots.filter(Boolean).length,0);assert.equal(locateCard(result,'a').row,0);assertNoOverlap(result);
});
test('resizing beside another tall card inserts below its covered rows',()=>{
 const original=[row([card('a'),null,card('b','square'),null]),row([card('c'),null,null,null])];
 const result=spans.resizeLayoutCard(original,{...original[0].slots[0],size:'square'});
 assert.equal(locateCard(result,'a').row,2);assert.equal(locateCard(result,'b').row,0);assert.equal(locateCard(result,'c').row,1);assertNoOverlap(result);
});
test('moving large cards respects full footprints, with safe rejection of incompatible swaps',()=>{
 const original=[row([card('a','wide'),null,null,null]),row([null,card('blocker'),null,card('b')]),row()];
 assert.equal(moveLayoutCard(original,'a',1,3),original);
 const moved=moveLayoutCard(original,'a',2,3);assert.equal(locateCard(moved,'a').row,2);assert.equal(locateCard(moved,'a').column,0);assertNoOverlap(moved);
});
test('duplicating a square uses a clear footprint and independent content',()=>{
 const original=[row([card('a','square'),null,null,null]),row()];
 const result=spans.duplicateLayoutCard(original,'a');
 const all=result.flatMap(r=>r.slots.filter(Boolean));assert.equal(all.length,2);assert.notEqual(all[0].id,all[1].id);assert.equal(all[1].size,'square');assertNoOverlap(result);
});


test('all sixteen sizes resize, reserve footprints, duplicate, and move without overlap',()=>{
 const sizes=Object.entries(spans.CARD_SIZES);
 assert.equal(sizes.length,16);
 assert.equal(new Set(sizes.map(([,size])=>`${size.width}:${size.height}`)).size,16);
 for(const [size,{width,height}] of sizes){
   const original=[row([null,null,null,card('a')])];
   const updated=spans.resizeLayoutCard(original,{...original[0].slots[3],size});
   assert.equal(locateCard(updated,'a').column,4-width);
   assert.equal(updated.length,height);assertNoOverlap(updated);
   const cells=spans.layoutOccupancy(updated);
   assert.equal(cells[height-1][3].card.id,'a');
   const duplicate=spans.duplicateLayoutCard(updated,'a');
   assert.equal(duplicate.flatMap(r=>r.slots.filter(Boolean)).length,2);assertNoOverlap(duplicate);
   const moved=spans.moveLayoutCard([...updated,row()],'a',height,0);
   assert.equal(locateCard(moved,'a').row,height);assertNoOverlap(moved);
   if(width>1||height>1){
     const blocked=[row([card('a'),card('neighbor'),null,null])];
     if(width===1)blocked.push(row([card('lower'),null,null,null]));
     const resized=spans.resizeLayoutCard(blocked,{...blocked[0].slots[0],size});
     assert.equal(locateCard(resized,'neighbor').row,0);
     assert.ok(locateCard(resized,'a').row>=1);assertNoOverlap(resized);
   }
 }
});

const groups = await import('../src/lib/editor/cmsPageLayout.js');
const groupedFixture = () => groups.createLayoutGroup([
 row([card('a'),card('b'),null,card('outside')]), row(), row(), row()
], ['a','b']);
test('grouping wraps existing coordinates and allows holes in a connected rectangle',()=>{
 const original=[row([card('a'),card('b'),null,null]),row([card('c'),null,null,null])],snapshot=structuredClone(original);
 const next=groups.createLayoutGroup(original,['a','b','c']);
 assert.deepEqual(groups.groupBounds(next,groups.layoutGroups(next)[0]),{row:0,column:0,width:2,height:2});
 assert.deepEqual(next.map(r=>r.slots),original.map(r=>r.slots));assert.deepEqual(original,snapshot);
 assert.equal(groups.layoutGroups(next).length,1);assert.equal(groups.layoutGroups(next)[0].headerEnabled,false);
});
test('group creation refuses empty/single/disconnected selections and enclosed unselected cards',()=>{
 assert.throws(()=>groups.createLayoutGroup(fixture(),[]),/two/);
 assert.throws(()=>groups.createLayoutGroup(fixture(),['a']),/two/);
 assert.throws(()=>groups.createLayoutGroup([row([card('a'),null,card('b'),null])],['a','b']),/sharing edges/);
 assert.throws(()=>groups.createLayoutGroup([row([card('a'),card('x'),card('b'),null])],['a','b']),/enclose/);
 const original=groupedFixture();assert.throws(()=>groups.createLayoutGroup(original,['a','outside']),/Ungroup/);
});
test('moving a group preserves all relative coordinates, rejects occupied rectangles and off-edge movement',()=>{
 const original=groupedFixture(),group=groups.layoutGroups(original)[0],snapshot=structuredClone(original);
 const moved=groups.moveLayoutGroup(original,group.id,2,1);
 assert.equal(locateCard(moved,'a').row,2);assert.equal(locateCard(moved,'a').column,1);assert.equal(locateCard(moved,'b').column,2);
 assert.equal(locateCard(moved,'outside').row,0);assertNoOverlap(moved);assert.deepEqual(original,snapshot);
 assert.throws(()=>groups.moveLayoutGroup(original,group.id,0,2),/clear rectangular/);
 assert.throws(()=>groups.moveLayoutGroup(original,group.id,1,3),/four page columns/);
});
test('cards rearrange within their group; outsiders cannot move inside and members cannot move outside',()=>{
 const original=groupedFixture();const moved=moveLayoutCard(original,'a',0,1);
 assert.equal(locateCard(moved,'a').column,1);assert.equal(locateCard(moved,'b').column,0);
 assert.throws(()=>moveLayoutCard(original,'outside',0,0),/orange boundary/);
 assert.throws(()=>moveLayoutCard(original,'a',2,0),/orange boundary/);
});
test('group toggles retain disabled rich text, copy with independent ids, and ungroup without changing cards',()=>{
 const original=groupedFixture(),group=groups.layoutGroups(original)[0];
 const edited=groups.updateLayoutGroup(original,{...group,headerEnabled:false,header:'<h2>Heading</h2>',footerEnabled:true,footer:'<p>Footer</p>',surfaceEnabled:false});
 const copy=copyLayout(edited),copied=groups.layoutGroups(copy)[0];
 assert.notEqual(copied.id,group.id);assert.equal(copied.header,'<h2>Heading</h2>');assert.equal(copied.surfaceEnabled,false);
 assert.ok(copied.cardIds.every(id=>locateCard(copy,id)));assert.ok(copied.cardIds.every(id=>!group.cardIds.includes(id)));
 const ungrouped=groups.ungroupLayoutCards(edited,group.id);assert.equal(groups.layoutGroups(ungrouped).length,0);assert.deepEqual(ungrouped.map(r=>r.slots),edited.map(r=>r.slots));
});
test('row insertion/removal and card deletion preserve group records without creating empty groups',()=>{
 const original=groupedFixture(),group=groups.layoutGroups(original)[0];
 const shifted=groups.insertLayoutRow(original,0);assert.equal(groups.layoutGroups(shifted)[0].id,group.id);
 const restored=groups.removeLayoutRow(shifted,0);assert.equal(groups.layoutGroups(restored)[0].id,group.id);
 const single=removeLayoutCard(original,'a');assert.deepEqual(groups.layoutGroups(single)[0].cardIds,['b']);
 assert.throws(()=>removeLayoutCard(single,'b'),/last card/);
});
test('adding a card to an enclosed empty slot joins that group; duplicating a member creates an ungrouped card outside',()=>{
 const original=groups.createLayoutGroup([row([card('a'),card('b'),null,null]),row([card('c'),null,null,null])],['a','b','c']);
 const added=putCard(original,1,1,card('d'));assert.ok(groups.layoutGroups(added)[0].cardIds.includes('d'));
 const duplicated=groups.duplicateLayoutCard(original,'a');assert.equal(groups.layoutGroups(duplicated)[0].cardIds.length,3);assert.equal(duplicated.flatMap(r=>r.slots.filter(Boolean)).length,4);
});
test('group rectangles reserve holes against other groups and cannot nest',()=>{
 const original=groups.createLayoutGroup([row([card('a'),card('b'),card('c'),null]),row([card('d'),null,card('e'),null]),row([card('f'),card('g'),card('h'),null])],['a','b','c','d','e','f','g','h']);
 const group=groups.layoutGroups(original)[0];assert.deepEqual(groups.groupBounds(original,group),{row:0,column:0,width:3,height:3});
 assert.throws(()=>groups.validateLayoutGroups(original,[group,{...group,id:'nested',cardIds:['a']}]),/one group/);
});

test('rearrangements cannot disconnect a group and rejected changes leave the original intact',()=>{
 const original=groups.createLayoutGroup([row([card('a'),card('bridge'),card('b'),null])],['a','bridge','b']);
 const snapshot=structuredClone(original);
 assert.throws(()=>removeLayoutCard(original,'bridge'),/sharing edges/);
 assert.deepEqual(original,snapshot);
});
test('row insertion respects a group that includes holes across several rows',()=>{
 const original=groups.createLayoutGroup([row([card('a'),card('b'),null,null]),row([card('c'),null,null,null])],['a','b','c']);
 const next=groups.insertLayoutRow(original,1);
 assert.equal(locateCard(next,'c').row,1);assert.equal(next.length,3);
 assert.equal(groups.removeLayoutRow(original,1),original);
});

const resizeFixture=()=>groups.createLayoutGroup([row(),row([null,card('a'),card('b'),null]),row()],['a','b']);
test('group edges grow and shrink exactly one slot in all four directions without moving cards',()=>{
 for(const direction of ['left','right','up','down']){
  const original=resizeFixture(), group=groups.layoutGroups(original)[0],before=groups.groupBounds(original,group),snapshot=structuredClone(original);
  const next=groups.resizeLayoutGroup(original,group.id,direction,true),after=groups.groupBounds(next,groups.layoutGroups(next)[0]);
  assert.equal(after.width,before.width+(['left','right'].includes(direction)?1:0));assert.equal(after.height,before.height+(['up','down'].includes(direction)?1:0));
  assert.equal(after.row,before.row-(direction==='up'?1:0));assert.equal(after.column,before.column-(direction==='left'?1:0));
  assert.deepEqual(next.map(r=>r.slots),original.map(r=>r.slots));assert.deepEqual(original,snapshot);
  const restored=groups.resizeLayoutGroup(next,group.id,direction,false);
  assert.deepEqual(groups.groupBounds(restored,groups.layoutGroups(restored)[0]),before);
 }
});
test('group resizing rejects occupied strips, overlaps, off-edge bounds, and cutting card footprints',()=>{
 const original=resizeFixture(),id=groups.layoutGroups(original)[0].id;
 for(const direction of ['left','right','up','down'])assert.throws(()=>groups.resizeLayoutGroup(original,id,direction,false),/cut into|zero slots/);
 const blocked=putCard(original,1,3,card('outside'));
 assert.throws(()=>groups.resizeLayoutGroup(blocked,id,'right'),/enclose/);
 let expanded=groups.resizeLayoutGroup(original,id,'left');assert.throws(()=>groups.resizeLayoutGroup(expanded,id,'left'),/four page columns/);
 expanded=groups.resizeLayoutGroup(original,id,'up');assert.throws(()=>groups.resizeLayoutGroup(expanded,id,'up'),/four page columns/);
 assert.ok(groups.groupResizeError(blocked,id,'right'));assert.equal(groups.groupResizeError(original,id,'right'),'');
 const neighbour=groups.createLayoutGroup([row(),row([null,card('a'),card('b'),null]),row([null,null,null,card('c')]),row([null,null,null,card('d')])],['a','b']);
 const second=groups.createLayoutGroup(neighbour,['c','d']);
 const down=groups.resizeLayoutGroup(second,idOf(second),'down');
 assert.throws(()=>groups.resizeLayoutGroup(down,idOf(down),'right'),/enclose|overlap/);
 function idOf(rows){return groups.layoutGroups(rows)[0].id;}
});
test('expanded empty margins follow group dragging, copies, and row insertion/removal',()=>{
 let original=resizeFixture();const id=groups.layoutGroups(original)[0].id;
 original=groups.resizeLayoutGroup(original,id,'up');original=groups.resizeLayoutGroup(original,id,'left');
 const moved=groups.moveLayoutGroup(original,id,3,1);
 assert.deepEqual(groups.groupBounds(moved,groups.layoutGroups(moved)[0]),{row:3,column:1,width:3,height:2});
 assert.equal(locateCard(moved,'a').row,4);assert.equal(locateCard(moved,'a').column,2);assert.equal(moved.length,5);
 const inserted=groups.insertLayoutRow(moved,0);assert.equal(groups.layoutGroups(inserted)[0].bounds.row,4);
 const removed=groups.removeLayoutRow(inserted,0);assert.deepEqual(groups.layoutGroups(removed)[0].bounds,groups.layoutGroups(moved)[0].bounds);
 assert.deepEqual(groups.layoutGroups(copyLayout(moved))[0].bounds,groups.layoutGroups(moved)[0].bounds);
 const lower=groups.resizeLayoutGroup(original,id,'down');assert.equal(groups.layoutGroups(lower)[0].bounds.height,3);
 assert.equal(groups.removeLayoutRow(original,0),original); // Reserved but empty top row.
});
test('growing down appends rows only when needed and preserves other groups when cards insert rows',()=>{
 let original=resizeFixture();const id=groups.layoutGroups(original)[0].id;
 original=groups.resizeLayoutGroup(original,id,'down');original=groups.resizeLayoutGroup(original,id,'down');
 assert.equal(original.length,4);assert.equal(groups.layoutGroups(original)[0].bounds.height,3);
 const lower=groups.createLayoutGroup([row([card('top'),card('block'),null,null]),row(),row([card('a'),card('b'),null,null])],['a','b']);
 const expanded=spans.resizeLayoutCard(lower,{...locateCard(lower,'top').card,size:'wide'});
 assert.equal(locateCard(expanded,'a').row,3);assert.equal(groups.layoutGroups(expanded)[0].bounds.row,3);
});

test('growing cannot overlap another group even when only reserved empty margins touch',()=>{
 let rows=groups.createLayoutGroup([row([card('a'),card('b'),null,null]),row(),row([null,null,card('c'),card('d')])],['a','b']);
 rows=groups.createLayoutGroup(rows,['c','d']);const [first,second]=groups.layoutGroups(rows);
 rows=groups.resizeLayoutGroup(rows,first.id,'down');rows=groups.resizeLayoutGroup(rows,second.id,'up');
 assert.throws(()=>groups.resizeLayoutGroup(rows,first.id,'right'),/overlap/);
});

test('shrink availability follows the current formation after moving the last card off an edge',()=>{
 let rows=groups.createLayoutGroup([row(),row(),row([card('a'),card('b'),null,null]),row([card('c'),card('d'),card('e'),null]),row()],['a','b','c','d','e']);
 const id=groups.layoutGroups(rows)[0].id;
 rows=groups.resizeLayoutGroup(rows,id,'down');
 assert.match(groups.groupResizeError(rows,id,'right',false),/cut into/);
 const moved=groups.moveLayoutCard(rows,'e',4,0);
 assert.equal(groups.groupResizeError(moved,id,'right',false),'');
 const controls=groups.groupResizeControls(moved,id);
 assert.equal(controls.find(control=>!control.grow&&control.direction==='right').error,'');
 const shrunk=groups.resizeLayoutGroup(moved,id,'right',false);
 assert.deepEqual(groups.layoutGroups(shrunk)[0].bounds,{row:2,column:0,width:2,height:3});
 assert.equal(locateCard(shrunk,'e').row,4);assert.equal(locateCard(shrunk,'e').column,0);
});

test('resize control checks and actual resize agree after cards are moved and resized',()=>{
 let rows=resizeFixture();const id=groups.layoutGroups(rows)[0].id;
 rows=groups.resizeLayoutGroup(rows,id,'right');
 for(const control of groups.groupResizeControls(rows,id)){
  if(control.error)assert.throws(()=>groups.resizeLayoutGroup(rows,id,control.direction,control.grow));
  else assert.doesNotThrow(()=>groups.resizeLayoutGroup(rows,id,control.direction,control.grow));
 }
});
