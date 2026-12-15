const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  try{
    const context=await browser.newContext({viewport:{width:1360,height:900}});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto('http://127.0.0.1:8765/MyMusicPlayer/');
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='1 faixas');
    await page.evaluate(()=>navigator.serviceWorker.ready);
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.locator('#saveOffline').click();
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('1 disponíveis offline'));
    await page.locator('#trackList .row-main').first().click();
    await page.waitForFunction(()=>document.getElementById('play').dataset.state==='true');
    await page.waitForFunction(()=>document.getElementById('elapsed').textContent!=='0:00');
    await page.locator('#play').click();
    await page.waitForFunction(()=>document.getElementById('play').dataset.state==='false');
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('1 disponíveis offline'));
    await page.locator('#trackList .row-main').first().click();
    await page.waitForFunction(()=>document.getElementById('play').dataset.state==='true');
    await page.waitForFunction(()=>document.getElementById('elapsed').textContent!=='0:00');
    await page.locator('#play').click();
    await page.locator('#files').setInputFiles('musics/test/Example - Test track.mp3');
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('2 disponíveis offline'));
    await page.reload();
    await page.waitForFunction(()=>document.getElementById('libraryStatus').textContent.includes('2 disponíveis offline'));
    await page.locator('#search').fill('unmatched');
    await page.waitForFunction(()=>document.getElementById('listCount').textContent==='0 faixas');
    await page.locator('#search').fill('');
    await page.setViewportSize({width:390,height:844});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    assert.deepEqual(errors,[]);
    console.log('PASS: catalog, storage, audio, offline reload, import persistence, search and responsive bounds.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});