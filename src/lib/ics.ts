import type { Hobby, Trial } from '../types';
import { addDays } from './dates';

function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Lines longer than 75 octets are folded, as the iCalendar format requires. */
function fold(line: string): string {
  if (line.length <= 73) return line;
  const chunks: string[] = [];
  let rest = line;
  chunks.push(rest.slice(0, 73));
  rest = rest.slice(73);
  while (rest.length > 0) {
    chunks.push(` ${rest.slice(0, 72)}`);
    rest = rest.slice(72);
  }
  return chunks.join('\r\n');
}

function stamp(iso: string, time: string): string {
  const [h = '08', m = '00'] = time.split(':');
  return `${iso.replace(/-/g, '')}T${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
}

function addMinutesToTime(time: string, minutes: number): string {
  const [h = 8, m = 0] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  const hh = Math.floor((total % 1440) / 60);
  const mm = total % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Build a calendar file with one event per plan day of a trial. */
export function buildICS(hobby: Hobby, trial: Trial, time: string): string {
  const lines: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sampler//Hobby trial//EN', 'CALSCALE:GREGORIAN'];
  hobby.plan.forEach((day, i) => {
    const date = addDays(trial.startedAt, i);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${trial.id}-day${i + 1}@sampler.local`,
      `DTSTAMP:${stamp(trial.startedAt, '00:00')}Z`,
      `DTSTART:${stamp(date, time)}`,
      `DTEND:${stamp(date, addMinutesToTime(time, day.minutes))}`,
      `SUMMARY:${escapeText(`${hobby.name}, day ${i + 1}: ${day.title}`)}`,
      `DESCRIPTION:${escapeText(`${day.task}\n\nTip: ${day.tip}`)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT10M',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(`${hobby.name}: ${day.title}`)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  });
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
