import { useEffect, useState } from 'react';
import {
  calculateCountdown,
  HACKATHON_DEADLINE_ISO,
  TIMELINE_MILESTONES,
} from '../lib/hackathon';

export function CalendarSection() {
  const deadlineMs = Date.parse(HACKATHON_DEADLINE_ISO);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const countdown = calculateCountdown(nowMs, deadlineMs);

  const units = [
    { value: countdown.days, label: 'days' },
    { value: countdown.hours, label: 'hours' },
    { value: countdown.minutes, label: 'minutes' },
    { value: countdown.seconds, label: 'seconds' },
  ];

  return (
    <section id="calendar" className="border-b border-stone-200/80 bg-[#F3F5F3]">
      <div className="mx-auto max-w-[1200px] px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#C83E2B]">Mark your calendar</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#111816] sm:text-4xl text-balance">
              {countdown.isExpired ? 'Submissions closed' : 'Submissions close in'}
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              Your post needs to be live on X by Dec 14 at 11:59pm PT.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div
              data-testid="countdown-timer"
              className="grid grid-cols-4 gap-3 sm:gap-4"
            >
              {units.map((unit) => (
                <div
                  key={unit.label}
                  className="flex flex-col items-center justify-center rounded-xl border border-stone-200 bg-white px-3 py-5 sm:py-6"
                >
                  <span className="font-mono text-3xl font-semibold tracking-tight text-[#111816] tabular-nums sm:text-5xl">
                    {unit.value}
                  </span>
                  <span className="mt-1.5 text-xs font-medium text-stone-500 sm:text-sm">
                    {unit.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 border-t border-stone-200 pt-10 md:grid-cols-3">
          {TIMELINE_MILESTONES.map((milestone) => (
            <div
              key={milestone.date}
              className="rounded-xl border border-stone-200 bg-white p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-sm font-semibold text-[#C83E2B] tabular-nums">
                  {milestone.date}
                </span>
                {milestone.isDeadline && (
                  <span className="text-xs font-medium text-stone-500">11:59pm PT</span>
                )}
              </div>
              <h3 className="mt-2 font-display text-xl font-bold text-[#111816]">
                {milestone.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
                {milestone.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
