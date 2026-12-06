/**
 * Levi-MD, basado en Shin-MD por riokuroxi-svg.
 * SPDX-License-Identifier: AGPL-3.0-only
 * Simulación aislada de la instalación en Termux; no emula Android.
 */
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(path.join(tmpdir(), 'levi-termux-lab-'));
const home = path.join(temp, 'home');
const prefix = path.join(temp, 'com.termux', 'files', 'usr');
const bin = path.join(prefix, 'bin');
const target = path.join(home, 'Levi-MD');
mkdirSync(home, { recursive: true });
mkdirSync(bin, { recursive: true });
writeFileSync(path.join(bin, 'pkg'), '#!/bin/sh\necho "El laboratorio no modifica paquetes del sistema" >&2\nexit 90\n', { mode: 0o755 });
const env = {
  ...process.env, HOME: home, PREFIX: prefix, TERMUX_VERSION: '0.118.3',
  PATH: `${bin}:${process.env.PATH}`, SHIN_NO_INSTALAR: '1',
  SHIN_PERMITIR_PAQUETAS: '0', SHIN_VERSION: 'main',
  SHIN_BASE_URL: `file://${root}`, SHIN_REPO_URL: `file://${root}`,
  NO_COLOR: '1', CI: '1', PORT: '0',
};
try {
  console.log('Laboratorio: Termux simulado en Linux; sin modificar paquetes del sistema.');
  const install = spawnSync('sh', [path.join(root, 'shin.sh'), '--no-arrancar', '--dir', target], {
    env, cwd: home, encoding: 'utf8', timeout: 240000, maxBuffer: 8 * 1024 * 1024,
  });
  process.stdout.write(install.stdout || '');
  process.stderr.write(install.stderr || '');
  if (install.error || install.status !== 0) throw new Error(`Instalación fallida: ${install.error?.message || install.status}`);
  const pkg = JSON.parse(readFileSync(path.join(target, 'package.json'), 'utf8'));
  if (pkg.name !== 'levi-md') throw new Error('La instalación no corresponde a Levi-MD.');
  const smoke = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { loadCommands } from './src/commands/loader.js';
    const commands = await loadCommands();
    for (const name of ['menu','pat','play','apk','warmup','rw']) if (!commands.has(name)) throw new Error('Falta ' + name);
    console.log('Arranque de cargador: ' + commands.size + ' nombres disponibles');
    process.exit(0);
  `], { env, cwd: target, encoding: 'utf8', timeout: 60000 });
  process.stdout.write(smoke.stdout || '');
  process.stderr.write(smoke.stderr || '');
  if (smoke.error || smoke.status !== 0) throw new Error(`Carga fallida: ${smoke.error?.message || smoke.status}`);
  const boot = spawnSync(process.execPath, ['index.js', '--qr'], {
    env, cwd: target, encoding: 'utf8', timeout: 18000, maxBuffer: 8 * 1024 * 1024,
  });
  const bootOutput = `${boot.stdout || ''}\n${boot.stderr || ''}`;
  if (!/comandos únicos/.test(bootOutput)) {
    process.stdout.write(bootOutput);
    throw new Error(`El proceso no alcanzó el arranque de comandos: ${boot.error?.message || boot.status}`);
  }
  if (boot.error && boot.error.code !== 'ETIMEDOUT') throw boot.error;
  if (boot.status !== null && boot.status !== 0) {
    process.stdout.write(bootOutput);
    throw new Error(`El proceso terminó con código ${boot.status}`);
  }
  console.log('Arranque real alcanzó la carga de comandos; proceso detenido al finalizar la prueba.');
  console.log('Laboratorio completado. No se ha vinculado una cuenta de WhatsApp.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
