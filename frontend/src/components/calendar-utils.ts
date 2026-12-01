/** Helpers puros de data do calendário usando o fuso de São Paulo. */

export function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

export function shiftMonth(date: Date, amount: number) {
  const target = new Date(date.getFullYear(), date.getMonth() + amount, 1)
  const day = Math.min(date.getDate(), daysInMonth(target.getFullYear(), target.getMonth()))
  return new Date(target.getFullYear(), target.getMonth(), day)
}

export function saoPauloToday(now: Date = new Date()) {
  const [year, month, day] = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
    .format(now)
    .split('-')
    .map(Number)
  return new Date(year, month - 1, day)
}

export function canShiftCalendarMonth(
  focusDate: Date,
  amount: number,
  min?: Date,
  max?: Date,
): boolean {
  const target = shiftMonth(focusDate, amount)
  const targetStart = new Date(target.getFullYear(), target.getMonth(), 1).getTime()
  const targetEnd = new Date(target.getFullYear(), target.getMonth() + 1, 0).getTime()
  const minTime = min ? startOfDay(min).getTime() : -Infinity
  const maxTime = max ? startOfDay(max).getTime() : Infinity
  return targetEnd >= minTime && targetStart <= maxTime
}
