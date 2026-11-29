

export const TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone

export const dayKey = (date: Date) => date.toLocaleDateString("en-CA", { timeZone: TIMEZONE })
