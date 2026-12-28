const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
for (const file of ['quiz_common.js', 'questions/numeric.js', 'questions/time.js']) {
  vm.runInContext(readFileSync(join(__dirname, '..', file), 'utf8'), context, { filename: file });
}

function time(random) {
  const deps = { random, shuffle: items => context.window.QuizCommon.shuffle(items, random) };
  return context.createTimeQuestions(deps, context.createNumericQuestionTools(deps));
}

const skills = {
  EASY: ['readClock', 'hoursToMinutes', 'addMinutes', 'weekday', 'weeksToDays'],
  MEDIUM: ['convertClock', 'elapsedTime', 'endTime', 'nextMonth', 'timetable'],
  HARD: ['overnight', 'multiDay', 'leapFebruary', 'dateArithmetic', 'weekdayOffset']
};

test('time skills are level-specific and selectable', () => {
  const generator = time(() => 0);
  for (const [level, names] of Object.entries(skills)) {
    assert.deepEqual([...generator.subtypes(level)], names);
    for (const name of names) assert.equal(generator.generate(level, name).meta.subtype, name);
  }
  assert.throws(() => generator.generate('EASY', 'overnight'));
  assert.throws(() => generator.generate('EXPERT'));
  assert.throws(() => generator.generate('constructor'));
});

const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const months = 'January February March April May June July August September October November December'.split(' ');
const clock = /^(1[0-2]|[1-9]):([0-5]\d)$/;
const digital = /^([01]\d|2[0-3]):([0-5]\d)$/;
const ampm = /^(1[0-2]|[1-9]):([0-5]\d) (AM|PM)$/;

function readTime(value, format = digital) {
  assert.match(value, format);
  const [, hour, minute, period] = value.match(format);
  const h = format === digital ? Number(hour) : hour % 12 + (period === 'PM' ? 12 : 0);
  return 60 * h + Number(minute);
}

// Check the dates independently using UTC. Reject invalid days that Date
// would silently roll over into the next month.
function readDate(value) {
  const [, day, month, year] = value.match(/^([1-9]\d?) ([A-Z][a-z]+) (\d{4})$/);
  const ms = Date.UTC(+year, months.indexOf(month), +day);
  const d = new Date(ms);
  assert.equal(d.getUTCDate(), +day);
  assert.equal(months[d.getUTCMonth()], month);
  assert.equal(d.getUTCFullYear(), +year);
  return ms / 86400000;
}

function quantity(unit) {
  return value => {
    assert.match(value, new RegExp('^[1-9][0-9]* ' + unit + '$'));
    return parseInt(value, 10);
  };
}

const minutes = quantity('minutes');
function readDuration(value) {
  assert.match(value, /^(?:0|[1-9]\d*) h [0-5]\d min$/);
  const [hours, mins] = value.match(/\d+/g);
  const total = 60 * hours + Number(mins);
  assert.ok(total > 0);
  return total;
}

// Parse the givens a pupil sees. Nothing here reads the solution or q.correct.
function expected(q, skill) {
  const text = q.questionText;
  const times = () => text.match(/\d{2}:\d{2}/g).map(value => readTime(value));
  switch (skill) {
    case 'readClock': {
      assert.match(text, /what time does the clock show/i);
      const { kind, hour, minute } = q.visual;
      assert.equal(kind, 'clock');
      assert.ok(Number.isInteger(hour) && hour >= 1 && hour <= 12);
      assert.ok(minute >= 0 && minute < 60 && minute % 5 === 0);
      return [[hour, minute], hour % 12 * 60 + minute, v => readTime(v, clock)];
    }
    case 'hoursToMinutes': {
      const [, h, m] = text.match(/How many minutes are in (\d+) hours and (\d+) minutes\?/);
      assert.ok(+m < 60);
      return [[+h, +m], h * 60 + Number(m), minutes];
    }
    case 'weeksToDays': {
      const [, w, d] = text.match(/How many days are in (\d+) weeks and (\d+) days\?/);
      assert.ok(+d < 7);
      return [[+w, +d], w * 7 + Number(d), quantity('days')];
    }
    case 'addMinutes': {
      const [, delta, start] = text.match(/(\d+) minutes after (\d+:\d{2})\?/);
      const t = readTime(start, clock);
      return [[+delta, t], (t + Number(delta)) % 720, v => readTime(v, clock)];
    }
    case 'weekday':
    case 'weekdayOffset': {
      const [, days, direction, day] = text.match(/(\d+) days (after|before) (\w+)\?/);
      const start = weekdays.indexOf(day);
      assert.ok(start >= 0);
      assert.equal(direction, skill === 'weekday' ? 'after' : 'before');
      const diff = days % 7;
      return [[+days, day], (start + (direction === 'after' ? diff : 7 - diff)) % 7, v => {
        assert.ok(weekdays.includes(v));
        return weekdays.indexOf(v);
      }];
    }
    case 'convertClock': {
      const [, input, target] = text.match(/What is (.+) on a (12|24)-hour clock\?/);
      const t = readTime(input, target === '24' ? ampm : digital);
      return [[t], t, v => readTime(v, target === '24' ? digital : ampm)];
    }
    case 'elapsedTime':
    case 'overnight': {
      const [start, end] = times();
      const tomorrow = skill === 'overnight';
      assert.ok(text.includes(tomorrow ? 'next day' : 'same day'));
      assert.equal(end < start, tomorrow);
      assert.match(text, /How many minutes/);
      return [[start, end], end - start + (tomorrow ? 1440 : 0), minutes];
    }
    case 'endTime': {
      const [start] = times();
      const duration = Number(text.match(/(\d+) minutes/)[1]);
      assert.ok(start + duration < 1440);
      return [[start, duration], start + duration, v => readTime(v)];
    }
    case 'timetable': {
      const values = times();
      const [arrival, ...schedule] = values;
      assert.equal(schedule.length, 4);
      assert.ok(schedule.every((t, i) => !i || t > schedule[i - 1]));
      assert.ok(!schedule.includes(arrival));
      assert.match(text, /next bus/);
      return [values, schedule.find(t => t > arrival), v => {
        const t = readTime(v);
        assert.ok(schedule.includes(t));
        return t;
      }];
    }
    case 'multiDay': {
      const [start, end] = times();
      const days = Number(text.match(/(\d+) days later/)[1]);
      assert.ok(days >= 2);
      assert.match(text, /Assume 24-hour days\./);
      assert.match(text, /hours and minutes/);
      return [[start, end, days], 1440 * days + end - start, readDuration];
    }
    case 'nextMonth':
    case 'leapFebruary':
    case 'dateArithmetic': {
      const [, delta, date] = text.match(/(\d+) days after (\d+ \w+ \d{4})/);
      const start = readDate(date);
      const end = start + Number(delta);
      const [d, month, y] = date.split(' ');
      if (skill === 'leapFebruary') {
        assert.match(text, /Gregorian/);
        assert.equal(month, 'February');
        assert.ok(end >= Date.UTC(+y, 1, 29) / 86400000);
      } else {
        const n = skill === 'nextMonth' ? 1 : 2;
        assert.equal(new Date(end * 86400000).getUTCMonth(), (months.indexOf(month) + n) % 12);
      }
      return [[+delta, +d, months.indexOf(month) + 1, +y], end, readDate];
    }
    default: assert.fail(skill);
  }
}

