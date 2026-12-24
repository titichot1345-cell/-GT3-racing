import { vehicleFor, FORMULA } from '../physics/vehicles.js';

export const gridModes = Object.freeze(['class', 'mixed']);
export const gridMode = value => gridModes.includes(value) ? value : 'class';
export const raceClass = title => vehicleFor(title) === FORMULA ? 'Formula' : 'GT3';

// The garage roster and the race entry list are separate. A class race fills
// up to four entries from available same-class cars, then independent copies.
// Mixed retains the original imported/built-in grid without duplicates.
export function prepareGrid(fleet, cloneModel, gridSize = 4) {
  if (!fleet.length) throw new Error('Empty vehicle roster');
  const groups = new Map();
  for (const model of fleet) {
    const key = raceClass(model.title);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(model);
  }
  const renderFleet = [...fleet];
  for (const group of groups.values()) {
    const unique = [...group];
    while (group.length < gridSize) {
      const model = cloneModel(unique[(group.length - unique.length) % unique.length], group.length);
      group.push(model);
      renderFleet.push(model);
    }
  }
  function lineup(index, mode = 'class') {
    const selected = fleet[index];
    if (!selected) throw new Error('Invalid car selection');
    const group = gridMode(mode) === 'mixed' ? fleet : groups.get(raceClass(selected.title));
    const offset = group.indexOf(selected);
    return [...group.slice(offset), ...group.slice(0, offset)];
  }
  return { renderFleet, lineup };
}
