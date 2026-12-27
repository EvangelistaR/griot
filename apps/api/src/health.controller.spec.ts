import { HealthController } from './health.controller';

describe('Spec 003 — HealthController', () => {
  it('FR-003-01: retorna { status: "ok" } sem depender do Copilot', () => {
    expect(new HealthController().health()).toEqual({ status: 'ok' });
  });
});