function check(q, level, skill) {
  assert.equal(q.meta.topic, 'TIME');
  assert.equal(q.meta.difficulty, level);
  assert.equal(q.meta.subtype, skill);
  assert.equal(q.type, 'mcq');
  assert.equal(q.meta.answerFormat, q.type);
  assert.match(q.meta.learningObjective, /\S+ \S+/);
  assert.match(q.questionText, /\?$/);
  if (skill !== 'readClock') assert.equal(q.visual, undefined);
  const [givens, answer, parse] = expected(q, skill);
  assert.deepEqual(Object.values(q.data), givens);
  assert.equal(q.options.length, 4);
  const options = q.options.map(parse);
  assert.equal(new Set(options).size, 4);
  assert.equal(options.filter(n => n === answer).length, 1);
  assert.equal(q.options[options.indexOf(answer)], q.correct);
  assert.ok(q.solution.includes(q.correct));
  assert.ok(q.solution.match(/class="step-content"/g).length >= 2);
  assert.doesNotMatch(q.solution + q.questionText, /undefined|NaN|Infinity/);
}

for (const [level, names] of Object.entries(skills)) {
  test(level + ' time answers, choices, working and metadata for every skill', () => {
    let seed = 5099;
    const generator = time(() => ((seed = (1664525 * seed + 1013904223) >>> 0) / 2 ** 32));
    for (const name of names) {
      for (const edge of [0, 0.5, 1 - Number.EPSILON]) {
        check(time(() => edge).generate(level, name), level, name);
      }
      const positions = new Set();
      for (let i = 0; i < 500; i++) {
        const q = generator.generate(level, name);
        check(q, level, name);
        positions.add(q.options.indexOf(q.correct));
      }
      assert.equal(positions.size, 4);
    }
    const drawn = Array.from({ length: 100 }, () => generator.generate(level).meta.subtype);
    assert.deepEqual(new Set(drawn), new Set(names));
  });
}

function draw(level, name, ...values) {
  const q = time(() => values.shift() ?? 0).generate(level, name);
  check(q, level, name);
  return q;
}

test('noon and midnight convert in both directions and midnight can end an overnight trip', () => {
  for (const [hour, period] of [[0, 'AM'], [12, 'PM']]) {
    const full = String(hour).padStart(2, '0') + ':00';
    assert.equal(draw('MEDIUM', 'convertClock', hour / 24, 0, 0).correct, full);
    assert.equal(draw('MEDIUM', 'convertClock', hour / 24, 0, 0.9).correct, '12:00 ' + period);
  }
  assert.match(draw('HARD', 'overnight').questionText, /00:00/);
});

test('century exceptions, ordinary February, 30 and 31 day months and New Year', () => {
  for (const [i, year] of [1900, 2000, 2100, 2024, 2025].entries()) {
    const q = draw('HARD', 'leapFebruary', (i + 0.1) / 5);
    assert.match(q.questionText, new RegExp('February ' + year));
    assert.equal(q.correct, ([2000, 2024].includes(year) ? '29 February ' : '1 March ') + year);
  }
  for (const month of [1, 2, 4, 12]) {
    const q = draw('MEDIUM', 'nextMonth', (month - 0.5) / 12);
    assert.ok(q.questionText.includes(months[month - 1]));
    if (month === 12) assert.ok(q.correct.endsWith('January ' + (q.data.year + 1)));
  }
});

test('multi-day duration handles opposite ends of the day and the full duration range', () => {
  const high = 1 - Number.EPSILON;
  const shortest = draw('HARD', 'multiDay', high, 0, 0);
  assert.equal(shortest.correct, '24 h 05 min');
  assert.ok(shortest.options.includes('0 h 05 min'));
  const reverse = draw('HARD', 'multiDay', 0, high, 0);
  assert.equal(reverse.correct, '71 h 55 min');
  const longest = draw('HARD', 'multiDay', 0, high, high);
  assert.equal(longest.correct, '167 h 55 min');
});
