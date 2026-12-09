"""Read the Booking.com iCal export of every apartment and write availability.json for the site.

ICAL_LINKS (a GitHub secret) holds one line per apartment: "<key> <ical url>", e.g. "mejic-ap1 https://ical.booking.com/...".
Output: {"updated": "...", "units": {"mejic-ap1": [["2027-07-01", "2027-07-08"], ...], ...}}
Each range is [check-in, check-out): the nights from check-in up to the day before check-out are booked.
Only dates go out; nothing about guests. A calendar that cannot be read becomes null, so the site hides it.
Run `python availability.py --test` for the self-check.
"""
import json
import os
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone


def parse(ics):
    """Booked [start, end) date ranges from an iCal text, merged and sorted."""
    ics = re.sub(r'\r?\n[ \t]', '', ics)  # unfold continuation lines
    ranges = []
    for ev in re.findall(r'BEGIN:VEVENT(.*?)END:VEVENT', ics, re.S):
        s = re.search(r'^DTSTART[^:\n]*:(\d{8})', ev, re.M)
        e = re.search(r'^DTEND[^:\n]*:(\d{8})', ev, re.M)
        if not s:
            continue
        start = datetime.strptime(s.group(1), '%Y%m%d').date()
        end = datetime.strptime(e.group(1), '%Y%m%d').date() if e else start + timedelta(days=1)
        if end > start:
            ranges.append([start, end])
    ranges.sort()
    merged = []
    for s, e in ranges:
        if merged and s <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], e)
        else:
            merged.append([s, e])
    return merged


def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'apartmentskotor-availability/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        text = r.read().decode('utf-8', 'replace')
    if 'BEGIN:VCALENDAR' not in text:
        raise ValueError('not an iCal calendar')
    return text


def main(out_path):
    today = date.today()
    units, failed = {}, []
    for line in os.environ.get('ICAL_LINKS', '').splitlines():
        parts = line.split()
        if len(parts) != 2 or not re.fullmatch(r'[a-z0-9-]+', parts[0]) or not parts[1].startswith('https://'):
            if line.strip():
                print('skipped a line that is not "<key> <https url>"')
            continue
        key, url = parts
        try:
            units[key] = [[s.isoformat(), e.isoformat()] for s, e in parse(fetch(url)) if e > today]
            print(f'{key}: {len(units[key])} booked ranges')
        except Exception as ex:  # one bad calendar must not stop the others or the deploy
            units[key] = None
            failed.append(key)
            print(f'{key}: could not read calendar ({type(ex).__name__})')  # never print the url: it is secret
    if not units:
        print('ICAL_LINKS is empty: no availability published')
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump({'updated': datetime.now(timezone.utc).isoformat(timespec='minutes'), 'units': units}, f, separators=(',', ':'))
    if failed:
        print('::warning::Calendars not read: ' + ', '.join(failed))


def selftest():
    ics = ('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270710\r\nDTEND;VALUE=DATE:20270715\r\nEND:VEVENT\r\n'
           'BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270701\r\nDTEND;VALUE=DATE:20270705\r\nSUMMARY:CLOSED - Not\r\n available\r\nEND:VEVENT\r\n'
           'BEGIN:VEVENT\r\nDTSTART;VALUE=DATE:20270705\r\nDTEND;VALUE=DATE:20270707\r\nEND:VEVENT\r\n'
           'BEGIN:VEVENT\r\nDTSTART:20270801\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n')
    d = lambda s: datetime.strptime(s, '%Y-%m-%d').date()
    assert parse(ics) == [[d('2027-07-01'), d('2027-07-07')], [d('2027-07-10'), d('2027-07-15')], [d('2027-08-01'), d('2027-08-02')]], parse(ics)
    assert parse('BEGIN:VCALENDAR\nEND:VCALENDAR') == []
    print('self-test ok')


if __name__ == '__main__':
    selftest() if sys.argv[1:] == ['--test'] else main(sys.argv[1] if len(sys.argv) > 1 else 'availability.json')
