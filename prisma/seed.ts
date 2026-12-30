import { db } from "../lib/db";
import { catalog } from "../lib/sample";
async function seed() {
  if (!(await db.product.count({ where: { scope: null } })))
    await db.product.createMany({ data: catalog });
}
seed().finally(() => db.$disconnect());
