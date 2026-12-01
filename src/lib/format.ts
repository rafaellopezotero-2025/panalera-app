export const money = (n: number) =>
  "$ " + Number(n).toLocaleString("es-AR", { maximumFractionDigits: 2 });

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
