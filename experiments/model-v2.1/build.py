import re
b='/tmp/work/v21/';r=lambda f:open(b+f).read()
v1=open('/tmp/work/out/thought-map-v1.3.html').read();i=v1.index('/* Fonts:');fonts=v1[i:v1.index('</style>',i)]
lib=open('/tmp/work/v2/node_modules/@mlc-ai/web-llm/lib/index.js').read();lib=re.sub(r'^export \{[^}]*\};$','',lib,flags=re.M);lib=re.sub(r'^//# sourceMappingURL=.*$','',lib,flags=re.M);assert '</script' not in lib and '<!--' not in lib
h=r('page.html')
for k,v in (('/*FONTS*/',fonts),('<!--LIMITS-->',r('limits.html').strip()),('/*ENGINE*/',r('engine.js')),('/*MODEL*/',r('model.js')),('/*TESTS*/',r('tests.js')),('/*UI*/',r('ui.js')),('/*LIB*/',lib)):
    assert h.count(k)==1,k; h=h.replace(k,v,1)
open('/tmp/work/out/thought-map-v2.1.html','w').write(h);print(len(h))
