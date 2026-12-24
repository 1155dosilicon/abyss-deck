// Contorno para CPU sem AVX2: o extrator nativo do Electron trava com "instrução ilegal" e deixa a instalação pela metade.
// Baixa o mesmo pacote (com a soma conferida) e extrai com o bsdtar ou o unzip do sistema. Uso: npm run electron:cpu-antiga
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

if (process.platform !== 'linux') {
  console.error('Este contorno é só para Linux.');
  process.exit(1);
}
const require = createRequire(import.meta.url);
const raiz = path.dirname(require.resolve('electron/package.json'));
const doElectron = createRequire(path.join(raiz, 'package.json'));
const { downloadArtifact } = doElectron('@electron/get');
const { version } = doElectron('./package.json');

const zip = await downloadArtifact({
  version, artifactName: 'electron', platform: 'linux', arch: process.arch, checksums: doElectron('./checksums.json'),
});
const dist = path.join(raiz, 'dist');
fs.mkdirSync(dist, { recursive: true });
const ok = [['bsdtar', ['-xf', zip, '-C', dist]], ['unzip', ['-qo', zip, '-d', dist]]]
  .some(([cmd, args]) => spawnSync(cmd, args, { stdio: 'inherit' }).status === 0);
if (!ok) {
  console.error('Não deu para extrair. Instale o bsdtar (libarchive) ou o unzip e tente de novo.');
  process.exit(1);
}
const tipos = path.join(dist, 'electron.d.ts');
if (fs.existsSync(tipos)) fs.renameSync(tipos, path.join(raiz, 'electron.d.ts'));
fs.writeFileSync(path.join(raiz, 'path.txt'), 'electron');
console.log(`Electron ${version} pronto.`);
