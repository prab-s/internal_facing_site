import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parse, compile} from 'svelte/compiler';

const filename = new URL('../src/lib/editor/ProductWorkspace.svelte', import.meta.url);
const source = fs.readFileSync(filename, 'utf8');
const ast = parse(source);
const functions = ast.instance.content.body.filter(n => n.type === 'FunctionDeclaration');
function code(names) {return functions.filter(n=>names.includes(n.id.name)).map(n=>source.slice(n.start,n.end)).join('\n');}
function editor(options={}) {
  return new Function('options', `
    let mode='editExisting', editingProductId=7, selectedProductId=7;
    let error='', loading=false, savingProductDetails=false, savingMapPoints=false;
    let currentProduct=null, products=[], productDescriptionSections=[], productDescriptionFieldCount=0;
    let graphStyleForm={band_graph_faded_opacity:0.18}, fanAcousticTable=null;
    let productForm={model:'Test',product_type_key:'fan',series_id:12};
    let rpmLines=[{id:1,rpm:1000}], rpmPoints=[{rpm_line_id:1,airflow:1.25,pressure:20.75}];
    let efficiencyPoints=[{airflow:1.5,efficiency_centre:0.25,efficiency_lower_end:0.1}];
    let mapPointSaveProgress={}, mapPointSaveProgressMessage='';
    const calls=[], success=[];
    const clearSuccessToast=()=>{}, addSuccess=m=>success.push(m);
    const isFanAcousticTableVisible=()=>false;
    const normalizeOptionalColor=v=>v||null;
    const createDescriptionFieldPayload=()=>({});
    const serializeParameterGroups=()=>{if(options.serializerError) throw Error('Invalid parameter');return []};
    const serializeFanAcousticTable=()=>null;
    const serializeGraphLinesForReplace=()=>rpmLines.map(l=>({...l,points:rpmPoints}));
    const serializeEfficiencyPointsForReplace=()=>efficiencyPoints;
    const isGraphCsvImportSave=()=>false;
    const beginMapPointSave=async()=>{savingMapPoints=true;};
    const advanceMapPointSave=async()=>{}, waitForProgressPaint=async()=>{};
    const finishMapPointSave=()=>{savingMapPoints=false;};
    const replaceProductGraphData=async(id,body)=>{calls.push(['graph',id,body]);if(options.graphError)throw Error('Graph save failed');};
    const refreshGraphImage=async()=>{};
    const updateProduct=async(id,body)=>{calls.push(['product',id,body]);return {id,...body};};
    const getProducts=async()=>[], loadProductData=async()=>{};
    ${code(['isBlankEditorNumericValue','isValidEditorNumericValue','isValidEditorIntegerValue','collectEditorNumericValidationErrors','saveMapPoints','saveProduct'])}
    return {save:()=>saveProduct(),setBadValue:()=>{rpmPoints[0].pressure='bad';},state:()=>({error,loading,savingProductDetails,savingMapPoints,calls,success})};
  `)(options);
}

test('decimal graph coordinates and scaled overlays save without losing series assignment', async () => {
  const e=editor(); await e.save();
  const s=e.state(); assert.equal(s.error,'');
  assert.deepEqual(s.calls.map(c=>c[0]),['graph','product']);
  assert.equal(s.calls[0][2].rpm_lines[0].points[0].pressure,20.75);
  assert.equal(s.calls[1][2].series_id,12);
  assert.deepEqual(s.success,['All changes saved.']);
});

test('invalid numeric and serialization errors surface and clear saving flags', async () => {
  for(const options of [{}, {serializerError:true}]) {
    const e=editor(options);if(!options.serializerError)e.setBadValue();await e.save();
    const s=e.state();assert.ok(s.error);assert.equal(s.calls.length,0);
    assert.equal(s.loading,false);assert.equal(s.savingProductDetails,false);
  }
});

test('graph failures stop the details save and never report success', async () => {
  const e=editor({graphError:true});await e.save();const s=e.state();
  assert.equal(s.error,'Graph save failed');assert.deepEqual(s.calls.map(c=>c[0]),['graph']);
  assert.deepEqual(s.success,[]);assert.equal(s.loading,false);assert.equal(s.savingMapPoints,false);
});

test('series dropdown expressions explicitly depend on async metadata', () => {
  const each=[];
  function walk(value) {
    if(!value || typeof value!=='object')return;
    if(value.type==='EachBlock' && value.expression?.callee?.name==='seriesForType')each.push(value);
    for(const [key,child] of Object.entries(value))if(key!=='parent') {
      if(Array.isArray(child))child.forEach(walk);else if(child && typeof child==='object')walk(child);
    }
  }
  walk(ast.html);assert.equal(each.length,3);
  for(const block of each)assert.equal(block.expression.arguments[1].name,'seriesRecords');
  const select=new Function(`${code(['seriesForType'])};return seriesForType;`)();
  assert.deepEqual(select('fan',[],12),[]);
  const records=[{id:12,name:'AX5',product_type_key:'fan'},{id:13,name:'UDC',product_type_key:'fan'},{id:14,name:'Other',product_type_key:'pump'}];
  assert.deepEqual(select('fan',records,12).map(s=>s.id),[12,13]);
  assert.deepEqual(select('fan',records,14).map(s=>s.id),[12,14,13]);
});

test('editor renders error feedback and compiles', () => {
  function findErrorBlock(node) {
    if (!node || typeof node !== 'object') return null;
    if (node.type === 'IfBlock' && node.expression?.name === 'error') return node;
    for (const value of Object.values(node)) {
      const found = Array.isArray(value) ? value.map(findErrorBlock).find(Boolean) : findErrorBlock(value);
      if (found) return found;
    }
    return null;
  }
  const errorBlock = findErrorBlock(ast.html);
  assert.ok(errorBlock,'Errors need a visible alert');
  assert.match(source.slice(errorBlock.start,errorBlock.end),/role="alert"/);
  assert.doesNotThrow(()=>compile(source,{filename:filename.pathname,generate:'client'}));
});
