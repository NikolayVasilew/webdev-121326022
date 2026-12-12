const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

test('R1: MCP documentation must not permit administrator sessions', () => {
  const agents = fs.readFileSync(
    path.join(root, 'AGENTS.md'),
    'utf8'
  );

  assert.doesNotMatch(
    agents,
    /Текущата автентикация допуска user и admin/
  );

  assert.match(
    agents,
    /Не допускай администраторски сесии до MCP/
  );
});

test('R1: SPEC must describe current MCP session authentication', () => {
  const spec = fs.readFileSync(
    path.join(root, 'SPEC.md'),
    'utf8'
  );

  assert.doesNotMatch(
    spec,
    /Настоящата автентикация допуска роли user и admin/
  );

  assert.doesNotMatch(
    spec,
    /MCP използва отделен конфигуриран токен/
  );
});
