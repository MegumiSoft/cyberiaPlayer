/// <reference types="vite/client" />

declare const __APP_VERSION__: string
declare const __APP_COMMIT__: string

// vite.config.ts usa estas dos funciones de Node; se declaran aquí para no añadir @types/node solo por eso.
declare module 'node:child_process' {
  export function execSync(command: string, options?: { stdio?: unknown[] }): { toString(): string }
}
declare module 'node:fs' {
  export function readFileSync(path: URL, encoding: 'utf8'): string
}
