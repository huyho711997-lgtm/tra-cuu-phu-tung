const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('scene-standalone-map.js','utf8');
const code=source.slice(source.indexOf('  const carSvg='),source.indexOf('  async function geocode'));
const ctx=vm.createContext({COLOR:{a:'#123',b:'#456'},esc:String});
vm.runInContext(code+';this.scale=carScale;this.icon=iconOf;',ctx);
test('vehicle maintains relative map scale and its rotation and anchor',()=>{
  const L={divIcon:options=>options};
  for(const [zoom,expected] of [[17,.25],[18,.5],[19,1],[20,2],[21,4],[22,4]]){
    const scale=ctx.scale(zoom,19),icon=ctx.icon(L,{t:'carA',rot:35},true,10,scale);
    assert.equal(scale,expected);
    assert.equal(icon.iconSize[0],28*expected);
    assert.equal(icon.iconSize[1],52*expected);
    assert.equal(icon.iconAnchor[0],14*expected);
    assert.equal(icon.iconAnchor[1],26*expected);
    assert.match(icon.html,/rotate\(45deg\)/);
  }
});
test('map avoids enlarging tiles beyond their native zoom',()=>{
  assert.match(source,/osm:.*max:19,native:19/);
  assert.match(source,/sat:.*max:19,native:19/);
  assert.match(source,/map\.setMaxZoom\(useVector\?22:19\)/);
  assert.match(source,/if\(map\.getZoom\(\)>\(useVector\?22:19\)\)map\.setZoom\(19/);
  assert.match(source,/if\(!gl\.loaded\(\)\|\|vectorFailed\)throw Error/);
  assert.match(source,/ctx\.scale\(carScale\(map\.getZoom\(\),o\.sizeZoom/);
});
