from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from pathlib import Path
from reportlab.lib.utils import ImageReader
dest=Path(__file__).resolve().parent
root=dest.parent.parent
imgs=sorted(dest.glob("0*.png"))
assert len(imgs)==7
for name,f,i in [('B','STHeiti Medium.ttc',1),('R','STHeiti Light.ttc',1),('D','Supplemental/DIN Alternate Bold.ttf',0),('C','Supplemental/DIN Condensed Bold.ttf',0)]:
 fm.registerFont(TTFont(name,'/System/Library/Fonts/'+f,subfontIndex=i))
W,H=1440,768
c=canvas.Canvas(str(dest/'天才机械师-角色设定集-v2.pdf'),pagesize=(W,H),pageCompression=1)
c.setAuthor('羽球对决'); c.setTitle('天才机械师  /  角色设定集  02')
ink='#14232B'; paper='#FDF6ED'; white='#FFF8EF'; muted='#BFCED0'; cyan='#73E3D7'; orange='#FFAC58'; rule='#41525A'; teal='#126263'
def rect(x,y,w,h,col):
 c.setFillColor(HexColor(col));c.rect(x,H-y-h,w,h,fill=1,stroke=0)
def t(x,y,s,size=18,font='R',color=white,align='left',limit=None):
 width=fm.stringWidth(s,font,size)
 if limit and width>limit:print('overflow',s,width,limit)
 c.setFillColor(HexColor(color));c.setFont(font,size)
 {'left':c.drawString,'right':c.drawRightString,'center':c.drawCentredString}[align](x,H-y,s)
def pic(path,x,y,w,h):
 c.drawImage(str(path) if isinstance(path,Path) else path,x,H-y-h,w,h,mask='auto')
def cut(x,y,w,h):
 c.saveState();a=c.beginPath();a.rect(x,H-y-h,w,h);c.clipPath(a,stroke=0,fill=0)
def page(label):
 c.bookmarkPage(str(c.getPageNumber()));c.addOutlineEntry(label,str(c.getPageNumber()))
 rect(0,0,W,H,ink)
def tail(n):
 rect(1180,694,232,1,rule)
 t(1180,731,'羽球对决',15,'B',muted);t(1412,731,f'V.02    /    {n:02}   —   12',16,'D',muted,'right')
page('天才机械师')
pic(ImageReader(str(root/'assets/engineer-workshop.webp')),0,0,1440,720)
rect(0,607,W,161,ink);rect(48,607,136,6,orange)
t(48,659,'羽球对决    /    角色设定集',21,'B',cyan)
t(46,732,'天才机械师',64,'B');t(407,732,'THE ENGINEER',44,'C',orange)
for x,e,s in [(795,'01 — 03','体型与表情'),(1000,'04 — 07','装备与掌击'),(1205,'08 — 11','色彩与动作')]:
 rect(x-24,652,1,78,rule);t(x,675,e,24,'D',orange);t(x,721,s,22,'R')
