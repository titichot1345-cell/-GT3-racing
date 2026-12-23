import { createRenderer } from './src/renderer/webgl.js';
const status=document.querySelector('#status');
try { const renderer=createRenderer(document.querySelector('#track')); function frame(){renderer.draw();requestAnimationFrame(frame)} requestAnimationFrame(frame);status.textContent='WebGL ready — foundation prototype'; } catch(error){status.textContent=error.message;}
