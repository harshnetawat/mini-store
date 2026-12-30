import { db } from "./db";
export const catalog = [
  { name: "Canvas journal", kind: "Book", cents: 1800 },
  { name: "Clay mug", kind: "Cup", cents: 2400 },
  { name: "Dome lamp", kind: "Light", cents: 6400 },
];
export async function sample(scope: string) {
  await db.$transaction([
    db.order.deleteMany({ where: { userId: scope } }),
    db.product.deleteMany({ where: { scope } }),
    db.product.createMany({ data: catalog.map((p) => ({ ...p, scope })) }),
  ]);
}
