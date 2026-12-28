import { describe, expect, it } from 'vitest';
import { InstallSchedule } from '../../src/install/InstallSchedule';

const DAY = 86_400_000;
const NOON = new Date(2027, 0, 4, 12).getTime();

/** Every step reads what the last one saved, like a page that opens again. */
function device() {
  let saved: string | null = null;
  const open = () =>
    new InstallSchedule(saved, (text) => {
      saved = text;
    });
  return {
    visit: (day: number) => open().visit(NOON + day * DAY),
    add: () => open().itemAdded(),
    offers: (day: number) => open().shouldOffer(NOON + day * DAY),
    show: (day: number) => open().shown(NOON + day * DAY),
    close: (day: number) => open().close(NOON + day * DAY),
    installed: () => open().installed(),
  };
}

describe('InstallSchedule', () => {
  it('waits for the third item or the second visit', () => {
    const adding = device();
    adding.visit(0);
    adding.visit(0);
    expect(adding.offers(0)).toBe(false);
    adding.add();
    adding.add();
    expect(adding.offers(0)).toBe(false);
    adding.add();
    expect(adding.offers(0)).toBe(true);

    const returning = device();
    returning.visit(0);
    returning.visit(1);
    expect(returning.offers(1)).toBe(true);
  });

  it('comes back once, after 7 days, and then never again', () => {
    const phone = device();
    phone.visit(0);
    phone.visit(1);
    phone.close(1);
    expect(phone.offers(1)).toBe(false);
    expect(phone.offers(7.9)).toBe(false);
    expect(phone.offers(8)).toBe(true);
    phone.close(8);
    expect(phone.offers(400)).toBe(false);
  });

  it('takes being ignored on three days as an answer', () => {
    const phone = device();
    phone.visit(0);
    for (const day of [1, 2, 3]) {
      phone.visit(day);
      expect(phone.offers(day)).toBe(true);
      phone.show(day);
      phone.show(day);
    }
    phone.visit(4);
    expect(phone.offers(4)).toBe(false);
    expect(phone.offers(11)).toBe(true);
  });

  it('stops once Shoppie is on the home screen', () => {
    const phone = device();
    phone.visit(0);
    phone.visit(1);
    phone.installed();
    expect(phone.offers(30)).toBe(false);
  });

  it('survives storage it cannot read', () => {
    for (const saved of ['', 'nonsense', 'null', '{"shown":1}']) {
      expect(new InstallSchedule(saved, () => {}).shouldOffer(NOON)).toBe(false);
    }
  });
});
