from pathlib import Path
from zipfile import ZipFile,ZIP_STORED
from PIL import Image
from io import BytesIO
from hashlib import sha256
root=Path('tmp/demo19')
out=Path('output/Twodolist_PNG.zip')
dirs={'gemini':'01_Gemini_챗봇','plan':'02_학습상담_Weekly_목록배정','today':'03_Today_자동_시간배정','resize':'04_시간블록_길이조절_확대','trends':'05_Trends_AI설명_학습추가','stats':'06_통계_순공시간_Gemini','cli':'07_CLI_명령어와_Gemini','extra':'08_과제_캘린더_모바일_자격증'}
counts=[5,9,11,4,7,7,8,4]
with ZipFile(out,'w',compression=ZIP_STORED) as z:
 for (key,name),n in zip(dirs.items(),counts):
  source=sorted((root/key).glob('*.png'))
  assert len(source)==n,(key,len(source))
  for p in source:
   new=p.name
   if key=='today' and p.name.startswith('05_'):new='06_시간표에_놓기_직전.png'
   if key=='today' and p.name.startswith('06_'):new='05_커서와_이동_경로_확대.png'
   if key=='plan' and p.name.startswith('06_'):new='07_토요일과_일요일에_놓기.png'
   if key=='plan' and p.name.startswith('07_'):new='06_커서와_주간_배정_확대.png'
   z.write(p,name+'/'+new)
  print(key,len(source))
 z.write('screenshots/desktop/05-exams.png',dirs['extra']+'/05_자격증_전체일정_예시.png')
with ZipFile(out) as z:
 assert z.testzip() is None
 hashes=set()
 for n in z.namelist():
  assert n.endswith('.png')
  data=z.read(n)
  im=Image.open(BytesIO(data))
  assert im.format=='PNG' and not getattr(im,'is_animated',False)
  im.verify()
  hashes.add(sha256(data).digest())
 assert len(hashes)==len(set(z.namelist()))==56
 print('PNG',len(z.namelist()),'unique',len(hashes),out.resolve(),out.stat().st_size)