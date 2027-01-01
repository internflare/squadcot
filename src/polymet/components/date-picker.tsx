import { useState } from "react";
import { format, isValid, parse } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/** Dates travel through the API as plain calendar days (YYYY-MM-DD), not timestamps. */
const ISO_DAY = "yyyy-MM-dd";

export function formatIsoDay(date: Date): string {
  return format(date, ISO_DAY);
}

export function parseIsoDay(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const parsed = parse(value.slice(0, 10), ISO_DAY, new Date());
  return isValid(parsed) ? parsed : undefined;
}

interface DatePickerProps {
  id?: string;
  /** ISO day string (YYYY-MM-DD) or empty. */
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  /** Forwarded to the trigger so form validation can highlight the field. */
  invalid?: boolean;
  disabled?: boolean;
  fromDate?: Date;
  toDate?: Date;
  clearable?: boolean;
  "aria-label"?: string;
}

/**
 * Calendar popover for picking a single day. Replaces native `<input type="date">`, which renders
 * an OS-dependent picker and lets users type ambiguous date formats.
 */
export function DatePicker({
  id,
  value,
  onChange = () => {},
  placeholder = "Pick a date",
  className,
  invalid,
  disabled,
  fromDate,
  toDate,
  clearable,
  ...aria
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseIsoDay(value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          aria-invalid={invalid || undefined}
          aria-label={aria["aria-label"]}
          className={cn(
            "w-full justify-start gap-2 text-left font-normal",
            !selected && "text-muted-foreground",
            invalid && "border-destructive",
            className,
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0" />
          <span className="truncate">{selected ? format(selected, "d MMM yyyy") : placeholder}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? fromDate ?? new Date()}
          fromDate={fromDate}
          toDate={toDate}
          onSelect={(date) => {
            if (!date) return;
            onChange(formatIsoDay(date));
            setOpen(false);
          }}
        />
        {clearable && selected && (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
