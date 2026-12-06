import test from 'node:test';
import assert from 'node:assert/strict';
import { TEXT_STYLES, TEXT_SIZES, LINE_SPACINGS, textStyleForBlock } from '../src/lib/editor/richTextStyles.js';

test('the shared type scale has descending semantic headings and a balanced reading scale',()=>{
 const headings=TEXT_STYLES.filter(style=>style.group==='Headings');
 assert.deepEqual(headings.map(style=>style.tag),['h1','h2','h3','h4']);
 assert.equal(new Set(TEXT_STYLES.map(style=>style.id)).size,TEXT_STYLES.length);
 for(let i=1;i<headings.length;i++)assert.ok(parseFloat(headings[i-1].css.fontSize)>parseFloat(headings[i].css.fontSize));
 const byId=Object.fromEntries(TEXT_STYLES.map(style=>[style.id,style]));
 assert.ok(parseFloat(byId.lead.css.fontSize)>parseFloat(byId.p.css.fontSize));
 assert.ok(parseFloat(byId.p.css.fontSize)>parseFloat(byId.small.css.fontSize));
 assert.ok(TEXT_STYLES.every(style=>Number(style.css.lineHeight)>=1.15&&Number(style.css.lineHeight)<=1.6));
});
test('selection hydration distinguishes paragraph presets and handles legacy or invalid markers',()=>{
 const block=(tag,marker)=>({tagName:tag.toUpperCase(),getAttribute:()=>marker});
 assert.equal(textStyleForBlock(block('p','lead')),'lead');
 assert.equal(textStyleForBlock(block('p','small')),'small');
 assert.equal(textStyleForBlock(block('p',null)),'p');
 assert.equal(textStyleForBlock(block('h2',null)),'h2');
 assert.equal(textStyleForBlock(block('h2','lead')),'h2');
 assert.equal(textStyleForBlock(block('p','unknown')),'p');
 assert.equal(textStyleForBlock(block('li',null)),'p');
});


test('advanced size and spacing choices cover every preset metric',()=>{
 for(const style of TEXT_STYLES){
  assert.ok(TEXT_SIZES.some(size=>size.value===style.css.fontSize));
  assert.ok(LINE_SPACINGS.some(spacing=>spacing.value===style.css.lineHeight));
 }
});
