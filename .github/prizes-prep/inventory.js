function grantChronicleRewards(d) {
  const added = [];
  if (!d.chronicle) return added;
  if (!Array.isArray(d.owned)) d.owned = [];
  const complete = place => d.chronicle[place.en]?.length === place.pages.length;
  for (const [id, item] of chroniclePrizes) {
    if (d.owned.includes(id)) continue;
    const earned = item.area === 'all' ? chroniclePlaces.every(complete) :
      chroniclePlaces.some(place => place.en === item.area && complete(place));
    if (earned) {
      d.owned.push(id);
      added.push(id);
    }
  }
  return added;
}
function migrateChronicleRewards(roster) {
  let changed = false;
  for (const d of Object.values(roster)) if (grantChronicleRewards(d).length) changed = true;
  return changed;
}
function rewardRequirement(item) {
  if (item.area === 'all') return 'Вся летопись';
  return chroniclePlaces.find(place => place.en === item.area).name;
}
