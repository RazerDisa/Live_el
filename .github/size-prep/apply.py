from pathlib import Path
p = Path('familiars.html')
s = p.read_text()
for old,new in [
 ('<input id="size" type="range" min="60" max="150" value="100"></label>', '<input id="size" type="range" min="60" max="250" value="100"> <output id="sizePercent" for="size">100%</output></label>'),
 ("$('size').value=settings.size;", """const sizeSlider=$('size');
sizeSlider.value=settings.size;
function showSizePercent(){$('sizePercent').value=sizeSlider.value+'%'}
sizeSlider.oninput=showSizePercent;
showSizePercent();
"""),
]:
    assert s.count(old)==1
    s=s.replace(old,new)
p.write_text(s)
