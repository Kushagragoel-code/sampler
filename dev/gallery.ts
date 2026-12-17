import { OBJECTS } from '../src/art/objects';
import { SCENE_IDS, sceneSvg } from '../src/art/scenes';

const root = document.getElementById('root');
if (!root) throw new Error('no root');

const scenesTitle = document.createElement('h2');
scenesTitle.textContent = 'Hobby scenes';
root.appendChild(scenesTitle);
const scenes = document.createElement('div');
scenes.className = 'scenes';
for (const id of SCENE_IDS) scenes.appendChild(sceneSvg(id, id));
root.appendChild(scenes);

const objectsTitle = document.createElement('h2');
objectsTitle.textContent = 'Objects';
root.appendChild(objectsTitle);
const grid = document.createElement('div');
grid.className = 'grid';
for (const [key, markup] of Object.entries(OBJECTS)) {
  const tile = document.createElement('div');
  tile.className = 'tile';
  tile.innerHTML = `<svg viewBox="0 0 100 100" role="img" aria-label="${key}">${markup}</svg><span>${key}</span>`;
  grid.appendChild(tile);
}
root.appendChild(grid);
