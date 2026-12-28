/** Frame rates belong to the machine, so they are taken out of the lines. */
export const withoutRates = (stdout: string) => stdout.replace(/[\d.]+ fps/g, "N fps");
