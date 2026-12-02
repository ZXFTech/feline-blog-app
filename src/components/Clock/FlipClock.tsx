"use client";

import FlipDigit from "./FlipDigit";
import { useClock } from "@/hooks/useClock";

function pad(n: number) {
  return String(n).padStart(2, "0");
}

const weekDayMap: { [key: number]: string } = {
  0: "日",
  1: "一",
  2: "二",
  3: "三",
  4: "四",
  5: "五",
  6: "六",
};

export default function FlipClock() {
  const { time } = useClock();

  if (!time)
    return (
      <div className="text-foreground" role="status">
        正在加载时钟…
      </div>
    );

  const year = pad(time.getFullYear());
  const month = pad(time.getMonth() + 1);
  const day = pad(time.getDate());
  const hours = pad(time.getHours());
  const minutes = pad(time.getMinutes());
  const seconds = pad(time.getSeconds());
  const [y1, y2, y3, y4] = year;
  const [M1, M2] = month;
  const [D1, D2] = day;
  const [h1, h2] = hours;
  const [m1, m2] = minutes;
  const [s1, s2] = seconds;
  const weekDay = weekDayMap[time.getDay()];

  return (
    <div className="text-foreground">
      <time className="sr-only" dateTime={time.toISOString()}>
        {`${year}年${month}月${day}日 星期${weekDay} ${hours}:${minutes}:${seconds}`}
      </time>
      <div className="flip-clock year-part" aria-hidden="true">
        <div>{y1}</div>
        <div>{y2}</div>
        <div>{y3}</div>
        <div>{y4}</div>
        <span className="separator">-</span>
        <div>{M1}</div>
        <div>{M2}</div>
        <span className="separator">-</span>
        <div>{D1}</div>
        <div>{D2}</div>
        <span className="separator"> </span>
        <div>星期</div>
        <div>{weekDay}</div>
      </div>
      <div className="flip-clock" aria-hidden="true">
        <FlipDigit value={h1} countdown={false} />
        <FlipDigit value={h2} countdown={false} />
        <span className="separator">:</span>
        <FlipDigit value={m1} countdown={false} />
        <FlipDigit value={m2} countdown={false} />
        <span className="separator">:</span>
        <FlipDigit value={s1} countdown={false} />
        <FlipDigit value={s2} countdown={false} />
      </div>
    </div>
  );
}
