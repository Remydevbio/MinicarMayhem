/** Look of each world. Props are [name, weight, minScale, maxScale]. `sky` replaces the panorama with a gradient; `air` fills it with drifting flakes. */
export const THEMES = {
  playroom: {
    label: 'Playroom', hdr: 'playroom', bg: 0.9, env: 0.75, blur: 0.09, fog: '#b9a48c', fogFar: 1500,
    sun: { dir: [0.55, 1, 0.35], color: '#fff1d6', power: 3.0 }, floor: { tex: 'playroom', size: 190, tint: '#ffffff', rough: 0.55 },
    deck: '#f26a1b', deckB: '#ffffff', rail: ['#1f6fe0', '#ffffff'], under: '#c24e0c', glow: '#ffd21f', post: '#1f6fe0', music: 0,
    props: [['blockA', 3, 1, 2], ['blockB', 3, 1, 2], ['blockC', 3, 1, 2], ['blockR', 2, 1, 2], ['pencil', 4, 1, 1.5], ['crayonR', 3, 1, 1.4], ['books', 4, 1, 1.7], ['bricks', 4, 1, 2], ['ball', 2, 1, 1.6], ['robot', 2, 1.1, 1.9], ['die', 2, 0.9, 1.4], ['duck', 1, 1, 1.4], ['rocket', 1, 1, 1.4]],
  },
  garden: {
    label: 'Garden', hdr: 'garden', bg: 1.7, env: 0.8, blur: 0.05, fog: '#a8c4cc', fogFar: 1700,
    sun: { dir: [-0.4, 1, 0.5], color: '#fff6de', power: 3.8 }, floor: { tex: 'garden', size: 95, tint: '#c9e8a0', rough: 1 },
    deck: '#2356d8', deckB: '#ffffff', rail: ['#ffc914', '#1b1430'], under: '#1a3fa0', glow: '#7dff4a', post: '#ffc914', music: 1, grass: 700,
    props: [['flowerP', 5, 1, 1.8], ['flowerW', 5, 1, 1.8], ['flowerV', 4, 1, 1.6], ['mushroom', 4, 0.8, 1.9], ['pot', 3, 1, 1.7], ['wateringcan', 2, 1.1, 1.7], ['stone1', 4, 0.8, 1.8], ['stone2', 4, 0.8, 2], ['ball', 1, 1, 1.5], ['spade', 1, 1, 1.5]],
  },
  kitchen: {
    label: 'Kitchen', hdr: 'kitchen', bg: 0.85, env: 0.8, blur: 0.09, fog: '#b08a5c', fogFar: 1400,
    sun: { dir: [0.3, 1, -0.5], color: '#ffe3b8', power: 2.7 }, floor: { tex: 'kitchen', size: 230, tint: '#ffffff', rough: 0.35 },
    deck: '#d5202c', deckB: '#fff4dc', rail: ['#fff4dc', '#d5202c'], under: '#9c1420', glow: '#ffb020', post: '#f4f1ea', music: 2,
    props: [['mug', 4, 1, 1.7], ['cereal', 4, 1, 1.6], ['egg', 3, 1, 1.6], ['spoon', 3, 1, 1.4], ['soda', 3, 1, 1.5], ['soda2', 3, 1, 1.5], ['donut', 5, 1, 2], ['toast', 4, 1, 1.8], ['books', 1, 1, 1.3]],
  },
  beach: {
    label: 'Beach', hdr: 'beach', bg: 0.8, env: 0.68, blur: 0.04, fog: '#c9a9a0', fogFar: 1600,
    sun: { dir: [0.75, 0.62, 0.3], color: '#ffc58a', power: 3.1 }, floor: { tex: 'beach', size: 120, tint: '#ffe6bd', rough: 1 },
    deck: '#0fa6a0', deckB: '#fff4dc', rail: ['#ff5a7a', '#fff4dc'], under: '#0a7570', glow: '#fff04a', post: '#ff5a7a', music: 3,
    props: [['castle', 5, 1, 1.8], ['bucket', 4, 1, 1.6], ['spade', 4, 1, 1.7], ['starfish', 5, 0.8, 1.7], ['shell', 5, 0.8, 1.8], ['duck', 2, 1, 1.8], ['ball', 3, 1, 1.9], ['stone2', 3, 0.7, 1.6]],
  },
  arcade: {
    label: 'Arcade', hdr: 'arcade', bg: 0.1, env: 0.32, blur: 0.12, fog: '#140b26', fogFar: 1100, night: true,
    sun: { dir: [0.2, 1, 0.3], color: '#9a8cff', power: 0.9 }, floor: { tex: 'arcade', size: 60, tint: '#5a4a8c', rough: 0.45 },
    deck: '#1d1838', deckB: '#19e3ff', rail: ['#ff2d95', '#19e3ff'], under: '#120d26', glow: '#ff2d95', post: '#3a2a70', music: 4, neon: 1,
    props: [['cabinet', 6, 1, 1.7], ['cabinet2', 6, 1, 1.7], ['neonring', 5, 1, 2], ['neoncone', 5, 1, 2], ['soda', 2, 1, 1.4], ['die', 2, 1, 1.7], ['trophy', 1, 1, 2]],
  },
  moon: {
    label: 'Moon', hdr: 'arcade', bg: 0, env: 0.4, blur: 0, fog: '#07080f', fogFar: 1700, night: true, stars: true,
    sun: { dir: [0.8, 0.7, -0.2], color: '#ffffff', power: 3.6 }, floor: { tex: 'moon', size: 240, tint: '#b9bccb', rough: 1 },
    deck: '#e8ebf2', deckB: '#2456ff', rail: ['#7a3fd0', '#a6ff2e'], under: '#8b90a5', glow: '#a6ff2e', post: '#c9ccd8', music: 5, neon: 0.6,
    props: [['moonrock1', 6, 0.8, 1.9], ['moonrock2', 7, 0.7, 2], ['crater', 7, 1, 2.6], ['rocket', 3, 1.1, 2], ['robot', 2, 1, 1.6], ['neoncone', 2, 1, 1.5]],
  },
  winter: {
    label: 'Winter', hdr: 'garden', bg: 1, env: 0.75, blur: 0, fog: '#cfe0ef', fogFar: 1300, sky: ['#dbe8f4', '#5f9ad6'], air: { color: '#ffffff', size: 0.34, fall: -9, drift: 5, glow: 0 },
    sun: { dir: [-0.6, 0.8, 0.35], color: '#ffeacb', power: 3.0 }, floor: { tex: 'moon', size: 210, tint: '#d6e6ff', gain: 3.1, rough: 0.9 },
    deck: '#d3182c', deckB: '#ffffff', rail: ['#ffffff', '#0b8a4a'], under: '#8f1020', glow: '#ffd21f', post: '#0b8a4a', music: 7,
    props: [['pine', 9, 0.8, 1.9], ['xmastree', 3, 0.9, 1.6], ['snowman', 4, 0.8, 1.5], ['candycane', 4, 0.9, 1.6], ['candycane2', 3, 0.9, 1.6], ['gift', 4, 0.8, 1.5], ['gift2', 4, 0.8, 1.5]],
  },
  workshop: {
    label: 'Workshop', hdr: 'kitchen', bg: 0.45, env: 0.62, blur: 0.16, fog: '#6e5a48', fogFar: 1400,
    sun: { dir: [0.45, 1, 0.55], color: '#ffe9c4', power: 3.0 }, floor: { tex: 'playroom', size: 260, tint: '#a98a70', rough: 0.75 },
    deck: '#ffc21a', deckB: '#17181c', rail: ['#17181c', '#ffc21a'], under: '#a87a08', glow: '#ff7a1a', post: '#2f3a4a', music: 8,
    props: [['bolt', 5, 0.8, 1.7], ['nut', 5, 0.8, 1.9], ['wrench', 4, 0.9, 1.7], ['paintcan', 4, 0.9, 1.6], ['paintcan2', 4, 0.9, 1.6], ['tyres', 5, 0.9, 1.6], ['cone', 5, 0.8, 1.6], ['screwdriver', 4, 0.9, 1.6], ['toolbox', 3, 1, 1.6], ['pencil', 2, 1, 1.3]],
  },
  volcano: {
    label: 'Volcano', hdr: 'arcade', bg: 0, env: 0.45, blur: 0, fog: '#5a1c10', fogFar: 1200, night: true, sky: ['#b23a12', '#170a14'], air: { color: '#ff8a2a', size: 0.22, fall: 8, drift: 7, glow: 3 },
    sun: { dir: [0.5, 0.75, -0.4], color: '#ffb27a', power: 2.6 }, floor: { tex: 'moon', size: 230, tint: '#6b4038', rough: 1 },
    deck: '#2c2f3a', deckB: '#ff7a1a', rail: ['#ff5a1f', '#ffc21a'], under: '#191a22', glow: '#ff5a1f', post: '#3a2a2a', music: 9, neon: 0.7,
    props: [['volcano', 3, 1, 2.1], ['basalt1', 6, 0.8, 2], ['basalt2', 6, 0.8, 2.2], ['lavapool', 7, 0.9, 2], ['crystal', 5, 0.8, 1.7]],
  },
};
