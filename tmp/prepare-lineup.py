from PIL import Image, ImageChops, ImageOps
from pathlib import Path
import json
root=Path.cwd(); dest=root/'site/src/media/bands'; dest.mkdir(exist_ok=True)
rows=[]
for slug,name,logo,photo in [('e-swara','E-Swara','Eswara.PNG',None),('param','Param','Param.jpeg','1000231597.png'),('tarana','Tarana','Tarana Logo.PNG','Tarana.jpg'),('kutcheri','Kutcheri','Kutcheri Logo White@3x (2).png','Kutcheri - 1.png')]:
 im=Image.open(root/'Assets'/logo)
 if im.mode=='RGBA': box=im.getchannel('A').getbbox()
 else: box=im.convert('L').point(lambda x:255 if x>24 else 0).getbbox()
 im=im.crop(box); clean=Image.new(im.mode,im.size);clean.paste(im);clean.save(dest/(slug+'.png'))
 row={'revealed':True,'name':name,'slug':slug,'logo':{'url':'assets/bands/'+slug+'.png','width':im.width,'height':im.height},'photo':None}
 print(name,'trimmed logo',im.size,'transparent',im.mode=='RGBA')
 if photo:
  original=ImageOps.exif_transpose(Image.open(root/'Assets'/photo)).convert('RGB')
  sizes=[]
  for limit in [1400,700]:
   im=original.copy();im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
   clean=Image.new('RGB',im.size);clean.paste(im)
   filename=f'{slug}-{limit}.webp';clean.save(dest/filename,'WEBP',quality=80,method=6)
   print(filename,im.size,(dest/filename).stat().st_size)
   sizes.append({'url':'assets/bands/'+filename,'width':im.width,'height':im.height})
  row['photo']={**sizes[0],'small':sizes[1]}
 rows.append(row)
(root/'site/src/lineup.json').write_text(json.dumps(rows,indent=2)+'\n')
