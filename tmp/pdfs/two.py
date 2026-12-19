from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor
from PIL import Image
import glob, zipfile, pypdfium2, pypdf
for f,n in [('R','malgun'),('B','malgunbd')]:
    fm.registerFont(TTFont(f,'C:/Windows/Fonts/'+n+'.ttf'))
z=zipfile.ZipFile(glob.glob('04*.zip')[0])
path='output/pdf/01-03_Twodolist.pdf'
c=Canvas(path,pagesize=(960,540))
c.setTitle('Twodolist | 서비스 소개와 오픈소스 활용 및 기술 설계')
ink='#142621';green='#087156';gray='#425650';border='#CEDBD5'
def t(x,y,s,size=13,b=False,col=ink):
    f='B' if b else 'R'
    c.setFont(f,size);c.setFillColor(HexColor(col));c.drawString(x,540-y,s)
    return x+fm.stringWidth(s,f,size)
def line(y,x=36,w=888):
    c.setStrokeColor(HexColor(border));c.setLineWidth(.8);c.line(x,540-y,x+w,540-y)
def head(n,title):
    t(35,28,'①②③'[n-1]+' '+title,10,True,'#223832')
    c.setStrokeColor(HexColor('#CEDCD4'));c.setLineWidth(1);c.line(35,501,925,501)

def img(i,x,y,w,h):
    a=Image.open(z.open(next(k for k in z.namelist() if k.startswith('0'+str(i)+'-')))) if i else Image.open('src/assets/todo-app.png')
    print(i,a.size)
    r=min(w/a.width,h/a.height);ww=a.width*r;hh=a.height*r
    c.drawImage(ImageReader(a),x+(w-ww)/2,540-y-hh,ww,hh,mask='auto')
def sub(y,title,x=36):
    t(x,y,title,16,True,green)
def body(y,rows,x=36,limit=925):
    for j,s in enumerate(rows):
        assert t(x,y+21*j,s,13,False,gray)<limit,s
def table(y,xs,labels,rows,w=888,h=31):
    c.setFillColor(HexColor('#E5F3EC'));c.rect(36,540-y-29,w,29,fill=1,stroke=0)
    for x,label in zip(xs,labels):t(x,y+19,label,12,True,green)
    for i,row in enumerate(rows):
        for j,(x,s) in enumerate(zip(xs,row)):
            assert t(x,y+29+h*i+h/2+4,s,12,j==0,ink if j==0 else gray)<(xs+[36+w])[j+1]-4,s
        line(y+29+h*(i+1),36,w)
head(1,'Project Overview — 프로젝트 소개')
sub(75,'프로젝트명 및 팀원')
t(36,117,'Twodolist',31,True)
t(205,115,'장시영   ·   송현근',14,True,gray)
sub(167,'개발 배경 및 목적')
body(195,['과제 제출과 시험 준비가 겹치면 완료 여부만으로는 무엇부터','시작할지 판단하기 어렵습니다. 중요도와 마감일을 함께 살펴보고','실제로 공부할 시간까지 정할 수 있도록 만들었습니다.'],limit=463)
sub(282,'주요 사용자 및 서비스 가치')
body(310,['과제, 팀 프로젝트, 자격증을 함께 준비하는 컴퓨터공학 전공생과','학습 시간을 계획하려는 대학생이 주요 사용자입니다. 학교 과제와','자격증 일정을 한곳에서 확인해 정보를 찾는 시간을 줄입니다.'],limit=463)
c.drawImage('tmp/pdfs/greeting.png',457,202,468,468*950/1760)
line(390)
sub(421,'서비스의 핵심 기능')
for x,label,rows in [(36,'할 일과 일정 관리',['할 일을 등록·수정·삭제하고 오늘, 주간,','전체 화면에서 완료 여부를 관리합니다.']),(341,'우선순위와 시간 배정',['중요도순으로 정렬하고 마감일을 확인한 뒤','오늘 시간표에 작업 시간을 배정합니다.']),(652,'AI 도우미와 외부 정보',['자연어로 일정을 바꾸고 학교 과제, 자격증','시험 일정, 개발 트렌드를 확인합니다.'])]:
    t(x,452,str([36,341,652].index(x)+1)+'.  '+label,14,True);body(477,rows,x,x+285)
