"use client";

import { useEffect, useState } from "react";

type ClientClockProps = {
  locale: string;
};

type ClientFormattedDateTimeProps = {
  value: string | null | undefined;
  locale: string;
  format?: "time" | "dateTime";
  placeholder?: string;
};

export function ClientClock({ locale }: ClientClockProps) {
  const [time, setTime] = useState("--:--:--");

  useEffect(() => {
    const update = () => setTime(new Date().toLocaleTimeString(locale));

    const initialTimer = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(timer);
    };
  }, [locale]);

  return (
    <span className="rounded-full bg-[var(--muted)] px-3 py-1 font-medium">
      {time}
    </span>
  );
}

export function ClientFormattedDateTime({
  value,
  locale,
  format = "dateTime",
  placeholder = "-",
}: ClientFormattedDateTimeProps) {
  const [formatted, setFormatted] = useState(placeholder);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!value) {
        setFormatted(placeholder);
        return;
      }

      const date = new Date(value);
      setFormatted(
        Number.isNaN(date.getTime())
          ? placeholder
          : format === "time"
            ? date.toLocaleTimeString(locale)
            : date.toLocaleString(locale),
      );
    }, 0);

    return () => window.clearTimeout(timer);
  }, [format, locale, placeholder, value]);

  return <>{formatted}</>;
}