t(1394,642,'VOL.  02',15,'D',muted,'right')
c.showPage()
plates=[
('全装三视图','TURNAROUND','158 cm','直立身高   /   6.5 头身',[
('贴肩式肩甲','侧视时肩轴对准人肩，沿\n躯干中线布置。肩下留出\n空间，双手可以自由活动。'),
('左右分工','以角色自身为准。左机械\n手抬起瞄球，右机械手在\n身后蓄力，展掌击球。'),
('站姿与尺寸','双脚自然分开。机械臂垂\n放时，指尖靠近膝轴，腕\n环收窄，让出腰侧空间。')]),
('身体比例','PROPORTION','24.3 cm','一头高   /   颅顶至下巴',[
('卸装基准','穿靴直立，颅顶至靴底为\n总高。马尾、护目镜和背\n包均不计入身高。'),
('建模目标','以靴底为零点。下巴约\n134 cm，肩约 128 cm，\n腰带约 102 cm，膝中心\n约 50 cm。'),
('转面校准','先对齐鞋底、膝盖和肩。\n以正面为比例基准，侧面\n核对胸廓和骨盆的厚度。')]),
('头部与表情','EXPRESSION','03  /  04','三个角度   /   四种表情',[
('脸部特征','蓝绿眼睛、浅雀斑和鼻梁\n贴布。眉眼保持明快，发\n力时降低眉头、收紧下颌。'),
('发型定位','两枚短银夹固定在本人右\n鬓。护目镜皮带压住发根，\n马尾从头后上方束起。'),
('表情顺序','下排从左到右为眨眼笑、\n仰头追球、咬牙发力以及\n得分后的得意笑。')]),
('基础服装','WARDROBE','L  /  R','左侧工具袋   /   右侧钳具',[
('穿着顺序','高领工作背心外穿交叉背\n带。外套敞开，袖口卷至\n肘下，露出橙色绗缝内衬。'),
('随身工具','圆筒工具和橙柄钳挂右腰，\n单只翻盖袋固定在左腰。\n蹬地时工具随髋部摆动。'),
('穿戴外骨骼','护膝与系带靴为内层。穿\n上外骨骼后，护胫和减震\n后跟包覆在外，见第 07 节。')]),
('背包与双臂','POWER RIG','2 + 2','两条机械臂   /   双喷口',[
('承重结构','两侧斜撑连接肩轴与髋架。\n背包双喷口从中间露出，\n起跳助推，下降时缓冲。'),
('装配次序','下排从肩轴开始，依次接\n上臂、肘铰链、前臂、旋\n转腕环和五指机械掌。'),
('肩部活动','人肩靠内衬稳定背架，机\n臂绕外侧转轴挥动。转体\n时斜撑随肩髋间距伸缩。')]),
('机械手与掌击','PALM STRIKE','1 + 4','独立拇指   /   四指并拢',[
('右掌辨向','上排左图为掌心，拇指在\n画面右侧。右图为手背，\n橙色甲片覆盖指根。'),
('触球位置','击球前四指伸直并拢，腕\n环调节掌面朝向。球头接\n触深色实体掌垫中央。'),
('掌型变化','下排依次为放松、触球和\n握拳。待机用第一种。触\n球后随转体向自身左侧收。')]),
('下肢外骨骼','LEG SUPPORT','L  /  R','髋轴、膝轴与动力靴',[
('髋部承重','硬质腰架横跨后腰，两个\n髋轴连接大腿外侧支杆。\n工具皮带单独固定在腰间。'),
('膝部屈伸','外侧圆轴跟随膝盖转动。\n橙色护胫留出三道散热槽，\n上缘避开膝关节。'),
('落地缓冲','左脚先触地，右脚在前站\n稳。脚踝转动，屈膝吸收\n冲击，靴跟随之压实。')])]
for i,(title,en,large,cap,groups) in enumerate(plates,1):
 page(title);pic(imgs[i-1],0,0,1152,768)
 if i==2:
  sx=696;bottom=738
  rect(sx,58,1.2,680,'#62938F')
  t(sx+8,37,'cm',14,'D',teal)
  for cm in [*range(0,155,5),158]:
   yy=bottom-cm*680/158
   major=cm%10==0 or cm==158
   rect(sx-(9 if major else 4),yy,9 if major else 4,1.25 if major else .7,teal)
   if major:t(sx+7,yy+4,str(cm),14,'D',teal)
 rect(1152,0,288,6,orange)
 t(1180,54,f'0{i}    /    '+en,17,'D',cyan)
 t(1178,113,title,33,'B',white,limit=238)
 rect(1180,145,232,1,rule);t(1180,206,large,51,'C',orange);t(1180,236,cap,16,'B',muted,limit=232)
 for j,(h,body) in enumerate(groups):
  y=300+j*134+(15 if i==2 and j==2 else 0)
  t(1180,y,h,20,'B',cyan)
  for k,s in enumerate(body.split('\n')):t(1180,y+31+25*k,s,17,'R',white,limit=234)
 tail(i+1);c.showPage()
