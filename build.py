"""Build a static Pages site; no Python required on the user's device."""
from pathlib import Path
from urllib.parse import quote
import json, shutil, struct, zlib, math, os

ROOT=Path(__file__).resolve().parent
OUT=ROOT/'dist'
if OUT.exists(): shutil.rmtree(OUT)
OUT.mkdir()
for name in ('index.html','ui.css','ui.js','sw.js','manifest.webmanifest','icon.svg'):
    shutil.copy2(ROOT/name,OUT/name)
(OUT/'sw.js').write_text((OUT/'sw.js').read_text(encoding='utf-8').replace('BUILD_SHA',os.environ.get('GITHUB_SHA','local')),encoding='utf-8')
music=ROOT/'musics'
tracks=[]
for p in sorted(music.rglob('*'),key=lambda p:p.as_posix().casefold()):
    if not p.is_file() or p.suffix.lower() not in ('.mp3', '.opus') or p.is_symlink(): continue
    rel=p.relative_to(ROOT).as_posix()
    target=OUT/rel
    target.parent.mkdir(parents=True,exist_ok=True)
    shutil.copy2(p,target)
    tracks.append({'name':p.name,'path':p.relative_to(music).as_posix(),'url':quote(rel,safe='/')})
(OUT/'tracks.json').write_text(json.dumps(tracks,ensure_ascii=False,indent=2),encoding='utf-8')
(OUT/'.nojekyll').touch()

def chunk(t,d):
    return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
def icon(n):
    pixels=bytearray()
    for y in range(n):
        pixels.append(0)
        for x in range(n):
            a=(x+.5)*512/n-256;b=(y+.5)*512/n-256
            d=1e6
            for theta in (-math.pi*35/180,math.pi*35/180):
                u=a*math.cos(theta)+b*math.sin(theta)
                v=-a*math.sin(theta)+b*math.cos(theta)
                d=min(d,abs(math.hypot(u/155,v/66)-1)*90)
            alpha=max(0,min(1,(8-d)*n/512+.5),min(1,(29-math.hypot(a,b))*n/512+.5))
            pixels.extend(round(lo+(hi-lo)*alpha) for lo,hi in zip((16,19,31),(166,202,255)))
    data=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',n,n,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(pixels,9))+chunk(b'IEND',b'')
    (OUT/f'icon-{n}.png').write_bytes(data)
for n in (192,512): icon(n)
print(f'Built {len(tracks)} audio tracks in {OUT}')