c.showPage()
head(2,'Open Source & Differentiation — 오픈소스 활용 및 차별성')
sub(72,'선정한 오픈소스 및 선정 이유')
body(98,['React와 JavaScript 기반의 todos-app-react를','선정했습니다. 입력과 목록 표시가 컴포넌트로 분리돼','기존 구조를 파악하고 기능을 확장하기 쉬웠습니다.'],limit=400)
sub(191,'기존 오픈소스의 주요 기능 및 한계점')
body(217,['할 일 추가·삭제와 완료 상태별 필터링은 가능하지만,','과제 마감일과 수행 날짜를 구분하거나 시간대별로','할 일을 배치하는 기능은 없었습니다.'],limit=400)
url='https://github.com/muhdabbasworks/todos-app-react'
scale=238/580
c.saveState()
clip=c.beginPath();clip.rect(401,340,238,86);c.clipPath(clip,stroke=0)
c.drawImage('src/assets/todo-app.png',401-372*scale,426-(762-211)*scale,1395*scale,762*scale)
c.restoreState()
c.setStrokeColor(HexColor(border));c.rect(401,299,238,166)
c.saveState()
scale=238/763
clip=c.beginPath();clip.rect(687,299,238,166);c.clipPath(clip,stroke=0)
c.drawImage('tmp/pdfs/greeting.png',687-595*scale,465-(950-258)*scale,1760*scale,950*scale)
c.restoreState()
c.setStrokeColor(HexColor(green));c.setLineWidth(2.6)
c.lines([(649,382,677,382),(668,391,677,382),(668,373,677,382)])
t(401,66,'todos-app-react',12,True,gray);t(687,66,'Twodolist',12,True,green)
t(401,267,'원본 GitHub URL',12,True,green)
a=t(513,267,url,12,False,gray);c.linkURL(url,(513,269,a,286))
t(a+15,267,'MIT License',12,True)
sub(311,'개선한 기능 및 새롭게 구현한 기능')
table(326,[48,181,420],['기능','기존 오픈소스','개선 및 확장 내용'],[
('할 일 관리','추가·조회·삭제·완료 처리','등록한 할 일의 제목과 상세 정보를 수정하고 수행 날짜를 변경합니다.'),
('우선순위','완료 상태별 필터링','중요도를 0~100점으로 설정하고 중요도순 또는 수행 날짜순으로 정렬합니다.'),
('일정 관리와 UI/UX','단순 목록 중심의 화면','오늘·주간·전체 화면을 구분하고 시간표에 할 일을 배치할 수 있게 했습니다.'),
('자연어 일정 관리','미지원','Gemini 챗봇에 일상적인 표현으로 할 일 추가와 일정 변경을 요청합니다.'),
('외부 정보 조회','미지원','Open API를 연동해 과제 마감일, 자격증 시험 일정, 인기 저장소를 보여 줍니다.')])
c.showPage()
head(3,'Service Design & Technology — 서비스 설계 및 활용 기술')
sub(72,'전체 서비스 구조 및 사용자 이용 흐름')
for i,(x,s) in enumerate([(36,'과제 조회 또는 직접 등록'),(271,'중요도와 마감일 확인'),(495,'수행일과 시간 배정'),(709,'완료 처리 및 통계 확인')],1):
    t(x,118,f'{i}.  {s}',14,True)
line(151)
sub(180,'주요 사용 기술 및 라이브러리')
body(205,['JavaScript로 정렬과 일정 변경을 처리하고 HTML과 CSS로 화면을 구성합니다. Vite로 개발·빌드하고 fast-xml-parser로 XML을 읽습니다.'])
sub(245,'React 및 Open API 활용 내용')
body(270,['React Context로 오늘·주간·전체 화면이 할 일과 시간표 데이터를 공유합니다.'])
table(286,[47,195],['API 명칭','활용 기능'],[
('Google Gemini API','AI 챗봇으로 일정을 관리하고 과제 제출 여부와 마감일을 분석해 요약합니다.'),
('GitHub API','REST로 인기 저장소와 사용자 프로필을, GraphQL로 기여 내역을 조회합니다.'),
('Canvas LMS API','학교 과제와 제출 여부를 조회하고 마감일을 주간 일정에 표시합니다.'),
('Q-Net Open API','한국산업인력공단의 국가기술자격 원서 접수 기간과 시험일을 조회합니다.')],w=578,h=30)
img(1,628,296,143,91);img(5,781,296,143,91)
t(628,405,'자격증 시험 일정',11,True,gray);t(781,405,'GitHub 트렌드',11,True,gray)
sub(468,'주요 설계 변경 및 개선 사항')
body(493,['과제 마감일과 실제 수행일을 따로 관리해 제출 기한을 유지하면서 공부할 날을 옮길 수 있습니다. 예를 들어 금요일 마감인 과제를','확인한 뒤 “목요일에 운영체제 과제 추가해 줘”라고 요청하면 제출 전날의 할 일로 등록됩니다.'])
c.showPage()
c.save()
doc=pypdfium2.PdfDocument(path)
assert len(doc)==3
for j,p in enumerate(doc):p.render(scale=.9).to_pil().save('tmp/pdfs/'+str(j)+'.png')
print([p.extract_text().splitlines()[0] for p in pypdf.PdfReader(path).pages])



