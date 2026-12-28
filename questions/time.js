function createTimeQuestions({ random, shuffle }, { formatTopicSolution }) {
  const integer = (min, max) => min + Math.floor(random() * (max - min + 1));
  const pick = items => items[integer(0, items.length - 1)];
  const pad = n => String(n).padStart(2, '0');
  const cycle = (n, size) => ((n % size) + size) % size;
  const minutes = n => `${n} minutes`;
  const duration = n => `${Math.floor(n / 60)} h ${pad(n % 60)} min`;
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekday = i => weekdays[cycle(i, 7)];

  // Clock readings are integer minutes from midnight (or 12 on a clock face).
  const digital = n => `${pad(Math.floor(cycle(n, 1440) / 60))}:${pad(cycle(n, 60))}`;
  const face = n => `${Math.floor(cycle(n, 720) / 60) || 12}:${pad(cycle(n, 60))}`;
  const ampm = n => `${face(n)} ${cycle(n, 1440) < 720 ? 'AM' : 'PM'}`;
  const clockChoices = (t, format) => [t, t + 60, t - 60, t + 5].map(format);

  // Givens are stored in reading order. Each family supplies four distinct
  // answers before shuffling, with no need to reroll a collision.
  function problem(data, learningObjective, questionText, options, steps) {
    const correct = options[0];
    return {
      data, questionText, correct, options: shuffle(options), type: 'mcq',
      solution: formatTopicSolution(steps),
      meta: { learningObjective, answerFormat: 'mcq' }
    };
  }

  function dayOfWeek(backwards) {
    const days = backwards ? integer(15, 120) : integer(2, 6);
    const index = integer(0, 6), day = weekday(index);
    const remainder = days % 7;
    const result = index + (backwards ? -remainder : remainder);
    const path = Array.from({ length: remainder + 1 }, (_, i) => weekday(index + (backwards ? -i : i)));
    return problem({ days, day },
      backwards ? 'Count back by whole weeks and extra days.' : 'Count forward on a weekly calendar.',
      `What day of the week is ${days} days ${backwards ? 'before' : 'after'} ${day}?`,
      [result, result - 1, result + 1, result + 2].map(weekday), [
        backwards ? `Whole weeks take us back to ${day}. Split the days as ${days} = ${Math.floor(days / 7)} × 7 + ${remainder}.`
          : `Start on ${day}. Count the next day, ${weekday(index + 1)}, as day 1.`,
        remainder ? `Count ${backwards ? 'back' : 'forward'} one day at a time. ${path.join(' → ')}.`
          : `There are no extra days, so the day stays ${day}.`
      ]);
  }

  const EASY = {
    readClock() {
      const hour = integer(1, 12), minute = 5 * integer(0, 11);
      const t = hour % 12 * 60 + minute;
      const q = problem({ hour, minute }, 'Read an analogue clock to the nearest five minutes.',
        'What time does the clock show?', clockChoices(t, face), [
          minute ? `The short hand is between ${hour} and ${hour % 12 + 1}. The hour is ${hour}.`
            : `The short hand points to ${hour}.`,
          minute ? `The long hand points to ${minute / 5}. Count in fives from 12. ${minute / 5} × 5 = ${minutes(minute)}, so it is ${face(t)}.`
            : `The long hand points to 12, so the minutes are 00. The time is ${face(t)}.`
        ]);
      q.visual = { kind: 'clock', hour, minute };
      return q;
    },
    hoursToMinutes() {
      const hours = integer(2, 6), extra = 5 * integer(1, 11);
      const total = hours * 60 + extra;
      return problem({ hours, extra }, 'Convert hours and minutes to minutes.',
        `How many minutes are in ${hours} hours and ${minutes(extra)}?`,
        [total, hours * 60, hours * 100 + extra, total - 60].map(minutes), [
          `Each hour has 60 minutes. ${hours} × 60 = ${minutes(hours * 60)}.`,
          `Add the extra minutes. ${hours * 60} + ${extra} = ${minutes(total)}.`
        ]);
    },
    addMinutes() {
      const delta = 5 * integer(1, 11), start = 5 * integer(0, 143);
      const end = start + delta, sum = start % 60 + delta;
      return problem({ delta, start }, 'Add minutes on a clock face.',
        `What time is ${minutes(delta)} after ${face(start)}?`, clockChoices(end, face), [
          `Add the minutes. ${start % 60} + ${delta} = ${sum}.`,
          sum >= 60 ? `Move ahead one hour. The minutes are ${sum} − 60 = ${sum - 60}, so the time is ${face(end)}.`
            : `The total is less than 60, so keep the same hour. The time is ${face(end)}.`
        ]);
    },
    weekday: () => dayOfWeek(false),
    weeksToDays() {
      const weeks = integer(2, 8), extra = integer(2, 6);
      const total = weeks * 7 + extra;
      return problem({ weeks, extra }, 'Convert weeks and days to days.',
        `How many days are in ${weeks} weeks and ${extra} days?`,
        [total, weeks * 7, total - 1, total + 1].map(n => `${n} days`), [
          `Each week has 7 days. ${weeks} × 7 = ${weeks * 7} days.`,
          `Add the extra days. ${weeks * 7} + ${extra} = ${total} days.`
        ]);
    }
  };

  // Civil Gregorian arithmetic, independent of the browser's timezone. The
  // longest question spans two month boundaries, including a possible New Year.
  const months = 'January February March April May June July August September October November December'.split(' ');
  const leap = year => year % 400 === 0 || (year % 4 === 0 && year % 100 !== 0);
  const lengthOf = (month, year) => [31, leap(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  const date = (day, month, year) => `${day} ${months[month - 1]} ${year}`;

  function calendar(skill) {
    const february = skill === 'leapFebruary';
    const month = february ? 2 : integer(1, 12);
    const year = february ? pick([1900, 2000, 2100, 2024, 2025]) : integer(2023, 2032);
    const last = lengthOf(month, year);
    const day = february ? integer(22, 27) : last - integer(0, 6);
    const delta = february ? 29 - day + integer(0, 6)
      : skill === 'nextMonth' ? integer(7, 14) : integer(40, 55);
    const steps = [];
    if (february) {
      const rule = year % 100 === 0
        ? `A century year is a leap year only if divisible by 400. ${year} is ${leap(year) ? '' : 'not '}divisible by 400.`
        : `${year} is ${leap(year) ? '' : 'not '}divisible by 4 and is not a century year.`;
      steps.push(`${rule} February has ${last} days.`);
    }

    function advance(offset, working) {
      let d = day + offset, m = month, y = year;
      while (d > lengthOf(m, y)) {
        const size = lengthOf(m, y);
        working?.push(`${months[m - 1]} has ${size} days. Count into the next month using ${d} − ${size} = ${d - size}.`);
        d -= size;
        if (++m > 12) { m = 1; y++; }
      }
      return date(d, m, y);
    }

    steps.push(`Start counting the day after ${date(day, month, year)}. Add ${day} + ${delta} = ${day + delta}.`);
    const answer = advance(delta, steps);
    steps.push(`The date is ${answer}.`);
    return problem({ delta, day, month, year },
      february ? 'Apply the Gregorian leap year rule to a date in February.'
        : skill === 'nextMonth' ? 'Count days into the next month.' : 'Count forward across two month boundaries.',
      `${february ? 'On the Gregorian calendar, what' : 'What'} date is ${delta} days after ${date(day, month, year)}?`,
      [answer, advance(delta - 1), advance(delta + 1), advance(delta + 7)], steps);
  }

  function elapsed(overnight) {
    const start = 5 * (overnight ? integer(216, 280) : integer(72, 228));
    const end = 5 * (overnight ? integer(0, 72) : integer(8, 48) + start / 5);
    const total = overnight ? 1440 - start + end : end - start;
    return problem({ start, end },
      overnight ? 'Find elapsed time across midnight.' : 'Find elapsed time within a day.',
      `A train leaves at ${digital(start)} and arrives at ${digital(end)} the ${overnight ? 'next' : 'same'} day. How many minutes does the journey take?`,
      [total, total + 60, total - 10, total + 10].map(minutes), overnight ? [
        `Count to midnight. One day has 24 × 60 = 1440 minutes, so ${1440 - start} minutes remain after ${digital(start)} (1440 − ${start}).`,
        `Add the minutes after midnight. ${1440 - start} + ${end} = ${minutes(total)}.`
      ] : [
        `Count minutes from midnight. ${digital(start)} is ${Math.floor(start / 60)} × 60 + ${start % 60} = ${start}. ${digital(end)} is ${Math.floor(end / 60)} × 60 + ${end % 60} = ${end}.`,
        `Subtract the start from the finish. ${end} − ${start} = ${minutes(total)}.`
      ]);
  }

  const MEDIUM = {
    convertClock() {
      const hour = integer(0, 23), t = hour * 60 + 5 * integer(0, 11);
      const to24 = random() < 0.5;
      const output = to24 ? digital : ampm;
      const input = to24 ? ampm(t) : digital(t);
      const rule = hour === 0 ? 'The hour starting at midnight is 12 AM, or 00 on a 24-hour clock.'
        : hour === 12 ? 'The hour starting at noon is 12 PM, or 12 on a 24-hour clock.'
        : hour < 12 ? 'Before noon, hours 1 to 11 are AM and keep the same hour number.'
        : to24 ? `For a PM hour after 12, add 12. ${hour - 12} + 12 = ${hour}.`
          : `For hours after 12, subtract 12 and use PM. ${hour} − 12 = ${hour - 12}.`;
      return problem({ t }, 'Convert between 12-hour and 24-hour times.',
        `What is ${input} on a ${to24 ? 24 : 12}-hour clock?`,
        [t, t + 720, t + 60, t - 60].map(output), [
          rule, `Keep the minutes unchanged. ${input} becomes ${output(t)}.`
        ]);
    },
    elapsedTime: () => elapsed(false),
    endTime() {
      const start = 5 * integer(72, 228), length = 5 * integer(13, 48);
      const end = start + length;
      return problem({ start, length }, 'Find the finishing time of an activity.',
        `A film starts at ${digital(start)} and lasts ${minutes(length)}. What time does it finish on a 24-hour clock?`,
        clockChoices(end, digital), [
          `The starting time is ${Math.floor(start / 60)} × 60 + ${start % 60} = ${minutes(start)} after midnight.`,
          `Add the running time. ${start} + ${length} = ${minutes(end)}.`,
          `Divide by 60 to get ${duration(end)} after midnight. The film finishes at ${digital(end)}.`
        ]);
    },
    nextMonth: () => calendar('nextMonth'),
    timetable() {
      const first = 5 * integer(72, 228), gap = 5 * integer(2, 8);
      const schedule = [first, first + gap, first + 2 * gap, first + 3 * gap];
      const next = integer(0, 3);
      const arrival = schedule[next] - integer(1, gap - 1);
      const departures = schedule.map(digital);
      return problem({ arrival, ...Object.fromEntries(schedule.map((t, i) => ['bus' + (i + 1), t])) },
        'Read a timetable to find the next departure.',
        `You reach the stop at ${digital(arrival)}. Buses leave at ${departures.join(', ')} today. When does the next bus leave?`,
        [departures[next], ...departures.filter((_, i) => i !== next)], [
          next ? `By ${digital(arrival)}, these buses have left: ${departures.slice(0, next).join(', ')}.`
            : `You arrive at ${digital(arrival)}, before the first listed bus.`,
          `The first departure after you arrive is ${departures[next]}.`
        ]);
    }
  };

  const HARD = {
    overnight: () => elapsed(true),
    multiDay() {
      const start = 5 * integer(0, 287), end = 5 * integer(0, 287), days = integer(2, 6);
      const total = days * 1440 + end - start;
      return problem({ start, end, days }, 'Calculate a duration spanning several days.',
        `A timer starts at ${digital(start)} and stops at ${digital(end)} on the date ${days} days later. Assume 24-hour days. How long did it run in hours and minutes?`,
        [total, total + 1440, total - 1440, total + 60].map(duration), [
          `Count to the same time ${days} days later. ${days} × 24 × 60 = ${minutes(days * 1440)}.`,
          `The start and stop times are ${start} and ${end} minutes after midnight. Adjust the total to get ${days * 1440} + ${end} − ${start} = ${minutes(total)}.`,
          `Divide by 60 and keep the remaining minutes. The duration is ${duration(total)}.`
        ]);
    },
    leapFebruary: () => calendar('leapFebruary'),
    dateArithmetic: () => calendar('dateArithmetic'),
    weekdayOffset: () => dayOfWeek(true)
  };

  const levels = { EASY, MEDIUM, HARD };
  function subtypes(level) {
    if (!Object.hasOwn(levels, level)) throw new RangeError('Unknown time level');
    return Object.keys(levels[level]);
  }

  function generate(level, subtype = pick(subtypes(level))) {
    if (!subtypes(level).includes(subtype)) throw new RangeError('Unknown time skill for level');
    const q = levels[level][subtype]();
    Object.assign(q.meta, { topic: 'TIME', subtype, difficulty: level });
    return q;
  }

  return { generate, subtypes };
}
