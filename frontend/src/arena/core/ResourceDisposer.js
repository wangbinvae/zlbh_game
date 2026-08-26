export function disposeObject(root) {
  const disposed = new Set()
  root?.traverse(object => {
    if (object.geometry && !disposed.has(object.geometry)) { disposed.add(object.geometry); object.geometry.dispose() }
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if (material && !disposed.has(material)) { disposed.add(material); material.dispose() }
    }
  })
}
