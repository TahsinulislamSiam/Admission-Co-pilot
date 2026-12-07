import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const backendDir = path.resolve(frontendDir, '../Backend')
const children = []

function run(name, script, cwd, color) {
  const child = spawn(process.execPath, [script], { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(child)
  const prefix = '\x1b[' + color + 'm[' + name + ']\x1b[0m '
  for (const stream of [child.stdout, child.stderr]) {
    let buffer = ''
    stream.setEncoding('utf8')
    stream.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const line of lines) (stream === child.stdout ? process.stdout : process.stderr).write(prefix + line + '\n')
    })
  }
  child.on('exit', (code) => { if (code && code !== 0) console.error(prefix + 'exited with code ' + code) })
}

function shutdown(signal) {
  for (const child of children) if (!child.killed) child.kill(signal === 'SIGINT' ? 'SIGINT' : 'SIGTERM')
  process.exit(0)
}
process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
run('api', 'server/index.js', backendDir, '36')
run('gemini', 'server/gemini.js', backendDir, '35')
run('vite', 'node_modules/vite/bin/vite.js', frontendDir, '32')
