import { TTFLoader } from 'three/addons/loaders/TTFLoader.js'
import { Font } from 'three/addons/loaders/FontLoader.js'

export class ArenaFontLoader {
  load() {
    if (!this.font) this.font = new Promise((resolve, reject) => {
      new TTFLoader().load('/fonts/arena-cn.ttf', data => resolve(new Font(data)), undefined, reject)
    })
    return this.font
  }
}