palette=[
('铜红马尾','772F23','CE5931','FFAB67'),('肤色','CC725C','F5B294','FFE1C2'),('蓝绿虹膜','123C46','2C8888','9BE2D1'),('孔雀青围巾','102C35','23545C','508486'),('象牙工装','A16E59','E6C8B1','FFF2DD'),('炭灰长裤','241E29','48343D','75575A'),('护目镜与黄铜','81401A','E59730','FFE08C'),('臂甲与护胫','983F19','EB852B','FFBF5B'),('石墨关节','201C24','493C3B','89716B'),('青色指示灯','166061','42DCD2','D6FFF4')]
page('标准色板');rect(0,0,1152,H,paper)
cut(0,0,391,H);pic(imgs[0],-7,21,1089,726);c.restoreState()
rect(416,0,736,H,paper)
rect(406,50,1,663,'#E2D7C9');t(456,77,'色彩与材质',36,'B',ink)
for i,s in enumerate(['暗部','固有色','亮部']):t(685+i*171,76,s,18,'B',teal)
for i,(s,*cols) in enumerate(palette):
 y=116+61*i; t(456,y+23,s,18,'B',ink)
 for j,col in enumerate(cols):
  x=604+171*j;rect(x,y-7,155,44,'#'+col)
  t(x+77.5,y+21,'#'+col,17,'D',ink if (i in [1,4] and j==1) or (j==2 and i not in [3,5,8]) or (i in [6,7,9] and j==1) else white,'center')
rect(1152,0,288,6,orange)
t(1180,54,'08    /    COLOR KEY',17,'D',cyan);t(1178,113,'标准色板',33,'B')
rect(1180,145,232,1,rule)
t(1180,204,'sRGB',51,'C',orange);t(1180,236,'中性光照   /   建议色值',16,'B',muted)
for i,(a,b) in enumerate([('角色主色','头发偏红，机械臂偏黄。\n高马尾与臂甲相叠时，保\n留一圈深色轮廓。'),('面料与金属','围巾和长裤使用柔和暗面。\n护目镜、金属轴和磨损边\n缘使用窄而亮的高光。'),('像素缩小','优先保留琥珀镜片、青色\n围巾和腕环。检查银发夹\n与眼睛有无误抠透明。')]):
 t(1180,300+134*i,a,20,'B',cyan)
 for k,s in enumerate(b.split('\n')):t(1180,331+134*i+25*k,s,17,'R',white,limit=234)
tail(9);c.showPage()
def header(n,en,title,aside):
 t(44,50,f'{n:02}    /    '+en,18,'D',cyan);t(42,111,title,41,'B');t(1390,107,aside,20,'R',muted,'right')
 rect(44,142,1350,1,rule)
def foot(n,note):
 rect(44,695,1350,1,rule);t(44,736,note,17,'R',muted);t(1392,736,f'V.02    /    {n:02}   —   12',16,'D',muted,'right')
