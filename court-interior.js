import {counter60} from './unique60.js?v=61';
import * as THREE from 'three';
import { loadCourtProducts } from './court-products.js?v=57';

export function shopCoordinates([x, y], angle, px, py) {
  const dx = px - x, dy = py - y;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return [dx * cos + dy * sin, -dx * sin + dy * cos];
}

export const inShopRect = (rect, r, t, margin = 0) =>
  r >= rect[0] - margin && r <= rect[2] + margin && t >= rect[1] - margin && t <= rect[3] + margin;

const CELL = 160, COLUMNS = 6;
async function drawProduct(context, item, x, y) {
  const image = new Image();
  image.src = item.image;
  await image.decode();
  const w = image.naturalWidth, h = image.naturalHeight;
  if (!w || !h) throw new Error('Empty image');
  const scale = (CELL - 8) / Math.max(w, h);
  context.drawImage(image, x + (CELL - w * scale) / 2, y + (CELL - h * scale) / 2, w * scale, h * scale);
}

export async function buildProductDisplay(shop) {
  const items = counter60(await loadCourtProducts(shop.id),shop.id,'circle').slice(0,24);
  const canvas = document.createElement('canvas');
  canvas.width = CELL * COLUMNS;
  canvas.height = CELL * 4;
  const context = canvas.getContext('2d');
  context.fillStyle = '#f7f4ee';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const positions = [], uvs = [];
  const local = new THREE.Vector3();
  for (const [i, a] of shop.anchors.slice(0,items.length).entries()) {
    const col = i % COLUMNS, row = Math.floor(i / COLUMNS);
    const [x, y, z] = a.position;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 0], [1, 1], [0, 1]]) {
      local.set((u - .5) * a.width, (v - .5) * a.height, 0);
      local.applyAxisAngle(THREE.Object3D.DEFAULT_UP, a.angle);
      positions.push(local.x + x, local.y + z, local.z - y);
      uvs.push((col + .0125 + u * .975) / COLUMNS, 1 - (row + .0125 + (1 - v) * .975) / 4);
    }
  }
  await Promise.all(items.map(async (item, i) => {
    const x = i % COLUMNS * CELL, y = Math.floor(i / COLUMNS) * CELL;
    try { await drawProduct(context, item, x, y); }
    catch {
      context.fillStyle = '#302d28';
      context.font = 'bold 15px sans-serif';
      context.textAlign = 'center';
      for (let j = 0; j < 4; j++) context.fillText(item.name.slice(j * 18, (j + 1) * 18), x + CELL / 2, y + 48 + 18 * j, CELL - 12);
    }
  }));
  const atlas = new THREE.CanvasTexture(canvas);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 2;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  const display = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: atlas }));
  display.userData.items = items;
  if (shop.id === 308) {
    const vendors = [...new Set(items.map(item => item.vendor).filter(Boolean))].slice(0, 8);
    const board = document.createElement('canvas');
    board.width = 1024; board.height = 320;
    const bg = board.getContext('2d');
    bg.fillStyle = '#143d34'; bg.fillRect(0, 0, board.width, board.height);
    bg.strokeStyle = '#d9ad61'; bg.lineWidth = 5; bg.strokeRect(12, 12, 1000, 296);
    bg.fillStyle = '#fff4d8';
    bg.textAlign = 'center';
    bg.font = 'bold 58px sans-serif';
    bg.fillText('HUG THAI', 512, 83);
    bg.font = '36px "Leelawadee UI", sans-serif';
    vendors.forEach((vendor, i) => bg.fillText(vendor, i % 2 ? 742 : 282, 140 + Math.floor(i / 2) * 44, 410));
    const map = new THREE.CanvasTexture(board);
    map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(3.5, shop.sign.width), 0.85),
      new THREE.MeshBasicMaterial({ map }));
    const left = shop.anchors[0].position, right = shop.anchors[5].position;
    sign.position.set((left[0] + right[0]) / 2 - .1 * Math.cos(shop.angle), left[2] + 2.17,
      -(left[1] + right[1]) / 2 + .1 * Math.sin(shop.angle));
    sign.rotation.y = shop.anchors[0].angle;
    sign.layers.set(1);
    display.add(sign);
  }
  return display;
}
