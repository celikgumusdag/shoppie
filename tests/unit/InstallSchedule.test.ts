import { describe, expect, it } from 'vitest';
import { InstallSchedule } from '../../src/install/InstallSchedule';

const DAY = 86_400_000;
const NOON = new Date(2027, 0, 4, 12).getTime();

/** Every step reads what the last one saved, like a page that opens again. */
function device(saved: string | null = null) {
  let text = saved;
  const open = () =>
    new InstallSchedule(text, (next) => {
      text = next;
    });
  return {
    visit: (day: number) => open().visit(NOON + day * DAY),
    add: () => open().ownItemAdded(),
    offer: (day: number) => open().offer(NOON + day * DAY),
    close: (day: number) => open().close(NOON + day * DAY),
    installed: () => open().installed(),
  };
}

describe('InstallSchedule', () => {
  it('asks somebody with their own list from the second item, until there is an answer', () => {
    const phone = device();
    phone.visit(0);
    phone.add();
    expect(phone.offer(0)).toBeNull();
    phone.add();
    for (const day of [0, 1, 5, 40]) {
      phone.visit(day);
      expect(phone.offer(day)).toBe('own');
    }
  });

  it('comes back 7 days after each time it is closed, three times in all', () => {
    const phone = device();
    phone.add();
    phone.add();
    for (const day of [0, 7, 14]) {
      expect(phone.offer(day)).toBe('own');
      phone.close(day);
      expect(phone.offer(day + 6.9)).toBeNull();
    }
    expect(phone.offer(400)).toBeNull();
  });

  it('leaves somebody who only opened a link alone until the third day, and asks once', () => {
    const guest = device();
    guest.visit(0);
    guest.visit(0);
    guest.visit(1);
    expect(guest.offer(1)).toBeNull();
    guest.visit(2);
    expect(guest.offer(2)).toBe('guest');
    guest.close(2);
    expect(guest.offer(30)).toBeNull();
    // Unless they start a list of their own.
    guest.add();
    guest.add();
    expect(guest.offer(30)).toBe('own');
  });

  it('stops once Shoppie is on the home screen', () => {
    const phone = device();
    phone.add();
    phone.add();
    phone.installed();
    expect(phone.offer(30)).toBeNull();
  });

  it('understands what the version before saved, and survives what it cannot read', () => {
    const before = '{"visits":4,"lastSeen":1,"added":3,"closed":0,"waitUntil":0,"shown":["x"]}';
    expect(device(before).offer(0)).toBe('own');
    for (const saved of ['', 'nonsense', 'null', '[]']) expect(device(saved).offer(0)).toBeNull();
  });
});