def sprite(sheet,idx,x,base,scale):
 no=idx-1
 cut(x-168*scale,base-282*scale,336*scale,336*scale)
 pic(root/f'assets/sprites/engineer-{sheet}.png',x-(168+no%6*336)*scale,base-(282+no//6*336)*scale,336*scale*(4 if sheet=='idle' else 6),336*scale*{'idle':1,'run':3,'lift':3,'ground':4,'smash':6}[sheet])
 c.restoreState()
page('战斗三视图')
header(9,'BATTLE MODEL','战斗三视图','人手握肩带  /  双机械臂独立挥动')
art=dest/'pixel/机械师-战斗三视图-握肩带.png'
aw,ah=ImageReader(str(art)).getSize()
w=min(983,492*aw/ah)
pic(art,50,172,w,w*ah/aw)
x=1025
for i,(topic,lines) in enumerate([
 ('肩甲与肩轴',['肩轴对准人肩，背包留在身后。','预备时肘略后收，掌心回到髋侧。']),
 ('髋架与液压杆',['髋架两端的圆轴连接腿外侧支杆。','转身时，远侧支架由背包遮挡。']),
 ('掌心与鞋底',['击球以机械掌中心定位。','起跳和落地以靴底对齐场地。'])]):
 y=239+i*155
 t(x,y,topic,23,'B',cyan)
 for j,line in enumerate(lines):t(x,y+39+30*j,line,18,'R',white,limit=365)
foot(10,'以第 01 节全装稿核对装备连接，以下两页按游戏实帧核对姿态和动作节奏。')
c.showPage()
page('游戏尺寸与动作衔接')
header(10,'SPRITE SCALE','游戏尺寸与动作衔接','同倍率显示  /  跑步每周期 16 帧  /  游戏图集取样')
rect(44,167,1350,300,'#1E3540')
for y in (420,420-184*1.14):rect(44,y,1350,1,'#49636B')
for i,(s,n,lab) in enumerate([('idle',1,'待机'),('run',1,'跑步'),('run',3,'前脚着地'),('smash',4,'屈膝蓄力'),('smash',8,'起跳'),('smash',15,'腾空')]):
 x=159+i*222
 sprite(s,n,x,420,1.14);rect(x-6,419,12,3,cyan);t(x,454,lab+f'   /   {n:02}',17,'B',white,'center')
for i,(s,headline,body) in enumerate([
 ('336 × 336 px','图集单格','同一角色的各段动作沿用同一画布。\n每 3 个源像素对应 1 个球场单位。'),
 ('168 , 282','脚下原点','从左上角起算，向右为正 X，向下为正 Y。\n空中位移由游戏计算，保留腿部屈伸。'),
 ('184 px','待机可见高度','含马尾的待机轮廓约为 61 个球场单位。\n对照头宽、肩轴与靴长，允许蹲跳改变总高。')]):
 x=48+460*i
 t(x,538,s,46,'C',orange);t(x,578,headline,21,'B',cyan)
 for k,line in enumerate(body.split('\n')):t(x,618+k*29,line,17,'R',white,limit=430)
foot(11,'检查跑跳衔接时，先对齐脚下原点，再比较相近姿势的头部与背包尺寸。青色短线表示每格原点。');c.showPage()
page('击球动作与节奏')
header(11,'KEY POSES','击球动作与节奏','参考帧从 01 起算  /  实际触球姿势随来球位置调整')
for i,(key,cn,count,keys,note) in enumerate([
 ('ground','平地击球',24,[1,5,9,13,17,24],'蹬地转髋，肩轴带动右臂。\n随挥停稳，再缓慢复位。'),
 ('lift','低手挑球',16,[1,4,7,9,12,16],'低位引臂，由慢到快。\n触球后向左上方收臂卸力。'),
 ('smash','跳杀',36,[4,8,15,22,26,34],'左掌指向来球，右臂后引。\n转体下压，屈膝落地。')]):
 y=155+i*175
 rect(44,y,1350,166,'#1D333E' if i!=1 else '#192D37')
 t(62,y+47,cn,24,'B');t(303,y+46,str(count)+' F',24,'D',orange,'right')
 for k,line in enumerate(note.split('\n')):t(62,y+90+27*k,line,16,'R',muted)
 for j,idx in enumerate(keys):
  x=407+j*174;sprite(key,idx,x,y+128,.55)
  focus=idx==[9,7,22][i]
  t(x,y+156,('触球  ' if focus else '')+f'{idx:02}',16,'B' if focus else 'D',orange if focus else muted,'center')
foot(12,'霸王重炮强化接下来 3 次扣杀，球速提高 20%。接球者被击退，移速降低 40%，持续 1.6 秒。');c.showPage()
c.save()

