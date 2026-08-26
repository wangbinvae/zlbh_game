export class ArenaPlatform {
  constructor(runtime) { this.runtime = runtime }
  dispose() { this.runtime = undefined }
}
