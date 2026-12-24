import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const envPath = resolve(root, '.env');
const envExamplePath = resolve(root, '.env.template');

function parseEnv(filePath) {
  const env = {};
  if (!existsSync(filePath)) return env;
  const content = readFileSync(filePath, 'utf-8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    env[key] = value;
  }
  return env;
}

function hasValue(obj) {
  return Object.values(obj).some(v => v !== undefined && v !== '');
}

const envVars = parseEnv(envPath);
const exampleVars = parseEnv(envExamplePath);
// Variables set in the environment win over the files, so CI can build for another server.
const fromProcess = Object.fromEntries(Object.entries(process.env).filter(([k, v]) => k.startsWith('NG_APP_') && v));
const vars = { ...(hasValue(envVars) ? envVars : exampleVars), ...fromProcess };

const apiUrl = vars.NG_APP_API_URL || 'http://localhost:8080/api/v1';
const keycloakUrl = vars.NG_APP_KEYCLOAK_URL || 'http://localhost:8081';
const keycloakRealm = vars.NG_APP_KEYCLOAK_REALM || 'gopher-gains';
const keycloakClient = vars.NG_APP_KEYCLOAK_CLIENT || 'gopher-gains-web';
// 'off' when there is no server to sign in to: the app only offers to work without an account.
const accounts = vars.NG_APP_ACCOUNTS !== 'off';
const title = vars.NG_APP_TITLE || 'Gopher Gains';

const devContent = `export const environment = {
  production: false,
  apiUrl: '${apiUrl}',
  keycloakUrl: '${keycloakUrl}',
  keycloakRealm: '${keycloakRealm}',
  keycloakClient: '${keycloakClient}',
  title: '${title}',
  accounts: ${accounts},
};
`;

const prodContent = `export const environment = {
  production: true,
  apiUrl: '${apiUrl}',
  keycloakUrl: '${keycloakUrl}',
  keycloakRealm: '${keycloakRealm}',
  keycloakClient: '${keycloakClient}',
  title: '${title}',
  accounts: ${accounts},
};
`;

const envDir = resolve(root, 'src/environments');
mkdirSync(envDir, { recursive: true });
writeFileSync(resolve(envDir, 'environment.ts'), devContent);
writeFileSync(resolve(envDir, 'environment.prod.ts'), prodContent);

console.log(`✓ environment.ts generated (apiUrl: ${apiUrl})`);
