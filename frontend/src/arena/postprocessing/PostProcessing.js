import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { Vector2 } from 'three'

export class PostProcessing {
  create(renderer, scene, camera) {
    this.composer = new EffectComposer(renderer)
    this.composer.setPixelRatio(renderer.getPixelRatio())
    this.composer.addPass(new RenderPass(scene, camera))
    const ssao = new SSAOPass(scene, camera, 1, 1)
    ssao.kernelRadius = 8; ssao.minDistance = 0.0035; ssao.maxDistance = 0.15
    this.composer.addPass(ssao)
    this.composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.24, 0.18, 0.72))
    this.composer.addPass(new SMAAPass(1, 1))
    this.composer.addPass(new OutputPass())
  }

  resize(width, height) { this.composer.setSize(Math.max(1, width), Math.max(1, height)) }

  render() { this.composer.render() }

  destroy() { this.composer?.passes.forEach(pass => pass.dispose?.()); this.composer?.dispose(); this.composer = undefined }
}
