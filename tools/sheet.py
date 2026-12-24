import sys
from PIL import Image
out,cols,w=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); im=[Image.open(f).convert('RGB') for f in sys.argv[4:]]
im=[i.resize((w,int(i.height*w/i.width))) for i in im]; h=max(i.height for i in im); r=(len(im)+cols-1)//cols
s=Image.new('RGB',(cols*(w+8),r*(h+8)),'#777')
for k,i in enumerate(im): s.paste(i,((k%cols)*(w+8),(k//cols)*(h+8)))
s.save(out)
