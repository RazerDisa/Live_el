function drawChronicleOrnament(p, kind, id, frame, walking) {
  const cache = kind + ':' + id + ':' + (p.sleep ? 'sleep' : frame) + ':' + walking;
  if (p.ornamentCache === cache) return;
  const front = p.sprite.querySelector('.ornamentFront');
  if (!front) return;
  const box = p.sleep ? sleepBounds[kind] : kind === 'mystic' ? [19.6,12.1,79.88,86.31] : bounds[kind][frame];
  const [x,y,w,h] = box, [hx,hy] = anchors[kind], [cx,cy,tx,ty] = fittings[kind];
  const scale = Math.min(1.15,w/83,h/(p.sleep ? 50 : 70));
  const placements = {
    seal:[cx,cy+.06,20,24], willow:[hx-.09,hy-.12,18,24], mantle:[tx,ty-.06,37,29],
    pearl:[hx-.10,hy+.015,17,26], bracer:[tx+.06,p.sleep ? .83 : .86,14,17],
    antlers:[hx-.045,hy-.24,34,23], grimoire:[-.08,.48,34,24]
  };
  const [px,py,width,height] = placements[id];
  const group = kind + ':' + id;
  if (p.ornamentGroup !== group || !front.firstElementChild) {
    const turn = id === 'grimoire' ? '<path class="lorePage" d="M0 -7 Q7 -11 14 -8 L13 5 Q6 4 0 8Z" fill="#ffe4a0" stroke="#ad843d" stroke-width=".6"/><path class="loreMoon" d="M7 -5 A3.8 3.8 0 1 0 10 0 A3.3 3.3 0 0 1 7 -5Z" fill="#fff5c3"/>' : '';
    front.innerHTML = '<g><g class="loreArt lore-' + id + '"><image x="' + (-width/2) + '" y="' + (-height/2) + '" width="' + width + '" height="' + height + '" href="' + sharedAsset(accessories[id].image) + '"/>' + turn + '</g></g>';
    p.sprite.querySelector('.ornamentBehind').replaceChildren();
    p.ornamentGroup = group;
    p.ornamentNodes = null;
  }
  front.firstElementChild.setAttribute('transform','translate(' + (x+w*px) + ' ' + (y+h*py) + ') scale(' + scale + ')');
  front.firstElementChild.classList.toggle('loreMoving', walking);
  p.ornamentCache = cache;
}
