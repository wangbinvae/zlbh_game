import * as THREE from 'three'

const assetTypes = new Set(['glb', 'hdr', 'texture'])

async function createLoader(type, manager) {
  if (type === 'glb') {
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
    return new GLTFLoader(manager)
  }
  if (type === 'hdr') {
    const { RGBELoader } = await import('three/addons/loaders/RGBELoader.js')
    return new RGBELoader(manager)
  }
  return new THREE.TextureLoader(manager)
}

function disposeMaterial(material) {
  for (const value of Object.values(material)) {
    if (value?.isTexture) value.dispose()
  }
  material.dispose()
}

function disposeAsset(asset) {
  const root = asset?.scene || (asset?.isObject3D ? asset : null)
  root?.traverse(object => {
    object.geometry?.dispose()
    const materials = Array.isArray(object.material) ? object.material : [object.material]
    materials.filter(Boolean).forEach(disposeMaterial)
  })
  if (asset?.isTexture) asset.dispose()
}

export class AssetManager {
  constructor(manager = new THREE.LoadingManager()) {
    this.manager = manager
    this.cache = new Map()
    this.resources = new Set()
  }

  load(type, url) {
    if (!assetTypes.has(type)) return Promise.reject(new Error(`Unsupported arena asset type: ${type}`))
    const key = `${type}:${url}`
    if (!this.cache.has(key)) {
      const request = createLoader(type, this.manager).then(loader => loader.loadAsync(url)).then(resource => {
        if (type === 'hdr') resource.mapping = THREE.EquirectangularReflectionMapping
        this.resources.add(resource)
        return resource
      })
      this.cache.set(key, request)
    }
    return this.cache.get(key)
  }

  async loadBundle(manifest = {}) {
    const entries = Object.entries(manifest).filter(([, descriptor]) => descriptor?.type && descriptor?.url)
    return Object.fromEntries(await Promise.all(entries.map(async ([name, descriptor]) => [name, await this.load(descriptor.type, descriptor.url)])))
  }

  snapshot() { return { cached: this.cache.size, loaded: this.resources.size } }

  dispose() {
    this.resources.forEach(disposeAsset)
    this.resources.clear()
    this.cache.clear()
  }
}
