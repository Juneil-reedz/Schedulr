export function capitalizeFirst(value: string) {
  return value.replace(/\p{L}/u, (letter) => letter.toLocaleUpperCase());
}

export function capitalizeSentences(value: string) {
  return capitalizeFirst(value).replace(/([.!?]\s+|\n+)(\p{Ll})/gu, (_, lead: string, letter: string) => lead + letter.toLocaleUpperCase());
}
