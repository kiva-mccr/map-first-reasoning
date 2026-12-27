import ForceGraph3D from '3d-force-graph';
import SpriteText from 'three-spritetext';
import { Group, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace, Color, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, DoubleSide, Vector3, CatmullRomCurve3, Points, Scene, WebGLRenderTarget, HalfFloatType, CustomBlending, OneFactor } from 'three';
import { forceSimulation, forceLink, forceManyBody, forceCenter, forceX, forceY, forceZ } from 'd3-force-3d';
window.Lib3D = { ForceGraph3D, SpriteText, Group, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace, Color, Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, DoubleSide, Vector3, CatmullRomCurve3, Points, Scene, WebGLRenderTarget, HalfFloatType, CustomBlending, OneFactor, forceSimulation, forceLink, forceManyBody, forceCenter, forceX, forceY, forceZ };
