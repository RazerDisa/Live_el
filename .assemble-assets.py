from pathlib import Path
import base64, hashlib, re
p=Path('familiars.html')
s=p.read_text()
dir=Path('assets/familiars');dir.mkdir(parents=True,exist_ok=True)
def extract(name,url):
    meta,part=url.split(',')
    ext={'data:image/webp;base64':'webp','data:image/png;base64':'png','data:image/jpeg;base64':'jpg'}[meta]
    data=base64.b64decode(part,validate=True)
    file=dir/(name+'-'+hashlib.sha256(data).hexdigest()[:12]+'.'+ext)
    file.write_bytes(data)
    return file.as_posix()
url=r'data:image/[a-z]+;base64,[A-Za-z0-9+/=]+'
s,n=re.subn(r'(#terrace\{[^}]+?background:url\(")('+url+')',lambda m:m[1]+extract('terrace',m[2]),s);assert n==1
def dance_map(m):
    return re.sub(r'("([a-z]+)":")('+url+')',lambda n:n[1]+extract('dance-'+n[2],n[3]),m[0])
s,n=re.subn(r'const danceAtlases=\{[^}]+\}',dance_map,s);assert n==1
s,n=re.subn(r'(danceAtlases\.royal=")('+url+')',lambda m:m[1]+extract('dance-royal',m[2]),s);assert n==1
a=s.index('const danceWarm=');b=s.index('allFrames.royal=',a)
s=s[:a]+'''const danceSheets = new Map();
function warmDance(type) {
  if (!danceAtlases[type] || danceSheets.has(type)) return;
  const image = new Image();
  danceSheets.set(type, image);
  image.onerror = () => danceSheets.delete(type);
  image.src = danceAtlases[type];
}
'''+s[b:]
s=s.replace("function dancePose(p,now,s,list){let elapsed=", """function dancePose(p,now,s,list){
  const sheet = danceSheets.get(visualType(p));
  if (!sheet?.complete || !sheet.naturalWidth) return null;
  let elapsed=""")
assert len(list(dir.glob('dance-*')))==10
p.write_text(s)
