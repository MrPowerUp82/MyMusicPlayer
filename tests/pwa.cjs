const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  try{
    const context=await browser.newContext({viewport:{width:1360,height:900}});
    // Observe the same callbacks that the browser invokes for hardware media keys.
    await context.addInitScript(()=>{
      if(!navigator.mediaSession)return;
      window.mediaTestHandlers={};
      const original=navigator.mediaSession.setActionHandler.bind(navigator.mediaSession);
      navigator.mediaSession.setActionHandler=(action,handler)=>{
        original(action,handler);
        window.mediaTestHandlers[action]=handler;
      };
    });
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE ERROR:',e.message);});
    page.setDefaultTimeout(45000);
    await page.goto('http://127.0.0.1:8765/MyMusicPlayer/');
    // A favorite from an older version must still be recognized after upgrading.
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='1 faixas');
    await page.evaluate(()=>localStorage.setItem('orbita.favorites',JSON.stringify(['remote:'+libraryTracks[0].url])));
    await page.reload();
    await page.waitForFunction(()=>document.querySelector('#trackList [aria-pressed="true"]'));
    await page.locator('#quality').evaluate(e=>{e.value='100000';e.dispatchEvent(new Event('change'));});
    await page.locator('#strength').evaluate(e=>{e.value='0.65';e.dispatchEvent(new Event('input'));});
    await page.locator('#volume').evaluate(e=>{e.value='0.37';e.dispatchEvent(new Event('input'));});
    await page.locator('#shuffle').click();
    await page.locator('#repeat').click();
    await page.locator('#favorites').click();
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='1 faixas');
    async function assertPreferences(volume,active,quality,strength){
      assert.equal(await page.locator('#volume').inputValue(),volume);
      assert.equal(await page.locator('#mobileVolume').inputValue(),volume);
      assert.equal(await page.locator('#shuffle').getAttribute('aria-pressed'),String(active));
      assert.equal(await page.locator('#repeat').getAttribute('aria-pressed'),String(active));
      assert.equal(await page.locator('#quality').inputValue(),quality);
      assert.equal(await page.locator('#strength').inputValue(),strength);
    }
    await assertPreferences('0.37',true,'100000','0.65');
    assert.equal(await page.locator('#favorites').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#trackList [aria-pressed="true"]').count(),1);
    await page.locator('#all').click();
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='1 faixas');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.locator('#saveOffline').click();
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('1 disponíveis offline'));
    await page.locator('#trackList .row-main').first().click();
    await page.waitForFunction(()=>document.getElementById('play').dataset.state==='true');
    assert.ok(Math.abs(await page.evaluate(()=>master.gain.value)-0.37)<0.001);
    await page.waitForFunction(()=>document.getElementById('elapsed').textContent!=='0:00');
    await page.locator('#play').click();
    await page.waitForFunction(()=>document.getElementById('play').dataset.state==='false');
    await context.setOffline(true);
    await page.reload();
    await assertPreferences('0.37',true,'100000','0.65');
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('1 disponíveis offline'));
    await page.locator('#trackList .row-main').first().click();
    await page.waitForFunction(()=>document.getElementById('play').dataset.state==='true');
    await page.waitForFunction(()=>document.getElementById('elapsed').textContent!=='0:00');
    await page.locator('#play').click();
    await page.locator('#files').setInputFiles(process.env.ORBITA_FIXTURE);
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('2 disponíveis offline'));
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('2 disponíveis offline'));
    await page.locator('#search').fill('unmatched');
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='0 faixas');
    await page.locator('#search').fill('');
    // Exercise system actions and DOM media keys with two offline tracks.
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='2 faixas');
    const waitPlaying=playing=>page.waitForFunction(v=>isPlaying()===v&&document.getElementById('play').dataset.state===String(v)&&navigator.mediaSession.playbackState===(v?'playing':'paused'),playing);
    const mediaAction=(action,details={})=>page.evaluate(({action,details})=>window.mediaTestHandlers[action]({action,...details}),{action,details});
    const mediaKey=(key,repeat=false)=>page.evaluate(({key,repeat})=>{
      return !document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key,code:key,bubbles:true,cancelable:true,repeat}));
    },{key,repeat});
    await page.locator('#trackList .row-main').first().click();
    await waitPlaying(true);
    assert.equal(await page.locator('#stageTitle').textContent(),await page.evaluate(()=>infoFor(active()).title));
    assert.equal(await page.locator('#visualStatus').textContent(),'Em reprodução');
    assert.equal(await page.evaluate(()=>navigator.mediaSession.playbackState),'playing');
    assert.ok(await page.evaluate(()=>navigator.mediaSession.metadata.title));
    const first=await page.evaluate(()=>keyFor(active()));
    await page.locator('#search').focus();
    assert.equal(await mediaKey('MediaPlayPause'),true);
    await waitPlaying(false);
    assert.equal(await page.evaluate(()=>navigator.mediaSession.playbackState),'paused');
    assert.equal(await mediaKey('MediaPlayPause',true),true);
    await waitPlaying(false);
    await mediaAction('play');
    await waitPlaying(true);
    await mediaAction('nexttrack');
    await page.waitForFunction(k=>active()&&keyFor(active())!==k&&isPlaying(),first);
    assert.equal(await mediaKey('MediaTrackPrevious'),true);
    await page.waitForFunction(k=>active()&&keyFor(active())===k&&isPlaying(),first);
    await mediaAction('pause');
    await waitPlaying(false);
    await mediaAction('seekto',{seekTime:0.5});
    assert.ok(Math.abs(await page.evaluate(()=>position())-0.5)<0.2);
    await mediaAction('play');
    await waitPlaying(true);
    assert.equal(await mediaKey('MediaStop'),true);
    await waitPlaying(false);
    assert.equal(await page.evaluate(()=>position()),0);
    // Reopening offline restores the selected track, queue and exact paused position.
    await page.locator('#trackList .row-main').nth(1).click();
    await waitPlaying(true);
    await mediaAction('pause');
    await waitPlaying(false);
    await page.waitForFunction(()=>audio.readyState>=1&&duration()>1);
    await mediaAction('seekto',{seekTime:0.75});
    await page.waitForFunction(()=>!audio.seeking&&Math.abs(position()-0.75)<0.1);
    const resume=await page.evaluate(()=>({track:keyFor(active()),position:position(),queue:tracks.map(keyFor)}));
    await page.reload();
    await page.waitForFunction(()=>mode==='file'&&audio.readyState>=1&&!audio.seeking&&pendingResume===null);
    await waitPlaying(false);
    assert.equal(await page.evaluate(()=>keyFor(active())),resume.track);
    assert.deepEqual(await page.evaluate(()=>tracks.map(keyFor)),resume.queue);
    assert.ok(Math.abs(await page.evaluate(()=>position())-resume.position)<0.1);
    assert.equal(await page.locator('#stageTitle').textContent(),await page.evaluate(()=>infoFor(active()).title));
    assert.equal(await page.locator('#library').textContent(),'Continuar música');
    await page.locator('#library').click();
    await waitPlaying(true);
    assert.ok(await page.evaluate(()=>position())>=resume.position-0.1);
    await mediaAction('pause');
    await waitPlaying(false);
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    // The mobile slider must update the same volume, including mute.
    await page.locator('#mobileVolume').evaluate(e=>{e.value='0';e.dispatchEvent(new Event('input'));});
    await page.locator('#shuffle').click();
    await page.locator('#repeat').click();
    await page.locator('#trackList [aria-pressed="true"]').first().click();
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='2 faixas');
    await assertPreferences('0',false,'100000','0.65');
    assert.equal(await page.locator('#trackList [aria-pressed="true"]').count(),0);
    // Broken or invalid data must not prevent opening the player.
    await page.evaluate(()=>{
      localStorage.setItem('orbita.settings','{broken');
      localStorage.setItem('orbita.playback','{broken');
      localStorage.setItem('orbita.favorites',JSON.stringify({invalid:true}));
    });
    await page.reload();
    await assertPreferences('1',false,'500000','1');
    await page.evaluate(()=>localStorage.setItem('orbita.settings',JSON.stringify({volume:12,shuffle:'false',repeat:1,strength:-4,quality:123})));
    await page.reload();
    await assertPreferences('1',false,'500000','0');
    // Folder navigation works with downloaded tracks, local imports and subfolders.
    await page.waitForFunction(()=>saved.length===2);
    await page.evaluate(async()=>{
      const blob=saved.find(t=>t.blob).blob;
      const files=['Rock/A.mp3','Rock/B.mp3','Rock/Classic/C.mp3'].map((path,i)=>{
        const file=new File([blob],path.split('/').pop(),{type:'audio/mpeg',lastModified:i+1});
        Object.defineProperty(file,'webkitRelativePath',{value:path});
        return file;
      });
      await importFiles(files);
    });
    await page.locator('#folders').click();
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='4 pastas');
    assert.equal(await page.locator('#folders').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#trackList').isVisible(),false);
    assert.equal(await page.locator('#folderList [data-folder="musics/test"]').count(),1);
    assert.equal(await page.locator('#folderList [data-folder="Dispositivo"]').count(),1);
    const rock=page.locator('#folderList [data-folder="Dispositivo/Rock"]');
    assert.equal(await rock.locator('small').textContent(),'2 faixas');
    await page.locator('#search').fill('Classic');
    assert.equal(await page.locator('.folder-card').count(),1);
    await page.locator('.folder-card').click();
    assert.equal(await page.locator('#listTitle').textContent(),'Dispositivo/Rock/Classic');
    assert.equal(await page.locator('#trackList .row-main').count(),1);
    await page.locator('#folderBack').click();
    await rock.click();
    assert.equal(await page.locator('#trackList .row-main').count(),2);
    await page.locator('#search').fill('A.mp3');
    assert.equal(await page.locator('#trackList .row-main').count(),1);
    await page.locator('#search').fill('not found');
    assert.equal(await page.locator('#library').isDisabled(),true);
    await page.locator('#search').fill('');
    assert.equal(await page.locator('#library').textContent(),'Reproduzir pasta');
    await page.locator('#library').click();
    await waitPlaying(true);
    assert.deepEqual(await page.evaluate(()=>tracks.map(t=>folderFor(t))),['Dispositivo/Rock','Dispositivo/Rock']);
    const folderFirst=await page.evaluate(()=>keyFor(active()));
    await mediaAction('nexttrack');
    await page.waitForFunction(k=>active()&&keyFor(active())!==k&&isPlaying(),folderFirst);
    await mediaAction('pause');
    await waitPlaying(false);
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('listTitle').textContent==='Dispositivo/Rock'&&document.querySelectorAll('#trackList .row-main').length===2);
    assert.equal(await page.locator('#folders').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#folderBack').isVisible(),true);
    await page.locator('#all').click();
    assert.equal(await page.locator('#trackList .row-main').count(),5);
    // Frosted overlays must not blur the live visualizer or the entire track list.
    const glass=await page.evaluate(()=>{
      const filter=id=>getComputedStyle(document.querySelector(id)).backdropFilter;
      return {supported:CSS.supports('backdrop-filter','blur(1px)'),
        topbar:filter('.topbar'),dock:filter('#controls'),canvas:filter('#canvas'),list:filter('.collection'),
        background:getComputedStyle(document.querySelector('.app')).backgroundImage};
    });
    assert.ok(glass.background.includes('radial-gradient'));
    if(glass.supported){
      assert.ok(glass.topbar.includes('blur('));
      assert.ok(glass.dock.includes('blur('));
      assert.equal(glass.canvas,'none');
      assert.equal(glass.list,'none');
    }
    // Futuristic shell: test the dock and settings across small phones, tablets,
    // desktops and landscape without clipping or horizontal overflow.
    for(const viewport of [{width:320,height:740},{width:375,height:812},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900},{width:667,height:375}]){
      await page.setViewportSize(viewport);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      const topbar=await page.locator('.topbar').boundingBox(),full=await page.locator('#full').boundingBox();
      assert.ok(topbar&&full&&full.x>=topbar.x+6&&full.x+full.width<=topbar.x+topbar.width-6,'fullscreen button clipped at '+viewport.width);
      for(const id of ['folders','play','shuffle','repeat','prev','next','like','settings']){
        const r=await page.locator('#'+id).boundingBox();
        assert.ok(r&&r.x>=-1&&r.y>=-1&&r.x+r.width<=viewport.width+1&&r.y+r.height<=viewport.height+1,id+' clipped at '+viewport.width);
      }
      await page.locator('#settings summary').click();
      const panel=await page.locator('.settings-panel').boundingBox();
      assert.ok(panel&&panel.x>=-1&&panel.y>=-1&&panel.x+panel.width<=viewport.width+1&&panel.y+panel.height<=viewport.height+1,'settings clipped at '+viewport.width);
      await page.locator('#settings summary').click();
    }
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('#play').evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
    assert.deepEqual(errors,[]);
    const lite=await browser.newContext({viewport:{width:1280,height:800}});
    await lite.addInitScript(()=>{
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type==='webgl2'?null:original.call(this,type,...args);
      };
    });
    const litePage=await lite.newPage(),liteErrors=[];
    litePage.on('pageerror',e=>liteErrors.push(e.message));
    await litePage.goto('http://127.0.0.1:8765/MyMusicPlayer/');
    await litePage.locator('#fallbackVisual').waitFor({state:'visible'});
    assert.equal(await litePage.locator('#canvas').isVisible(),false);
    assert.equal(await litePage.locator('#notice').textContent(),'');
    await litePage.locator('#demo').click();
    await litePage.waitForFunction(()=>document.getElementById('visualStatus').textContent==='Em reprodução');
    assert.equal(await litePage.locator('#stageTitle').textContent(),'Órbita — Demo');
    assert.deepEqual(liteErrors,[]);
    await lite.close();
    console.log('PASS: catalog, storage, audio, offline reload, import persistence, search, responsive bounds and persistent preferences (including offline reload, legacy favorites and invalid settings), media session, multimedia key handlers and responsive futuristic shell.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});




