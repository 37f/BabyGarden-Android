const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const apk=path.join(root,'release/BabyGarden-1.0.0.apk');
const bt=process.env.BABYGARDEN_BUILD_TOOLS;
const run=(name,args)=>execFileSync(path.join(bt,name),args,{encoding:'utf8'});
test('APK declares correct identity, SDK and no permissions',()=>{
  assert.ok(fs.existsSync(apk),'signed installable APK must exist');
  assert.ok(bt,'set BABYGARDEN_BUILD_TOOLS');
  const info=run('aapt2',['dump','badging',apk]);
  assert.match(info,/package: name='com.yaya.playgarden' versionCode='1' versionName='1.0.0'/);
  assert.match(info,/minSdkVersion:'23'/);assert.match(info,/targetSdkVersion:'35'/);
  assert.match(info,/launchable-activity: name='com.yaya.playgarden.MainActivity'/);
  const permissions=run('aapt2',['dump','permissions',apk]);assert.doesNotMatch(permissions,/uses-permission/);
});
test('APK includes exactly the tested offline assets and valid DEX',()=>{
  assert.ok(fs.existsSync(apk),'signed installable APK must exist');
  const names=execFileSync('unzip',['-Z1',apk],{encoding:'utf8'}).split('\n');
  for(const name of ['index.html','style.css','app.js','art.js','core.js']){
    assert.ok(names.includes('assets/'+name));
    const packed=execFileSync('unzip',['-p',apk,'assets/'+name]);
    assert.deepEqual(packed,fs.readFileSync(path.join(root,'assets',name)));
  }
  const dex=execFileSync('unzip',['-p',apk,'classes.dex']);assert.equal(dex.subarray(0,4).toString(),'dex\n');
});
test('APK verifies with Android signing schemes',()=>{
  assert.ok(fs.existsSync(apk),'signed installable APK must exist');
  const verify=run('apksigner',['verify','--verbose',apk]);
  assert.match(verify,/Verified using v1 scheme[^\n]*true/);assert.match(verify,/Verified using v2 scheme[^\n]*true/);
  run('zipalign',['-c','-v','4',apk]);
});
